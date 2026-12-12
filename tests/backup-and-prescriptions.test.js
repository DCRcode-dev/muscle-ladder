const assert=require('node:assert/strict'),path=require('node:path');
const {boot}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{
  dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',
  dcrgym_repairs_frozen:true,dcrgym_schema_version:3
});
try{
  const programs=w.eval('PROGRAMS');
  const slots=programs.flatMap(p=>p.sessions.flatMap(s=>s.exercises.filter(x=>x.id==='cable_crunch')));
  assert.equal(slots.length,22);
  assert(slots.every(x=>x.reps==='12–15'));
  const hub=w.sbsWorkoutsView();
  const wrap=w.document.createElement('div'); wrap.innerHTML=hub;
  assert.equal(wrap.querySelectorAll('.training-day').length,5);
  assert.equal(wrap.querySelectorAll('.training-day[data-state=next]').length,1);
  assert.match(wrap.querySelector('.training-week').textContent,/0 of 5 complete/);
  const historyBeforePreview=w.localStorage.getItem('dcrgym_history');
  const previewCases=[['sbs','sbs_s5','Horizontal Push & Hinge'],['sbs','sbs_s1','Quads & Horizontal Push'],['p14','p14_s1',null]];
  for(const [id,session,title] of previewCases){
    w.previewSession(id,session);
    const panel=w.document.querySelector('.workout-preview');
    assert(panel,'preview panel missing for '+session);
    const planned=w.getProgramById(id).sessions.find(x=>x.id===session);
    assert.equal(panel.querySelectorAll('.preview-moves li').length,planned.exercises.length);
    assert.equal(panel.querySelector('.preview-hero h2').textContent,title||planned.name);
    assert(panel.querySelector('.preview-start').getAttribute('onclick').includes("startWorkoutFromHome('"+id+"','"+session+"')"));
    if(session==='sbs_s1')assert.match(panel.textContent,/12–15 reps/);
    w.closeSheet(false);
  }
  assert.equal(w.localStorage.getItem('dcrgym_history'),historyBeforePreview,'preview must be read-only');
  w.beginWorkout('sbs','sbs_s2');
  w.eval("ST.expandedCards.add('sbs_s2_0')");
  w.renderWorkout();
  assert.equal(w.document.body.textContent.includes('Stopped early'),false);
  const completed=[10,10,10,7].map(r=>({r,w:100}));
  assert.equal(w.sbsLoggedFinalSet(completed).r,7);
  assert.equal(w.sbsLoggedFinalSet(completed.slice(0,3)),null);
  assert.equal(w.sbsLoggedFinalSet([completed[0],null,completed[2],completed[3]]),null);
  assert.equal(w.sbsLoggedFinalSet([completed[0],completed[1],{...completed[2],_deleted:true},completed[3]]),null);
  const old={id:'earlier',startTime:10,endTime:20,sets:{}}, fresh={id:'today',startTime:100,endTime:200,sets:{}};
  w.eval("LS.set('dcrgym_history', [])");
  assert(w.saveHistory([old]));
  assert.equal(w.saveHistory([fresh]),false,'refuse equal-sized history replacement');
  assert(w.saveHistory([old,fresh]));
  const before=w.localStorage.getItem('dcrgym_history');
  w.openAddMeasurementModal();
  assert.equal(w.document.getElementById('m-date').value,w.localDateKey(w.Date.now()));
  assert.equal(w.localStorage.getItem('dcrgym_history'),before);
  assert(w.eval("syncResultLines({ rowsOk: false, stateOk: false, stateErr: BACKUP_FULL_MSG }).join(' ')").includes('Workout rows are not confirmed'));
  w.eval("LS.set('dcrgym_current_workout', {fixture:true}); LS.set('dcrgym_measurements',[{id:'measure-fixture'}]);");
  assert.equal(w.workoutExportSnapshot().workoutDraft.fixture,true);
  assert(w.workoutExportSnapshot().measurements.some(x=>x.id==='measure-fixture'));
  assert.equal(JSON.stringify(w.workoutExportSnapshot().history),before);
  w.eval("LS.set('dcrgym_settings',{sheets:'https://example.test/fixture'}); LS.set('dcrgym_last_sync',Date.now()); LS.remove('dcrgym_last_backup_saved');");
  assert.match(w.syncHealth().text,/not yet confirmed/);
  w.eval("LS.set('dcrgym_last_backup_saved', Date.now());");
  assert.equal(w.syncHealth(),null);
  // An archive write can fail even after the confirmation screen. The draft must survive.
  const snapshot={startTime:42,programId:'p14',sessionId:'p14_s1',sets:{p14_s1_0:[{r:4,w:1234}]}};
  w.eval('LS.set("dcrgym_current_workout",'+JSON.stringify(snapshot)+')');
  const realSave=w.saveHistory;
  w.saveHistory=()=>false;
  assert.equal(w.archiveWorkoutToHistory(snapshot),false,'failed non-SBS archive must propagate');
  w.archiveAndExitSavedWorkout();
  assert.equal(w.eval("LS.get('dcrgym_current_workout').startTime"),42);
  w.startWorkoutFromHome('sbs','sbs_s1');
  w._sheetGo('confirm');
  assert.equal(w.eval("LS.get('dcrgym_current_workout').startTime"),42,'starting another workout may not erase a draft after archive failure');
  w.saveHistory=realSave;
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('PASS cable crunch prescriptions, omitted sets, history protection, local measurement date and backup reporting.');
}finally{w.close();}
