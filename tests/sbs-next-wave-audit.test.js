const assert=require('node:assert/strict'),path=require('node:path');
const {boot}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',dcrgym_repairs_frozen:true,dcrgym_schema_version:3});
try {
 const prog=w.getProgramById('sbs'),state=w.sbsAutoInitialize(w.sbsState(),[],false),hist=[];
 const key='sbs_s1_0',acc='sbs_s1_3',name=w.sbsName(key),an=w.sbsName(acc);
 state.perLift[key]={tmLb:190,cycleStartTmLb:190,roundingIncrementLb:5,baseFloor:45,manual:[]};
 // All programmed reps are successful at a demonstrated load above the
 // low formula, and the isolation lift hits its cap before a deload.
 for(let week=1;week<=7;week++)for(let day=1;day<=5;day++){
  const id=`W${week}D${day}`,sessionId=`sbs_s${day}`,sets={};
  const k=sessionId+'_0',q=w.sbsWaveFor(k,week);
  sets[k]=[q.normal,q.normal,q.normal,q.target??q.normal].map(r=>({w:k===key?(week===7?120:180):100,r,_name:w.sbsName(k),rir:0}));
  if(day===1)sets[acc]=Array.from({length:3},()=>({w:week===7?10:20,r:week===7?10:15,_name:an,rir:0}));
  hist.push({id,sessionId,programId:'sbs',_unitLb:true,endTime:100000+week*100+day,sets});state.tmDeltasByWorkout[id]={cycle:1,assignedWeek:week};
 }
 const p=(n)=>w.sbsReplay(hist.slice(0,n*5),state);
 const q=(n,wk,k)=>w.sbsPrescribe(k,wk,p(n),w.sbsName(k),{planned:true});
 const regular=q(3,4,key);console.log('Week 4 working load after prior 180:',regular.load);
 console.log('Week 7 accessory recommendation, prior 20:',q(6,7,acc).load);
 console.log('Week 8 main recommendation after deload:',q(7,8,key).load);
 console.log('Week 8 accessory recommendation after easy 10 lb:',q(7,8,acc).load);
 assert(regular.load>=175,'lower-intensity normal wave should be proportional, not an arbitrary reset to stale TM');
 assert.equal(q(6,7,acc).load,20,'do not add weight on the deload week');
 assert(q(7,8,key).load>=170,'after the deload use last normal session scaled to new wave');
 assert.equal(q(7,8,acc).load,22.5,'deload sets do not erase prior earned normal-week progression');
 const missing=JSON.parse(JSON.stringify(hist.slice(0,15)));missing[10].sets[key][3].r=7;
 const failed=w.sbsReplay(missing,state), down=w.sbsPrescribe(key,4,failed,name,{planned:true});
 assert.equal(down.load,w.sbsWorkingWeight(failed.lifts[key].tmLb,w.sbsWaveFor(key,4).pct,5,45),'a same-load miss permits the lower formula');
 const anchored=JSON.parse(JSON.stringify(state));anchored.perLift[key].manual=[{at:999999,tm:150,mult:1,floor:45}];
 const changed=w.sbsReplay(hist.slice(0,15),anchored);assert.equal(w.sbsPrescribe(key,4,changed,name,{planned:true}).load,w.sbsWorkingWeight(150,w.sbsWaveFor(key,4).pct,5,45),'manual anchor after source wins over scaled working-load guidance');
 w.sbsSave(state);w.saveHistory(hist.slice(0,30),{allowDrop:'test-fixture'});w.beginWorkout('sbs','sbs_s1');w.renderWorkout();
 assert.equal(w.document.getElementById('wi-'+acc+'-0').value,'20');assert.equal(w.document.getElementById('ri-'+acc+'-0').value,'10');
 assert.match(w.document.querySelector('#excard-'+acc).textContent,/Deload: easy sets, no progression target/);

 assert.deepEqual(errors,[]);
 console.log('PASS lower intensity, deload, post-deload progression and unchanged source');
}finally{w.close();}
