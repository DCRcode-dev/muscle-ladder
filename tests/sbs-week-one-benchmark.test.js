const assert=require('node:assert/strict'),path=require('node:path');
const {boot}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',dcrgym_repairs_frozen:true,dcrgym_schema_version:3});
try {
  const prog=w.getProgramById('sbs'), keys=prog.sessions.flatMap(s=>s.exercises.slice(0,2).map((_,i)=>s.id+'_'+i));
  const raw=(name,loads,reps)=>loads.map((weight,i)=>({w:weight,r:reps[i],_name:name}));
  const baseline={...w.sbsAutoInitialize(w.sbsState(),[],false),cycleNumber:2};
  const old={}, current={}, later={};
  for(let day=1;day<=5;day++){
    const id='sbs_s'+day, sets={}, oldSets={};
    for(let i=0;i<5;i++){
      const key=id+'_'+i,name=w.sbsName(key),wave=w.sbsWaveFor(key,1);
      const reps=wave?[wave.normal,wave.normal,wave.normal,wave.target]:[8,8,8];
      const load=day*10+30+i*5;
      sets[key]=raw(name,[load-5,load,load-5,load+100].slice(0,reps.length),reps);
      sets[key+'_wu']=raw(name,[500],[8]);
      oldSets[key]=raw(name,Array(reps.length).fill(300),reps);
    }
    const first={id:'w1-'+day,programId:'sbs',sessionId:id,_unitLb:true,endTime:day*10,sets};
    const before={...first,id:'old-'+day,endTime:day,sets:oldSets};
    const after={...first,id:'w2-'+day,endTime:100+day,sets:oldSets};
    baseline.tmDeltasByWorkout[first.id]={cycle:2,assignedWeek:1};
    baseline.tmDeltasByWorkout[before.id]={cycle:1,assignedWeek:1};
    baseline.tmDeltasByWorkout[after.id]={cycle:2,assignedWeek:2};
    current[id]=first;old[id]=before;later[id]=after;
  }
  for(const k of keys)baseline.perLift[k]={...baseline.perLift[k],autoCalibrate:false,tmLb:500,cycleStartTmLb:500,autoSource:{method:'epley-lb-v2'}};
  const ohp='sbs_s4_0',name=w.sbsName(ohp),day4=current.sbs_s4;
  day4.sets[ohp]=raw(name,[70,50,50,50],[10,10,10,12]);
  const before=JSON.stringify({baseline,current,old,later});
  const full=[{...old.sbs_s4,id:'non-sbs',programId:'p14'},...Object.values(old),...Object.values(current)];
  const replay=w.sbsReplay(full,baseline);
  assert.equal(replay.week,2);
  for(const k of keys) {
    const day=k.slice(0,-2),sets=current[day].sets[k],wave=w.sbsWaveFor(k,2);
    const best=k===ohp?sets[0]:sets[1],tm=.9*best.w*(1+best.r/30),e=w.sbsEquipment(w.sbsName(k));
    assert.equal(replay.lifts[k].derivedAutoSource.wLb,best.w,'best normal Week 1 set '+k);
    assert(Math.abs(replay.lifts[k].tmLb-tm)<1e-8,k);
    const formula=w.sbsWorkingWeight(tm,wave.pct,e.increment,e.floor);
    const expected=k==='sbs_s4_1'?Math.max(formula,Math.min(...sets.map(s=>s.w))):formula;
    assert.equal(w.sbsPrescribe(k,2,replay,w.sbsName(k)).load,expected,k);
  }
  assert.equal(w.sbsPrescribe(ohp,2,replay,name).load,60);
  for(const s of prog.sessions)for(let i=2;i<5;i++){
    const k=s.id+'_'+i;
    assert.equal(w.sbsPrescribe(k,2,replay,w.sbsName(k)).load,current[s.id].sets[k].at(-1).w);
  }
  const missing=w.sbsReplay([...Object.values(old),...Object.values(later)],baseline);
  for(const k of keys)assert.equal(w.sbsPrescribe(k,2,missing,w.sbsName(k)).load,null,k);
  for(const d of prog.sessions)for(let i=2;i<5;i++){
    const k=d.id+'_'+i;assert.equal(w.sbsPrescribe(k,2,missing,w.sbsName(k)).load,null,k);
  }
  const extra=JSON.parse(JSON.stringify(day4));extra.id='removed';extra.sets[ohp].forEach(x=>x._removed=true);
  const unknown={...day4,id:'unknown',_unitLb:null}, skipped={...day4,id:'skipped'};
  const state=JSON.parse(JSON.stringify(baseline));
  for(const item of [extra,unknown,skipped])state.tmDeltasByWorkout[item.id]={cycle:2,assignedWeek:1};state.tmDeltasByWorkout.skipped.historyOnly=true;
  for(const item of [extra,unknown,skipped])assert.equal(w.sbsReplay([item],state).lifts[ohp].tmLb,null);
  state.perLift[ohp].manual=[{at:999,tm:114,mult:1,floor:45,name}];
  assert.equal(w.sbsPrescribe(ohp,2,w.sbsReplay(full,state),name).load,82.5);
  for(const d of prog.sessions)for(const i of [0,1,2]){
    const k=d.id+'_'+i,alt=w.sbsSlot(k).ex.substitutions[0], wave=w.sbsWaveFor(k,2), n=i===2?3:4,
      sets=raw(alt,Array(n).fill(65),Array(n).fill(i===2?8:12)), s=JSON.parse(JSON.stringify(baseline));
    const orig=current[d.id], now={...orig,id:'sub1',sets:{[k]:sets}}, previous={...now,id:'sub-old'}, w2={...now,id:'sub2'};
    for(const [id,cycle,week] of [['sub1',2,1],['sub-old',1,1],['sub2',2,2]])s.tmDeltasByWorkout[id]={cycle,assignedWeek:week,equipment:{[k]:'Bench A'}};
    assert.equal(w.sbsBackupAdvice(k,alt,wave,'Bench A',[previous,w2],s).suggested,null,k);
    assert(w.sbsBackupAdvice(k,alt,wave,'Bench A',[previous,now],s).suggested>0,k);
    assert.equal(w.sbsBackupAdvice(k,alt,wave,'Bench B',[now],s).suggested,null,k);
  }
  for(const [reps,expected] of [[[8,8,8],70],[[12,12,12],75]]) {
    const k='sbs_s5_2', primary=w.sbsName(k), alternate='Single-Arm Dumbbell Row';
    const perf={name:primary,weightLb:71,repsPerSet:reps,samePositive:true};
    assert.equal(w.sbsPrescribe(k,2,{nonTm:{[k]:perf}},primary).load,expected);
    assert.equal(perf.weightLb,71,'stored performance must remain unrounded');
    const w1={id:'db-backup',programId:'sbs',sessionId:'sbs_s5',_unitLb:true,endTime:500,sets:{[k]:raw(alternate,[71,71,71],reps)}};
    const state={...baseline,backupIncrements:{'dumbbells a':2.5},tmDeltasByWorkout:{'db-backup':{cycle:2,assignedWeek:1,equipment:{[k]:'Dumbbells A'}}}};
    const advice=w.sbsBackupAdvice(k,alternate,null,'Dumbbells A',[w1],state);
    assert.equal(advice.suggested,expected);
    assert.equal(advice.last.weight,71,'shown historical set must remain unrounded');
  }
  // Once a substitute is benchmarked, a newer mixed-load session must
  // use its last verified load, not a stale increase from Week 1.
  {
    const k='sbs_s3_2', alternate=w.sbsSlot(k).ex.substitutions[0];
    const make=(id,endTime,loads,reps)=>({id,endTime,programId:'sbs',sessionId:'sbs_s3',_unitLb:true,sets:{[k]:raw(alternate,loads,reps)}});
    const first=make('backup-w1',100,[80,80,80],[12,12,12]);
    const mixed=make('backup-w2',200,[75,70,70],[12,12,12]);
    const complete=make('backup-w3',300,[75,75,75],[12,12,12]);
    const noWrongMachine=make('backup-other',400,[150,150,150],[12,12,12]);
    const state={...baseline,tmDeltasByWorkout:Object.fromEntries([
      [first,1,'Station A'],[mixed,2,'Station A'],[complete,3,'Station A'],[noWrongMachine,4,'Station B']
    ].map(([x,assignedWeek,station])=>[x.id,{cycle:2,assignedWeek,equipment:{[k]:station}}]))};
    const advise=(...hist)=>w.sbsBackupAdvice(k,alternate,null,'Station A',hist,state);
    const step=w.sbsEquipment(alternate).increment;
    assert.equal(advise(first).suggested,80+step);
    assert.equal(advise(mixed).suggested,null,'no current-cycle Week 1 baseline');
    const mixedAdvice=advise(first,mixed,noWrongMachine);
    assert.equal(mixedAdvice.suggested,70,'no stale increase from a mixed-load workout');
    assert.equal(mixedAdvice.comparable.at,mixed.endTime,'explanation uses the same workout as the recommendation');
    assert.equal(advise(first,mixed,complete,noWrongMachine).suggested,75+step);
    assert.equal(advise(first,mixed,{...complete,sets:{[k]:raw(alternate,[75,70,0],[12,12,12])}}).suggested,70);
  }
  const accessory='sbs_s3_2', cable=w.sbsName(accessory), pull='sbs_s4_2';
  for(const [loads,expected,up] of [
    [[120,120,120],125,true],[[120,120,120,200],125,true],[[120,115,120],120,false],[[0,42.5,47.5],47.5,false],[[120,120,0],120,false],
    [[0,0,0],null,undefined], [[120,0,0],120,false]
  ]) {
    const wk1={...current.sbs_s3,sets:{...current.sbs_s3.sets,[accessory]:raw(cable,loads,loads.map(()=>12))}};
    const q=w.sbsPrescribe(accessory,2,w.sbsReplay([wk1],baseline),cable);
    assert.equal(q.load,expected,loads.join('/'));assert.equal(q.up,up,loads.join('/'));
  }
  const bw=w.sbsName(pull);
  const bwW1={...current.sbs_s4,sets:{...current.sbs_s4.sets,[pull]:raw(bw,[0,0,0],[12,12,12])}};
  assert.equal(w.sbsPrescribe(pull,2,w.sbsReplay([bwW1],baseline),bw).load,0,'known bodyweight stays bodyweight');
  assert.equal(JSON.stringify({baseline,current,old,later}),before);
  const d=w.document;
  w.sbsSave(baseline);w.saveHistory(full);w.beginWorkout('sbs','sbs_s4');w.renderWorkout();
  assert.equal(d.getElementById('wi-'+ohp+'-0').value,'60','Week 2 active workout prefill');
  w.eval('LS.set("dcrgym_history",'+JSON.stringify([...Object.values(old),...Object.values(later)])+')');w.renderWorkout();
  assert.equal(d.getElementById('wi-'+ohp+'-0').value,'','older cycle cannot prefill active workout');
  assert.equal(d.getElementById('wi-sbs_s4_2-0').value,'','no old accessory prefill');
  const input=d.getElementById('wi-'+ohp+'-0');input.value='57';w.markDraft(ohp,0);w.renderWorkout();
  assert.equal(d.getElementById('wi-'+ohp+'-0').value,'57','manual draft is preserved');
  w.eval('ST.workoutAdditions.push({id:0,name:"Overhead Barbell Press",sets:3,reps:"10"})');
  w.renderWorkout();
  assert.equal(d.getElementById('wi-add_0-0').value,'','SBS custom add-ons do not prefill old weights');
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('Current-cycle Week 1 benchmark, all SBS lift and backup slots, in-workout prefills, manual overrides and draft safety: PASS');
}finally{w.close();}
