import {lowVersion} from './baselines.mjs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {setTimeout as delay} from 'node:timers/promises';
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright';
import {publicAssets} from '../delivery.mjs';

const median=values=>values.slice().sort((a,b)=>a-b)[values.length>>1];
const round=v=>Math.round(v*100)/100;
const sha=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const local='http://127.0.0.1:19839/blog/';
const prefix=local+'content/templates/chirpy-emlog/';
const queries={home:'',post:'post=2',diagram:'post=9&justDiagram=1',lazy:'post=2&distant=1&delayDiagram=1&delayMath=1'};

// Use two independent queues. Every resource on one origin shares its entire
// link budget. Fulfil decoded bytes only once their gzip transfer has elapsed.
function connection(mbps,rtt) {
  let available=0;
  const state={bytes:0,raw:0,requests:0};
  return {state,async send(body,compress) {
    const size=compress?gzipSync(body,{level:6}).length:body.length;
    state.raw+=body.length; state.bytes+=size; state.requests++;
    const now=performance.now();
    available=Math.max(available,now+rtt)+size*8/1000/mbps;
    await delay(Math.ceil(available-now));
  }};
}
export async function measure(browser,root,version,scene,rate,mode,profile={}) {
  const {visitor=0,delayMs=60,cpu=4,memory=32}=profile;
  const mirror='https://static.example.org/b/';
  const hosted=mode==='hosted';
  const fixture=queries[scene]+'&delivery=1'+(mode==='local'?'&local=1':'')+
    (hosted?'&hosted='+mirror:'')+
    (['smart','minimal','origin'].includes(mode)?'&remember&dimensions&cardThumbs&responsive':'')+
    (['smart','cpu','origin','minimal'].includes(mode)?'&delayDiagram&delayMath':'')+
    (['smart','cpu','minimal'].includes(mode)?'&lowCpu':'')+
    (mode==='smart'?'&font=smart':'')+
    (mode==='cpu'?'&remember':'')+
    (mode==='minimal'?'&font=minimal':'');
  const html=execFileSync('php',['-d','memory_limit='+memory+'M','tests/fixture.php',root,fixture]);
  const page=await browser.newPage({viewport:{width:390,height:844},locale:'zh-CN',hasTouch:true});
  const session=await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate',{rate:cpu});
  const origin=connection(rate,delayMs),cdn=connection(20,visitor?delayMs:40),remote=publicAssets(root),errors=[];
  const downstream=visitor?connection(visitor,delayMs):null;
  const byType={};
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    let start=-Infinity,previous=-Infinity,score=0;
    window.cls=0;
    new PerformanceObserver(list=>{
      for(const e of list.getEntries()) {
        if(e.hadRecentInput) continue;
        if(e.startTime-start>=5000 || e.startTime-previous>=1000) {
          start=e.startTime;
          score=0;
        }
        previous=e.startTime;
        score+=e.value;
        window.cls=Math.max(window.cls,score);
      }
    }).observe({type:'layout-shift',buffered:true});
    new PerformanceObserver(list=>{window.largest=list.getEntries().at(-1).startTime;})
      .observe({type:'largest-contentful-paint',buffered:true});
  });
  await page.route('**/*',async route=>{
    const url=route.request().url();
    const mirrored=hosted && url.startsWith(mirror);
    const external=mirrored || url.startsWith('https://cdn.jsdelivr.net/');
    if(external && mode==='failure') return route.abort();
    const part=mirrored?new URL(url).pathname.slice(3):'';
    const release=part==='release.json';
    const file=release?null:mirrored&&part.startsWith('assets/')?path.join(root,part):external?remote(url):url.startsWith(prefix+'assets/') && !url.includes('..')?
      path.join(root,new URL(url).pathname.split('/chirpy-emlog/')[1]):null;
    if(!file && !release && url!==local) {errors.push(url);return route.abort();}
    const body=release?Buffer.from(JSON.stringify({version,id:JSON.parse(fs.readFileSync('dist/chirpy-assets-'+version+'.json')).id})):file?fs.readFileSync(file):html;
    const compressed=!file || /\.(js|css|svg|json)$/.test(file);
    const type=release?'json':file?path.extname(file).slice(1):'html';
    byType[type]=(byType[type]||0)+(compressed?gzipSync(body,{level:6}).length:body.length);
    await Promise.all([(external?cdn:origin).send(body,compressed),downstream?.send(body,compressed)]);
    if(release) return route.fulfill({body,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'}});
    await route.fulfill(file?{path:file,headers:external?{'Access-Control-Allow-Origin':'*'}:{}}:
      {body,contentType:'text/html; charset=utf-8'});
  });
  try {
    await page.goto(local);
    await page.evaluate(()=>window.chirpyDelivery?.ready);
    if (scene==='diagram') await page.locator('main .mermaid svg').first().waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(160);
    const timing=await page.evaluate(scene=>({
      fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
      lcp:window.largest,cls:+window.cls.toFixed(5),ready:performance.now(),
      valid:!!document.querySelector('main') && (scene==='diagram' ?
        typeof mermaid==='object' && typeof dayjs==='undefined' : typeof dayjs==='function') &&
        document.documentElement.scrollWidth<=innerWidth+1
    }),scene);
    assert.deepEqual(errors,[]);
    assert(timing.valid && timing.lcp>0 && timing.fcp>0,JSON.stringify(timing));
    if(hosted) assert.deepEqual(await page.evaluate(()=>window.chirpyDelivery.status.fallback),[]);
    assert.equal(cdn.state.bytes>0,['cdn','smart','minimal','origin','cpu','hosted'].includes(mode));
    const result={version,scene,rate,mode,origin:origin.state,cdn:cdn.state,visitor,delayMs,cpu,memory,byType,...timing};
    console.log(version,scene,rate,mode,origin.state.bytes,cdn.state.bytes,Math.round(timing.lcp));
    return result;
  } finally { await page.close(); }
}

async function searchTest({seed,tmp,urls,version}) {
  seed('scale-1000');
  const rows=[],raw=[],matches=new Map();
  async function one(name,query,plugin,i) {
    const file=tmp+'/'+name+'/timing0.json';
    if(fs.existsSync(file)) fs.unlinkSync(file);
    const response=await fetch(urls[name]+'/?keyword='+encodeURIComponent(query)+'&chirpy_results=1',{redirect:'error'});
    assert.equal(response.status,200);
    const body=await response.json();
    assert.equal(body.code,0);
    assert.equal(body.data.length,query==='长文样本'?20:0);
    const sample=body.data.map(r=>({...r,url:new URL(r.url,urls[name]).search}));
    if(!matches.has(query)) matches.set(query,sample);
    assert.deepEqual(sample,matches.get(query));
    for(let n=0;n<50 && !fs.existsSync(file);n++) await delay(10);
    const timing=JSON.parse(fs.readFileSync(file));
    assert.equal(timing.template,name==='previous'?lowVersion:version);
    assert(timing.queries && timing.peak<32*1024*1024 && timing.parts.search>0);
    assert(!timing.parts.links);
    return {i,plugin,query,version:timing.template,queries:timing.queries,rows:timing.rows,
      ms:timing.ms,sqlMs:timing.sqlMs,peak:timing.peak,pageOptions:timing.parts.pageOptions||0,php:timing.php};
  }
  for(const plugin of [false,true]) {
    if(plugin) {
      seed('plugin-only');
      for(const name of Object.keys(urls)) {
        const options=tmp+'/'+name+'/content/cache/options.php';
        if(fs.existsSync(options)) fs.unlinkSync(options);
      }
    }
    for(const query of ['长文样本','无匹配的检索词']) {
      const names=['previous','emlog'];
      for(let i=-1;i<9;i++) for(const name of i%2?names:names.slice().reverse()) {
        const record=await one(name,query,plugin,i);
        if(i>=0) raw.push(record);
      }
      for(const build of [lowVersion,version]) {
        const batch=raw.filter(r=>r.version===build && r.plugin===plugin && r.query===query);
        const summary={version:build,plugin,query};
        for(const key of ['queries','rows','ms','sqlMs','peak','pageOptions'])
          summary[key]=round(median(batch.map(r=>r[key])));
        summary.optionCalls=batch.filter(r=>r.pageOptions>0).length;
        assert.equal(summary.optionCalls,plugin && build===lowVersion?9:0);
        rows.push(summary);
        console.log(JSON.stringify(summary));
      }
    }
  }
  return {rows,raw};
}

export async function lowTest(options) {
  const {urls,version,tmp,core}=options;
  for(const url of Object.values(urls)) assert.equal(new URL(url).hostname,'127.0.0.1');
  assert(urls.previous);
  const search=await searchTest(options);
  const base='dist/chirpy-low-'+version;
  const model={version,core,sha:sha('dist/chirpy-emlog.zip'),baseline:sha('.work/stable-'+lowVersion+'.zip'),
    search,network:[],posts:1000,cpu:4,memoryMiB:32,cdnMbps:20};
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser=await chromium.launch({executablePath:process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined)});
  try {
    model.chromium=browser.version();
    for(const rate of [1,2,3]) for(const scene of ['home','post','diagram']) {
      const modes=['previous','cdn'];
      if(rate===1 && scene==='home') modes.push('local','failure');
      for(const mode of modes) {
        const current=mode!=='previous';
        const root=tmp+'/'+(current?'emlog':'previous')+'/content/templates/chirpy-emlog';
        model.network.push(await measure(browser,root,current?version:lowVersion,scene,rate,mode));
        fs.writeFileSync('.work/partial-low.json',JSON.stringify(model));
      }
      const pair=model.network.filter(row=>row.rate===rate && row.scene===scene);
      assert(pair[1].origin.bytes<pair[0].origin.bytes);
    }
    model.network.push(await measure(browser,tmp+'/emlog/content/templates/chirpy-emlog',version,'lazy',1,'cdn'));
  } finally {await browser.close();}
  fs.writeFileSync(base+'.json',JSON.stringify(model,null,2)+'\n');
  console.log(base+'.json');
}
