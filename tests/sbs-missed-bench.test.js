const assert=require('node:assert/strict'),path=require('node:path');
const {boot}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',dcrgym_repairs_frozen:true,dcrgym_schema_version:3});
try {
  const key='sbs_s2_0', name=w.sbsName(key), sessionId='sbs_s2';
  function fixture(kind){
    const state=w.sbsAutoInitialize({cycleNumber:1,perLift:{},tmDeltasByWorkout:{},nonTmLastPerformance:{},swaps:{}},[],false),history=[];
    state.perLift[key]={tmLb:160,cycleStartTmLb:160,roundingIncrementLb:5,baseFloor:45,manual:[]};
    for(let week=1;week<=2;week++)for(let day=1;day<=5;day++){
      const sid='sbs_s'+day,id=kind+'-'+week+'-'+day,sets={};
      const j={cycle:1,assignedWeek:week,sessionId:sid};
      const at=100000+week*100+day;
      if(week===2&&day===2&&kind==='absent')continue;
      if(week===2&&day===2&&kind==='skip'){
        state.tmDeltasByWorkout[id]={...j,skipped:true,at};continue;
      }
      for(let i=0;i<2;i++){
        const k=sid+'_'+i,q=w.sbsWaveFor(k,week),n=w.sbsName(k);
        if(k===key&&week===2&&kind==='omitted')continue;
        const load=k===key?125:100;
        sets[k]=[q.normal,q.normal,q.normal,q.target].map(r=>({w:load,r,_name:n,rir:0}));
      }
      history.push({id,sessionId:sid,programId:'sbs',_unitLb:true,endTime:at,sets});
      state.tmDeltasByWorkout[id]=j;
    }
    return {state,history};
  }
  for(const kind of ['omitted','skip']){
    const {state,history}=fixture(kind);
    const before=JSON.stringify(history);
    const p=w.sbsReplay(history,state);
    assert.equal(p.week,3);
    const q=w.sbsPrescribe(key,3,p,name,{planned:true});
    assert.equal(q.catchupWeek,2,'missed exercise repeats its actual pending normal wave');
    assert.equal(q.normal,9);assert.equal(q.target,11);
    assert(q.load>=125,'retain verified repeatable working load instead of falling back');
    assert.equal(w.sbsPrescribe('sbs_s1_0',3,p,w.sbsName('sbs_s1_0'),{planned:true}).normal,8,'unrelated lift follows normal program');
    assert.equal(w.sbsPrescribe(key,7,p,name,{planned:true}).isDeload,true,'deload unchanged');
    w.sbsSave(state);w.saveHistory(history,{allowDrop:'test-fixture'});
    w.beginWorkout('sbs',sessionId);w.renderWorkout();
    const field=(type,i)=>w.document.getElementById(type+'i-'+key+'-'+i);
    assert.deepEqual([0,1,2,3].map(i=>field('w',i).value),Array(4).fill(String(q.load)));
    assert.deepEqual([0,1,2,3].map(i=>field('r',i).value),['9','9','9','']);
    assert.equal(field('r',3).placeholder,'11');
    assert.match(w.document.querySelector('#excard-'+key).textContent,/Repeating your pending Week 2 prescription/);
    assert.equal(w.effReps(key,w.sbsSlot(key).ex),'9–11');
    assert.match(w.restTargetLabel(key,w.sbsSlot(key).ex,3,q),/11 target/);
    field('w',0).value='120';w.markDraft(key,0);w.renderWorkout();
    assert.equal(field('w',0).value,'120','active user override preserved');
    assert.equal(field('w',1).value,String(q.load));
    w.saveNow();w.resumeWorkout();w.renderWorkout();
    assert.equal(field('w',0).value,'120');assert.equal(field('r',1).value,'9');assert.equal(field('r',3).placeholder,'11');
    const entry={id:'new-'+kind,programId:'sbs',sessionId,endTime:100500,_unitLb:true,
      sets:{[key]:[9,9,9,11].map(r=>({w:q.load,r,_name:name,rir:0}))}};
    w.sbsPrepareLog(state,entry,history,{},false,{}, {week:3,cycle:1});
    assert.equal(state.tmDeltasByWorkout[entry.id].prescribedWaveWeeks[key],2,'journal freezes actual target');
    const after=w.sbsReplay([...history,entry],state);
    assert.equal(after.computed[entry.id].perSlot[key].target,11);
    assert.equal(after.computed[entry.id].perSlot[key].pct,0,'matching the displayed target earns no false increment');
    assert.equal(JSON.stringify(history),before,'past history immutable');
  }
  {
    const {state,history}=fixture('absent');
    const p=w.sbsReplay(history,state);
    assert.equal(p.week,2,'a completely absent Day 2 cannot credit Week 2');
    const q=w.sbsPrescribe(key,3,p,name,{planned:true});
    assert.equal(q.normal,9);assert.equal(q.target,11);
    assert(q.load>=125,'stale assigned Week 3 holds pending Week 2 prescription');
    w.sbsSave(state);w.saveHistory(history,{allowDrop:'test-fixture'});
    w.beginWorkout('sbs',sessionId);
    // A saved active plan can be ahead of replay when history sync changes.
    w.eval('ST.sbsPlan={cycle:1,week:3}');w.saveNow();w.resumeWorkout();w.renderWorkout();
    assert.equal(w.document.getElementById('ri-'+key+'-0').value,'9');
    assert.equal(w.document.getElementById('ri-'+key+'-3').placeholder,'11');
    assert.equal(w.document.getElementById('wi-'+key+'-0').value,String(q.load));
  }
  {
    const {state,history}=fixture('omitted');
    // Week 1 omitted, and the first real Bench session is a Week-1 catch-up.
    const wk1=history.find(e=>e.sessionId===sessionId);delete wk1.sets[key];
    state.perLift[key]={tmLb:null,cycleStartTmLb:null,autoCalibrate:true,baseFloor:45,roundingIncrementLb:5,tmPercentUsed:.9,manual:[]};
    const entry={id:'first-bench',programId:'sbs',sessionId,endTime:100500,_unitLb:true,
      sets:{[key]:[10,10,10,12].map(r=>({w:125,r,_name:name,rir:0}))}};
    w.sbsPrepareLog(state,entry,history,{},false,{}, {week:3,cycle:1});
    assert.equal(state.tmDeltasByWorkout[entry.id].prescribedWaveWeeks[key],1);
    const replay=w.sbsReplay([...history,entry],state);
    assert.equal(replay.lifts[key].tmLb,150,'first actual matching Week-1 catch-up seeds training max');
    assert.equal(replay.computed[entry.id].perSlot[key].target,12);
  }
  const {history,state}=fixture('normal');
  const normal=w.sbsPrescribe(key,3,w.sbsReplay(history,state),name,{planned:true});
  assert.equal(normal.catchupWeek,undefined);
  assert.equal(normal.normal,8);assert.equal(normal.target,10);
  assert.deepEqual(errors,[]);
  console.log('PASS skipped and omitted bench sessions repeat weight and reps; editor inputs, targets, draft, saved journal, unrelated progression and deload verified.');
}finally{w.close();}
