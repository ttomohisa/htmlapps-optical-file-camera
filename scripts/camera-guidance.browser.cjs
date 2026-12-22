'use strict';
const assert = require('node:assert/strict');

// Model browser media replies deterministically, not hardware capture.
async function installCameraFixture(page) {
  await page.addInitScript(() => {
    const media = navigator.mediaDevices;
    if (!media) return;
    const capture = media.getUserMedia.bind(media);
    const ui = {response:'native', arity:0, result:null, resolve:null, reject:null};
    window.__cameraFixture=ui;
    media.getUserMedia=(constraints)=>{
      ui.arity++;
      if(ui.response==='native') return capture(constraints);
      if(ui.response!=='pending') {
        return Promise.reject(new DOMException('Synthetic details must not be exposed',ui.response));
      }
      return new Promise((resolve,reject)=>{
        ui.resolve=()=>{
          const canvas=document.createElement('canvas');
          canvas.width=320;canvas.height=240;canvas.getContext('2d').fillRect(0,0,320,240);
          ui.result=canvas.captureStream(24);
          resolve(ui.result);
        };
        ui.reject=()=>reject(new DOMException('Stale synthetic error','NotAllowedError'));
      });
    };
  });
}

async function exerciseCameraGuide(page,language) {
  const el=id=>page.locator('#'+id);
  const hidden=()=>el('cameraFeedback').waitFor({state:'hidden'});
  const set=value=>page.evaluate(value=>window.__cameraFixture.response=value,value);
  const feedback=async response=>{
    await set(response);
    await el('startCameraButton').click();
    await el('cameraFeedback').waitFor();
    assert.ok(await el('startCameraButton').isEnabled(), 'failure must allow a retry');
    assert.ok(await el('videoDropZone').isVisible(), 'WebP fallback remains visible');
    const title=await el('cameraFeedbackTitle').innerText(), text=await el('cameraFeedbackText').innerText();
    assert.ok(title && text);
    assert.doesNotMatch(title+' '+text,/Synthetic details/);
    assert.match(text,/WebP/i);
    return title;
  };
  await el('restoreTab').click();
  const missing=await feedback('NotFoundError');
  assert.match(missing, language==='ja'?/カメラ/:/camera/i);
  const denied=await feedback('NotAllowedError');
  assert.notEqual(missing,denied,'camera absent and permission refused must have different messages');
  const blocked=await feedback('SecurityError');
  assert.equal(blocked,denied);
  const busy=await feedback('NotReadableError');
  assert.notEqual(busy,missing);
  assert.notEqual(busy,denied);
  await el('languageButton').click();
  assert.notEqual(await el('cameraFeedbackTitle').innerText(),busy,'visible camera feedback relocalizes');
  await el('languageButton').click();
  assert.equal(await el('cameraFeedbackTitle').innerText(),busy);
  // On departure, a queued camera acquisition cannot mount a stream or replace UI.
  for(const operation of ['resolve','reject']) {
    await set('pending');
    const previous=await page.evaluate(()=>window.__cameraFixture.arity);
    await el('startCameraButton').click();
    await page.waitForFunction(previous=>window.__cameraFixture.arity===previous+1,previous);
    assert.ok(await el('startCameraButton').isDisabled(),'only one pending acquisition');
    await el('startCameraButton').dispatchEvent('click');
    assert.equal(await page.evaluate(()=>window.__cameraFixture.arity),previous+1,'even a duplicate dispatched click cannot start a second request');
    await el('createTab').click();
    await page.evaluate(operation=>window.__cameraFixture[operation](),operation);
    if(operation==='resolve') await page.waitForFunction(()=>window.__cameraFixture.result?.getTracks().every(t=>t.readyState==='ended'));
    await el('restoreTab').click(); await hidden();
    assert.ok(await el('cameraStage').isHidden());
    assert.ok(await el('startCameraButton').isEnabled());
  }
  const unsupported=[];
  for(const isSecureContext of [true,false]) {
    await page.evaluate(isSecureContext=>{
      if(!window.__cameraFixture.original) {
        window.__cameraFixture.original=navigator.mediaDevices.getUserMedia;
        window.__cameraFixture.secureDescriptor=Object.getOwnPropertyDescriptor(window,'isSecureContext');
      }
      navigator.mediaDevices.getUserMedia=undefined;
      Object.defineProperty(window,'isSecureContext',{value:isSecureContext,configurable:true});
    },isSecureContext);
    await el('startCameraButton').click();
    await el('cameraFeedback').waitFor();
    unsupported.push(await el('cameraFeedbackTitle').innerText());
    assert.match(await el('cameraFeedbackText').innerText(),/WebP/i);
  }
  assert.notEqual(unsupported[0],unsupported[1],'current page is not secure vs browser lacks the API');
  await page.evaluate(()=>{
    if(window.__cameraFixture.secureDescriptor)Object.defineProperty(window,'isSecureContext',window.__cameraFixture.secureDescriptor);
    else delete window.isSecureContext;
    navigator.mediaDevices.getUserMedia=window.__cameraFixture.original;
    window.__cameraFixture.response='native';
  });
  await el('createTab').click();
  console.log('PASS camera guidance',language,'mapped unavailable/denied/busy reports, checks WebP fallback and discards stale replies');
}

module.exports={installCameraFixture,exerciseCameraGuide};
