import assert from 'node:assert/strict';
import fs from 'node:fs';
import {sampleImage} from './article.mjs';

const ready=page=>page.evaluate(async()=>{
  await document.fonts.ready;
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
});
const layout=page=>page.evaluate(()=>{
  const root=document.querySelector('main .content');
  const boxes=[...root.querySelectorAll('img,h2')].map(img=>{
    const {top,width,height}=img.getBoundingClientRect();
    return [top+scrollY,width,height];
  });
  return {boxes,height:root.offsetHeight,overflow:document.documentElement.scrollWidth-innerWidth};
});
async function slowPictures(open,host,engine) {
  const results=[];
  for (const width of [390,1440]) for (const flags of ['','&dimensions','&previews','&dimensions&previews']) {
    const page=await open({width,height:width===390?844:960});
    let release;
    const held=new Promise(resolve=>{release=resolve;});
    let timedOut=false;
    const timer=setTimeout(()=>{timedOut=true;release();},8000);
    if (process.env.CHIRPY_TRACE) console.log('holding',engine,width,flags);
    const requests=[];
    await page.route('**/content/uploadfile/202612/*',async route=>{
      const file=new URL(route.request().url()).pathname.split('/').pop();
      requests.push(file);
      if (!file.startsWith('thum-')) await held;
      return route.fulfill({contentType:'image/svg+xml',body:sampleImage(file==='portrait.jpg'?'portrait':'landscape')});
    });
    try {
      await page.goto(host+'?post=2&photos&reader'+flags,{waitUntil:'domcontentloaded'});
      const image=page.locator('main .content img[alt="横图"]');
      await image.waitFor({state:'attached'});
      if (process.env.CHIRPY_TRACE) console.log('dom');
      if (flags.includes('previews')) await page.waitForSelector('.img-link.ch-thumb');
      // WebKit waits for the window load event in fonts.ready while images are held.
      await page.evaluate(async()=>{
        await Promise.all([...document.fonts].filter(f=>f.status==='loading').map(f=>f.loaded));
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      });
      const from=await layout(page);
      assert(!timedOut,'Delayed sample completed before pre-load measurement');
      release();
      if (process.env.CHIRPY_TRACE) console.log('released');
      for (const pic of await page.locator('main .content img').all()) {
        await pic.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
        await page.waitForFunction(el=>el.complete && el.naturalWidth>0,await pic.elementHandle());
        await pic.evaluate(el=>el.decode());
      }
      await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
      await ready(page);
      const to=await layout(page);
      assert.equal(to.boxes.length,5);
      assert.equal(requests.includes('thum-lake.jpg'),flags.includes('previews'));
      assert.equal(await page.locator('.ch-thumb,main .content .shimmer,main .content .ch-img-error').count(),0);
      assert(to.overflow<=0);
      if (flags.includes('dimensions')) {
        for (const [i,box] of to.boxes.entries()) for(const [j,n] of box.entries())
          assert(Math.abs(from.boxes[i][j]-n)<=1,JSON.stringify({width,flags,from,to}));
        assert(Math.abs(to.height-from.height)<=1);
      }
      results.push({width,flags:flags||'default',before:from.height,after:to.height});
      if (flags==='&dimensions&previews' && width===390) {
        await image.click();
        await page.waitForSelector('#ch-gallery .ch-original.ch-loaded');
        await page.setViewportSize({width:844,height:390});
        await page.emulateMedia({colorScheme:'dark'});
        await page.keyboard.press('Escape');
        await page.waitForSelector('#ch-gallery',{state:'detached'});
        assert((await layout(page)).overflow<=0);
      }
    } finally {clearTimeout(timer);release(); await page.close();}
  }
  const folder=process.env.CHIRPY_RESULTS || '.work';
  fs.writeFileSync(folder+'/stability-'+engine+'.json',JSON.stringify(results,null,2)+'\n');
}

