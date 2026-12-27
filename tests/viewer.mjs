import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

export async function checkViewer(open,host,engine) {
  const root=process.env.CHIRPY_RESULTS || '.work';
  const wide={width:1080,height:768}, phone={width:390,height:844};
  const page=await open(wide,1,true);
  const results={engine,version:page.context().browser().version(),touch:[]};
  const gallery=page.locator('#ch-gallery');
  const first=page.locator('main .content a.popup').first();
  const viewer=page.locator('dialog.ch-viewer[open]');
  const photo=gallery.locator('.ch-original.ch-loaded');
  const stage=viewer.locator('.ch-stage');
  const button=label=>viewer.getByRole('button',{name:label,exact:true});
  const percent=()=>viewer.locator('output').evaluate(el=>parseInt(el.textContent));
  const snap=name=>page.screenshot({path:path.join(root,'screenshots','viewer-'+engine+'-'+name+'.png'),animations:'disabled'});
  const url=host+'?post=2&reading=1';
  const close=async trigger=>{
    await page.keyboard.press('Escape');
    await page.locator('.ch-viewer').waitFor({state:'detached'});
    assert(await trigger.evaluate(el=>el===document.activeElement),'return focus');
  };
  const wheel=async(target,name)=>{
    const before=await target.boundingBox();
    const rect=await stage.boundingBox();
    const x=Math.round(rect.x+rect.width/2+Math.min(40,before.width/5)),y=Math.round(rect.y+rect.height/2);
    await page.mouse.move(x,y);
    await page.mouse.wheel(0,-540);
    await page.waitForFunction(()=>parseInt(document.querySelector('.ch-tools output').textContent)>100);
    const after=await target.boundingBox();
    const error=Math.abs((x-before.x)*after.width/before.width+after.x-x);
    const grew=after.width>rect.width+80;
    results[name]={width:before.width,zoom:await percent(),error,anchored:grew};
    assert(grew,'the sample must exceed the stage width after zoom');
    assert(error<2,'wheel focus '+error);
    assert(after.width>before.width);
    await page.mouse.down();
    await page.mouse.move(x-90,y+10,{steps:6});
    await page.mouse.up();
    assert((await target.boundingBox()).x < after.x-20,'pan after wheel');
    await page.keyboard.press('0');
    assert.equal(await percent(),100);
  };
  const pinch=async name=>{
    if (engine!=='chromium') return;
    const session=await page.context().newCDPSession(page);
    const rect=await stage.boundingBox();
    const x=Math.round(rect.x+rect.width/2),y=Math.round(rect.y+rect.height/2);
    const dispatch=(type,...xs)=>session.send('Input.dispatchTouchEvent',{
      type,touchPoints:xs.map((x,i)=>({id:i+1,x,y}))
    });
    await dispatch('touchStart',x-35,x+35);
    for(const d of [50,70,90,105]) await dispatch('touchMove',x-d,x+d);
    await dispatch('touchEnd');
    const level=await percent();
    assert(Math.abs(level-300)<=1,'two contacts '+level);
    assert.equal(await page.evaluate(()=>visualViewport.scale),1);
    const layer=stage.locator('.ch-canvas');
    const left=(await layer.boundingBox()).x;
    await dispatch('touchStart',x);
    await dispatch('touchMove',x-80);
    await dispatch('touchMove',x-115);
    await dispatch('touchCancel');
    assert((await layer.boundingBox()).x<left-60,'one finger pans a zoomed item');
    await page.setViewportSize({width:844,height:390});
    await page.waitForFunction(()=>document.querySelector('.ch-stage').clientWidth>800);
    assert.equal(await percent(),level);
    await page.setViewportSize(phone);
    await page.keyboard.press('0');
    for (let i=0;i<2;i++) {
      await dispatch('touchStart',x);
      await dispatch('touchEnd');
    }
    assert.equal(await percent(),200,'double tap');
    await page.keyboard.press('0');
    results.touch.push({name,pinch:level,doubleTap:200});
    await session.detach();
  };
  try {
    await page.goto(url+'&viewer_download=1');
    assert.equal(await page.locator('main .content a.popup').count(),3);
    await first.click();
    await photo.waitFor();
    assert.equal(await gallery.locator('.ch-caption').textContent(),'湖边的日落');
    assert.equal(await gallery.locator('.ch-counter').textContent(),'1 / 3');
    assert(await button('下载原图').isVisible());
    const scroll=await page.evaluate(()=>scrollY);
    await snap('image');
    await wheel(photo,'image');
    await stage.dblclick();
    assert.equal(await percent(),200);
    await page.keyboard.press('ArrowRight');
    assert.match(await photo.getAttribute('src'),/landscape/);
    await stage.dblclick();
    assert.equal(await percent(),100);
    await button('原始尺寸').click();
    assert(Math.abs((await photo.boundingBox()).width-1200)<1);
    for (const [axis,key] of [['宽','width'],['高','height']]) {
      await button('适应'+axis+'度').click();
      assert(Math.abs((await photo.boundingBox())[key]-(await stage.boundingBox())[key])<1);
    }
    await button('适应窗口').click();
    await page.keyboard.press('ArrowRight');
    assert.match(await photo.getAttribute('src'),/portrait/);
    await button('上一张').click();
    await photo.waitFor();
    if (engine==='chromium' && await button('全屏').isVisible()) {
      await button('全屏').click();
      await button('退出全屏').click();
      await page.waitForFunction(()=>!document.fullscreenElement);
      results.fullscreen=true;
    }
    await close(first);
    assert(Math.abs(scroll-await page.evaluate(()=>scrollY))<=1,'close without moving article');
    await page.setViewportSize(phone);
    await page.goto(url+'&viewer_max=4&viewer_caption=0');
    await first.click();
    await photo.waitFor();
    assert.equal(await gallery.locator('.ch-caption').textContent(),'');
    assert.equal(await button('下载原图').count(),0);
    for(let i=0;i<13;i++) await page.keyboard.press('=');
    assert.equal(await percent(),400);
    for(let i=0;i<17;i++) await page.keyboard.press('-');
    assert.equal(await percent(),25);
    await page.keyboard.press('0');
    await pinch('image');
    await page.mouse.move(290,380);
    await page.mouse.down();
    await page.mouse.move(110,380,{steps:6});
    await page.mouse.up();
    assert.match(await photo.getAttribute('src'),/portrait/);
    await close(first);
    await page.goto(host+'?post=9&justDiagram=1&zoom=1&viewer=off&viewer_download=1');
    const trigger=page.locator('.ch-diagram-trigger');
    await trigger.waitFor();
    const original=await page.locator('main pre.mermaid svg').elementHandle();
    await trigger.click();
    const svg=viewer.locator('pre.mermaid svg');
    await svg.waitFor();
    assert(await original.evaluate(el=>el.closest('dialog')?.id==='ch-diagram'));
    await wheel(svg,'diagram');
    await pinch('diagram');
    await snap('diagram');
    if (engine==='chromium') {
      const [download]=await Promise.all([page.waitForEvent('download'),button('下载图表 SVG').click()]);
      assert.equal(download.suggestedFilename(),'mermaid.svg');
      const xml=fs.readFileSync(await download.path(),'utf8');
      assert.match(xml,/^<svg/);
      assert.doesNotMatch(xml,/<script|onload=|language-mermaid/i);
    }
    await close(trigger);
    assert(await original.evaluate(el=>!!el.closest('main')));
    await page.goto(url+'&viewer=legacy');
    await first.click();
    await page.locator('.glightbox-container').waitFor();
    assert.equal(await page.locator('.ch-viewer,script[src*="viewer.js"]').count(),0);
    await page.goto(url+'&viewer=off');
    assert.match(await first.getAttribute('href'),/landscape/);
    assert.equal(await page.locator('script[src*="glightbox"],script[src*="viewer.js"]').count(),0);
    await page.goto(url);
    await first.evaluate(a=>a.href=a.href+'?original');
    await page.route('**/landscape.svg?original',route=>route.fulfill({body:'',contentType:'image/svg+xml'}),{times:1});
    await first.click();
    await button('重试加载原图').click();
    await photo.waitFor();
    await close(first);
    await page.goto(host+'?post=2&complex=1&zoom=1&viewer=legacy');
    await page.locator('.ch-diagram-trigger').first().waitFor({timeout:12000});
    assert.equal(await page.locator('script[data-diagram]:not([data-gallery])').count(),1);
    assert.equal(await page.locator('script[src*="/glightbox.min.js"]').count(),1);
    await page.locator('.ch-diagram-trigger').first().click();
    await viewer.locator('svg').first().waitFor();
    assert.equal(await page.locator('.glightbox-container').count(),0);
    await close(page.locator('.ch-diagram-trigger').first());
    fs.writeFileSync(path.join(root,'viewer-'+engine+'.json'),JSON.stringify(results,null,2));
    console.log('Image and Mermaid viewer gestures, recovery and modes passed.',results);
  } finally { await page.close(); }
}
