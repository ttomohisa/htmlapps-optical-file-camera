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
  const introduction=copy.locator('#transferPurpose');
  const purpose=(await introduction.innerText()).trim();
  const concepts=language==='ja'?
    [/ファイル/,/別の端末|ほかの端末/,/QR/] : [/file/i,/another device|other device|second device|nearby device/i,/QR/];
  for(const concept of concepts) assert.match(purpose,concept,label+': first-use purpose');
  assert.equal(await copy.locator('p').count(),1,label+': keep detailed receiver instructions in Receive');
  const lines=await introduction.evaluate(e=>{
    const range=document.createRange(); range.selectNodeContents(e);
    return new Set(Array.from(range.getClientRects()).filter(r=>r.height&&r.width).map(r=>Math.round(r.top))).size;
  });
  assert.ok(lines>=1&&lines<=2,label+': introduction must fit within two rendered lines, found '+lines);
  assert.match(await page.locator('#sourceDropZone .drop-body').innerText(),/1 MiB/,label+': size limit stays next to its file picker');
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
