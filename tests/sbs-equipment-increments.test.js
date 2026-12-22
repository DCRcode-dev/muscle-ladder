const assert=require('node:assert/strict'),path=require('node:path');const {boot}=require('./harness');
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_default_prog:'sbs',dcrgym_repairs_frozen:true,dcrgym_schema_version:3});
try{
 const state=w.sbsAutoInitialize(w.sbsState(),[],false),key='sbs_s1_3',name=w.sbsName(key);
 for(const n of ['Cable Fly','Cable Crunch','Rope Pushdown','Overhead Barbell Press'])assert.equal(w.sbsEquipment(n).increment,2.5,n);
 assert.equal(w.sbsEquipment('Dumbbell Shoulder Press').increment,5);
 const p={nonTm:{[key]:{name,weightLb:22.5,repsPerSet:[15,15,15],samePositive:true}}};
 assert.equal(w.sbsPrescribe(key,3,p,name).load,25,'smallest available increment after all three top-range sets');
 w.sbsSave(state);w.beginWorkout('sbs','sbs_s1');w.eval("ST.expandedCards.add('sbs_s1_3')");w.renderWorkout();
 const field=w.document.getElementById('wi-'+key+'-0');field.value='22.5';w.markDraft(key,0);
 const card=w.document.querySelector('#excard-'+key),plus=card.querySelector('button[data-field="w"][data-step="1"]');assert(plus,'visible weight control');plus.click();
 assert.equal(w.document.getElementById('wi-'+key+'-0').value,'25','actual quick control uses the same increment');
 assert.deepEqual(errors,[]);console.log('PASS verified cable and overhead increment, dumbbell increment, real weight quick-control.');
}finally{w.close();}
