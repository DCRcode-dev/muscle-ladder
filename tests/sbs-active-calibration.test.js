const assert=require('node:assert/strict'),path=require('node:path');const {boot}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',dcrgym_repairs_frozen:true,dcrgym_schema_version:3});
try{
 const key='sbs_s1_0',state=w.sbsAutoInitialize(w.sbsState(),[],false);state.perLift[key]={tmLb:150,cycleStartTmLb:150,roundingIncrementLb:5,baseFloor:45,manual:[]};w.sbsSave(state);
 w.beginWorkout('sbs','sbs_s1');w.renderWorkout();const field=(x,i)=>w.document.getElementById(`${x}i-${key}-${i}`),vals=()=>[0,1,2,3].map(i=>field('w',i).value);
 const log=(i,weight,reps=10)=>{field('w',i).value=String(weight);field('r',i).value=String(reps);w.logSet(key,i,0,true);w.renderWorkout();};
 const history=JSON.stringify(w.getHistory());log(0,130);assert.deepEqual(vals(),['130','130','130','130']);
 log(1,110);assert.deepEqual(vals(),['130','110','110','110'],'untouched sets follow calibration change');
 field('w',3).value='120';w.markDraft(key,3);log(2,105);assert.deepEqual(vals(),['130','110','105','120'],'explicit future edit wins over subsequent calibration');
 w.resumeWorkout();w.renderWorkout();assert.deepEqual(vals(),['130','110','105','120'],'resume preserves actual and explicit weights');
 assert.equal(JSON.stringify(w.getHistory()),history,'active draft never changes past history');assert.deepEqual(errors,[]);
 console.log('PASS real active calibration, explicit draft, resume and history safety.');
}finally{w.close();}
