const assert=require('node:assert/strict');
const path=require('node:path'), crypto=require('node:crypto');
const {boot}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{
  dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'p14',dcrgym_repairs_frozen:true,dcrgym_schema_version:3
});
try {
  const get=(name)=>w.eval(name);
  const prog=w.getProgramById('sbs'), key='sbs_s2_0';
  assert.deepEqual(Array.from(prog.sessions,s=>s.name),['Quads & Horizontal Push','Horizontal Push & Quads','Hinge & Vertical Push','Vertical Push & Quads','Horizontal Push & Hinge']);
  assert.equal(w.getProgramsByDays(5).length,3);
  const library=get('EXERCISE_LIBRARY');
  for(const [i,s] of prog.sessions.entries()){
    assert.equal(s.exercises.length,5);
    for(const e of s.exercises){
      assert.equal(e.substitutions.length,2);
      for(const n of [e.name,...e.substitutions]) {
        assert(library.some(x=>x.name===n),n+' missing from exercise library');
        assert(!/block pull|hanging leg raise/i.test(n));
      }
    }
    assert.equal(s.exercises[4].name,['Cable Crunch','Dragon Flag','Seated Calf Raise','Cable Crunch','Dragon Flag'][i]);
  }
  const oldPrograms=JSON.parse(JSON.stringify(w.eval('PROGRAMS').slice(0,-1)));
  // Restore only expressly approved prescription edits on this test copy,
  // so the original hash continues protecting every unrelated field.
  const oldCrunches=oldPrograms.flatMap(p=>p.sessions.flatMap(s=>s.exercises.filter(e=>e.id==='cable_crunch')));
  assert.equal(oldCrunches.length,20);
  for(const e of oldCrunches){assert.equal(e.reps,'12–15'); e.reps='10';}
  const oldExercises=oldPrograms.flatMap(p=>p.sessions.flatMap(s=>s.exercises));
  const formerMachines=oldExercises.filter(e=>e.id==='chest_supported_t_bar_row');
  assert.equal(formerMachines.length,2);
  for(const e of formerMachines){assert.equal(e.name,'Seated Cable Row'); e.name='Chest-Supported T-Bar Row';}
  const replacedBackups=oldExercises.filter(e=>JSON.stringify(e.substitutions)===JSON.stringify(['Seated Cable Row','Barbell Row']));
  assert.equal(replacedBackups.length,6);
  for(const e of replacedBackups)e.substitutions[0]='Chest-Supported T-Bar Row';
  const digest=crypto.createHash('sha256').update(JSON.stringify(oldPrograms)).digest('hex');
  assert.equal(digest,'ffe3804f8a7a8c88ec1afac0793b11837a4b7276ca872b03bbad246753fec4fc','previous program definitions must remain unchanged');
  const adj=(tm,actual,week,mult=1)=>{const v=w.sbsWaveFor(key,week);return w.sbsAdjust(tm,actual,v.target,v.isDeload,mult);};
  const load=(tm,week)=>w.sbsWorkingWeight(tm,w.sbsWaveFor(key,week).pct,5,45);
  for(const [name,tm,actual,week,newTm,nextWeek,nextLoad] of [
    ['T1 Beat',250,14,1,252.5,2,185],['T2 Meet',250,12,1,250,2,180],['T3 Miss',250,10,1,237.5,2,170],
    ['T4 Deload',260,19,7,260,8,190],['T5 Block transition',260,18,7,260,8,190],
    ['Miss by one',250,11,1,245,2,180],['Beat by five or more',250,17,1,257.5,2,185]
  ]){
    const result=adj(tm,actual,week), nextTm=result?.tmAfter??tm, next=load(nextTm,nextWeek);
    assert.equal(nextTm,newTm,name);assert.equal(next,nextLoad,name);
    if(week===7){assert.equal(result,null);assert.equal(load(tm,7),155);assert.equal(w.sbsWaveFor(key,8).normal,9);assert.equal(w.sbsWaveFor(key,8).target,11);}
    console.log('PASS '+name+': TM '+nextTm.toFixed(2)+' lb; next load '+next+' lb'+(week===7?'; deload load 155 lb':''));
  }
  assert.equal(adj(250,14,1,2).tmAfter,255);
  assert.equal(w.sbsRound(182.5,5),185);
  assert.equal(w.sbsAdjust(45,8,12,false,1,45).tmAfter,45);
  assert.equal(w.sbsWorkingWeight(45,.6,5,45),45);
  const p14={id:'old',programId:'p14',endTime:9,sessionId:'p14_s1',_unitLb:true,sets:{p14_s1_0:[{w:235,r:2,_name:'Bench Press'},{w:220,r:8,_name:'Bench Press'}]}};
  assert.equal(w.sbsSeed('Barbell Bench Press',[p14]).wLb,220);
  assert.equal(w.sbsSeed('Cable Pull-Through',[p14]),null);
  const sk=w.sbsState(), lk=Object.keys(get('SBS_FOCUS')).filter(x=>w.sbsSlot(x).kind!=='other');
  for(const k of lk)sk.perLift[k]={tmLb:250,cycleStartTmLb:250,roundingIncrementLb:5,adjustmentMultiplier:1,updatedAt:1};
  w.sbsSave(sk);
  const h=get('getHistory')();
  w.launchConfetti=()=>{};
  w.selectProgramFromBrowser('sbs');
  assert(w.document.querySelector('#screen-workouts-browser').textContent.includes('Day 1'));
  assert(!w.document.querySelector('#screen-home .sbs-panel'));
  w.beginWorkout('sbs','sbs_s1');
  assert.equal(w.document.getElementById('wi-sbs_s1_0-0').value,'175');
  assert.equal(w.document.getElementById('ri-sbs_s1_0-0').value,'10');
  assert.equal(w.document.getElementById('ri-sbs_s1_0-3').value,'');
  assert(!w.document.querySelector('#excard-sbs_s1_0').textContent.includes('Moderate'));
  w.document.getElementById('ri-sbs_s1_0-3').value='14';
  w.logSet('sbs_s1_0',3,0,true);
  assert(w.document.getElementById('sbs-feedback-sbs_s1_0').textContent.includes('Incomplete set log'));
  for(let i=0;i<3;i++){
    w.document.getElementById('ri-sbs_s1_0-'+i).value='10';
    w.logSet('sbs_s1_0',i,0,true);
  }
  w.sbsRefreshFeedback('sbs_s1_0');
  assert(w.document.getElementById('sbs-feedback-sbs_s1_0').textContent.includes('252.50'));
  assert.equal(w.sbsState().perLift.sbs_s1_0.tmLb,250,'before save the preview may not mutate TM');
  w.commitWorkout();
  const saved=get('getHistory')().find(x=>x.programId==='sbs');
  assert(saved);
  assert.equal(w.sbsState().perLift.sbs_s1_0.tmLb,252.5);
  assert.equal(w.sbsState().tmDeltasByWorkout[saved.id].perSlot.sbs_s1_0.tmAfter,252.5);
  assert.equal(w.sbsReplay().day,2);
  assert.equal(JSON.stringify(get('getHistory')().filter(x=>x.programId!=='sbs')),JSON.stringify(h));
  w.softDeleteWorkout(saved.id);
  assert.equal(w.sbsState().perLift.sbs_s1_0.tmLb,250);
  assert.equal(w.sbsReplay().day,1);
  w.restoreDeletedWorkout(saved.id);
  assert.equal(w.sbsState().perLift.sbs_s1_0.tmLb,252.5);
  assert.equal(w.sbsReplay().day,2);
  assert(w.buildCloudExtras().sbs);
  const merged=w.sbsMerge({...sk,tmDeltasByWorkout:{a:{updatedAt:1}}},{...sk,updatedAt:0,perLift:{[key]:{updatedAt:2,tmLb:255}},tmDeltasByWorkout:{b:{updatedAt:2}}});
  assert.deepEqual(Object.keys(merged.tmDeltasByWorkout).sort(),['a','b']);
  assert.equal(merged.perLift[key].tmLb,255);
  const string=JSON.stringify(w.sbsState());w.applyCloudExtras({extras:{}});
  assert.equal(JSON.stringify(w.sbsState()),string);
  // The backup result uses only the exact-equipment history and never changes the barbell TM.
  const bk='Machine Chest Press', bkey='sbs_s2_0';
  const day2=w.sbsWaveFor(bkey,5);
  assert.equal(w.sbsRepMatchedLoad(140,14,10,5),155);
  assert.equal(w.sbsRepMatchedLoad(140,14,10,10),150);
  const sets=[10,10,10,14].map(r=>({w:140,r,_name:bk}));
  const machine={id:'bk',programId:'sbs',sessionId:'sbs_s2',_unitLb:true,endTime:120,sets:{[bkey]:sets}};
  const incomplete={...machine,id:'later',endTime:150,sets:{[bkey]:[{w:125,r:8,_name:bk}]}};
  const ws=w.sbsState();ws.tmDeltasByWorkout.bk={week:1,cycle:1,defaultNames:{[bkey]:'Bench Press'},equipment:{[bkey]:'Stack A'}};
  ws.tmDeltasByWorkout.later={week:1,cycle:1,defaultNames:{[bkey]:'Bench Press'},equipment:{[bkey]:'Stack A'},duplicate:true};
  const suggestion=w.sbsBackupAdvice(bkey,bk,day2,'Stack A',[machine,incomplete],ws);
  assert.equal(suggestion.last.weight,140,'the duplicate does not contribute recommendation context');
  assert.equal(suggestion.comparable.weight,140);
  assert.equal(suggestion.suggested,155);
  assert.equal(w.sbsBackupAdvice(bkey,bk,day2,'Stack B',[machine],ws).suggested,null);
  assert.equal(w.sbsReplay([machine],ws).lifts[bkey].tmLb,250);
  ws.tmDeltasByWorkout.bk.notFailure={[bkey]:true};
  assert.equal(w.sbsBackupAdvice(bkey,bk,day2,'Stack A',[machine],ws).suggested,null);
  console.log('PASS same-equipment backup estimate, different machine, incomplete last log, and no crossover to main-lift progression');
  const full=w.sbsState(), timeline=[];
  full.tmDeltasByWorkout={};
  for(let week=1;week<=21;week++)for(let day=1;day<=5;day++){
    const id='sim-'+week+'-'+day, sess='sbs_s'+day, k=sess+'_0', wave=w.sbsWaveFor(k,week);
    const log=[wave.normal,wave.normal,wave.normal,wave.target??wave.normal].map(r=>({r,w:150,_name:w.sbsName(k,full)}));
    timeline.push({id,programId:'sbs',sessionId:sess,endTime:timeline.length+10000,sets:{[k]:log}});
    full.tmDeltasByWorkout[id]={cycle:1,assignedWeek:week};
  }
  const partial=w.sbsReplay(timeline.slice(0,4),full);
  assert.equal(partial.day,5);assert.equal(partial.week,1);
  assert.equal(w.sbsReplay(timeline.slice(0,5),full).week,2);
  assert.equal(w.sbsReplay(timeline.slice(0,104),full).finished,false);
  assert.equal(w.sbsReplay(timeline,full).finished,true);
  const dup={...timeline[0],id:'repeat',endTime:10006};
  full.tmDeltasByWorkout.repeat={cycle:1,assignedWeek:1};
  assert.equal(w.sbsReplay([...timeline.slice(0,5),dup],full).n,5);
  full.cycleNumber=2;
  assert.equal(w.sbsReplay(timeline,full).week,1);
  assert.equal(w.sbsReplay(timeline,full).n,0);
  const nonTmKey='sbs_s1_2', nonTmName=w.sbsName(nonTmKey,full);
  const nonTm0=w.sbsPrescribe(nonTmKey,1,{nonTm:{[nonTmKey]:{name:nonTmName,weightLb:60,samePositive:true,repsPerSet:[12,12,12]}}},nonTmName);
  assert.equal(nonTm0.load,65);assert(nonTm0.up);
  const nonTm1=w.sbsPrescribe(nonTmKey,1,{nonTm:{[nonTmKey]:{name:nonTmName,weightLb:60,samePositive:true,repsPerSet:[12,12,11]}}},nonTmName);
  assert.equal(nonTm1.load,60);assert(!nonTm1.up);
  console.log('PASS the full 21-week rotation, duplicate protection, new cycle and accessory progression');

  assert.equal(errors.length,0,errors.join('\n'));
  console.log('PASS existing program data, 25 slots, setup seeds, real save, delete, restore, and additive cloud merge');
} finally {w.close();}
