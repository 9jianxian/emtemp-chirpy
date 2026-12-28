import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';

const path='?post=2&reading=1';
const enabled=path+'&media=1&reader=1&long=1&sharing=1&menu=1&widgets=all';
const ready=async page=>page.evaluate(()=>document.fonts.ready);
const noOverflow=async page=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),
  page.viewportSize().width+'px '+page.url());
const photos=async page=>page.evaluate(async()=>{
  const photos=document.querySelectorAll('main img');
  await Promise.all([...photos].map(img=>{img.loading='eager';return img.decode();}));
  await document.fonts.ready;
});

async function prepareTocInputs(page) {
  await page.evaluate(()=>{
    // Keep the independent headings outside the article and clip their overflow.
    // Neither screenshot may change the page's scroll range or sticky positioning.
    const src=document.createElement('div');
    src.id='ref-headings';
    src.style.cssText='position:absolute;inset:0 auto auto 0;width:400px;height:850px;padding-top:840px;overflow:clip;visibility:hidden;pointer-events:none';
    for(const [level,title] of [[2,'湖边散步'],[3,'记录细节'],[4,'另一种视角'],[2,'湖边散步'],[2,'自定义锚点'],[2,'编程 C++ / PHP 与 C# 示例']]) {
      const h=document.createElement('h'+level);
      h.id='ref'+src.children.length;
      h.style.height='500px';
      h.textContent=title;
      src.append(h);
    }
    document.body.append(src);
  });
}

async function settleToc(page) {
  await page.evaluate(async()=>{
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    await document.fonts.ready;
    await frame();
    await Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations===1)
      .map(a=>a.finished.catch(()=>{})));
    await frame();
    await frame();
  });
  const layout=await page.evaluate(()=>{
    const mobile=innerWidth<1200;
    const nav=document.querySelector(mobile?'#toc-popup-content':'#toc');
    const links=[...nav.querySelectorAll('.toc-link')];
    const box=el=>{
      const {x,y,width,height}=el.getBoundingClientRect();
      return [x,y,width,height];
    };
    const linksAndText=links.map(a=>{
      const text=document.createRange();
      text.selectNodeContents(a);
      return [box(a),box(text)];
    });
    return {scroll:scrollY,nav:box(nav),linksAndText,active:links.findIndex(a=>a.classList.contains('is-active-link'))};
  });
  assert.equal(layout.active,0);
  return layout;
}

// Chromium can reuse text painted before the sticky transition even when
// visibility was toggled. Rebuild both layout trees at their final position
// after the transition, then verify we did not change any measured bounds.
async function stickyToc(page) {
  await settleToc(page);
  await page.evaluate(()=>scrollTo({top:530,behavior:'instant'}));
  const sticky=await settleToc(page);
  assert.equal(sticky.scroll,530);
  await page.evaluate(()=>{
    const nav=document.querySelector('#toc');
    const style=nav.getAttribute('style');
    try {
      nav.style.display='none';
      if (nav.getClientRects().length) throw Error('TOC layout did not reset');
    } finally {
      if (style===null) nav.removeAttribute('style');
      else nav.setAttribute('style',style);
    }
  });
  assert.deepEqual(await settleToc(page),sticky,'Sticky TOC geometry changed on repaint');
}

async function tocReference(page) {
  const src=await page.locator('script[src*="/tocbot/"]').getAttribute('src');
  await page.evaluate(()=>{
    if (innerWidth>=1200) scrollTo({top:0,behavior:'instant'});
    tocbot.destroy();
  });
  await page.addScriptTag({url:src});
  await page.evaluate(()=>{
    const mobile=innerWidth<1200;
    tocbot.init({tocSelector:mobile?'#toc-popup-content':'#toc',contentSelector:'#ref-headings',
      headingSelector:'h2, h3, h4',orderedList:false,scrollSmooth:false,headingsOffset:mobile?48:32,
      ...(mobile?{collapseDepth:4}:{})});
    window.dispatchEvent(new Event('scrollend'));
  });
  await page.waitForSelector((page.viewportSize().width<1200?'#toc-popup-content':'#toc')+' a[href="#ref0"]');
  await page.waitForSelector('a.is-active-link[href="#ref0"]');
  if (page.viewportSize().width>=1200) await stickyToc(page);
  return settleToc(page);
}

