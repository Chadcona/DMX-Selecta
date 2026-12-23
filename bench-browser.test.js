'use strict';
// Optional UI regression check with playwright-core and Chrome. Only file
// URLs in an isolated profile are needed. Never start the hardware server.
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright-core');

async function test(){
  const browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream']});
  try{
    const page=await browser.newPage({offline:true});
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    const click=id=>page.locator('#'+id).click();
    const choose=name=>page.getByRole('button',{name,exact:true}).click();
    const looks=page.locator('#looks button');
    await page.goto(pathToFileURL(__dirname+'/bench.html').href);
    assert.equal(await page.inputValue('#mode'),'demo');
    await choose('Live');
    assert.equal(await page.textContent('#roomOrder'),'Horizontal · 4 → 7 → 1');
    assert.match(await page.textContent('#orderHint'),/Example lights/);
    assert(await page.isDisabled('#play'));
    await choose('Rig');await click('arm');await click('scan');
    await page.waitForFunction(()=>document.querySelector('#count').textContent==='3 mapped');
    await choose('Live');await click('play');
    await click('hold');
    assert.equal(await page.textContent('#hold'),'Unlock colour');
    await choose('Duo');
    assert.equal(await page.locator('#looks button:enabled').count(),0);
    await looks.first().evaluate(button=>button.click());
    assert.equal(await page.textContent('#colourName'),'Blue');
    await click('hold');
    await page.locator('details:has(#dwell) summary').click();
    await page.selectOption('#dwell','120');
    await looks.first().click();
    assert.match(await page.textContent('#legName'),/^Holding /);
    await click('hold');
    assert(await page.isDisabled('#dwell'));
    await click('hold');
    await page.selectOption('#dwell','0');
    await page.locator('details:has(#dwell) summary').click();
    await page.waitForFunction(()=>document.querySelector('#phase').textContent==='1%');
    await click('hold');
    const frozen=await page.getAttribute('#ribbon','style');
    await click('star');await choose('Saved');
    assert.equal(await looks.count(),1);
    assert(await looks.first().isDisabled());
    await choose('Inward');await choose('Trio');
    await page.locator('#chaseLooks summary').click();
    const beforePreview=await page.inputValue('#effect');
    await click('previewChases');
    assert.equal(await page.locator('.sampleRow i').count(),56);
    assert.equal(await page.locator("#chaseCards").evaluate(cards=>cards.getAnimations({subtree:true}).filter(a=>a.effect.target.matches(".sampleRow i")).length),56);
    assert.equal(await page.inputValue('#effect'),beforePreview);
    assert.equal(await page.getAttribute('#ribbon','style'),frozen);
    await page.locator('#chaseLooks summary').click();
    await page.waitForSelector('.sampleRow',{state:'detached'});
    await page.locator('#chaseLooks summary').click();
    await page.waitForSelector('.sampleRow');
    await page.selectOption('#cycleSeconds','10');
    for(const card of await page.locator('#chaseCards button').all()){
      await card.click();
      assert.equal(await card.getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('#chaseCards [aria-pressed=true]').count(),1);
      assert.equal(await page.inputValue('#cycleSeconds'),'10');
      assert.equal(await page.inputValue('#master'),'100');
    }
    await page.setViewportSize({width:375,height:812});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.locator('#beams summary').click();
    for(const name of ['Wings','Wave']){
      await choose(name);
      assert.deepEqual(await page.locator('#beamChoices [aria-pressed=true]').allTextContents(),[name]);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    assert.equal(await page.inputValue('#cycleSeconds'),'10');
    await page.selectOption('#beamRate','2');
    await page.waitForFunction(()=>document.querySelector('#beamStatus').textContent.includes('2× chase'));
    assert.equal(await page.inputValue('#cycleSeconds'),'10');
    await click('previewChases');
    assert.equal(await page.locator('.sampleRow').count(),0);
    await page.locator('#depthDemo summary').click();
    assert.match(await page.textContent('#orderHint'),/Mapped lights/);
    await choose('To rear');
    assert.equal(await page.textContent('#roomOrder'),'To rear · 1 → 4 → 7');
    const marker=page.locator('#floorLanes button').filter({hasText:'4'});
    await marker.press('Home');
    assert.equal(await page.textContent('#roomOrder'),'To rear · 1 + 4 → 7');
    await click('defaultRoom');
    await click('heightView');
    for(const direction of ['Rear climb','Stage dive']){
      await choose(direction);
      assert.equal(await page.inputValue('#effect'),direction);
      assert.equal(await page.textContent('#roomOrder'),direction+' · '+(direction==='Rear climb'?'1 → 4 → 7':'7 → 4 → 1'));
      assert.equal(await page.getAttribute('#heightView','aria-pressed'),'true');
      assert.equal(await page.getAttribute('#ribbon','style'),frozen);
    }
    await choose('Breath');
    assert.equal(await page.inputValue('#effect'),'Pulse');
    assert.equal(await page.inputValue('#pulseWidth'),'Wide');
    assert.equal(await page.inputValue('#floor'),'25');
    await page.locator('#chaseTune summary').click();
    await click('resetChase');
    assert.equal(await page.locator('#chaseCards [aria-pressed=true]').count(),0);
    assert.equal(await page.locator('#looks button:enabled').count(),0);
    assert.equal(await page.getAttribute('#ribbon','style'),frozen);
    assert.match(await page.textContent('#state'),/playing/);
    await click('hold');
    await page.waitForFunction(old=>document.querySelector('#ribbon').getAttribute('style')!==old,frozen);
    assert(await looks.first().isEnabled());
    await click('hold');
    await page.locator('#mix summary').click();
    await page.selectOption('#mixFirst','Amber');
    await page.selectOption('#mixThird','Pink');
    assert(await page.isDisabled('#applyMix'));
    await click('hold');
    await page.selectOption('#mixNext','Pink');
    assert(await page.isDisabled('#applyMix'));
    await page.selectOption('#mixNext','Green');
    assert.notEqual(await page.textContent('#colourName'),'Amber → Green → Pink');
    await click('applyMix');await click('star');
    assert.equal(await page.textContent('#colourName'),'Amber → Green → Pink');
    await page.keyboard.press('Escape');
    assert.match(await page.textContent('#state'),/disarmed/);
    await page.waitForFunction(()=>document.querySelector('#beamStatus').textContent.includes('Waiting for chase'));
    await page.reload();await choose('Live');await choose('Saved');
    await looks.first().click();
    assert.equal(await page.textContent('#colourName'),'Amber → Green → Pink');
    assert.match(await page.textContent('#state'),/disarmed/);
    assert.deepEqual(errors,[]);
    console.log('Solid and blend locks, bank changes, chase controls, resume and blackout passed');
  }finally{await browser.close()}
}
test().catch(err=>{console.error(err);process.exitCode=1});
