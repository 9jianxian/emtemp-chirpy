import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {execFileSync} from 'node:child_process';
import {sampleImage} from './article.mjs';

// Playwright routing disables the HTTP cache. Serve only compiled fixture pages,
// generated sample images and theme assets from a private loopback port instead.
export async function checkVitals(browser,root) {
  const output=process.env.CHIRPY_RESULTS || '.work';
  const sources={home:'',plain:'post=1&plain=1',slow:'post=2&photos',sized:'post=2&photos&dimensions',
    smart:'font=smart',smartPost:'post=1&plain=1&font=smart',minimal:'font=minimal'};
  const pages=new Map(Object.entries(sources).map(([id,q])=>[id,execFileSync('php',['tests/fixture.php',root,q])]));
  const types={js:'text/javascript',css:'text/css',woff2:'font/woff2',png:'image/png',svg:'image/svg+xml',ico:'image/x-icon'};
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1'), file=url.pathname;
    if (file==='/blog/' && pages.has(url.searchParams.get('case'))) {
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
        'Content-Security-Policy':"default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'; base-uri 'self'"});
      return res.end(pages.get(url.searchParams.get('case')));
    }
    const asset=file.match(/^\/blog\/content\/templates\/chirpy-emlog\/(assets\/[\w@./+-]+)$/);
    const headers={'Cache-Control':'public, max-age=3600'};
    if (asset && !asset[1].includes('..')) {
      const full=path.join(root,asset[1]);
      if(fs.statSync(full,{throwIfNoEntry:false})?.isFile()) {
        res.writeHead(200,{...headers,'Content-Type':types[full.split('.').pop()]||'application/octet-stream'});
        return res.end(fs.readFileSync(full));
      }
    }
    if (/^\/blog\/content\/uploadfile\/202612\/(lake|portrait)\.jpg$/.test(file)) {
      return setTimeout(()=>{
        res.writeHead(200,{...headers,'Content-Type':'image/svg+xml'});
        res.end(sampleImage(file.includes('portrait')?'portrait':'landscape'));
      },500);
    }
    res.writeHead(404);res.end();
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  const rows=[];
  try {
    for (const name of pages.keys()) {
      const page=await browser.newPage({viewport:{width:390,height:844},locale:'zh-CN',timezoneId:'Asia/Shanghai'});
      const failures=[];
      page.on('response',res=>{if(!res.ok()) failures.push(res.status());});
      page.on('pageerror',e=>failures.push(e.message));
      await page.addInitScript(()=>{
        const vitals=window.fixtureVitals={lcp:null,cls:0};
        let start=-Infinity,last=-Infinity,score=0;
        new PerformanceObserver(list=>{
          for (const entry of list.getEntries()) vitals.lcp=Math.round(entry.startTime);
        }).observe({type:'largest-contentful-paint',buffered:true});
        new PerformanceObserver(list=>{
          for (const entry of list.getEntries()) {
            if (entry.hadRecentInput) continue;
            if (entry.startTime-last>=1000 || entry.startTime-start>=5000) {
              start=entry.startTime;score=0;
            }
            last=entry.startTime;score+=entry.value;
            vitals.cls=Math.max(vitals.cls,score);
          }
        }).observe({type:'layout-shift',buffered:true});
      });
      for (const cache of (name==='smart'?['cold','warm','toPost']:['cold','warm'])) {
        const target=cache==='toPost'?'smartPost':name;
        await page.goto('http://127.0.0.1:'+server.address().port+'/blog/?case='+target+'&pass='+cache);
        await page.evaluate(()=>document.fonts.ready);
        if (['sized','slow'].includes(name)) await page.waitForFunction(()=>[...document.querySelectorAll('main .content img')].every(i=>i.complete && i.naturalWidth));
        await page.waitForFunction(()=>window.fixtureVitals.lcp!==null,null,{timeout:8000});
        await page.waitForTimeout(350);
        const data=await page.evaluate(()=>{
          const assets=performance.getEntriesByType('resource').filter(r=>r.name.includes('/templates/chirpy-emlog/assets/'));
          const bytes=assets.reduce((s,r)=>s+r.transferSize,0);
          return {lcp:window.fixtureVitals.lcp,cls:+window.fixtureVitals.cls.toFixed(5),bytes,
            resources:assets.length,cached:assets.filter(r=>!r.transferSize && r.decodedBodySize>0).length};
        });
        assert(data.resources>0);
        if(cache==='warm') assert(data.cached>0 && data.bytes<rows.at(-1).bytes,name+' did not reuse any assets');
        if(cache==='toPost') assert(data.cached>0);
        rows.push({name,cache,...data});
      }
      await page.close();
      assert.deepEqual(failures,[]);
    }
    fs.writeFileSync(output+'/vitals.json',JSON.stringify(rows,null,2)+'\n');
    console.table(rows);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}