async function visuals(open,host,screenshot,compare,ref) {
  for(const [mode,width,dark] of [['desktop',1440,false],['dark',1440,true],['mobile',390,false]]) {
    const mobile=width<1200;
    const page=await open({width,height:mobile?844:960});
    await page.emulateMedia({colorScheme:dark?'dark':'light'});
    const shot=(key,selector,init)=>compare(page,ref[key],'reader-'+key+'-'+mode,selector,init);
    await page.goto(host+'?cover=1');
    await photos(page);
    const loaded=async page=>{
      await photos(page);
      await page.evaluate(()=>document.querySelectorAll('main .shimmer').forEach(n=>n.classList.remove('shimmer')));
    };
    await shot('home','#post-list',loaded);
    await page.goto(host+path+'&banner='+encodeURIComponent('湖边的日落'));
    await photos(page);
    await shot('header','main > article > header',loaded);
    await shot('photo','main article > .content p:has(a.img-link + em)',loaded);
    await shot('tail','.post-tail-wrapper');
    await shot('related','#related-posts');
    await shot('nav','.post-navigation');
    await page.goto(host+path+'&bare=1&noCC=1');
    assert.equal(await page.locator('.post-tags,#related-posts,.license-wrapper a').count(),0);
    await ready(page);
    await shot('disabled','.post-navigation');
    await page.goto(host+path);
    await photos(page);
    await prepareTocInputs(page);
    if (mobile) await page.locator('#toc-solo-trigger').click();
    else await stickyToc(page);
    const selector=mobile?'#toc-popup-content':'#toc';
    await page.locator(selector+' .is-active-link').waitFor();
    assert.equal(await page.locator(selector+' .toc-link').count(),6);
    await page.waitForFunction(()=>document.querySelector('.is-active-link')?.textContent==='湖边散步');
    const actual=await settleToc(page);
    await shot(mobile?'popup':'toc',selector,async page=>{
      const expected=await tocReference(page);
      assert.deepEqual(actual,expected,'TOC geometry differs before capture: '+JSON.stringify({actual,expected}));
    });
    await page.close();
  }
}

export async function checkAnchors(open,host,engine) {
  const page=await open({width:1440,height:760});
  const id='16-github-提示块alerts--callouts';
  const old='16-github-提示块-alerts-callouts';
  const post=host+'?post=2&anchors=1';
  const expected=['开始',id,id+'-1','ab','a-b','c--与-foo_bar','section','ab-1','ab-2'];
  const targets=selector=>page.locator(selector).evaluateAll(links=>links.map(a=>decodeURIComponent(a.hash.slice(1))));
  const atHeading=target=>page.waitForFunction(id=>Math.abs(document.getElementById(id).getBoundingClientRect().top)<130,target);
  await page.goto(post);
  const headings=page.locator('main article > .content > :is(h2,h3)');
  assert.deepEqual(await headings.evaluateAll(nodes=>nodes.map(h=>h.id)),expected);
  assert.deepEqual(await targets('main article > .content .anchor'),expected);
  await page.locator('#toc .toc-link').first().waitFor();
  assert.deepEqual(await targets('#toc .toc-link'),expected);
  await page.locator('#toc .toc-link').nth(1).click();
  await page.waitForURL(url=>decodeURIComponent(url.hash)==='#'+id);
  await atHeading(id);
  await page.goto(post+'&reader=1#'+encodeURIComponent(old+'-1'));
  await atHeading(id+'-1');
  assert.equal(await page.locator('[id="a-b"]').count(),1);
  assert.equal(await page.locator('[id="a-b"]').innerText(),'A-B');
  await page.goto(host+'?post=9&anchors=1&github_alerts=1#'+encodeURIComponent(id));
  assert.deepEqual(await targets('main article > .content .anchor'),expected);
  await atHeading(id);
  await page.evaluate(section=>localStorage.setItem('chirpy:reading:/blog/:2',
    JSON.stringify({section,block:0,offset:0,time:Date.now(),fraction:.05})),old);
  await page.goto(post+'&reader=1');
  await page.waitForFunction(id=>Math.abs(document.getElementById(id).getBoundingClientRect().top-64)<3,id);
  await page.close();
  console.log(engine+' heading IDs, duplicate titles, TOC, custom and legacy fragments passed.');
}

