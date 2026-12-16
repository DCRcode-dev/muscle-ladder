const assert=require('node:assert/strict'),path=require('node:path');
const {boot}=require('./harness');
const {win:w}=boot(path.join(__dirname,'../index.html'),{dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',dcrgym_repairs_frozen:true,dcrgym_schema_version:3});
try {
  const rdl='sbs_s3_0', incline='sbs_s1_1', db='sbs_s3_1';
  const slot=(extra={})=>({tmLb:null,cycleStartTmLb:null,autoCalibrate:true,manual:[],baseFloor:45,baseMultiplier:1,roundingIncrementLb:5,...extra});
  const workout=(id,sessionId,key,sets,unit=true)=>({id,programId:'sbs',sessionId,endTime:100,_unitLb:unit,sets:{[key]:sets.map(([weight,reps])=>({w:weight,r:reps,_name:w.sbsName(key)}))}});
  const h=workout('rdl','sbs_s3',rdl,[[185,10],[160,10],[160,10],[160,14]]);
  const state={...w.sbsState(),perLift:{[rdl]:slot()}};
  const p=w.sbsReplay([h],state);
  assert.equal(p.computed.rdl.perSlot[rdl].tmBefore,222);
  assert.equal(p.lifts[rdl].tmLb,224.22);
  assert.equal(w.sbsPrescribe(rdl,2,p,w.sbsName(rdl)).load,165);
  const inc=workout('bench','sbs_s1',incline,[[115,10],[95,12],[95,12],[95,8]]);
  const legacy=slot({tmLb:65.55,cycleStartTmLb:69,autoCalibrate:false,autoSource:{wLb:69,reps:10}});
  const ip=w.sbsReplay([inc],{...state,perLift:{[incline]:legacy}});
  assert(Math.abs(ip.computed.bench.perSlot[incline].tmBefore-138)<1e-8);
  assert(Math.abs(ip.lifts[incline].tmLb-131.1)<1e-8);
  assert.equal(w.sbsPrescribe(incline,2,ip,w.sbsName(incline)).load,90);
  const kg=workout('metric','sbs_s1',incline,[[115/2.2046226218,10]],false);
  assert(Math.abs(w.sbsSeed(w.sbsName(incline),[kg]).wLb-115)<1e-8);
  assert.equal(w.sbsPrescribe(db,2,{lifts:{[db]:slot({tmLb:51.74,roundingIncrementLb:2.5})}},w.sbsName(db)).load,35);
  assert.equal(w.sbsEquipment(w.sbsName(db)).increment,5);
  assert.equal(w.sbsName('sbs_s3_2'),'Seated Cable Row');
  assert.equal(w.sbsName('sbs_s5_2'),'Chest-Supported Dumbbell Row');
  console.log('Dec 16 replay, incline correction, equipment jumps and fixed rows: PASS');
}finally{w.close();}
