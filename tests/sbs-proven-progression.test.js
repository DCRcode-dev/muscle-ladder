const assert=require('node:assert/strict'),path=require('node:path');
const {boot}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',dcrgym_repairs_frozen:true,dcrgym_schema_version:3});
try {
 const key='sbs_s1_1',name=w.sbsName(key), state=w.sbsAutoInitialize(w.sbsState(),[],false), hist=[];
 // Synthetic, comparable four-set auxiliary lift. Prior absolute formula is
 // deliberately low; the achieved working load is the recovery anchor.
 state.perLift[key]={tmLb:140,cycleStartTmLb:140,roundingIncrementLb:5,baseFloor:45,manual:[]};
 for(let week=1;week<=2;week++)for(let day=1;day<=5;day++){
  const id=`sample-${week}-${day}`,sessionId=`sbs_s${day}`,sets={};
  for(let i=0;i<2;i++){
   const k=`${sessionId}_${i}`,n=w.sbsName(k),q=w.sbsWaveFor(k,week);
   sets[k]=[q.normal,q.normal,q.normal,q.target+(k===key&&week===2?3:0)].map(r=>({w:100,r,_name:n,rir:0}));
  }
  hist.push({id,sessionId,programId:'sbs',_unitLb:true,endTime:100000+week*100+day,sets});state.tmDeltasByWorkout[id]={cycle:1,assignedWeek:week};
 }
 const prior=hist[5], replay=(h=hist,s=state)=>w.sbsReplay(h,s);
 const q=(p=replay(),week=3)=>w.sbsPrescribe(key,week,p,name,{planned:true});
 assert.equal(replay().week,3);
 assert.equal(q().load,105,'proven performance advances one plate increment instead of staying flat');
 assert.equal(q().lift.tmLb,140*1.015,'existing TM math unchanged');
 assert.equal(q().normal,10);assert.equal(q().target,12);
 const change=(fn)=>{const copy=JSON.parse(JSON.stringify(hist));fn(copy[5].sets[key]);return copy;};
 assert.equal(q(replay(change(s=>s[3].r=13))).load,105,'exact target permits only the next wave intensity step');
 assert.equal(q(replay(change(s=>s[3].rir=1))).load,105,'no extra TM adjustment; higher wave still permits one equipment step');
 assert.equal(q(replay(change(s=>{s[2].w=105;s[3].w=105}))).load,105,'mixed successful weight session: progress from conservative repeated floor');
 assert.equal(q(replay(change(s=>{s[3].w=115;s[3].r=8}))).load,100,'heavier failed test does not erase the three lower working sets');
 const omitted=JSON.parse(JSON.stringify(hist));delete omitted[5].sets[key];
 assert.equal(q(replay(omitted)).load,100,'omitted prior week retains last demonstrated working weight without progression');
 const failedSame=change(s=>s[3].r=8);
 assert.equal(q(replay(failedSame)).load,95,'same-weight failure is allowed to reduce prescription');
 assert.equal(q(replay(),7).load,w.sbsWorkingWeight(replay().lifts[key].tmLb,w.sbsWaveFor(key,7).pct,5,45),'deload untouched');
 const before=JSON.stringify(hist);
 w.sbsSave(state);w.saveHistory(hist,{allowDrop:'test-fixture'});w.beginWorkout('sbs','sbs_s1');w.renderWorkout();
 const field=(i)=>w.document.getElementById('wi-'+key+'-'+i);
 assert.deepEqual(Array.from({length:4},(_,i)=>field(i).value),['105','105','105','105'],'real workout start uses the new recommendation');
 field(0).value='95';w.markDraft(key,0);w.renderWorkout();assert.equal(field(0).value,'95','manual active draft preserved');
 assert.equal(JSON.stringify(hist),before,'source not modified');assert.deepEqual(errors,[]);
 console.log('PASS verified working-load progression, safety gates, real set entry, and draft preservation.');
}finally{w.close();}