export async function checkEngine(open,host,engine) {
  await checkAnchors(open,host,engine);
  const page=await open({width:390,height:844},2,true);
  await page.goto(host+enabled);
  await ready(page);
  await page.locator('#toc-solo-trigger').tap();
  const popup=page.locator('#toc-popup');
  await popup.locator('.toc-link').first().waitFor();
  await popup.getByText('自定义锚点',{exact:true}).tap();
  await page.waitForURL(url=>url.hash==='#custom-heading');
  await popup.waitFor({state:'hidden'});
  assert(await page.evaluate(()=>!document.body.classList.contains('overflow-hidden') && scrollY>0));
  await noOverflow(page);
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  await page.locator('#sidebar-trigger').tap();
  await page.waitForSelector('body[sidebar-display]');
  await page.keyboard.press('Escape');
  await page.waitForSelector('body:not([sidebar-display])');
  await page.locator('#ch-widget-trigger').tap();
  await page.locator('#ch-widget-dialog[open]').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#ch-widget-dialog').waitFor({state:'hidden'});
  await page.locator('#search-trigger').tap();
  await page.locator('#search-input').fill('only');
  await page.locator('#search-results article').waitFor();
  await page.locator('#search-cancel').tap();
  await page.locator('main').waitFor();
  await page.locator('main header .popup').tap();
  await page.locator('#ch-gallery').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#ch-gallery').waitFor({state:'detached'});
  await page.setViewportSize({width:1280,height:800});
  await page.locator('#toc .toc-link').first().waitFor();
  await noOverflow(page);
  await page.close();
  console.log(engine+' reading and responsive controls passed.');
}

export async function checkReading(open,host,screenshot,compare,ref) {
  await visuals(open,host,screenshot,compare,ref.reader);
  await checkEngine(open,host,'chromium');
  await checkControls(open,host,screenshot);
  await checkMedia(open,host,screenshot);
  await checkSharing(open,host,screenshot);
}

