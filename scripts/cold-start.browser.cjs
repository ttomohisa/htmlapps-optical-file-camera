'use strict';
const assert=require('node:assert/strict');
async function checkColdStart(page,language,label) {
  const copy=page.locator('main > .transfer-orientation');
  assert.ok(await copy.evaluate(e=>e.nextElementSibling?.classList.contains('work-head')),label+': guidance is before the tabs');
  assert.equal(await copy.locator('h1,h2,h3,h4,h5,h6').count(),0,label+': plain working copy, not a heading');
  assert.ok(await copy.evaluate(e=>{const style=getComputedStyle(e);return style.boxShadow==='none'&&style.borderTopWidth==='0px'&&style.backgroundColor==='rgba(0, 0, 0, 0)';}),label+': orientation is not an extra card');
  assert.ok(await page.locator('#createPanel').isVisible(),label+': starts on the sender workspace');
  assert.ok(await page.locator('#restorePanel').isHidden(),label+': no tab switched');
  assert.ok(await page.locator('#helpDialog').isHidden(),label+': Help need not be opened');
  assert.equal(await page.locator('main h1,main > .hero,main > .app-intro,main > .task-intro').count(),0,label+': no second app heading or hero');
  const purpose=(await copy.locator('#transferPurpose').innerText()).trim();
  const receiving=(await copy.locator('#transferReceive').innerText()).trim();
  const purposeChecks=language==='ja'?
    [/ファイル/,/1 MiB|小さな/,/別の端末/,/QR/] : [/file/i,/1 MiB|small/i,/another device|other device|second device|nearby device/i,/QR/];
  const receiveChecks=language==='ja'?
    [/受け取る(端末|側).*Optical File/,/(送り手|渡す側).*画面/,/QR/,/カメラ.*読/,/WebP.*選.*元のファイル/]:
    [/Optical File.*receiv|receiv.*Optical File/i,/send.*screen/i,/QR/,/camera/i,/choose.*WebP.*original file|original file.*choose.*WebP/i];
  for(const concept of purposeChecks)assert.match(purpose,concept,label+': first-use purpose');
  for(const concept of receiveChecks)assert.match(receiving,concept,label+': receiver steps and fallback');
  if(page.viewportSize().height>=560){
    const viewport=page.viewportSize();
    for(const locator of [copy,page.locator('#sourceDropZone .drop-title'),page.locator('#generateButton')]){
      const rect=await locator.boundingBox();
      assert.ok(rect&&rect.y>=-1&&rect.y+rect.height<=viewport.height+1&&rect.x>=-1&&rect.x+rect.width<=viewport.width+1,
        label+': first-use copy and visible file choice fit without scrolling '+JSON.stringify(rect));
    }
  }
}
module.exports={checkColdStart};
