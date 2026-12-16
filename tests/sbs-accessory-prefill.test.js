const assert=require('node:assert/strict'),path=require('node:path');
const {boot}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',dcrgym_repairs_frozen:true,dcrgym_schema_version:3});
try {
  const program=w.getProgramById('sbs'), day='sbs_s1', key=day+'_2', state=w.sbsAutoInitialize(w.sbsState(),[],false);
  const h=Array.from(program.sessions,d=>{
    const id='fixture-'+d.id, main=d.id+'_0', wv=w.sbsWaveFor(main,1);
    const sets={[main]:[wv.normal,wv.normal,wv.normal,wv.target].map(r=>({w:100,r,_name:w.sbsName(main)}))};
    if(d.id===day)sets[key]=[16,6,11].map(r=>({w:80,r,_name:w.sbsName(key)}));
    state.tmDeltasByWorkout[id]={cycle:state.cycleNumber,assignedWeek:1};
    return {id,programId:'sbs',sessionId:d.id,_unitLb:true,endTime:100,sets};
  });
  w.sbsSave(state);w.saveHistory(h);w.beginWorkout('sbs',day);w.renderWorkout();
  const d=w.document, get=i=>d.getElementById('ri-'+key+'-'+i);
  assert.deepEqual([0,1,2].map(i=>get(i).value),['8','8','11'],'use a target in range, not an old out-of-range result');
  for(const row of h.find(x=>x.sessionId===day).sets[key]) row.r=12;
  w.saveHistory(h);w.beginWorkout('sbs',day);w.renderWorkout();
  assert.equal(d.getElementById('wi-'+key+'-0').value,'85');
  assert.deepEqual([0,1,2].map(i=>get(i).value),['8','8','8'],'new weight starts at bottom of range');
  get(0).value='14';w.markDraft(key,0);w.renderWorkout();
  assert.equal(get(0).value,'14','explicit user reps override any prefill');
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('SBS accessory prefill stays in its program range without overwriting drafts: PASS');
} finally {w.close();}
