const assert=require('node:assert/strict');
const path=require('node:path');
const {boot,dumpStore}=require('./harness');
const html=path.resolve(__dirname,'../index.html');
const initial={dcrgym_history:[],dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_repairs_frozen:true,dcrgym_schema_version:3};
const {win:first}=boot(html,initial);
const key='p14_s1_0';
first.eval(`ST.currentProgram='p14';ST.currentSession='p14_s1';ST.screen='workout';
  ST.workoutStart=Date.now()-31000;ST.workoutStartedAt=ST.workoutStart;ST.durationSecs=31;
  ST.workoutSets={'p14_s1_0':[{w:75,r:8,ts:Date.now()-2000},{w:80,r:8,ts:Date.now()}]};
  saveNow();
  startRestTimer(90,'Bench','Set 3','',false,{...restWorkoutIdentity(),key:'p14_s1_0',index:1,loggedAt:ST.workoutSets.p14_s1_0[1].ts});`);
const start=first.eval('ST.workoutStartedAt'), deadline=first.eval('ST.restEndTime'), now=first.Date.now();
const snapshot=dumpStore(first);first.close();
function resume(store,offset,check){
  const {win,errors}=boot(html,store,{now:now+offset,setup(w){
    w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
    w.HTMLDialogElement.prototype.close=function(){this.open=false};
  }});
  try{win.resumeWorkout();check(win);assert.equal(errors.length,0,errors.join('\n'));}
  finally{win.close();}
}
resume(snapshot,30000,w=>{
  assert.equal(w.eval('ST.restActive'),true);
  assert.equal(w.eval('ST.restEndTime'),deadline);
  assert.equal(w.eval('ST.workoutStartedAt'),start);
  assert.notEqual(w.eval('ST.workoutStart'),start);
  w.unlogSet(key,0,0);assert.equal(w.eval('ST.restActive'),true);
  w.unlogSet(key,1,0);assert.equal(w.eval('ST.restActive'),false);
});
const current=JSON.parse(snapshot.dcrgym_rest_owner);
const legacy={...current,start:start+15000};
const legacySnapshot={...snapshot,dcrgym_rest_owner:legacy};
resume(legacySnapshot,30000,w=>{
  assert.equal(w.eval('ST.restActive'),true);
  assert.equal(w.eval('ST.restEndTime'),deadline);
  assert.equal(w.eval('ST.restSetOwner.start'),start);
  assert.equal(JSON.parse(w.localStorage.getItem('dcrgym_rest_owner')).start,start);
});
const ready={...legacySnapshot,dcrgym_rest_ready:{start:legacy.start,session:legacy.session,program:legacy.program}};
delete ready.dcrgym_rest_end;
resume(ready,100000,w=>{
  assert.equal(w.eval('ST.restExpired'),true);
  assert.equal(w.document.getElementById('rest-complete-dialog').open,true);
  w.cancelRestTimer();
  assert.equal(w.document.getElementById('rest-complete-dialog').open,false);
});
resume({...legacySnapshot,dcrgym_rest_owner:{...legacy,loggedAt:legacy.loggedAt-1}},30000,w=>{
  assert.equal(w.eval('ST.restActive'),false,'different logged set must not restore');
});
console.log('PASS current and legacy rest countdown/Ready survive same-workout resume, with exact set ownership');
