const assert=require('node:assert/strict'), path=require('node:path');
const {boot}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{
  dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'}, dcrgym_default_prog:'sbs',
  dcrgym_repairs_frozen:true,dcrgym_schema_version:3
});
try {
  const program=w.getProgramById('sbs'), hack='sbs_s4_1', name=w.sbsName(hack);
  const overhead='sbs_s4_0', overheadName=w.sbsName(overhead);
  const d=w.document, empty=JSON.parse(JSON.stringify(w.sbsAutoInitialize(w.sbsState(),[],false)));
  for(const key of Object.keys(empty.perLift)){
    const equip=w.sbsEquipment(w.sbsName(key));
    empty.perLift[key]={tmLb:170,cycleStartTmLb:170,roundingIncrementLb:equip.increment,baseFloor:equip.floor,manual:[]};
  }
  const sets=(n,weights,reps,rir)=>weights.map((v,i)=>({w:v,r:reps[i],rir:i===3?rir:0,_name:n}));
  const history=[];
  for(let week=1;week<=3;week++){
    for(let day=1;day<=(week===3?3:5);day++){
      const sessionId='sbs_s'+day, id='fixture-'+week+'-'+day, work={
        id,sessionId,programId:'sbs',_unitLb:true,endTime:100000+week*100+day,sets:{}
      };
      for(let i=0;i<5;i++){
        const key=sessionId+'_'+i, n=w.sbsName(key), wave=w.sbsWaveFor(key,week);
        work.sets[key]=wave?sets(n,[130,130,130,130],[wave.normal,wave.normal,wave.normal,wave.target],0):sets(n,[55,55,55],[8,8,8],0);
      }
      if(day===4&&week===1)work.sets[hack]=sets(name,[150,150,150,150],[12,12,12,15],0);
      if(day===4&&week===2)work.sets[hack]=sets(name,[160,160,160,160],[12,12,12,14],1);
      if(day===4&&week===2)work.sets[overhead]=sets(overheadName,[155,145,145,145],[9,9,9,11],0);
      history.push(work); empty.tmDeltasByWorkout[id]={cycle:1,assignedWeek:week};
    }
  }
  const src=JSON.stringify(history), onlyW1=history.slice(0,5), throughW2=history.slice(0,10), w2hack=throughW2[8];
  w.sbsSave(empty);w.saveHistory(history,{allowDrop:'test-fixture'});
  const one=w.sbsReplay(onlyW1,empty), two=w.sbsReplay(throughW2,empty), current=w.sbsReplay(history,empty);
  for(const [p,week,expected,normal,target] of [[one,2,150,11,13],[two,3,165,10,12]]){
    const q=w.sbsPrescribe(hack,week,p,name);
    assert.deepEqual([q.load,q.normal,q.target,q.heldFromLastWeek],[expected,normal,target,true]);
    assert.equal(q.lift.tmLb,170,'prescription floor does not change the cycle TM');
    assert.equal(w.sbsPrescribe(hack,week,p,name,{planned:true}).load,expected,'planned card and workout agree');
  }
  assert.deepEqual(Object.keys(two.computed[w2hack.id].perSlot),['sbs_s4_0'],'one rep in reserve must not cause a Hack Squat TM adjustment');
  const formula=(key,week,p)=>{const eq=w.sbsEquipment(w.sbsName(key)),wave=w.sbsWaveFor(key,week);return w.sbsWorkingWeight(p.lifts[key].tmLb,wave.pct,eq.increment,eq.floor);};
  for(const session of program.sessions) for(let i=0;i<5;i++){
    const key=session.id+'_'+i, q=w.sbsPrescribe(key,3,two,w.sbsName(key));
    if(key===hack)continue;
    if(key===overhead){
      assert.equal(q.load,147.5,'normal progression builds on repeatable working weight, not Set 1');
      assert.equal(w.sbsPrescribe(key,3,current,overheadName,{planned:true}).load,147.5,'planned view agrees');
      continue;
    }
    if(i<2)assert.equal(q.load,Math.max(formula(key,3,current),135),key+' checks the prior four working sets');
    else assert.equal(q.load,55,key+' accessory unaffected');
  }
  // No Week 1 training max: three complete matched repeats can fill the
  // active field without manufacturing a TM or relying on the lighter opener.
  const dead='sbs_s5_1', dn=w.sbsName(dead);
  const noBase=JSON.parse(JSON.stringify(empty));
  delete noBase.perLift[dead];
  const ramp=JSON.parse(JSON.stringify(throughW2));
  delete ramp[4].sets[dead]; // no matching deadlift in Week 1
  ramp[9].sets[dead]=sets(dn,[100,155,155,155],[11,11,11,13],0);
  const rampReplay=w.sbsReplay(ramp,noBase);
  assert.equal(w.sbsPrescribe(dead,3,rampReplay,dn).load,160);
  assert.equal(rampReplay.lifts[dead],undefined,'no fabricated training max');
  assert.equal(w.sbsPrescribe(dead,2,rampReplay,dn).load,null,'Week 2 calibration unchanged');
  ramp[9].sets[dead][3].r=10;
  assert.equal(w.sbsPrescribe(dead,3,w.sbsReplay(ramp,noBase),dn).load,null,'insufficient prior final-set evidence');
  function modifiedHistory(fn){
    const copied=JSON.parse(JSON.stringify(throughW2));
    fn(copied[8]);
    return copied;
  }
  function expectNoHold(edited,why,state=empty){
    const p=w.sbsReplay(edited,state);
    assert.equal(w.sbsPrescribe(hack,3,p,name).load,formula(hack,3,p),why);
    assert.equal(w.sbsPrescribe(hack,3,p,name).heldFromLastWeek,undefined,why);
  }
  // A top set may coexist with three repeats; it must not become the recommendation.
  {
    const p=w.sbsReplay(modifiedHistory(entry=>entry.sets[hack][0].w=240),empty);
    assert.equal(w.sbsPrescribe(hack,3,p,name).load,165);
    const trial=w.sbsReplay(modifiedHistory(entry=>{entry.sets[hack][0].w=240;entry.sets[hack][0].r=5}),empty);
    assert.equal(w.sbsPrescribe(hack,3,trial,name).load,165,'first calibration attempt does not erase three successful repeats');
  }
  expectNoHold(modifiedHistory(entry=>entry.sets[hack]=sets(name,[170,180,190,200],[12,12,12,13],1)),'no stable repeated weight');
  expectNoHold(modifiedHistory(entry=>entry.sets[hack][3].r=12),'prior final-set target missed');
  expectNoHold(modifiedHistory(entry=>entry.sets[hack][1].r=10),'prior normal-set target missed');
  expectNoHold(modifiedHistory(entry=>entry.sets[hack][1]=null),'missing set');
  expectNoHold(modifiedHistory(entry=>entry.sets[hack][2]._suspect=true),'suspect set');
  expectNoHold(modifiedHistory(entry=>entry.sets[hack][0]._name='Leg Press'),'changed exercise');
  expectNoHold(modifiedHistory(entry=>delete entry._unitLb),'unknown unit');
  expectNoHold(modifiedHistory(entry=>entry.partial=true),'partial workout');
  expectNoHold(modifiedHistory(entry=>entry._deleted=true),'deleted workout');
  expectNoHold(throughW2,'different station', {...empty,tmDeltasByWorkout:{...empty.tmDeltasByWorkout,[w2hack.id]:{cycle:1,assignedWeek:2,equipment:{[hack]:'Another station'}}}});
  expectNoHold(throughW2,'intentional training max change takes precedence', {...empty,perLift:{...empty.perLift,[hack]:{...empty.perLift[hack],manual:[{at:999999,tm:160,mult:1,floor:0}]}}});
  assert.equal(w.sbsPrescribe(hack,7,two,name).load,formula(hack,7,two),'deload stays exactly on formula');
  assert.equal(w.sbsPrescribe(hack,4,{...two,historyForWeek:{3:[{...w2hack}]},computed:{...two.computed,[w2hack.id]:{...two.computed[w2hack.id],week:3}}},name).load,155,'lighter wave scales a proven load down rather than discarding its evidence');

  assert.equal(current.week,3);assert.equal(current.day,4);
  w.beginWorkout('sbs','sbs_s4');w.renderWorkout();
  const field=(name,key,i)=>d.getElementById(name+'-'+key+'-'+i);
  const values=(name,key,n)=>Array.from({length:n},(_,i)=>field(name,key,i).value);
  const assertPrefill=()=>{
    assert.deepEqual(values('wi',hack,4),['165','165','165','165']);
    assert.deepEqual(values('ri',hack,4),['10','10','10','']);
    assert.equal(field('ri',hack,3).placeholder,'12');
    assert.match(d.querySelector('#excard-'+hack).textContent,/Set 4 target · 12 reps/);
    assert.match(d.querySelector('#excard-'+hack).textContent,/Based on your last proven working sets and the current wave/);
  };
  assertPrefill();
  assert.deepEqual(values('wi',overhead,4),['147.5','147.5','147.5','147.5'],'start-workout weights use the proven repeated load on a non-Hack lift');
  assert.deepEqual(values('ri',overhead,4),['8','8','8','']);
  assert.equal(field('ri',overhead,3).placeholder,'10');
  for(const [i,ex] of program.sessions[3].exercises.entries()){
    if(i===1)continue;
    const key='sbs_s4_'+i, q=w.sbsPrescribe(key,3,current,w.sbsName(key));
    const count=w.effSetCount(key,ex);
    assert.equal(count,i===0?4:3,key+' set count');
    assert.deepEqual(values('wi',key,count),Array(count).fill(String(q.load)),'active slot weights '+key);
    if(i===0)assert.deepEqual(values('ri',key,4),['8','8','8',''],'active main-lift reps unchanged');
  }
  w.renderWorkout();assertPrefill();
  field('wi',hack,0).value='145';w.markDraft(hack,0);w.renderWorkout();
  assert.equal(field('wi',hack,0).value,'145','manual draft remains authoritative');
  assert.equal(field('wi',hack,1).value,'165');
  assert.equal(JSON.stringify(history),src,'fixture source unchanged');
  assert.deepEqual(errors,[]);
  console.log('PASS Hack Squat holds, capacity vs TM, equipment/safety boundaries, all 25 program slots, actual active editor inputs and draft rerender.');
} finally{w.close();}
