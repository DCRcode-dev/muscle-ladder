const assert=require('node:assert/strict'),path=require('node:path');
const {boot,wait}=require('./harness');
const base=Date.parse('2026-11-11T14:00:00Z');
const records=[
 {id:'edit-fixture',programId:'p14',sessionId:'p14_s1',startTime:base,endTime:base+900000,duration:900,
  sets:{p14_s1_0:[{w:105,r:8,ts:base+180000}]},notes:{p14_s1_0:'keep this'},_unitLb:true},
 {id:'other-fixture',programId:'p14',sessionId:'p14_s2',startTime:base+86400000,endTime:base+87000000,duration:600,
  sets:{p14_s2_0:[{w:42,r:7,ts:base+86500000}]},_unitLb:true}
];
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{
 dcrgym_history:records,dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'p14',
 dcrgym_repairs_frozen:true,dcrgym_schema_version:3
});
(async()=>{try{
 w.ensureSeedHistoryMerged=()=>0;
 await wait(80);
 w.eval('LS.set("dcrgym_history",'+JSON.stringify(records)+')');
 const original=w.localStorage.getItem('dcrgym_history');
 w.editCompletedWorkout('edit-fixture');
 w.editWorkoutDateTime();
 const wanted='2026-11-11T13:30';
 w.document.querySelector('#edit-workout-datetime').value=wanted;
 w.document.querySelector('#edit-workout-duration').value='30';
 w.document.querySelector('button[onclick="saveWorkoutDetails()"]').click();
 const d=JSON.parse(w.localStorage.getItem('dcrgym_current_workout'));
 assert.equal(d.startTime,new w.Date(wanted).getTime());
 assert.equal(d.durationSecs,1800);
 w.eval("ST.workoutSets.p14_s1_0[0].w=110; ST.workoutSubMeta['p14_s1_0']={source:'fixture'}; ST.workoutSubSource['p14_s1_0']='manual'; saveNow()");
 w.startWorkoutFromHome('p14','p14_s2');
 assert.match(w.document.querySelector('#bottom-sheet').textContent,/Save and start/);
 w._sheetGo('cancel');
 assert.equal(w.localStorage.getItem('dcrgym_history'),original);
 assert.equal(w.eval("LS.get('dcrgym_current_workout').editingWorkoutId"),'edit-fixture');
 w.startWorkoutFromHome('p14','p14_s2');
 const save=w.saveHistory;w.saveHistory=()=>false;
 w._sheetGo('confirm');
 assert.equal(w.localStorage.getItem('dcrgym_history'),original);
 assert.equal(w.eval("LS.get('dcrgym_current_workout').editingWorkoutId"),'edit-fixture');
 w.saveHistory=save;
 w.startWorkoutFromHome('p14','p14_s2');
 w._sheetGo('confirm');
 const after=w.getHistory();
 assert.equal(after.length,2);
 const a=after.find(r=>r.id==='edit-fixture');
 assert.equal(a.startTime,d.startTime);
 assert.equal(a.endTime,d.startTime+1800000);
 assert.equal(a.duration,1800);
 assert.equal(a.sets.p14_s1_0[0].w,110);
 assert.equal(a.sets.p14_s1_0[0]._orig.w,105);
 assert.equal(a.sets.p14_s1_0[0].ts,base+180000);
 assert.equal(a.notes.p14_s1_0,'keep this');
 assert.equal(a.subMeta.p14_s1_0.source,'fixture');
 assert.equal(a.subSource.p14_s1_0,'manual');
 assert.equal(JSON.stringify(after.find(r=>r.id==='other-fixture')),JSON.stringify(records[1]));
 assert.equal(w.eval("LS.get('dcrgym_current_workout').sessionId"),'p14_s2');
 assert.equal(w.archiveWorkoutToHistory({...d,editingWorkoutId:'missing-id'}),false);
 assert.equal(w.getHistory().length,2);
 assert.deepEqual(errors,[]);
 console.log('PASS edit date/time, duration and set edits saved on workout switch; cancellation, failed save and missing identity retain safety');
}finally{w.close()}})().catch(e=>{console.error(e.message);process.exit(1)});
