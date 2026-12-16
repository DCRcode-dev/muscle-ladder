const assert=require('node:assert/strict'),path=require('node:path');
const {boot}=require('./harness');
const {win:w,errors}=boot(path.resolve(__dirname,'../index.html'),{dcrgym_history:[],dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_repairs_frozen:true,dcrgym_schema_version:3},{setup(win){
  win.HTMLDialogElement.prototype.showModal=function(){this.open=true};
  win.HTMLDialogElement.prototype.close=function(){this.open=false};
}});
try{
  const key='p14_s1_0', d=w.document;
  w.eval(`ST.currentProgram='p14';ST.currentSession='p14_s1';ST.workoutStart=Date.now()-31000;ST.workoutStartedAt=ST.workoutStart;
    ST.durationSecs=31;ST.screen='workout';ST.workoutSets={};ST.workoutDrafts={};ST.expandedCards=new Set(['p14_s1_0']);renderWorkout();`);
  d.getElementById('wi-'+key+'-0').value='95';d.getElementById('ri-'+key+'-0').value='8';
  const weight=d.getElementById('wi-'+key+'-1');weight.value='95';w.markDraft(key,1);
  w.logSet(key,0,0,true);
  const end=w.eval('ST.restEndTime'), owner=w.eval('JSON.stringify(ST.restSetOwner)'), logged=w.eval('JSON.stringify(ST.workoutSets)');
  assert.match(d.getElementById('ri-next').textContent,/Set 2 · 95 lb/);
  // Change the next load with the same input/draft flow the keypad and plate picker use.
  weight.value='105';weight.dispatchEvent(new w.Event('input'));
  assert.match(d.getElementById('ri-next').textContent,/Set 2 · 105 lb/);
  assert.match(JSON.parse(w.localStorage.getItem('dcrgym_rest_next')),/105 lb/);
  w.restExpire();
  assert.match(d.getElementById('rest-complete-next').textContent,/105 lb/);
  weight.value='110';w.markDraft(key,1);
  assert.match(d.getElementById('rest-complete-next').textContent,/110 lb/);
  assert.equal(w.eval('ST.restEndTime'),end,'weight edit must not restart rest');
  assert.equal(w.eval('JSON.stringify(ST.restSetOwner)'),owner);
  assert.equal(w.eval('JSON.stringify(ST.workoutSets)'),logged,'draft edit must not modify logged set');
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('PASS active rest and Ready labels follow the next-set edit without changing the timer or logged sets');
}finally{w.close();}