async function checkControls(open,host,screenshot) {
  const page=await open({width:1440,height:900},1,false,true);
  await page.goto(host+enabled+'&depth=2');
  await page.locator('#toc a').first().waitFor();
  assert.equal(await page.locator('#toc a').count(),40);
  assert.equal(await page.locator('#toc a.node-name--H3').count(),0);
  await page.goto(host+enabled+'&depth=2&toc=6');
  await page.locator('#toc .node-name--H6').waitFor({state:'attached'});
  assert.equal(await page.locator('#toc a').count(),45);
  assert.equal(await page.locator('#toc a[title*="LongHeading"]').count(),1);
  assert.equal(await page.locator('[id="湖边散步-1"]').count(),1);
  await page.goto(host+enabled+'#'+encodeURIComponent('第-31-节-阅读笔记-进度与定位'));
  await page.waitForFunction(()=>scrollY>3000);
  await page.waitForFunction(()=>document.querySelector('#toc .is-active-link')?.innerText.includes('31'));
  await page.waitForFunction(()=>document.querySelector('#toc-wrapper').scrollTop>0);
  assert(await page.locator('#toc .is-active-link').evaluate(a=>a.getBoundingClientRect().top>=0&&a.getBoundingClientRect().bottom<=innerHeight));
  assert(await page.locator('#ch-progress').evaluate(n=>n.getBoundingClientRect().width>innerWidth*.5));
  await ready(page);
  await screenshot(page,'reader-long');
  await page.mouse.wheel(0,-400);
  await page.waitForTimeout(200);
  const y=await page.evaluate(()=>scrollY);
  await page.goto(host);
  const value=await page.evaluate(()=>JSON.parse(localStorage.getItem('chirpy:reading:/blog/:2')));
  assert(value.fraction>.2 && value.fraction<1);
  assert.deepEqual(Object.keys(value).sort(),['block','fraction','hint','offset','section','time']);
  assert(value.section && Number.isInteger(value.block) && value.offset>=0);
  await page.evaluate(mark=>localStorage.setItem('chirpy:reading:/blog/:2',
    JSON.stringify({...mark,time:Date.now()-31*86400000})),value);
  await page.goto(host+enabled);
  assert.equal(await page.evaluate(()=>localStorage.getItem('chirpy:reading:/blog/:2')),null);
  await page.goto(host);
  await page.evaluate(mark=>localStorage.setItem('chirpy:reading:/blog/:2',JSON.stringify(mark)),value);
  await page.goto(host+enabled);
  await page.waitForFunction(y=>Math.abs(scrollY-y)<8,y);
  await page.goto(host+enabled+'#custom-heading');
  await page.waitForFunction(()=>Math.abs(document.getElementById('custom-heading').getBoundingClientRect().top)<130);
  await page.evaluate(()=>{
    localStorage.setItem('chirpy:reading:/blog/:17','old');
    localStorage.setItem('chirpy:reading:/other/:2','keep');
    localStorage.setItem('chirpy:reading:/blog/:pref','keep');
  });
  const other=await open(page.viewportSize(),1,false,page.context());
  await other.goto(host+enabled);
  await other.evaluate(()=>window.scrollTo(0,1500));
  await page.locator('.ch-clear-reading').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.ch-clear-reading').textContent(),'本站阅读记录已清除');
  await other.getByText('本站阅读记录已清除').waitFor({state:'attached'});
  await other.goto(host);
  assert.equal(await other.evaluate(()=>localStorage.getItem('chirpy:reading:/blog/:2')),null);
  await other.close();
  assert.equal(new URL(page.url()).hash,'#custom-heading');
  await page.evaluate(()=>window.scrollTo(0,1000));
  await page.goto(host+path+'&toc=off');
  assert.deepEqual(await page.evaluate(()=>['/blog/:2','/blog/:17','/other/:2','/blog/:pref'].map(
    k=>localStorage.getItem('chirpy:reading:'+k))),[null,null,'keep','keep']);
  assert.equal(await page.locator('.ch-clear-reading').count(),0);
  assert.equal(await page.locator('#toc,#toc-popup,#ch-progress').count(),0);
  await page.goto(host+enabled);
  for(const width of [320,360,375,390,414,430,768,820,991,992,1024,1199,1200,1366,1440,1920,2560]) {
    await page.setViewportSize({width,height:width===820?390:840});
    await page.waitForSelector(width<1200?'#toc-popup-content a':'#toc a',{state:'attached'});
    await noOverflow(page);
    assert(await page.locator('.share-wrapper').evaluate(n=>n.scrollWidth<=n.clientWidth+1),'Share overflow '+width);
  }
  await page.setViewportSize({width:390,height:844});
  await page.locator('#toc-solo-trigger').click();
  await page.locator('#toc-popup[open] a').first().waitFor();
  const activeInView=async (title='')=>{
    await page.waitForFunction(title=>{
      const active=document.querySelector('#toc-popup .is-active-link');
      const panel=document.querySelector('#toc-popup-content').getBoundingClientRect();
      const header=document.querySelector('#toc-popup .header').getBoundingClientRect();
      const item=active?.getBoundingClientRect();
      return item && active.textContent.includes(title) && item.top>=header.bottom && item.bottom<=panel.bottom;
    },title).catch(async error=>{
      await screenshot(page,'reader-toc-failed');
      const info=await page.evaluate(()=>['#toc-popup','.header','#toc-popup-content','#toc-popup .is-active-link'].map(s=>{
        const el=document.querySelector(s);
        return el && [s,el.getBoundingClientRect().top,el.clientHeight,el.scrollTop,el.className];
      }));
      throw Error('Mobile TOC visibility: '+JSON.stringify(info),{cause:error});
    });
  };
  await activeInView();
  // Exercise a late scroll while the modal is already open and again on rotation.
  await page.evaluate(()=>document.getElementById('第-31-节--阅读笔记--进度与定位').scrollIntoView({behavior:'instant'}));
  await activeInView('31');
  await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
  await activeInView('湖边散步');
  await screenshot(page,'reader-toc-mobile');
  await page.setViewportSize({width:844,height:390});
  await activeInView('湖边散步');
  await noOverflow(page);
  await page.setViewportSize({width:1200,height:840});
  await page.locator('#toc-popup').waitFor({state:'hidden'});
  assert.equal(await page.locator('html.overflow-hidden,body.overflow-hidden').count(),0);
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('#toc-solo-trigger').click();
  await page.keyboard.press('Escape');
  await page.locator('#toc-popup').waitFor({state:'hidden'});
  await page.locator('#sidebar-trigger').click();
  await page.setViewportSize({width:1024,height:800});
  await page.waitForSelector('body:not([sidebar-display])');
  await page.evaluate(()=>scrollTo({top:750,behavior:'instant'}));
  await page.evaluate(()=>document.querySelector('#search-input').focus({preventScroll:true}));
  await page.keyboard.type('only');
  await page.locator('#search-results article').waitFor();
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>Math.abs(scrollY-750)<4);
  await page.close();
  console.log('Deep links, long TOC, resume, progress, 17 widths and overlay rotation passed.');
}

