const assert=require('node:assert/strict'),path=require('node:path');
const {boot}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',dcrgym_repairs_frozen:true,dcrgym_schema_version:3});
try {
 const state=w.sbsAutoInitialize(w.sbsState(),[],false),key='sbs_s1_0',acc='sbs_s1_3',name=w.sbsName(acc),h=[];
 for(let week=1;week<=7;week++){
  const id='fixture-'+week,sessionId='sbs_s1',q=w.sbsWaveFor(key,week),sets={
   [key]:[q.normal,q.normal,q.normal,q.target??q.normal].map(r=>({w:100,r,_name:w.sbsName(key)})),
   [acc]:Array.from({length:3},()=>({w:week===7?10:20,r:week===7?10:15,_name:name}))};
  h.push({id,programId:'sbs',sessionId,_unitLb:true,endTime:100+week,sets});state.tmDeltasByWorkout[id]={cycle:1,assignedWeek:week};
 }
 w.sbsSave(state);w.saveHistory(h);w.confirmSheet=({onConfirm})=>onConfirm();
 const oldHistory=JSON.stringify(w.getHistory());w.sbsRestart(false);
 const p=w.sbsReplay(),a=w.sbsPrescribe(acc,1,p,name);assert.equal(p.week,1);assert.equal(p.day,1);assert.equal(a.load,22.5,'retains the last normal-week earned accessory progression');assert.equal(JSON.stringify(w.getHistory()),oldHistory);
 const newState=w.sbsState();assert.equal(newState.accessoryCarryForward.cycle,2);
 w.sbsRestart(true);assert.equal(w.sbsPrescribe(acc,1,w.sbsReplay(),name).load,null,'explicit full reset clears carry-in');
 const merged=w.sbsMerge(w.sbsState(),newState);assert.equal(merged.cycleNumber,3);assert.equal(merged.accessoryCarryForward.cycle,3);assert.deepEqual(Object.keys(merged.accessoryCarryForward.perSlot),[],'stale sync cannot resurrect a reset carry-in');
 assert.equal(JSON.stringify(w.getHistory()),oldHistory);assert.deepEqual(errors,[]);
 console.log('PASS accessory normal-week benchmark carries into next cycle, full reset and stale cloud merge are safe.');
}finally{w.close();}
