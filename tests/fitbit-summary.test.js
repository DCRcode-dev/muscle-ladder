const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {boot,wait}=require('./harness');
const now=Date.parse('2026-12-26T16:00:00Z');
const entry={id:'fitbit-summary-fixture',sessionName:'Bench test',programId:'p14',sessionId:'p14_s1',startTime:now-3600000,endTime:now,duration:3600,_unitLb:true,sets:{p14_s1_0:[{w:100,r:8,_name:'Bench Press'}]}};
const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{dcrgym_history:[entry],dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_repairs_frozen:true,dcrgym_schema_version:3},{now});
(async()=>{try{
  // Allow the app's independent startup import/restore checks to settle.
  await wait(3500);
  const history=w.localStorage.getItem('dcrgym_history');
  assert(JSON.parse(history).some(item=>item.id===entry.id),'synthetic workout retained at startup');
  w.eval('ST.lastSummary='+JSON.stringify({entryId:entry.id,programId:entry.programId,sessionId:entry.sessionId,duration:3600}));
  let requests=0;
  // The only mocked requests are Fitbit endpoints; no real token or network.
  w.fetch=async url=>{assert.match(String(url),/^https:\/\/api\.fitbit\.com\//);requests++;return {ok:true,status:200,json:async()=>String(url).includes('heart/date')?{activities_heart:[{value:{restingHeartRate:65,heartRateZones:[]}}]}:String(url).includes('steps/date')?{'activities-steps':[{value:'3000'}]}:{sleep:[{minutesAsleep:420,efficiency:90}]}}};
  w.eval(fs.readFileSync(process.argv[2]||path.join(__dirname,'../fitbit-overlay.js'),'utf8'));
  const d=w.document;
  w.showFinish();await wait(180);
  const finish=d.getElementById('finish-screen'),wearable=finish.querySelector('#pv-finish-wearable');
  assert(finish.querySelector('.pv-receipt'),'workout receipt remains');
  assert(wearable.hidden,'disconnected finish hides wearable section');
  assert(!finish.querySelector('#fitbit-overlay'),'no post-workout Fitbit overlay if disconnected');
  assert(!/Connect Fitbit/.test(finish.textContent),'no Connect Fitbit summary button');
  assert.match(w.FitbitOverlay.renderSettings(),/Connect Fitbit/,'existing settings connection button retained');
  assert.equal(requests,0,'no Fitbit requests from disconnected finish');
  w.localStorage.setItem('fitbit_access_token','synthetic-only');
  w.localStorage.setItem('fitbit_token_expires',String(now+3600000));
  await w.FitbitOverlay.render();
  assert(!wearable.hidden,'connected wearable is visible');
  assert.match(finish.querySelector('#fitbit-overlay').textContent,/Recovery Analysis/);
  assert.equal(requests,3,'connected recovery fetches the three mocked metrics');
  assert.match(w.FitbitOverlay.renderSettings(),/Disconnect/);
  w.FitbitOverlay.disconnect();await w.FitbitOverlay.render();
  assert(wearable.hidden,'disconnected again hides section');
  assert(!finish.querySelector('#fitbit-overlay'));
  assert.equal(requests,3);assert(w.localStorage.getItem('dcrgym_history')===history,'history remains unchanged');
  assert.deepEqual(errors,[]);
  console.log('PASS disconnected workout summary hides Fitbit promo; connected recovery, existing settings connect, and workout history preserved.');
}finally{w.close();}})().catch(e=>{console.error(e);process.exitCode=1});
