import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {PNG} from 'pngjs';
import {setTimeout as delay} from 'node:timers/promises';
import {publicAssets} from './delivery.mjs';

export async function checkSpeed(open,host,root,engine) {
  const results={};
  const directory=process.env.CHIRPY_RESULTS || '.work';
  const write=(name,value)=>{results[name]=value;};
  const file=publicAssets(root);
  let page;
  const seen=[],local=[];
  let policy='normal';
  async function freshPage() {
    if(page) await page.close();
    page=await open({width:390,height:844});
    page.on('request',r=>{
      if(r.url().startsWith(host)) local.push(r.url().split('/assets/').at(-1).split('?')[0]);
    });
    await page.route(/^https:\/\/(cdn\.jsdelivr\.net|static\.example\.org)\//,async r=>{
      const url=r.request().url();
      seen.push(url);
      const mirror=url.startsWith('https://static.example.org/');
      const source=mirror?root+'/assets/lib/'+url.split('/lib/')[1]:file(url);
      if (policy==='offline' || (policy==='partial' && url.endsWith('relativeTime.js'))) return r.abort();
      if (policy==='slowFont' && url.endsWith('Regular.woff2')) await delay(4300);
      return r.fulfill({path:source,headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}});
    });
  }
  await freshPage();
  async function visit(query) {
    seen.length=local.length=0;
    const response=await page.goto(host+'?delivery&'+query);
    await page.evaluate(()=>window.chirpyDelivery?.ready);
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForFunction(()=>typeof dayjs==='function');
    if(engine==='chromium' && ['font=original','font=smart','post=2','post=2&font=smart&remember'].includes(query) && policy==='normal') {
      const article=query.includes('post='),smart=query.includes('smart');
      const cap=article?(smart?240000:120000):(smart?200000:100000);
      const files=local.filter(f=>!f.startsWith('http'));
      const transfer=files.reduce((bytes,file)=>{
        const content=fs.readFileSync(path.join(root,'assets',file));
        return bytes+(/\.(css|js|svg|json)$/.test(file)?gzipSync(content).length:content.length);
      },gzipSync(await response.body()).length);
      assert(transfer<=cap,'Origin '+query+' '+transfer+' B exceeds '+cap+' B');
      assert.equal(files.includes('js/body.js'),article);
      assert(!files.some(f=>f.endsWith('/extra.css')),'Core pages should not use the extended icon map');
      write((article?'post':'home')+(smart?'Smart':'Default'),transfer);
    }
    return page.evaluate(()=>window.chirpyDelivery?.status);
  }
  for (const font of ['original','smart','minimal']) {
    const status=await visit('font='+font);
    assert.equal(status.fallback.length,0);
    const small=local.filter(f=>f.startsWith('lib/compact/') && f.endsWith('.woff2'));
    const full=seen.filter(f=>f.endsWith('.woff2')).map(f=>file(f).split('assets'+path.sep+'lib'+path.sep).at(-1));
    assert.equal(!!small.length,font!=='original');
    write(font,{small,full,localFull:local.filter(f=>f.endsWith('.woff2') && !small.includes(f))});
    if (font==='smart') {
      assert(small.length>=3);
      assert.deepEqual(results.smart.full.concat(results.smart.localFull),[]);
      await page.evaluate(()=>{
        const icon=document.createElement('i');
        icon.className='fas fa-dragon';
        document.body.prepend(icon);
        // Verify the fallback also works for unanticipated third-party text.
        icon.insertAdjacentHTML('afterend','<span style="font:400 22px Source Sans Pro">Я</span>');
      });
      await page.waitForTimeout(100);
      await page.evaluate(()=>document.fonts.ready);
      assert(local.some(url=>url.endsWith('extra.css')));
      assert(local.some(url=>url.endsWith('fa-solid-900.woff2')));
      assert(local.some(url=>url.endsWith('SourceSansPro-Regular.woff2')));
      write('externalGlyphs',true);
    }
  }
  if(engine==='chromium') await visit('post=2');
  await visit('post=2&font=smart&remember');
  const allFonts=local.concat(seen).filter(s=>s.endsWith('.woff2'));
  assert(allFonts.length>=4 && allFonts.every(s=>s.startsWith('lib/compact/')),JSON.stringify(allFonts));
  write('smartPost',allFonts);
  await visit('remember');
  assert(!local.some(f=>f.endsWith('.woff2')),'CDN memory must not start local fonts alongside a working mirror');
  const custom=await visit('mirror=https://static.example.org/lib/');
  assert.equal(custom.mode,'mirror');
  assert(seen.length && seen.every(url=>url.startsWith('https://static.example.org/lib/')));
  write('mirror',seen.length);
  const pinned=JSON.parse(fs.readFileSync(root+'/upstream.json')).assets;
  const template='https://static.example.org/repo@{commit}/lib/';
  const query='post=2&source=public&mirror='+encodeURIComponent(template)+'&hosted=https://unused.example.org/';
  const configured=await visit(query);
  assert.equal(configured.mode,'mirror');
  assert(seen.length && seen.every(url=>url.startsWith(template.replace('{commit}',pinned))));
  assert(seen.some(url=>url.endsWith('.woff2')));
  assert(await page.locator('script[src^="https://static.example.org/"][integrity^="sha384-"]').count()>0);
  // Isolate the failure from WebKit's navigation/preload cache. Require a real
  // intercepted request before accepting the per-file fallback result.
  await freshPage();
  policy='partial';
  const customPartial=await visit(query);
  assert(seen.some(url=>url.endsWith('/dayjs/plugin/relativeTime.js')));
  assert.deepEqual(customPartial.fallback,['dayjs/plugin/relativeTime.js']);
  assert(local.some(f=>f.endsWith('relativeTime.js')));
  write('customTemplate',{requests:seen.length,fallback:customPartial.fallback});
  await freshPage();
  policy='partial';
  const partial=await visit('post=2&reading=1&viewer=legacy');
  assert.deepEqual(partial.fallback,['dayjs/plugin/relativeTime.js']);
  await page.waitForFunction(()=>window.tocbot && window.GLightbox);
  write('partial',partial);
  // WebKit can reuse successful preloads across navigations. Start without
  // cached scripts, then keep this same tab throughout outage and recovery.
  await freshPage();
  policy='offline';
  for(let n=0;n<2;n++) {
    const result=await visit('remember');
    assert(result.fallback.length>=4,JSON.stringify([result,seen]));
    write('blocked'+n,result.fallback.length);
  }
  policy='normal';
  const paused=await visit('remember');
  assert.equal(paused.mode,'local');
  assert.deepEqual(seen,[],'cooldown should skip all external files '+seen.join(','));
  write('cooldown',seen.length);
  await page.evaluate(()=>{
    const key=Object.keys(sessionStorage).find(k=>k.startsWith('chirpy:delivery:'));
    sessionStorage.setItem(key,JSON.stringify({until:Date.now()-10}));
  });
  const recovered=await visit('remember');
  assert.equal(recovered.mode,'cdn');
  assert.equal(recovered.fallback.length,0);
  write('recovered',seen.length);
  if(engine==='chromium') {
    policy='slowFont';
    await freshPage();
    const normal=await visit('font=original');
    assert(!normal.fontTimeout && !local.some(f=>f.endsWith('.woff2')));
    write('defaultSlowLocal',0);
    await freshPage();
    const status=await visit('remember');
    assert(status.fontTimeout && local.some(f=>f.endsWith('Regular.woff2')),JSON.stringify(status));
    write('slowFont',status);
  }
  policy='normal';
  await visit('post=2&farCode&lowCpu');
  const code=page.locator('.language-python .rouge-code pre');
  assert.equal(await code.textContent(),'print(42)');
  assert.equal(await code.locator('.token').count(),0);
  await code.scrollIntoViewIfNeeded();
  await code.locator('.token').first().waitFor();
  await visit('post=2&farCode&lowCpu');
  await page.evaluate(()=>dispatchEvent(new Event('beforeprint')));
  assert(await code.locator('.token').count()>0);
  write('deferredCode',true);
  await page.close();

  // Use known temporary files with real, independently checked dimensions.
  const dir=fs.mkdtempSync(path.resolve(directory,'fixture-'));
  const media=path.join(dir,'content/uploadfile/202612');
  fs.mkdirSync(media,{recursive:true});
  const make=(width,height)=>PNG.sync.write(new PNG({width,height}));
  const thumb=make(480,252),original=make(1200,630);
  const small=path.join(media,'thum-lake.jpg');
  fs.writeFileSync(small,thumb);
  const before=process.env.CHIRPY_MEDIA_FIXTURE;
  process.env.CHIRPY_MEDIA_FIXTURE=dir;
  try {
    const mobile=await open({width:390,height:844});
    const loaded=[];
    let broken=false;
    await mobile.route(host+'content/uploadfile/**',r=>{
      const name=r.request().url().split('/').at(-1);
      loaded.push(name);
      if(broken && name.startsWith('thum-')) return r.abort();
      return r.fulfill({body:name.startsWith('thum-')?thumb:original,contentType:'image/png'});
    });
    const current=async el=>el.evaluate(async img=>{img.loading='eager';await img.decode();return img.currentSrc.split('/').at(-1);});
    await mobile.goto(host+'?cardThumbs');
    const card=mobile.locator('#post-list img[data-ch-responsive]').first();
    assert.equal(await current(card),'thum-lake.jpg');
    assert(!loaded.includes('lake.jpg'));
    write('card',loaded.slice());
    write('imageBytes',{thumb:thumb.length,original:original.length});
    await mobile.setViewportSize({width:1440,height:920});
    await mobile.goto(host+'?post=2&photos&dimensions&responsive');
    const wide=mobile.locator('main .content img[data-ch-responsive]').first();
    assert.equal(await current(wide),'lake.jpg?v=2');
    write('desktop','original');
    await mobile.setViewportSize({width:390,height:844});
    const photos=host+'?post=2&photos&dimensions&responsive&previews';
    await mobile.goto(photos);
    const item=mobile.locator('main .content img[data-ch-responsive]').first();
    assert.equal(await current(item),'thum-lake.jpg');
    assert.equal(await item.getAttribute('width'),'1200');
    assert.equal(await item.getAttribute('data-ch-thumb'),null);
    assert.match(await item.locator('..').getAttribute('href'),/\/lake\.jpg\?v=2$/);
    await item.click();
    await mobile.locator('#ch-gallery .ch-original').first().waitFor();
    assert.match(await mobile.locator('#ch-gallery .ch-original').first().getAttribute('src'),/\/lake\.jpg\?v=2$/);
    await mobile.keyboard.press('Escape');
    write('lightbox','original');
    for(const scale of [1,2,3]) {
      const hero=await open({width:390,height:844},scale,true);
      const files=[];
      await hero.route(host+'content/uploadfile/**',r=>{
        const name=r.request().url().split('/').at(-1);
        files.push(name);
        return r.fulfill({body:name.startsWith('thum-')?thumb:original,contentType:'image/png'});
      });
      await hero.goto(host+'?post=2&hero&header_thumbs');
      const expected=scale===1?'thum-lake.jpg':'lake.jpg';
      assert.equal(await current(hero.locator('main header img[data-ch-responsive]')),expected);
      assert.deepEqual([...new Set(files)],[expected]);
      write('hero'+scale,expected);
      await hero.close();
    }
    const sources=[];
    mobile.on('request',r=>{if(/\/(night|landscape)\.svg/.test(r.url())) sources.push(r.url().split('/').pop());});
    await mobile.emulateMedia({colorScheme:'dark'});
    await mobile.goto(host+'?post=2&media&header_thumbs');
    assert.equal(await current(mobile.locator('main header img[data-ch-day]')),'night.svg');
    assert.deepEqual(sources,['night.svg']);
    await mobile.emulateMedia({colorScheme:'light'});
    await mobile.waitForFunction(()=>document.querySelector('main header img')?.src.endsWith('landscape.svg'));
    assert.equal(await current(mobile.locator('main header img[data-ch-day]')),'landscape.svg');
    assert.deepEqual(sources,['night.svg','landscape.svg']);
    write('dual',sources.slice());
    broken=true;
    await mobile.goto(photos+'&failedThumb=1');
    const restored=mobile.locator('main .content img').first();
    // naturalWidth is density-corrected by some engines after a srcset retry.
    await mobile.waitForFunction(()=>{
      const img=document.querySelector('main .content img');
      return img?.complete && img.naturalWidth>0 && img.currentSrc===img.src && !img.hidden;
    });
    assert.equal(await current(restored),'lake.jpg?v=2');
    assert.equal(await restored.getAttribute('srcset'),null);
    write('broken','original');
    await mobile.goto(host+'?cardThumbs&broken');
    const fallbackCard=mobile.locator('#post-list img').first();
    await mobile.waitForFunction(()=>{const i=document.querySelector('#post-list img');return i?.complete && i.naturalWidth>0 && i.currentSrc===i.src;});
    assert.equal(await current(fallbackCard),'lake.jpg');
    assert.equal(await fallbackCard.getAttribute('srcset'),null);
    write('brokenCard','original');
    broken=false;
    fs.writeFileSync(small,make(480,480));
    await mobile.goto(photos);
    assert.equal(await mobile.locator('img[data-ch-responsive]').count(),0);
    fs.unlinkSync(small);
    await mobile.goto(host+'?cardThumbs');
    assert.equal(await mobile.locator('img[data-ch-responsive]').count(),0);
    write('missing','original');
    await mobile.setViewportSize({width:320,height:640});
    await mobile.goto(host+'?post=2&narrow&longTitle');
    for(const theme of ['light','dark']) {
      const overflow=await mobile.evaluate(mode=>{
        document.documentElement.dataset.mode=mode;
        const selectors=['main header h1','.content figcaption','.task-list-item','.code-header','.footnotes li','.img-link + em'];
        return selectors.filter(s=>{
          const e=document.querySelector(s);
          return !e || e.offsetWidth===0 || e.scrollWidth>e.clientWidth+1;
        });
      },theme);
      assert.deepEqual(overflow,[]);
    }
    write('narrow',true);
    await mobile.close();
  } finally {
    if(before===undefined) delete process.env.CHIRPY_MEDIA_FIXTURE;
    else process.env.CHIRPY_MEDIA_FIXTURE=before;
    if (path.dirname(dir)===path.resolve(directory) && /^fixture-\w+$/.test(path.basename(dir)))
      fs.rmSync(dir,{recursive:true,force:true});
  }
  fs.writeFileSync(path.join(directory,'speed-'+engine+'.json'),JSON.stringify(results,null,2)+'\n');
  console.log(engine,'compact fonts, mirror, cooldown, deferred code and responsive images passed');
}