async function bookmarks(open,host) {
  const page=await open({width:390,height:844});
  const url=host+'?post=2&bookmark&reader';
  const key='chirpy:reading:/blog/:2';
  await page.goto(url);
  const target=page.getByText('目标段落。',{exact:true});
  await ready(page);
  await target.evaluate(el=>scrollTo({top:scrollY+el.getBoundingClientRect().top-60,behavior:'instant'}));
  await page.goto(host);
  const mark=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert(mark.section && mark.block===3 && Number.isInteger(mark.hint) && mark.fraction>0);
  await page.goto(url+'&edited');
  await page.waitForFunction(()=>[...document.querySelectorAll('main .content p')].some(p=>
    p.textContent==='目标段落。' && Math.abs(p.getBoundingClientRect().top-60)<3));
  await page.setViewportSize({width:844,height:390});
  await ready(page);
  assert(Math.abs((await target.boundingBox()).y-60)<4);
  // Late content above the target shifts the document, not the visible paragraph.
  await page.evaluate(()=>document.querySelector('main .content p').style.height='530px');
  await page.waitForFunction(()=>[...document.querySelectorAll('main .content p')].some(p=>
    p.textContent==='目标段落。' && Math.abs(p.getBoundingClientRect().top-60)<4));
  await page.goto(url+'#'+encodeURIComponent('结语'));
  await page.waitForFunction(()=>Math.abs(document.querySelector('main .content h2:last-of-type').getBoundingClientRect().top)<130);
  await page.goto(host);
  for(const saved of [{fraction:.45},{fraction:.45,section:'gone',block:12,offset:44}]) {
    await page.evaluate(({key,saved})=>localStorage.setItem(key,JSON.stringify({...saved,time:Date.now()})),{key,saved});
    await page.goto(url);
    await page.waitForFunction(()=>{
      const r=document.querySelector('main .content').getBoundingClientRect();
      return Math.abs((64-r.top)/(r.height-innerHeight+64)-.45)<.01;
    });
    await page.goto(host);
  }
  await page.evaluate(k=>localStorage.removeItem(k),key);
  await page.goto(url+'&protected');
  await target.evaluate(el=>el.scrollIntoView());
  await page.goto(host);
  assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),null);
  await page.close();
}

async function deferredModes(open,host) {
  for(const flag of ['delayMath','delayDiagram']) {
    const page=await open({width:390,height:844});
    const diagram=flag==='delayDiagram';
    const calls=[];
    page.on('request',r=>calls.push(new URL(r.url()).pathname));
    await page.goto(host+'?post=2&distant&'+flag);
    await page.waitForSelector(diagram?'main mjx-container':'main .mermaid svg',{timeout:15000});
    const file=diagram?'mermaid.min.js':'tex-chtml.js';
    const count=()=>calls.filter(v=>v.endsWith('/'+file)).length;
    assert.equal(count(),0);
    await page.locator('main .content h2').nth(1).evaluate(el=>el.scrollIntoView({behavior:'instant'}));
    await page.waitForSelector(diagram?'main .mermaid svg':'main mjx-container',{timeout:15000});
    assert.equal(count(),1);
    await page.close();
  }
  const page=await open({width:390,height:844});
  await page.route('**/tex-chtml.js*',r=>r.abort());
  await page.goto(host+'?post=2&distant&delayMath');
  await page.locator('main .content h2').nth(1).evaluate(el=>el.scrollIntoView({behavior:'instant'}));
  await page.waitForSelector('main [data-ch-render-error]',{timeout:7000});
  assert.match(await page.locator('main [data-ch-render-error]').first().textContent(),/x\^2/);
  await page.close();
}

