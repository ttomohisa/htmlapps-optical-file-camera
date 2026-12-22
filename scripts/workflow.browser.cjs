'use strict';
// Browser acceptance using synthetic inputs only, from the same local HTML a user opens.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright');
const {checkColdStart}=require('./cold-start.browser.cjs');
const {installCameraFixture,exerciseCameraGuide}=require('./camera-guidance.browser.cjs');
const {installCompareFixture,exerciseReceiptCompare}=require('./receipt-compare.browser.cjs');
const config = require(path.resolve('app.config.json'));
const {randomBytes}=require('node:crypto');

const sourceName = 'field-notes.txt';
const source = Buffer.from('Optical File\nSaturday: library, stationery, park.\n', 'utf8');
const fixture = (name,buffer,mimeType='text/plain')=>({name,buffer,mimeType});
const artifacts = process.env.OPTICAL_QA_DIR || 'test-results/mobile-layout/workflows';
async function download(page,selector) {
  const waiting=page.waitForEvent('download');
  await page.locator(selector).click();
  const item=await waiting;
  assert.equal(await item.failure(),null);
  return {name:item.suggestedFilename(),bytes:await fs.readFile(await item.path())};
}
async function drop(page,selector,file) {
  const data=await page.evaluateHandle(({name,mimeType,bytes})=>{
    const dt=new DataTransfer();dt.items.add(new File([new Uint8Array(bytes)],name,{type:mimeType}));return dt;
  },{name:file.name,mimeType:file.mimeType,bytes:[...file.buffer]});
  try {
    await page.locator(selector).dispatchEvent('dragenter',{dataTransfer:data});
    await page.locator(selector).dispatchEvent('drop',{dataTransfer:data});
  } finally {await data.dispose();}
}
async function restore(page,webp) {
  await page.locator('#restoreTab').click();
  await page.locator('#videoInput').setInputFiles(fixture('notes.webp',webp,'image/webp'));
  await page.locator('#scanButton').click();
  await page.locator('#restoreResult').waitFor({timeout:30000});
  const saved=await download(page,'#downloadRestoredButton');
  assert.equal(saved.name,sourceName);
  assert.deepEqual(saved.bytes,source);
  const receipt=await download(page,'#downloadReceiptButton');
  assert.equal(receipt.name,sourceName+'.verification.json');
  const info=JSON.parse(receipt.bytes);
  assert.equal(info.file.name,sourceName); assert.equal(info.file.sizeBytes,source.length);
  assert.equal(info.verification.status,'matched');
  return receipt.bytes;
}
async function checkDialogs(page) {
  const help=page.locator('#helpButton'), dialog=page.locator('#helpDialog');
  for (const action of ['escape','outside','close']) {
    await help.focus(); await page.keyboard.press('Enter'); await dialog.waitFor();
    if(action==='escape') await page.keyboard.press('Escape');
    else if(action==='close') await page.locator('#closeHelpButton').click();
    else {
      const b=await dialog.boundingBox(), {width,height}=page.viewportSize();
      const p=[[1,1],[width-1,1],[1,height-1],[width-1,height-1]].find(([x,y])=>x<b.x || x>b.x+b.width || y<b.y || y>b.y+b.height);
      assert.ok(p,'There must be a genuine backdrop');
      await page.mouse.click(...p);
    }
    await dialog.waitFor({state:'hidden'});
    assert.ok(await help.evaluate(e=>document.activeElement===e),'restore focus to Help');
  }
}
async function verify(file,width,language) {
  const height=width===320?710:900, label=language+'-'+width;
  const ctx=await browser.newContext({locale:language,viewport:{width,height},hasTouch:width<600,
    isMobile:width<600,offline:true,acceptDownloads:true,reducedMotion:'reduce'});
  const page=await ctx.newPage(), errors=[],network=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
  const el=id=>page.locator('#'+id);
  await installCameraFixture(page); await installCompareFixture(page);
  try {
    await page.goto(pathToFileURL(path.resolve(file)).href);
    await el('createTab').waitFor(); await page.waitForFunction(()=>!document.querySelector('#startCameraButton').disabled);
    if(await page.locator('html').getAttribute('lang')!==language) await el('languageButton').click();
    await checkColdStart(page,language,label);
    assert.ok(await el('generateButton').isDisabled()); assert.ok(await el('downloadReceiptButton').isDisabled());
    assert.equal(await page.locator('body > footer').isVisible(),width>540);
    await checkDialogs(page);
    await exerciseCameraGuide(page,language);
    assert.ok(!/v\d+\.\d+\.\d+/i.test(await page.locator('header').first().innerText()),'no version in header');
    await el('helpButton').click();
    const about=page.locator('#helpDialog .dialog-body > details.build-details');
    const summary=about.locator(':scope > summary');
    const version=el('helpVersion');
    assert.equal(await about.count(),1,'one App Info disclosure, at the end of Help');
    assert.ok(await about.evaluate(e=>!e.nextElementSibling&&!e.open));
    assert.ok(await version.isHidden(),'version is collapsed by default');
    assert.equal(await summary.locator('.about-icon').count(),1);
    assert.equal(await summary.locator('.about-chevron').count(),1);
    // Chromium's dialog scroll container can initially leave the summary just off-screen.
    await summary.scrollIntoViewIfNeeded(); await summary.focus();
    await page.keyboard.press('Enter');
    assert.ok(await el('helpDialog').isVisible(),'keyboard-generated click must not close Help as backdrop');
    await version.waitFor();
    assert.equal((await version.innerText()).trim(),config.version);
    assert.equal((await el('footerVersion').textContent()).trim(),'v'+config.version);
    const utc=await page.evaluate(()=>window.StandaloneAssets.manifest.generatedAtUtc);
    assert.equal(await el('helpBuildUtc').getAttribute('datetime'),utc);
    assert.equal((await el('helpBuildUtc').innerText()).trim(),utc.slice(0,16).replace('T',' ')+' UTC');
    assert.match(await about.locator(':scope > dl').innerText(),/MIT License/);
    assert.ok(await about.locator(':scope > dl .about-row').first().evaluate(e=>getComputedStyle(e).display==='grid'));
    const expected=await page.evaluate(()=>window.StandaloneAssets.manifest.dependencies.map(dep=>[dep.package, [dep.version,dep.license].join(' · ')]));
    const libraries=about.locator('details.license-details').filter({has:el('aboutLibraries')});
    const librariesSummary=libraries.locator(':scope > summary');
    await librariesSummary.scrollIntoViewIfNeeded(); await librariesSummary.focus();
    await page.keyboard.press('Enter');
    await el('aboutLibraries').waitFor();
    const observed=await el('aboutLibraries').locator('.about-row').evaluateAll(rows=>rows.map(row=>[row.querySelector('dt').textContent,row.querySelector('dd').textContent]));
    assert.deepEqual(observed,expected);
    const license=about.locator('details.license-details').filter({has:el('appLicenseText')});
    const licenseSummary=license.locator(':scope > summary');
    await licenseSummary.scrollIntoViewIfNeeded(); await licenseSummary.focus();
    await page.keyboard.press('Enter');
    assert.ok(await el('helpDialog').isVisible(),'opening nested MIT text keeps Help open');
    await el('appLicenseText').waitFor();
    assert.equal((await el('appLicenseText').textContent()).trim(),(await fs.readFile('LICENSE','utf8')).replace(/\r\n/g,'\n').trim());
    await licenseSummary.scrollIntoViewIfNeeded(); await licenseSummary.focus();
    await page.keyboard.press('Space');
    assert.ok(await el('helpDialog').isVisible(),'closing nested MIT text keeps Help open');
    await el('appLicenseText').waitFor({state:'hidden'});
    await summary.scrollIntoViewIfNeeded(); await summary.focus();
    await page.keyboard.press('Space');
    assert.ok(await el('helpDialog').isVisible(),'closing App Info keeps Help open');
    await version.waitFor({state:'hidden'});
    await page.keyboard.press('Escape');
    assert.ok(await el('helpButton').evaluate(e=>e===document.activeElement));
    // First view: the app name stays in the header, and the workspace starts with actions.
    assert.equal(await page.locator('main h1,main > .hero,main > .app-intro,main > .task-intro').count(),0);
    assert.ok(await el('sourceDropZone').evaluate(e=>e.getBoundingClientRect().top<innerHeight/2));
    assert.ok(await el('sourceDropZone').evaluate(e=>e.compareDocumentPosition(document.querySelector('#generateButton'))&Node.DOCUMENT_POSITION_FOLLOWING));
    assert.ok(await el('generateButton').evaluate(e=>e.compareDocumentPosition(document.querySelector('#createSettings'))&Node.DOCUMENT_POSITION_FOLLOWING),'Generate is offered before optional settings');
    await el('restoreTab').click();
    assert.ok(await el('startCameraButton').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight+1),'the whole Start camera button is visible in the initial Receive viewport');
    const cameraTitle=page.locator('#restorePanel .camera-card h2');
    const cameraBody=page.locator('#restorePanel [data-i18n="cameraBody"]');
    const webpTitle=el('webpMethodTitle');
    assert.match(await cameraTitle.innerText(),language==='ja'?/カメラ/:/scan|camera/i);
    assert.match(await cameraBody.innerText(),language==='ja'?/画面|端末/:/screen|device/i);
    assert.match(await webpTitle.innerText(),/WebP/i);
    assert.ok(await webpTitle.evaluate(e=>e.compareDocumentPosition(document.querySelector('#videoDropZone'))&Node.DOCUMENT_POSITION_FOLLOWING),'WebP method has its own picker separate from the camera');
    assert.ok(await el('videoDropZone').evaluate(e=>e.getBoundingClientRect().top<innerHeight));
    assert.ok(await el('receiptCompare').isVisible());
    await el('createTab').click();
    const currentTab=async id=>assert.equal(await el(id).getAttribute('aria-selected'),'true');
    const focused=async id=>assert.ok(await el(id).evaluate(e=>e===document.activeElement));
    await el('createTab').focus(); await page.keyboard.press('ArrowRight'); await focused('restoreTab'); await currentTab('createTab');
    await page.keyboard.press('Enter'); await currentTab('restoreTab');
    await page.keyboard.press('Home'); await focused('createTab'); await currentTab('restoreTab');
    await page.keyboard.press('End'); await focused('restoreTab');
    await page.keyboard.press('ArrowLeft');await focused('createTab');
    await page.keyboard.press('Space'); await currentTab('createTab');
    // Native file picker is available via keyboard. Cancelling should leave the previous state intact.
    await el('sourceInput').focus();
    const chooser=page.waitForEvent('filechooser');
    if(width < 600) await el('sourceDropZone').tap(); else await el('sourceInput').press('Enter');
    await (await chooser).setFiles([]); assert.ok(await el('generateButton').isDisabled());
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:path.join(artifacts,label+'-create.png')});
    const subtitle=await el('brandName').evaluate(e=>({font:getComputedStyle(e).fontFamily,size:getComputedStyle(e).fontSize,visible:e.getBoundingClientRect().right<=innerWidth}));
    assert.ok(subtitle.visible); await el('languageButton').click();
    assert.deepEqual(await el('brandName').evaluate(e=>({font:getComputedStyle(e).fontFamily,size:getComputedStyle(e).fontSize,visible:e.getBoundingClientRect().right<=innerWidth})),subtitle);
    await el('languageButton').click();
    // Cancel an ordinary generation, then accept another source without a reload.
    await el('sourceInput').setInputFiles(fixture('cancel-me.bin',randomBytes(65536),'application/octet-stream'));
    await el('generateButton').click();
    await el('languageButton').click(); assert.ok(await el('generateButton').isDisabled());
    await drop(page,'#sourceFileCard',fixture('busy.txt',source));
    assert.equal(await el('sourceFileName').textContent(),'cancel-me.bin');
    await el('languageButton').click(); await el('cancelGenerateButton').click();
    await el('cancelGenerateButton').waitFor({state:'hidden'}); assert.ok(await el('createResult').isHidden());
    await page.reload(); await el('createTab').waitFor();
    // Reject an oversize file and leave the current workflow idle.
    await el('sourceInput').setInputFiles(fixture('oversize.bin',Buffer.alloc(1048577),'application/octet-stream'));
    assert.ok(await el('generateButton').isDisabled()); assert.ok(await el('sourceDropZone').isVisible());
    // Dispatch drag events with DataTransfer, keeping the native picker as an independent path.
    await drop(page,'#sourceDropZone',fixture('first.txt',Buffer.from('first')));
    assert.equal(await el('sourceFileName').textContent(),'first.txt');
    await drop(page,'#sourceFileCard',fixture(sourceName,source));
    assert.equal(await el('sourceFileName').textContent(),sourceName);
    await el('generateButton').click(); await el('createResult').waitFor({timeout:30000});
    const webp=await download(page,'#downloadVideoButton');
    assert.match(webp.name,/\.webp$/i); assert.equal(webp.bytes.toString('ascii',8,12),'WEBP');
    // Replacement cancelled after generating must keep the previous file and result.
    await drop(page,'#sourceFileCard',fixture('replacement.txt',Buffer.from('second')));
    await el('appConfirmCancel').click(); assert.equal(await el('sourceFileName').textContent(),sourceName);
    assert.ok(await el('createResult').isVisible());
    await el('restoreTab').click(); await el('videoInput').setInputFiles(fixture('not-an-animation.txt',source));
    assert.ok(await el('scanButton').isDisabled()); assert.ok(await el('videoDropZone').isVisible());
    const first=await restore(page,webp.bytes);
    await drop(page,'#videoFileCard',fixture('second.webp',webp.bytes,'image/webp'));
    await el('appConfirmCancel').click();assert.equal(await el('videoFileName').textContent(),'notes.webp');
    assert.ok(await el('restoreResult').isVisible());
    await drop(page,'#videoFileCard',fixture('second.webp',webp.bytes,'image/webp'));
    await el('appConfirmOk').click();assert.equal(await el('videoFileName').textContent(),'second.webp');
    assert.ok(await el('downloadRestoredButton').isDisabled());
    await el('scanButton').click();await el('restoreResult').waitFor();
    // Cancel reset via Escape, relocalize, confirm the immutable receipt, then reset and repeat.
    await el('resetRestoreButton').click(); await page.keyboard.press('Escape');
    assert.ok(await el('restoreResult').isVisible());
    await el('languageButton').click();assert.deepEqual((await download(page,'#downloadReceiptButton')).bytes,first);
    await el('languageButton').click();
    await el('resetRestoreButton').click();await el('appConfirmOk').click();assert.ok(await el('downloadRestoredButton').isDisabled());
    assert.deepEqual(await restore(page,webp.bytes),first);
    await exerciseReceiptCompare(page,{receipt:first,source,language});
    await page.reload();await el('createTab').waitFor();assert.equal(await page.locator('html').getAttribute('lang'),language);
    assert.ok(await el('generateButton').isDisabled());assert.ok(await el('downloadRestoredButton').isDisabled());
    assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
    console.log('PASS',file,label,'offline create/download/restore/reset/receipts; keyboard and language; no external HTTP(S) or console errors');
  } finally {await ctx.close();}
}
let browser;
(async()=>{
  await fs.mkdir(artifacts,{recursive:true});
  browser=await chromium.launch(process.env.OPTICAL_CHROMIUM?{executablePath:process.env.OPTICAL_CHROMIUM}:{});
  const file=process.argv[2]||'dist/index.html';
  for(const [w,l] of [[1280,'en'],[320,'ja']]) await verify(file,w,l);
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{if(browser)await browser.close();});
