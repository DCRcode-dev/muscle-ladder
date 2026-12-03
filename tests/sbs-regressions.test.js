const assert=require('node:assert/strict'),path=require('node:path');
const {boot}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{
  dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',
  dcrgym_repairs_frozen:true,dcrgym_schema_version:3
});
try{
  const s=w.sbsState(), prog=w.getProgramById('sbs');
  for(const k of Object.keys(w.eval('SBS_FOCUS')))if(w.sbsSlot(k).kind!=='other')s.perLift[k]={tmLb:200,cycleStartTmLb:200,baseMultiplier:1,baseFloor:0,roundingIncrementLb:5,adjustmentMultiplier:1};
  const key='sbs_s2_0', main='Bench Press', machine='Machine Chest Press';
  const sets=(name,weight=140,reps=14)=>[10,10,10,reps].map((r)=>({w:weight,r,_name:name,rir:0}));
  const workout=(id,at,name=main)=>({id,programId:'sbs',sessionId:'sbs_s2',startTime:at-1,endTime:at,sets:{[key]:sets(name)}});
  const ordered=workout('day2',200);
  w.sbsPrepareLog(s,ordered,[],{},false,{});
  assert.equal(s.tmDeltasByWorkout.day2.duplicate,false,'the first legitimate Day 2 counts even after going out of order');
  const p=w.sbsReplay([ordered],s);
  assert.equal(p.n,1);assert.equal(p.day,1);assert.equal(p.lifts[key].tmLb,202);
  const repeat=workout('repeat',300);
  w.sbsPrepareLog(s,repeat,[ordered],{},false,{});
  assert.equal(s.tmDeltasByWorkout.repeat.duplicate,true);
  assert.equal(w.sbsReplay([ordered,repeat],s).n,1);
  const pinned=workout('week-three',350);
  w.sbsPrepareLog(s,pinned,[],{},false,{}, {cycle:1,week:3});
  assert.equal(s.tmDeltasByWorkout[pinned.id].assignedWeek,3);
  const stale=workout('old-cycle',360);
  w.sbsPrepareLog(s,stale,[],{},false,{}, {cycle:0,week:1});
  assert.equal(s.tmDeltasByWorkout[stale.id].historyOnly,true);

  const past=workout('past',100);
  w.sbsPrepareLog(s,past,[ordered],{},true,{});
  assert.equal(s.tmDeltasByWorkout.past.historyOnly,true);
  assert.equal(w.sbsReplay([past,ordered],s).lifts[key].tmLb,202);
  // A legacy unassigned backdate cannot displace an explicitly assigned day.
  s.tmDeltasByWorkout.past={cycle:1,assignedWeek:null,duplicate:false,week:1,defaultNames:{[key]:main}};
  assert.equal(w.sbsReplay([past,ordered],s).historyForWeek[1][0].id,'day2');
  s.swaps[key]={name:machine,updatedAt:301};w.sbsSave(s); w.saveHistory([ordered]);
  const summary=w.sbsCompletionHTML('day2');assert(summary.includes('Bench Press'));assert(!summary.includes(machine));

  const local={cycleNumber:1,updatedAt:50,rest:{main:120},restUpdatedAt:10};
  const remote={cycleNumber:1,updatedAt:30,rest:{main:150},restUpdatedAt:20};
  assert.equal(w.sbsMerge(local,remote).rest.main,150);
  assert.equal(w.sbsMerge(remote,local).rest.main,150);
  assert.equal(w.sbsMerge({cycleNumber:1,updatedAt:10,rest:{main:120}},{cycleNumber:1,updatedAt:20,rest:{main:150}}).rest.main,150);
  delete s.swaps[key];s.tmDeltasByWorkout={skip:{skipped:true,cycle:1,sessionId:'sbs_s1',assignedWeek:1,at:50}};
  w.sbsSave(s);
  const rotation=w.sbsRotation(prog,[]);
  assert.equal(rotation.sbs.day,2);assert(!rotation.doneMap.sbs_s1);assert.equal(rotation.lastWorkout,undefined);
  assert(w.sbsWorkoutsView().includes('Skipped'));

  const old=workout('stack',500,machine);
  s.tmDeltasByWorkout.stack={cycle:1,assignedWeek:1,defaultNames:{[key]:main},equipment:{[key]:'Stack A'},duplicate:true};
  const wave=w.sbsWaveFor(key,1);
  assert(w.sbsBackupAdvice(key,machine,wave,'Stack A',[old],s).suggested>0);
  const broken=JSON.parse(JSON.stringify(old));broken.sets[key][0]._deleted=true;
  assert.equal(w.sbsBackupAdvice(key,machine,wave,'Stack A',[broken],s).suggested,null);
  assert.equal(w.sbsSavedEquipment(key,machine,s,[{...old,_deleted:true}]),machine);
  w.saveHistory([ordered,old]);w.sbsSave(s);
  w.beginWorkout('sbs','sbs_s2');
  w.eval("ST.workoutSubs['sbs_s2_0']='Machine Chest Press';ST.sbsEquipment['sbs_s2_0']='Stack A';ST.expandedCards.add('sbs_s2_0')");
  w.renderWorkout();
  const weight=()=>w.document.getElementById('wi-'+key+'-0').value;
  assert(Number(weight())>0);
  const r=w.document.getElementById('ri-'+key+'-0');r.value='9';w.markDraft(key,0);
  w.sbsIdentifyEquipment(key,'Stack B');assert.equal(weight(),'');
  assert.equal(w.document.getElementById('ri-'+key+'-0').value,'9');
  assert.equal(w.document.getElementById('wuwi-'+key).value,'','no machine history means no prefilled warmup');
  assert.equal(w.buildWorkoutPayload().sbsPlan.week,1);
  assert.equal(w.buildWorkoutPayload().sbsPlan.cycle,1);
  const accessory='sbs_s2_2', activity=w.sbsSlot(accessory).ex.substitutions[0];
  const capped=Number(w.sbsSlot(accessory).ex.reps.split('–').at(-1));
  const accessoryWorkout={...old,id:'stack-accessory',sets:{[accessory]:Array.from({length:3},()=>({w:70,r:capped,_name:activity}))}};
  const accessoryState=w.sbsState();accessoryState.tmDeltasByWorkout[accessoryWorkout.id]={week:1,equipment:{[accessory]:'Cable A'}};
  assert(w.sbsBackupAdvice(accessory,activity,null,'Cable A',[accessoryWorkout],accessoryState).suggested>70);
  assert.equal(w.sbsBackupAdvice(accessory,activity,null,'Cable B',[accessoryWorkout],accessoryState).suggested,null);

  assert.equal(errors.length,0,errors.join('\n'));
  console.log('PASS SBS progression, legacy/backdated records, skip labels, historical summaries, rest conflicts, deleted sets, and exact machine isolation.');
}finally{w.close();}