async function lateMedia(open,host,engine) {
  const metrics=[];
  for (const width of [390,1440]) {
    const page=await open({width,height:width===390?844:960});
    const remote=[];
    const svg={contentType:'image/svg+xml',body:sampleImage('landscape')};
    await page.route('**/blog/*.jpg',r=>r.fulfill(svg));
    await page.route('**/media.example.org/**',r=>{
      remote.push(r.request().url());
      return r.fulfill(svg);
    });
    await page.goto(host+'?post=2&policy&privacy&viewer_download=1');
    await ready(page);
    const consent=page.locator('main .content button.ch-consent');
    assert.equal(await consent.count(),5);
    assert.deepEqual(remote,[]);
    await consent.first().focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('img[alt="远程"]')?.naturalWidth>0);
    assert.deepEqual(remote,['https://media.example.org/test.png']);
    assert.equal(await consent.count(),4);
    await page.locator('a.popup img[alt="远程"]').click();
    await page.locator('#ch-gallery .ch-original.ch-loaded').waitFor();
    assert.equal(await page.locator('#ch-gallery [aria-label="下载原图"]:visible').count(),0);
    await page.keyboard.press('Escape');
    await page.locator('#ch-gallery').waitFor({state:'detached'});
    await page.addInitScript(()=>{
      window.shift=0;
      if (PerformanceObserver.supportedEntryTypes.includes('layout-shift')) {
        new PerformanceObserver(list=>{
          for (const e of list.getEntries()) if (!e.hadRecentInput) window.shift+=e.value;
        }).observe({type:'layout-shift',buffered:true});
      } else window.shift=null;
    });
    for (const flags of ['','&dimensions','&image_ratio=1','&steady','&image_ratio=1&steady&fail']) {
      let release;
      const held=new Promise(resolve=>{release=resolve;});
      const timer=setTimeout(release,9000);
      const match='**/content/uploadfile/202612/**';
      await page.route(match,async route=>{
        await held;
        const portrait=route.request().url().includes('portrait');
        return route.fulfill({contentType:'image/svg+xml',body:flags.includes('fail')?'':sampleImage(portrait?'portrait':'landscape')});
      });
      try {
        await page.goto(host+'?post=2&photos'+flags,{waitUntil:'domcontentloaded'});
        await page.waitForSelector('main .content .img-link',{state:'attached'});
        // Isolate the optional correction from each engine's own scroll anchoring.
        await page.addStyleTag({content:'html,body,main,*{overflow-anchor:none!important;scroll-behavior:auto!important}'});
        const target=page.locator('main .content p').filter({hasText:'阅读笔记'}).nth(2);
        await page.evaluate(async()=>Promise.all([...document.fonts].filter(f=>f.status==='loading').map(f=>f.loaded)));
        await target.evaluate(el=>scrollBy({top:el.getBoundingClientRect().top-82,behavior:'instant'}));
        await page.waitForTimeout(350);
        const top=()=>target.evaluate(el=>el.getBoundingClientRect().top);
        const before=await top();
        const placeholders=await page.locator('main .content img[data-ch-space]').count();
        assert.equal(placeholders,flags.includes('image_ratio')?3:0);
        release();
        await page.waitForFunction(()=>[...document.querySelectorAll('main .content img')].every(i=>i.complete));
        await ready(page);
        await page.waitForTimeout(220);
        const delta=await top()-before;
        metrics.push({width,flags:flags||'default',before,delta,shiftSum:await page.evaluate(()=>window.shift)});
        if (flags.includes('steady') || flags.includes('dimensions')) assert(Math.abs(delta)<=1,JSON.stringify(metrics));
        assert.equal(await page.locator('main .content img[data-ch-space]').count(),0);
        if (flags.includes('steady')) {
          await page.keyboard.press('PageDown');
          await page.waitForTimeout(400);
          assert(await top()<before-20,'release on keyboard input');
        }
      } finally {
        clearTimeout(timer);
        release();
        await page.unroute(match);
      }
    }
    await page.close();
  }
  fs.writeFileSync((process.env.CHIRPY_RESULTS || '.work')+'/late-'+engine+'.json',JSON.stringify(metrics,null,2)+'\n');
}

export async function checkStability(open,host,engine) {
  await lateMedia(open,host,engine);
  await slowPictures(open,host,engine);
  console.log(engine,'image dimensions, thumbnails, rotation and settled layout passed.');
  await bookmarks(open,host);
  console.log(engine,'paragraph restoration, editing, anchors, legacy and protected articles passed.');
  await deferredModes(open,host);
  const page=await open({width:320,height:640});
  await page.goto(host+'?chirpy=tags&filter');
  const filter=page.locator('#ch-tag-filter input');
  await filter.fill('ｍＡｒｋ');
  assert.equal(await page.locator('#tags > div:visible').count(),1);
  await filter.fill('没匹配');
  assert.equal(await page.locator('#tags > div:visible').count(),0);
  await filter.press('Escape');
  assert.equal(await page.locator('#tags > div:visible').count(),10);
  await page.goto(host+'?post=9&fold');
  assert(!await page.locator('#comments').isVisible());
  await page.locator('.ch-comment-fold > summary').focus();
  await page.keyboard.press('Enter');
  await page.locator('#commentform textarea').waitFor();
  await page.locator('#commentform textarea').fill('保留回复草稿');
  for(let i=0;i<2;i++) await page.locator('.ch-comment-fold > summary').click();
  assert.equal(await page.locator('#commentform textarea').inputValue(),'保留回复草稿');
  await page.locator('.ch-comment-fold > summary').click();
  await page.evaluate(()=>location.hash='comments');
  await page.locator('#comments').waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  for(const query of ['chirpy=tags','chirpy=archives','tag='+'A'.repeat(88),'sort=2','chirpy=categories','author=2','missing=1','keyword=none']) {
    await page.goto(host+'?dense&stress&'+query);
    await page.evaluate(()=>document.documentElement.style.fontSize='150%');
    await ready(page);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),query);
  }
  await page.close();
  console.log(engine,'individual deferred engines, fallback, long labels and zoom passed.');
}
