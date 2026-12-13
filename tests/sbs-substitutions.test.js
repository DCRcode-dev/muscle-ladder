const assert = require('node:assert/strict'), path = require('node:path');
const {boot} = require('./harness');
const {win:w,errors} = boot(path.join(__dirname,'../index.html'), {
  dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',
  dcrgym_repairs_frozen:true,dcrgym_schema_version:3,
});
try {
  w.beginWorkout('sbs','sbs_s2');
  const key='sbs_s2_0';
  const menu=()=>w.latestOverlay || w.document.getElementById('sbs-substitute-results');
  const history=JSON.stringify(w.getHistory());
  const state=JSON.stringify(w.sbsState());
  w.showSubs(null,key,0);
  const rows=()=>[...menu().querySelectorAll('.opt-row')];
  const counts = Object.keys(w.eval('SBS_FOCUS')).map(k => w.sbsSubstituteOptions(k).filter(x=>x.tier!=='Exercise library'&&!x.selected).length);
  assert(counts.every(c=>c>3), 'every SBS slot has more than three alternatives: '+counts);
  assert(rows().length>4);
  assert.match(menu().textContent,/Program picks/);
  assert.match(menu().textContent,/Same target/);
  assert.doesNotMatch(menu().textContent,/Lat Pulldown/);
  const search=w.document.querySelector('[aria-label="Search all exercises"]');
  search.value='Smith'; search.dispatchEvent(new w.Event('input'));
  const smith=rows().find(r=>r.textContent.includes('Smith Machine Flat Bench Press'));
  assert(smith,'search exposes a new matching alternative');
  smith.click();
  assert.equal(w.eval("ST.workoutSubs['sbs_s2_0']"),'Smith Machine Flat Bench Press');
  assert.equal(w.sbsPrescribe(key,1,w.sbsReplay(),'Smith Machine Flat Bench Press').load,null,'new exercise does not inherit original lift weight');
  assert.equal(JSON.stringify(w.getHistory()),history);
  assert.equal(JSON.stringify(w.sbsState()),state);
  w.showSubs(null,key,0);
  const q=w.document.querySelector('[aria-label="Search all exercises"]');
  q.value='Lat Pulldown'; q.dispatchEvent(new w.Event('input'));
  assert.match(menu().textContent,/Other exercises/);
  assert.match(menu().textContent,/Lat Pulldown/);
  q.value='not_an_exercise'; q.dispatchEvent(new w.Event('input'));
  assert.match(menu().textContent,/No matching exercises/);
  w.eval("ST.blacklistedExercises.add(normalizeEx('Machine Chest Press')); ST.workoutSets['sbs_s2_0_wu']=[{w:30,r:5}]");
  w.showSubs(null,key,0);
  assert(!rows().some(r=>r.querySelector('b').textContent==='Machine Chest Press'));
  rows().find(r=>r.querySelector('b').textContent==='Bench Press').click();
  assert.equal(w.eval("ST.workoutSubs['sbs_s2_0']"),'Smith Machine Flat Bench Press');
  assert.equal(w.eval("ST.workoutSets['sbs_s2_0_wu'][0].r"),5);
  w.eval("delete ST.workoutSets['sbs_s2_0_wu']; ST.workoutSets['sbs_s2_0']=[{w:50,r:10}]");
  rows().find(r=>r.querySelector('b').textContent==='Bench Press').click();
  assert.equal(w.eval("ST.workoutSets['sbs_s2_0'][0].r"),10);
  assert.equal(w.eval("ST.workoutSubs['sbs_s2_0']"),'Smith Machine Flat Bench Press');
  w.eval("delete ST.workoutSets['sbs_s2_0']");
  rows().find(r=>r.querySelector('b').textContent==='Bench Press').click();
  assert.equal(w.eval("ST.workoutSubs['sbs_s2_0']"),undefined,'can restore the programmed lift');
  assert.deepEqual(errors,[]);
  console.log('SBS swap sheet: all slots, real search/click, exclusions, logging guards, restore and history passed');
} finally {w.close();}
