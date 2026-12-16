const assert = require('node:assert/strict'), path = require('node:path');
const {boot, wait} = require('./harness');
(async () => {
  const {win:w, errors} = boot(path.join(__dirname,'../index.html'), {
    dcrgym_settings:{sheets:'',sound:false,weightUnit:'lb'}, dcrgym_history:[], dcrgym_onboarded:true,
    dcrgym_repairs_frozen:true,dcrgym_schema_version:3
  });
  try {
    await wait(40);
    const result = await w.eval(`(async()=>{
      const fixture = id => ({id,programId:'p14',sessionId:'p14_s1',startTime:Date.now()-30000,endTime:Date.now()-1000,_unitLb:true,sets:{p14_s1_0:[{w:80,r:5,_name:'Bench Press'}]}});
      const main=fixture('restore-existing'), backup=fixture('restore-import');
      const backupData={history:[backup],customExercises:[{name:'Synthetic restore exercise'}]};
      let receipts=[], syncCalls=0;
      const origSave=saveHistory;
      saveHistory([main],{allowDrop:'test-fixture'});
      noticeSheet=(t,b)=>receipts.push({t,b});
      bgSyncToSheets=async()=>{syncCalls++; return true;};
      class ReadFixture {readAsText(file){this.onload({target:{result:file.payload}});}}
      window.FileReader=ReadFixture;
      const input={files:[{payload:JSON.stringify(backupData)}], value:'backup.json'};
      saveHistory=()=>false;
      importJSON(input);
      const failedImport={screen:receipts.at(-1),syncCalls,ids:getHistory().map(x=>x.id),fileReset:input.value==='',extras:getCustomExercises().some(x=>x.name==='Synthetic restore exercise')};
      saveHistory=origSave;
      input.value='backup.json';
      importJSON(input);
      const goodImport={screen:receipts.at(-1),syncCalls,ids:getHistory().map(x=>x.id),extras:getCustomExercises().some(x=>x.name==='Synthetic restore exercise')};

      let response={ok:false,status:503}, cloudBody={ok:true,history:[]}, vault=[];
      sheetsFetch=async()=>response;
      readSheetsJson=async()=>cloudBody;
      idbGet=async()=>vault;
      ensureSeedHistoryMerged=()=>0;
      saveSetting('sheets','https://fixture.invalid/backup');
      const recoverBtn=document.createElement('button'); recoverBtn.id='recover-btn'; document.body.appendChild(recoverBtn);
      await recoverFromCloud();
      const offline=recoverBtn.textContent;
      vault=[fixture('restore-local')];
      await recoverFromCloud();
      const partial=recoverBtn.textContent;
      response={ok:true,status:200};cloudBody={ok:false,error:'not authorized'};
      await recoverFromCloud();
      const refused=recoverBtn.textContent;
      cloudBody={ok:true,history:[fixture('restore-cloud')]};
      saveHistory=()=>false;
      await recoverFromCloud();
      const couldNotPersistCloud={text:recoverBtn.textContent,added:getHistory().some(x=>x.id==='restore-cloud')};
      saveHistory=origSave;
      await recoverFromCloud();
      const cloudSaved=recoverBtn.textContent;
      cloudBody={ok:true,history:[]};
      await recoverFromCloud();
      const nothingNew=recoverBtn.textContent;
      return {failedImport,goodImport,offline,partial,refused,couldNotPersistCloud,cloudSaved,nothingNew};
    })()`);
    const x=JSON.parse(JSON.stringify(result));
    assert.deepEqual(x.failedImport.ids,['restore-existing']);
    assert.equal(x.failedImport.screen.t,'Restore failed');
    assert.match(x.failedImport.screen.b,/Could not save/);
    assert.equal(x.failedImport.syncCalls,0);
    assert.equal(x.failedImport.fileReset,true);
    assert.equal(x.failedImport.extras,false);
    assert.equal(x.goodImport.screen.t,'Backup restored');
    assert.match(x.goodImport.screen.b,/Restored 1 new workout/);
    assert.equal(x.goodImport.syncCalls,1);
    assert(x.goodImport.ids.includes('restore-import'));
    assert.equal(x.goodImport.extras,true);
    assert.equal(x.offline,'Cloud restore not confirmed');
    assert.equal(x.partial,'Restored 1 workout · Cloud restore not confirmed');
    assert.equal(x.refused,'Cloud restore not confirmed');
    assert.deepEqual(x.couldNotPersistCloud,{text:'Cloud restore not confirmed',added:false});
    assert.equal(x.cloudSaved,'Restored 1 workout');
    assert.match(x.nothingNew,/^Vault Ready \(4\) ✓$/);
    assert.deepEqual(errors,[]);
    console.log('PASS restore failure, local-only recovery, and confirmed cloud recovery through app entry points; synthetic inputs and no network.');
  } finally { w.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
