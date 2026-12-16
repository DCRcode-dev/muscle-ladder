const assert = require('node:assert/strict');
const path = require('node:path');
const {boot} = require('./harness');
const {win:w,errors} = boot(path.join(__dirname,'../index.html'),{
  dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',
  dcrgym_repairs_frozen:true,dcrgym_schema_version:3
});
try {
  const d=w.document, day='sbs_s4',key=day+'_1';
  w.beginWorkout('sbs',day);
  w.eval('ST.expandedCards.add("'+key+'")');
  w.renderWorkout();
  for(let i=0;i<4;i++){
    d.getElementById('wi-'+key+'-'+i).value='100';
    d.getElementById('ri-'+key+'-'+i).value='12';
    w.logSet(key,i,1,true);
    assert.equal(w.eval('ST.workoutSets["'+key+'"]['+i+'].r'),12);
    assert.equal(d.querySelector('#rir-'+key+'-'+i),null,'active SBS rows have no reserve pills');
    assert.equal(d.querySelector('#excard-'+key+' [data-reserve]'),null,'SBS focus has no reserve options');
  }
  w.eval('ST.workoutSets["'+key+'"][3].rir=1');
  w.renderWorkout();
  assert.equal(w.eval('ST.workoutSets["'+key+'"][3].rir'),1,'render does not erase an existing effort value');
  assert.match(w.rirPillsHTML(key,3,1), /rir-/,'legacy control implementation remains available');
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('SBS reserve controls hidden while working set logging and saved values stay intact: PASS');
} finally { w.close(); }
