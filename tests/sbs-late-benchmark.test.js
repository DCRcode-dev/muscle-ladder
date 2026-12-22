const assert=require('node:assert/strict'),path=require('node:path');
const {boot}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',dcrgym_repairs_frozen:true,dcrgym_schema_version:3});
try {
 const state=w.sbsAutoInitialize(w.sbsState(),[],false),key='sbs_s2_0',acc='sbs_s2_2',name=w.sbsName(key),an=w.sbsName(acc),alt=w.sbsSlot(key).ex.substitutions[0];const hist=[];
 for(let week=1;week<=2;week++)for(let day=1;day<=5;day++){
  const sessionId='sbs_s'+day,id=`synthetic-late-${week}-${day}`,k=sessionId+'_1',q=w.sbsWaveFor(k,week),sets={};
  sets[k]=[q.normal,q.normal,q.normal,q.target].map(r=>({w:100,r,_name:w.sbsName(k)}));
  if(day===2){
   sets[key]=(week===1?[10,10,10,12]:[9,9,9,8]).map(r=>({w:120,r,_name:week===1?alt:name,rir:0}));
   if(week===2)sets[acc]=[65,60,60].map(wt=>({w:wt,r:10,_name:an}));
  }
  hist.push({id,sessionId,programId:'sbs',_unitLb:true,endTime:100000+week*100+day,sets});state.tmDeltasByWorkout[id]={cycle:1,assignedWeek:week};
 }
 w.sbsSave(state);w.saveHistory(hist);const p=w.sbsReplay(hist,state);assert.equal(p.week,3);
 assert.equal(p.lifts[key].tmLb,null,'no invented TM after a missed Week 1 benchmark');
 assert.equal(w.sbsPrescribe(key,3,p,name,{planned:true}).load,115,'completed matching later workout permits conservative estimate');
 assert.equal(w.sbsPrescribe(key,2,p,name,{planned:true}).load,null,'cannot use later workout to fill earlier week');
 assert.equal(w.sbsPrescribe(acc,3,p,an).load,60,'later complete accessory uses last demonstrated load');
 assert.equal(w.sbsPrescribe(acc,2,p,an).load,null,'later accessory cannot fill earlier week');
 const incomplete=JSON.parse(JSON.stringify(hist));incomplete[6].sets[key][2]=null;
 assert.equal(w.sbsPrescribe(key,3,w.sbsReplay(incomplete,state),name).load,null,'incomplete late benchmark is not guessed');
 w.beginWorkout('sbs','sbs_s2');w.renderWorkout();assert.equal(w.document.getElementById('wi-'+key+'-0').value,'115');assert.equal(w.document.getElementById('wi-'+acc+'-0').value,'60');assert.match(w.document.querySelector('#excard-'+key).textContent,/No training max assigned/);assert.deepEqual(errors,[]);
 console.log('PASS late matching benchmark, no future leakage, no fake TM, real workout fields.');
}finally{w.close();}
