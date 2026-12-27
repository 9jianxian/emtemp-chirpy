import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';

const base='https://static.example.org/b/';
const query='?delivery&hosted='+base;
const builds=new Map();
function release(root) {
  if(!builds.has(root)) {
    const sha=b=>createHash('sha256').update(b).digest('hex');
    const files={};
    for(const name of fs.readdirSync(root+'/assets',{recursive:true}).sort()) {
      const file=path.join(root,'assets',name),key='assets/'+name.replaceAll('\\','/');
      if(!fs.statSync(file).isFile() || key==='assets/js/dist/host.min.js') continue;
      files[key]=sha(fs.readFileSync(file));
    }
    const {version}=JSON.parse(fs.readFileSync('package.json'));
    builds.set(root,{version,id:sha(JSON.stringify(files)).slice(0,20)});
  }
  return builds.get(root);
}

export async function openHosted(open,root,viewport,policy='valid',requests=[]) {
  const page=await open(viewport,1,false,true);
  await page.route(base+'**',async route=>{
    const name=route.request().url().slice(base.length).split('?')[0];
    requests.push(name);
    const headers={'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=3600'};
    if(policy==='offline' || policy==='font' && name.endsWith('.woff2')) return route.abort();
    if(name==='release.json') {
      if(policy==='timeout') await delay(2000);
      return route.fulfill({headers,json:policy==='stale'?{...release(root),id:'old'}:release(root)});
    }
    if(policy==='corrupt' && /\/(emlog.js|jekyll-theme-chirpy.css)$/.test(name)) {
      const css=name.endsWith('.css');
      return route.fulfill({headers,body:css?'body{--bad:1}':'window.bad=true',contentType:css?'text/css':'text/javascript'});
    }
    assert(name.startsWith('assets/') && !name.includes('..') && fs.existsSync(root+'/'+name),name);
    return route.fulfill({path:root+'/'+name,headers});
  });
  return page;
}

export async function checkHosting(open,host,root,engine) {
  const viewport={width:390,height:844};
  const result={...release(root),cases:{}};
  for(const mode of ['valid','stale','offline','corrupt','click','font','private','timeout']) {
    const requests=[],local=[];
    const page=await openHosted(open,root,viewport,mode,requests);
    page.on('request',r=>{if(r.url().startsWith(host)&&r.url().includes('/assets/')) local.push(r.url().split('/assets/')[1]);});
    if(mode==='private') {
      for(const url of ['?hosted='+base,query+'&preview',query+'&pw',query+'&post=2&protected']) {
        await page.goto(host+url);
        assert.equal(await page.locator('script[data-host]').count(),0,url);
      }
      assert.deepEqual(requests,[]);
      result.cases.private={requests:0};
      await page.context().close();
      continue;
    }
    const rich=['valid','click'].includes(mode);
    await page.goto(host+query+(rich?'&post=2&rich=1':'')+(mode==='click'?'&click_math&click_diagrams':''));
    await page.evaluate(()=>window.chirpyDelivery.ready);
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.locator('main').isVisible(),true,mode+' main is hidden');
    const state=()=>page.evaluate(()=>window.chirpyDelivery.status);
    const offline=['timeout','offline','stale'].includes(mode);
    assert.equal((await state()).mode,offline?'local':'host',mode+' '+JSON.stringify(await state()));
    if(offline) assert.deepEqual(requests,['release.json']);
    if(mode==='corrupt') {
      assert.equal(await page.evaluate(()=>!!(window.bad||getComputedStyle(document.body).getPropertyValue('--bad'))),false);
      assert(local.some(s=>s.includes('emlog.js')) && local.some(s=>s.includes('jekyll-theme-chirpy.css')),JSON.stringify([local,requests]));
    }
    if(mode==='font') {
      await page.waitForFunction(()=>window.chirpyDelivery.status.fallback.includes('fonts'));
      await page.waitForFunction(()=>[...document.fonts].some(f=>f.family.includes('Source Sans Pro') && f.status==='loaded'));
      assert(local.some(s=>s.endsWith('.woff2')));
    }
    if(rich) {
      if(mode==='click') {
        assert.equal(await page.locator('.ch-load-media').count(),2);
        assert(!requests.some(s=>/mermaid.min|tex-chtml/.test(s)));
        await page.getByRole('button',{name:'加载本页图表'}).click();
        await page.waitForSelector('.mermaid svg');
        assert(!requests.some(s=>s.includes('tex-chtml')));
        await page.getByRole('button',{name:'加载本页公式'}).click();
      }
      await page.waitForSelector('.mermaid svg');
      await page.waitForSelector('mjx-container');
      assert.deepEqual((await state()).fallback,[]);
      for(const pattern of [/mermaid.min/,/tex-chtml/,/emlog.js/,/\.css$/,/\.woff2$/,/body.js/])
        assert(requests.some(s=>pattern.test(s)),pattern+' '+requests);
      await page.locator('.popup img').click();
      await page.waitForSelector('.glightbox-container');
      await page.evaluate(()=>document.fonts.ready);
      assert.deepEqual((await state()).fallback,[]);
    } else {
      assert(!requests.some(s=>s.endsWith('/body.js')));
      await page.locator('#sidebar-trigger').click();
      await page.waitForSelector('body[sidebar-display]');
    }
    assert(await page.evaluate(()=>typeof window.dayjs==='function' && getComputedStyle(document.body).fontFamily.includes('Source Sans Pro')));
    result.cases[mode]={...await state(),remote:requests.length,local:[...new Set(local)]};
    await page.context().close();
    console.log(engine,'host',mode,'passed');
  }
  const page=await open(viewport);
  await page.goto(host+'?post=2&brand');
  assert.match(await page.locator('main header img').getAttribute('src'),/ch_default_cover/);
  await page.goto(host+'?brand');
  for(const [selector,attr,name] of [['link[rel=icon]','href','favicon'],['link[rel=apple-touch-icon]','href','touch_icon'],['meta[property="og:image"]','content','share_image']])
    assert.equal(new URL(await page.locator(selector).getAttribute(attr),host).href,host+'samples/ch_'+name+'.svg');
  await page.goto(host+'?post=2&broken&image_retry');
  await page.locator('.ch-image-retry').waitFor();
  await page.route('**/samples/broken.svg',r=>r.fulfill({body:'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50"/>',contentType:'image/svg+xml'}));
  await page.locator('.ch-image-retry').click();
  await page.waitForFunction(()=>document.querySelector('main header img')?.naturalWidth>0);
  await page.close();
  fs.writeFileSync(path.join(process.env.CHIRPY_RESULTS||'.work','hosting-'+engine+'.json'),JSON.stringify(result,null,2)+'\n');
}