async function checkMedia(open,host,screenshot) {
  const page=await open({width:1440,height:960});
  let release;
  const hold=new Promise(resolve=>{release=resolve;});
  await page.route('**/samples/landscape.svg',async route=>{await hold;await route.fallback();});
  await page.goto(host+path+'&media=1',{waitUntil:'domcontentloaded'});
  const cover=page.locator('main header .preview-img');
  await cover.locator('.ch-lqip').waitFor({state:'attached'});
  const size=await cover.boundingBox();
  release();
  await photos(page);
  await cover.locator('.ch-lqip').waitFor({state:'detached'});
  const loaded=await cover.boundingBox();
  assert.equal(size.width,loaded.width);
  assert.equal(size.height,loaded.height);
  assert.equal(await cover.locator('img').evaluate(i=>getComputedStyle(i).objectPosition),'25% 60%');
  assert.equal(await page.locator('.content a.img-link:not(.popup)').first().getAttribute('href'),'/blog/?post=3');
  await page.locator('#mode-toggle').click();
  await page.locator('.dropdown-item[data-theme-mode=dark]').click();
  await page.waitForSelector('main header a[href$="night.svg"] img[src$="night.svg"]');
  await photos(page);
  await page.mouse.move(1420,1);
  await screenshot(page,'reader-cover-dark');
  await cover.click();
  const current=page.locator('#ch-gallery .ch-original');
  await current.waitFor();
  assert.match(await current.getAttribute('src'),/night\.svg$/);
  await page.keyboard.press('ArrowRight');
  await page.waitForSelector('#ch-gallery .ch-original[src$="landscape.svg"]');
  await page.keyboard.press('ArrowLeft');
  await page.waitForSelector('#ch-gallery .ch-original[src$="night.svg"]');
  await page.keyboard.press('Escape');
  await page.locator('#ch-gallery').waitFor({state:'detached'});
  await page.goto(host+path+'&broken=1');
  await page.waitForSelector('main header .ch-img-error');
  assert.equal(await page.locator('main header .shimmer').count(),0);
  await page.goto(host+path+'&reader=1');
  await page.waitForSelector('main header .preview-img img[src$="landscape.svg"]');
  await page.goto(host+'?reader=1&media=1');
  assert.equal(await page.locator('#post-list .preview-img').count(),3);
  await noOverflow(page);
  await page.close();
  console.log('Slow images, stable cover dimensions, captions, dark media, lightbox and broken image fallback passed.');
}

async function checkSharing(open,host,screenshot) {
  const page=await open({width:390,height:844});
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'share',{value:async data=>{window.shared=data;}});
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('Denied');}}});
  });
  const requests=[];
  page.on('request',r=>{if (r.url().endsWith('/qr.js')) requests.push(r.url());});
  await page.goto(host+path+'&sharing=1');
  const links=await page.locator('.share-icons a').evaluateAll(nodes=>nodes.map(n=>n.href));
  assert.equal(links.length,6);
  for (const link of links) {
    const params=new URL(link).searchParams;
    assert.equal(params.get('url')||params.get('u'),'/blog/?post=2');
  }
  await page.locator('[data-ch-share=native]').click();
  assert.equal(await page.evaluate(()=>shared.url),host+'?post=2');
  assert.equal(requests.length,0);
  await page.locator('[data-ch-share=wechat]').click();
  const canvas=page.locator('#ch-share-dialog canvas');
  await canvas.waitFor();
  const img=PNG.sync.read(await canvas.screenshot());
  const qr=jsQR(new Uint8ClampedArray(img.data),img.width,img.height);
  assert.equal(qr?.data,host+'?post=2');
  assert.equal(requests.length,1);
  await screenshot(page,'reader-qr-mobile');
  await page.keyboard.press('Escape');
  await page.locator('#ch-share-dialog').waitFor({state:'detached'});
  await page.locator('#copy-link').click();
  const field=page.locator('#ch-share-dialog input');
  await field.waitFor();
  assert.equal(await field.inputValue(),page.url());
  await page.keyboard.press('Escape');
  await page.locator('#ch-share-dialog').waitFor({state:'detached'});
  await page.locator('.post-tail-wrapper').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  await page.mouse.move(1,1);
  await screenshot(page,'reader-sharing-mobile');
  await page.close();
  console.log('Share destinations, native share payload, local QR decoding and denied clipboard fallback passed.');
}
