const assert=require('node:assert/strict'),path=require('node:path');
const {boot,wait}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{
 dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',
 dcrgym_repairs_frozen:true,dcrgym_schema_version:3
});
(async()=>{
 try {
  w.ensureSeedHistoryMerged=()=>0;
  w.beginWorkout('sbs','sbs_s5');
  const key='sbs_s5_0';
  const next='sbs_s5_1';
  const card=()=>w.document.getElementById('excard-'+key);
  for(let i=0;i<4;i++){
   w.document.getElementById('wi-'+key+'-'+i).value='120';
   w.document.getElementById('ri-'+key+'-'+i).value='8';
   w.logSet(key,i,0,true);
  }
  const history=w.localStorage.getItem('dcrgym_history');
  card().querySelector('[aria-label="Undo set 4"]').click();
  await wait(650);
  assert.equal(w.eval("ST.workoutSets.sbs_s5_0[3]"),null);
  assert(card().classList.contains('expanded'),'undo must keep the unfinished exercise open');
  assert(!card().classList.contains('completed'),'stale timer cannot mark undone set complete');
  assert.equal(w.document.getElementById('excard-'+next).classList.contains('expanded'),false,'stale timer must not open the next exercise');
  assert(w.localStorage.getItem('dcrgym_history')===history,'live set review cannot change history');
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('PASS quick final-set undo cancels visual completion/auto-advance, history unchanged');
 }finally{w.close()}
})().catch(e=>{console.error(e.message);process.exit(1)});
