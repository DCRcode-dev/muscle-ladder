const assert = require('node:assert/strict');
const {boot} = require('./harness');
const mk=(id,day,sets,more={})=>({id,startTime:Date.parse(day+'T16:00:00Z'),endTime:Date.parse(day+'T17:00:00Z'),sessionName:'Synthetic '+id,programId:'import',sets,...more});
const hist=[
  mk('a','2026-12-06',{import_deadlift:[{w:120,r:5,_name:'Deadlift'}]}),
  mk('b','2026-12-08',{import_deadlift:[{w:150,r:5,_name:'Deadlift'},{w:250,r:10,_deleted:true,_name:'Deadlift'}],import_press:[{w:65,r:5,_name:'Bench Press'}]}),
  mk('dupe','2026-12-08',{import_deadlift:[{w:400,r:5,_name:'Deadlift'}]},{_dupOf:'b'}),
  mk('p','2026-12-09',{import_deadlift:[{w:400,r:5,_name:'Deadlift'}]},{partial:true})
];
const {win:w,errors}=boot(require('node:path').join(__dirname,'../index.html'),{dcrgym_history:hist,dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_repairs_frozen:true,dcrgym_schema_version:3},{now:Date.parse('2026-12-10T16:00:00Z')});
try {
 w.eval('LS.set("dcrgym_history", '+JSON.stringify(hist)+')');
 const before=w.localStorage.getItem('dcrgym_history');
 w.renderHistory();
 const d=w.document;
 assert.equal(d.querySelectorAll('#screen-history .pg-trend-svg').length,1);
 assert.match(d.querySelector('#pg-overview-trend').textContent,/175/);
 assert.match(d.querySelector('#pg-overview-trend').textContent,/\+35 lb · 2 sessions/);
 assert.match(d.querySelector('.pg-overview-week').textContent,/3 workouts/);
 const select=d.querySelector('.pg-lift-select');
 select.selectedIndex=1;
 select.dispatchEvent(new w.Event('change',{bubbles:true}));
 assert.match(d.querySelector('#pg-overview-trend').textContent,/1 session/);
 assert.equal(d.querySelectorAll('#screen-history .pg-trend-svg').length,0);
 assert(d.querySelector('details.pg-overview-more'));
 d.querySelector('.pg-latest-row').click();
 assert.match(d.querySelector('#cal-popup').textContent,/Synthetic p/);
 w.setProgressTab('strength');
 assert(d.querySelector('#screen-history .growth-card'));
 w.setProgressTab('overview');
 assert.equal(d.querySelector('.pg-lift-select').selectedIndex,1);
 w.setProgressTab('log');
 assert(d.querySelector('#screen-history .workout-history-feed'));
 assert.equal(w.localStorage.getItem('dcrgym_history'),before);
 w.eval('LS.set("dcrgym_history",[])');
 w.setProgressTab('overview');
 assert.match(d.querySelector('#pg-overview-trend').textContent,/Log a weighted working set/);
 assert.equal(errors.length,0,errors.join('\n'));
 console.log('Progress overview entry, trend, lift picker, week count, latest detail, other tabs, empty handling and data preservation: PASS');
} finally {w.close()}
