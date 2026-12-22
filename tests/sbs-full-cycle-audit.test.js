const assert=require('node:assert/strict'),path=require('node:path');
const {boot}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',dcrgym_repairs_frozen:true,dcrgym_schema_version:3});
try {
 const wave=[[70,10,12,65,12,15],[72.5,9,11,67.5,11,13],[75,8,10,70,10,12],[72.5,9,11,67.5,11,13],[75,8,10,70,10,12],[77.5,7,9,72.5,9,11],[60,8,null,55,10,null],[72.5,9,11,67.5,11,13],[75,8,10,70,10,12],[77.5,7,9,72.5,9,11],[75,8,10,70,10,12],[77.5,7,9,72.5,9,11],[80,6,8,75,8,10],[60,8,null,55,10,null],[75,8,10,70,10,12],[77.5,7,9,72.5,9,11],[80,6,8,75,8,10],[77.5,7,9,72.5,9,11],[80,6,8,75,8,10],[82.5,5,6,77.5,7,9],[60,8,null,55,10,null]];
 const program=w.getProgramById('sbs'),state=w.sbsAutoInitialize(w.sbsState(),[],false),history=[],expectedTM={};
 for(const session of program.sessions)for(let i=0;i<2;i++){
   const k=session.id+'_'+i,e=w.sbsEquipment(w.sbsName(k)),tm=w.sbsSlot(k).day===5||w.sbsSlot(k).kind==='aux'?150:200;
   state.perLift[k]={tmLb:tm,cycleStartTmLb:tm,roundingIncrementLb:e.increment,baseFloor:e.floor,manual:[]};expectedTM[k]=tm;
 }
 let fields=0,slots=0;
 for(let week=1;week<=21;week++){
  const p=w.sbsReplay(history,state);assert.equal(p.week,week);assert.equal(p.day,1);
  for(const [k,tm] of Object.entries(expectedTM))assert(Math.abs(p.lifts[k].tmLb-tm)<1e-7,`TM ${week} ${k}`);
  // Seed the actual app entry points with the synthetic history for the week.
  w.sbsSave(state);w.saveHistory(history,{allowDrop:'test-fixture'});
  const dayLogs=[];
  for(const session of program.sessions){
   w.beginWorkout('sbs',session.id);w.renderWorkout();const sets={};
   for(let i=0;i<5;i++){
    const key=session.id+'_'+i,ex=session.exercises[i],name=w.sbsName(key),q=w.sbsPrescribe(key,week,p,name,{planned:true});slots++;
    const count=i<2?4:3,field=(x,j)=>w.document.getElementById(`${x}i-${key}-${j}`);
    if(i<2){
      const row=wave[week-1],offset=w.sbsSlot(key).kind==='main'?0:3;
      const [pct,normal,target]=row.slice(offset,offset+3),tm=expectedTM[key];
      assert.equal(q.pct,pct/100,`wave ${week} ${key}`);assert.equal(q.normal,normal);assert.equal(q.target,target);
      assert.equal(q.isDeload,target===null);
      if(target===null)assert.equal(q.load,w.sbsWorkingWeight(tm,pct/100,state.perLift[key].roundingIncrementLb,state.perLift[key].baseFloor),'deload prescription formula');
      for(let j=0;j<count;j++){assert.equal(Number(field('w',j).value),q.load);assert.equal(field('r',j).value,j===3&&target!==null?'':String(normal));fields++;}
      const beat=target===null?0:week%3===1?2:week%3===2?0:-1,performed=target===null?normal:Math.max(1,target+beat);
      sets[key]=[normal,normal,normal,performed].map(r=>({w:q.load,r,_name:name,rir:0}));
      if(target!==null)expectedTM[key]*=(beat===2?1.01:beat===-1?.98:1);
    }else{
      for(let j=0;j<count;j++){const f=field('w',j);assert(f);assert.equal(f.value,q.load==null?'':String(q.load));assert(field('r',j));fields++;}
      const rep=week%7===0?Number(ex.reps.split('–')[0]):Number(ex.reps.split('–').at(-1));
      const load=q.load??(name.match(/Dragon Flag|Pull-Up/)?0:20);
      sets[key]=Array.from({length:3},()=>({w:load,r:rep,_name:name,rir:0}));
    }
   }
   const id='synthetic-'+week+'-'+session.id,endTime=100000+week*100+Number(session.id.at(-1));
   dayLogs.push({id,sessionId:session.id,programId:'sbs',_unitLb:true,endTime,sets});state.tmDeltasByWorkout[id]={cycle:1,assignedWeek:week};
  }
  history.push(...dayLogs);
 }
 const result=w.sbsReplay(history,state);assert(result.finished);assert.equal(result.n,105);
 for(const [k,tm] of Object.entries(expectedTM))assert(Math.abs(result.lifts[k].tmLb-tm)<1e-7,`final TM ${k}`);
 assert.equal(slots,525);assert.equal(fields,1785);assert.deepEqual(errors,[]);
 console.log('PASS 21 waves, 105 workouts, 525 slots, 1785 actual working-field pairs, programmed deloads, sequence and independently calculated TMs.');
}finally{w.close();}
