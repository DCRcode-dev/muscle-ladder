const assert=require('node:assert/strict'), path=require('node:path');
const {boot,wait}=require('./harness');
(async()=>{
  const {win:w,errors}=boot(path.join(__dirname,'../index.html'),{
    dcrgym_settings:{sheets:'',sound:false,weightUnit:'lb'}, dcrgym_history:[], dcrgym_onboarded:true,
    dcrgym_schema_version:3,dcrgym_repairs_frozen:true
  });
  try {
    await wait(40);
    const result=await w.eval(`(async()=>{
      Maps('settings');
      const input=[...document.querySelectorAll('input')].find(el=>(el.getAttribute('onchange')||'').includes("saveSetting('sheets'"));
      if(!input)throw Error('Missing Sheets URL field');
      let messages=[], calls=[], offline=true;
      const A='https://fixture.invalid/A', B='https://fixture.invalid/B';
      const change=url=>{input.value=url;input.dispatchEvent(new Event('change',{bubbles:true}));};
      noticeSheet=(title,body)=>messages.push([title,body]);
      sheetsFetch=async(url,options)=>{calls.push({url,body:options.body}); return {ok:!offline,status:offline?503:200};};
      readSheetsJson=async()=>({ok:true});

      change(A);
      const queuedRequest=await postToSheets({action:'syncWorkouts',workouts:[{id:'synthetic-A'}]});
      const queueA=JSON.stringify(LS.get('dcrgym_sync_queue'));
      change(B);
      const queuedSwitch={settings:getSettings().sheets,shown:input.value,queueIsSame:JSON.stringify(LS.get('dcrgym_sync_queue'))===queueA,message:messages.at(-1)};
      change('');
      const queuedDisconnect={settings:getSettings().sheets,shown:input.value};
      offline=false;
      await drainSyncQueue();
      const requestsAfterDrain=calls.map(x=>x.url);
      const queueAfterDrain=LS.get('dcrgym_sync_queue').length;
      change(B);
      const afterConfirmation={settings:getSettings().sheets,shown:input.value};

      const origEnqueue=enqueueSyncPayload;enqueueSyncPayload=()=>{}; // Simulate a failed queue persistence.
      let finish;
      sheetsFetch=()=>new Promise(resolve=>{finish=resolve;});
      const active=postToSheets({action:'syncWorkouts',workouts:[{id:'synthetic-B-active'}]});
      change(A);
      const activeWithoutQueue={settings:getSettings().sheets,shown:input.value,queued:LS.get('dcrgym_sync_queue').length,message:messages.at(-1)};
      finish({ok:true,status:200}); await active;
      enqueueSyncPayload=origEnqueue;
      change(A);
      const afterActive={settings:getSettings().sheets,shown:input.value};

      // Existing legacy unbound queue and missing URL: no history may be assigned by guessing.
      saveSettings({sheets:'',sound:false});
      enqueueSyncPayload({action:'syncWorkouts',workouts:[{id:'unknown-destination'}]});
      change(B);
      const unknown={settings:getSettings().sheets,shown:input.value,message:messages.at(-1),queued:LS.get('dcrgym_sync_queue').length};
      return {queuedRequest,queuedSwitch,queuedDisconnect,requestsAfterDrain,queueAfterDrain,afterConfirmation,activeWithoutQueue,afterActive,unknown};
    })()`);
    const r=JSON.parse(JSON.stringify(result));
    const A='https://fixture.invalid/A', B='https://fixture.invalid/B';
    assert.equal(r.queuedRequest,false);
    assert.equal(r.queuedSwitch.settings,A);assert.equal(r.queuedSwitch.shown,A);assert.equal(r.queuedSwitch.queueIsSame,true);
    assert.match(r.queuedSwitch.message[1],/waiting changes/);
    assert.deepEqual(r.queuedDisconnect,{settings:A,shown:A});
    assert.deepEqual(r.requestsAfterDrain,[A,A]);
    assert.equal(r.queueAfterDrain,0);
    assert.deepEqual(r.afterConfirmation,{settings:B,shown:B});
    assert.deepEqual(r.activeWithoutQueue.settings,B);assert.equal(r.activeWithoutQueue.shown,B);assert.equal(r.activeWithoutQueue.queued,0);
    assert.match(r.activeWithoutQueue.message[1],/sync is in progress/);
    assert.deepEqual(r.afterActive,{settings:A,shown:A});
    assert.equal(r.unknown.settings,'');assert.equal(r.unknown.shown,'');assert.equal(r.unknown.queued,1);
    assert.match(r.unknown.message[1],/original Sheets URL is not configured/);
    assert.deepEqual(errors,[]);
    console.log('PASS Settings change/clear blocked with queued or live requests; original destination and queued payload retained; no network.');
  }finally{w.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
