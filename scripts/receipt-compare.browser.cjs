'use strict';
const assert=require('node:assert/strict');
const asFile=(name,bytes,mimeType='application/octet-stream')=>({name,buffer:Buffer.from(bytes),mimeType});
const asReceipt=(bytes,name='field-notes.txt.verification.json')=>asFile(name,bytes,'application/json');

async function installCompareFixture(page) {
  await page.addInitScript(() => {
    const read = Blob.prototype.arrayBuffer;
    Blob.prototype.arrayBuffer=function(...args){
      if(this.name!=='held-test-input.txt') return read.apply(this,args);
      const data=read.apply(this,args);
      return new Promise((resolve,reject)=>{
        window.__pendingCompareRead=()=>data.then(resolve,reject);
        window.__rejectCompareRead=()=>{data.catch(()=>{});reject(new DOMException('Synthetic test read failure','NotReadableError'));};
      });
    };
  });
}

async function exerciseReceiptCompare(page,{receipt,source,language}) {
  const el=id=>page.locator('#'+id);
  const state=value=>page.waitForFunction(value=>document.querySelector('#compareStatus')?.dataset.state===value,value);
  const check=async value=>{
    await el('compareRun').click();await state(value);
  };
  const file=async(name,bytes=source)=>el('compareFileInput').setInputFiles(asFile(name,bytes));
  const receiptInput=async bytes=>el('compareReceiptInput').setInputFiles(asReceipt(bytes));
  const toggle=el('receiptCompare').locator(':scope > summary');
  await el('restoreTab').click();
  await toggle.press('Enter');
  await el('compareReceiptInput').waitFor();
  assert.ok(await el('compareRun').isDisabled());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

  const emptyLabel=language==='ja'?'未選択':'No file selected';
  assert.equal(await el('compareReceiptName').innerText(),emptyLabel);
  assert.equal(await el('compareFileName').innerText(),emptyLabel);
  const receiptChooser=page.waitForEvent('filechooser');
  if(page.viewportSize().width<600) await el('compareReceiptInput').tap();
  else await el('compareReceiptInput').press('Enter');
  await (await receiptChooser).setFiles(asReceipt(receipt));
  assert.equal(await el('compareReceiptName').innerText(),'field-notes.txt.verification.json');
  assert.ok(await el('compareRun').isDisabled());
  await file('field-notes.txt');
  assert.equal(await el('compareFileName').innerText(),'field-notes.txt');
  await check('matched');
  const matchedMessage=await el('compareStatus').innerText();
  assert.match(matchedMessage,language==='ja'?/一致/:/match/i);
  await el('languageButton').click();
  await state('matched');
  assert.equal(await el('compareFileName').innerText(),'field-notes.txt');
  assert.notEqual(await el('compareStatus').innerText(),matchedMessage);
  await el('languageButton').click();
  assert.equal(await el('compareStatus').innerText(),matchedMessage);

  // Name is explanatory only; ordinary same-sized changed contents must be different.
  await file('renamed-by-recipient.txt');
  await check('matched');
  const changed=Buffer.from(source);
  changed[0]^=1;
  await file('same-size-notes.txt',changed);
  await check('different');
  await file('shorter-notes.txt',source.subarray(0,-1));
  await check('different');

  await receiptInput('{broken JSON');
  if(await el('compareRun').isEnabled()) await el('compareRun').click();
  await state('invalid');
  const unsupported={...JSON.parse(receipt),schemaVersion:77};
  await receiptInput(JSON.stringify(unsupported));
  if(await el('compareRun').isEnabled()) await el('compareRun').click();
  await state('invalid');
  await receiptInput(Buffer.alloc(16385,0x20));
  if(await el('compareRun').isEnabled()) await el('compareRun').click();
  await state('receiptTooLarge');
  await receiptInput(receipt);
  await file('too-large.bin',Buffer.alloc(1048577));
  if(await el('compareRun').isEnabled()) await el('compareRun').click();
  await state('tooLarge');

  // Start an ordinary candidate read, then clear/replace before it finishes.
  for(const action of ['clear','replace','close','read-error']) {
    await receiptInput(receipt);await file('held-test-input.txt');
    await el('compareRun').click();await state('checking');
    await page.waitForFunction(()=>typeof window.__pendingCompareRead==='function');
    if(action==='read-error'){
      await page.evaluate(()=>{window.__rejectCompareRead(); window.__pendingCompareRead=null;});
      await state('readError');
      continue;
    }
    if(action==='clear') await el('compareClear').click();
    else if(action==='close') await toggle.press('Enter');
    else await file('replacement-with-different-bytes.txt',changed);
    await page.evaluate(async()=>{window.__pendingCompareRead();window.__pendingCompareRead=null;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));});
    await state('idle');
    if(action==='close'){await toggle.press('Enter');await el('compareReceiptInput').waitFor();}
    if(action==='clear'||action==='close') assert.ok(await el('compareRun').isDisabled());
    else await check('different');
  }
  // A picker cancel event leaves the selected file and its current status untouched.
  // setInputFiles([]) is not cancel: it clears the browser's selection and fires change.
  await el('compareFileInput').dispatchEvent('cancel');
  assert.match(await el('compareFileInput').inputValue(), /held-test-input\.txt$/);
  await state('readError');

  await el('compareClear').click();
  await state('idle');
  assert.ok(await el('compareRun').isDisabled());
  await receiptInput(receipt);await file('again.txt');await check('matched');
  await page.reload();
  await el('restoreTab').click();
  await toggle.press('Enter');
  await el('compareReceiptInput').waitFor();
  for(const id of ['compareReceiptInput','compareFileInput']) assert.equal(await el(id).inputValue(),'');
  await state('idle');assert.ok(await el('compareRun').isDisabled());
  await receiptInput(receipt);await file('saved-later.txt');await check('matched');
  assert.ok(await el('restoreResult').isHidden(),'comparison does not need an active restore');
  console.log('PASS receipt compare',language,'offline positives, mismatch, malformed / unsupported / oversize, errors, clear/replace during read and reload');
}

module.exports={installCompareFixture,exerciseReceiptCompare};
