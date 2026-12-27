import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

export function publicAssets(root) {
  const commit=JSON.parse(fs.readFileSync(root+'/upstream.json')).assets;
  const base='https://cdn.jsdelivr.net/gh/cotes2020/chirpy-static-assets@'+commit+'/';
  return url=>{
    assert(url.startsWith(base),url);
    const name=url.slice(base.length);
    assert(/^[\w./-]+\.(?:js|woff2)$/.test(name) && !name.includes('..'),name);
    return path.join(root,'assets/lib',name);
  };
}

// Intercept every CDN request. Only immutable bytes from this exact installer are served.
export async function checkDelivery(open,host,root) {
  const file=publicAssets(root);
  for (const mode of ['online','offline','tampered','timeout','local']) {
    const page=await open({width:1280,height:900});
    const seen=[],locals=[];
    page.on('request',r=>{if(r.url().startsWith(host) && r.url().includes('assets/lib/')) locals.push(r.url());});
    await page.route('https://cdn.jsdelivr.net/**',async r=>{
      const url=r.request().url(), source=file(url);
      seen.push(url);
      const headers={'Access-Control-Allow-Origin':'*','Cache-Control':'public,max-age=86400'};
      if (mode==='offline') return r.abort();
      if (url.endsWith('.js')) {
        assert(!r.request().headers().referer);
        if (mode==='tampered' && url.endsWith('/dayjs.min.js'))
          return r.fulfill({headers,body:'window.incorrect=true',contentType:'application/javascript'});
        if (mode==='timeout' && url.endsWith('/dayjs.min.js')) await delay(3000);
      }
      return r.fulfill({headers,path:source});
    });
    const query=mode==='online'?'post=2&rich=1':mode==='local'?'post=2&local':'post=2';
    await page.goto(host+'?delivery&'+query);
    await page.evaluate(()=>window.chirpyDelivery?.ready);
    assert(await page.evaluate(()=>typeof dayjs==='function' && typeof dayjs_plugin_relativeTime==='function' &&
      typeof ClipboardJS==='function' && !!window.tocbot));
    if (mode==='online') await page.locator('main .mermaid svg').first().waitFor({timeout:12000});
    await page.evaluate(()=>document.fonts.ready);
    assert.equal(await page.evaluate(()=>window.incorrect),undefined);
    const fallback=locals.filter(url=>url.includes('/dayjs/dayjs.min.js'));
    assert.equal(fallback.length,mode==='online'?0:1,mode);
    if(mode==='local') assert.equal(seen.length,0);
    else {
      assert(seen.some(url=>url.endsWith('.woff2')));
      assert(seen.some(url=>url.endsWith('dayjs.min.js')));
      assert.equal(seen.some(url=>url.endsWith('mermaid.min.js')),mode==='online');
      if (mode==='online') {
        assert(!locals.some(url=>/\/(fonts|fontawesome-free)\/.+\.woff2|\/(glightbox|clipboard|dayjs|tocbot|mermaid)\/.+\.js/.test(url)),locals);
        assert.equal(new Set(seen).size,seen.length,'duplicate CDN download');
      }
      if(mode==='offline') assert(locals.some(url=>url.endsWith('.woff2')));
    }
    if (mode==='timeout') await page.waitForTimeout(950);
    assert.equal(await page.locator('script[src*="/dayjs/dayjs.min.js"]').count(),1);
    await page.waitForFunction(()=>document.querySelector('#toc .toc-link'));
    if(mode!=='local') {
      const tags=await page.locator('script[src^="https://cdn.jsdelivr.net/"]').evaluateAll(list=>
        list.map(n=>[n.integrity,n.crossOrigin,n.referrerPolicy]));
      if (mode==='online') assert.equal(tags.length,9);
      for (const [hash,origin,policy] of tags) {
        assert.match(hash,/^sha384-[A-Za-z0-9+/]{64}$/);
        assert.equal(origin,'anonymous');
        assert.equal(policy,'no-referrer');
      }
    }
    const input=page.locator('#search-input');
    await input.fill('only');
    await page.locator('#search-results article').waitFor();
    console.log('Delivery '+mode+' passed');
    await page.close();
  }
}
