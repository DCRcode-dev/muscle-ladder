const assert=require('node:assert/strict');
const {boot}=require('./harness');
const now=Date.UTC(2026,11,13,19);
const wdata=[{id:'x',_unitLb:true,startTime:now-11000,endTime:now-5000,sets:{some:[{r:12,w:1}]}}];
(async()=>{
 const {win:w,errors}=boot(require('node:path').join(__dirname,'../index.html'),{dcrgym_settings:{sound:false,sheets:'',weightUnit:'lb'},dcrgym_repairs_frozen:true,dcrgym_schema_version:3},{now});
 try{
  w.ensureSeedHistoryMerged=()=>0;
  w.eval("LS.set('dcrgym_history',"+JSON.stringify(wdata)+")");
  w.renderSettings();
  let node=()=>w.document.querySelector('#backup-and-sync');
  assert.match(node().textContent,/Local only/);
  assert(w.document.querySelector('#sync-now-btn').disabled);
  assert.equal(w.document.querySelectorAll('#recover-btn').length,1);
  assert.equal(w.document.querySelectorAll('#backup-json-input').length,1);
  w.eval("LS.set('dcrgym_settings',{sheets:'https://fixture.invalid',sound:false}); LS.set('dcrgym_last_sync',Date.now());"); w.renderSettings();
  assert.match(node().textContent,/Cloud backup not confirmed/);
  w.eval("ST.serverV2=true; LS.set('dcrgym_last_backup_saved',Date.now()-10000); LS.set('dcrgym_backup_receipt',{destination:'https://fixture.invalid',at:Date.now()-10000});");w.renderSettings();
  assert.match(node().textContent,/1 workout waiting for Sheets/);
  assert.match(node().textContent,/Last confirmed/);
  const before=w.localStorage.getItem('dcrgym_history');
  let recover=0;w.recoverFromCloud=()=>{recover++};
  w.document.querySelector('#recover-btn').click();
  assert.equal(recover,0,'recover must await confirmation');
  assert.match(w.document.querySelector('#bottom-sheet').textContent,/Recover missing workouts/);
  w._sheetGo('confirm');assert.equal(recover,1);
  assert(w.localStorage.getItem('dcrgym_history')===before, "Fixture history changed");
  let exported=0;w.exportJSON=()=>{exported++};node().querySelectorAll('button')[1].click();assert.equal(exported,1);
  w.eval("ST.screen='settings';");w.runSyncNow=async()=>{
    w.eval("recordBackupAccepted('https://fixture.invalid'); LS.set('dcrgym_rows_synced',['x']); ST.lastSyncDetail={rowsOk:true,stateOk:true};");
    return {pushOk:true,rowsOk:true,stateOk:true};
  };w.document.querySelector('#sync-now-btn').click();
  await new Promise(r=>setTimeout(r,30));
  assert.match(node().textContent,/Cloud backup saved/);
  assert.match(node().textContent,/Restore backup: saved/);
  w.saveSetting('sheets','https://new-fixture.invalid');
  w.renderSettings();
  assert.match(node().textContent,/This Sheets URL is not yet confirmed/);
  assert.doesNotMatch(node().textContent,/Cloud backup saved|Restore backup: saved/);
  w.recordBackupAccepted('https://fixture.invalid'); // a response for the old URL can arrive late
  assert.equal(w.backupStatusModel().last,0);
  w.recordBackupAccepted('https://new-fixture.invalid');
  assert.equal(w.backupStatusModel().last>0,true);
  assert(w.localStorage.getItem('dcrgym_history')===before, "Fixture history changed");
  assert.equal(errors.length,0,errors.join('\n'));
  console.log('PASS Settings status states, Sheet/restore distinction, guarded restore, export action, mocked sync refresh, fixture history unchanged');
 }finally{w.close()}
})().catch(e=>{console.error(e);process.exit(1)});
