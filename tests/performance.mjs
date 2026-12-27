import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import assert from 'node:assert/strict';

// Use bytes actually requested by a new browser context. No HTTP compression
// or cache in this fixture. Timings are observations, not CI pass criteria.
export async function checkPerformance(open,host,root) {
  const cards=JSON.parse(execFileSync('php',['tests/fixture.php',root,'benchmark=1&reader=1']));
  assert.equal(cards.titles.rendererLoads,0);
  assert.equal(cards.text.rendererLoads,20);
  assert.equal(cards.withImage.rendererLoads,20);
  assert.equal(cards.withImage.images,20);
  for (const count of [20,200]) assert.deepEqual(cards.queries[count],{cards:0,tags:1});
  const pages={};
  for (const [name,query] of Object.entries({
    home:'',plain:'?post=1&plain=1',headings:'?post=2&headings=1',
    photos:'?post=2&reading=1',legacy:'?post=2&reading=1&viewer=legacy',off:'?post=2&reading=1&viewer=off',
    diagram:'?post=9&justDiagram=1',complex:'?post=2&complex=1&zoom=1',
    cards:'?layoutCase=1',tags:'?chirpy=tags',empty:'?keyword=none',password:'?pw=1',
    eager:'?post=2&distant=1',deferred:'?post=2&distant=1&delayDiagram=1&delayMath=1'
  })) {
    const page=await open({width:1440,height:960});
    const responses=[];
    page.on('response',res=>{
      if (res.url().startsWith(host+'content/templates/')) responses.push(res);
    });
    const assetPath=res=>new URL(res.url()).pathname.split('/assets/')[1];
    await page.goto(host+query);
    if (name==='headings') {
      await page.waitForFunction(()=>document.querySelectorAll('#toc .toc-link').length===160);
      await page.locator('main .content h2').last().evaluate(n=>n.scrollIntoView({behavior:'instant'}));
      await page.waitForFunction(()=>document.querySelector('#toc-wrapper').scrollTop>0);
    }
    if (['complex','diagram','eager'].includes(name)) await page.waitForSelector('main .mermaid svg',{timeout:15000});
    if (['complex','eager'].includes(name)) await page.waitForSelector('mjx-container',{timeout:15000});
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    const metrics=await page.evaluate(()=>{
      const nav=performance.getEntriesByType('navigation')[0];
      return {loadedMs:Math.round(nav.loadEventEnd),nodes:document.querySelectorAll('main *').length};
    });
    // Read a snapshot with all promise handlers attached. A late response during
    // page.close() must never start an unobserved body read on a closed target.
    const assets=await Promise.all(responses.map(async res=>[assetPath(res),(await res.body()).length]));
    const loaded=assets.map(([file])=>file).join(' ');
    const has=pattern=>assert.match(loaded,pattern,name+' missing '+pattern);
    const absent=pattern=>assert.doesNotMatch(loaded,pattern,name+' requested '+pattern);
    if (!['photos','complex'].includes(name)) absent(/viewer\.(js|css)/);
    if (!['complex','eager'].includes(name)) absent(/lib\/mathjax|data\/mathjax/);
    if (!['complex','diagram','eager'].includes(name)) absent(/lib\/mermaid/);
    if (name==='legacy') has(/lib\/glightbox/);
    else absent(/lib\/glightbox/);
    if (!['photos','legacy','off','headings','complex','eager','deferred'].includes(name)) absent(/lib\/tocbot/);
    if (['home','plain','headings','empty','password'].includes(name)) absent(/loading-attribute-polyfill/);
    if (name==='deferred') has(/deferred\.js/);
    else absent(/deferred\.js/);
    for (const font of ['SourceSansPro-Regular.woff2','Lato-Regular.woff2']) {
      assert.equal(assets.filter(([file])=>file.endsWith('/'+font)).length,1,name+' '+font);
    }
    absent(/lib\/prism|lib\/clipboard|lib\/qr\.js|playback\.(js|css)/);
    if (name==='headings') has(/tocbot\.min\.js/);
    if (name==='photos') has(/viewer\.js/);
    if (name==='complex') {
      has(/mermaid\.min\.js/);
      has(/tex-chtml\.js/);
      has(/viewer\.js/);
    }
    pages[name]={requests:assets.length,bytes:assets.reduce((n,[,size])=>n+size,0),...metrics};
    if (name==='deferred') {
      assert(pages.eager.bytes-pages.deferred.bytes>4000000);
      for (let i=1;i<=2;i++) {
        await page.locator('main article > .content h2').nth(i).evaluate(n=>n.scrollIntoView({behavior:'instant'}));
        await page.waitForFunction(n=>document.querySelectorAll('main .mermaid svg').length===n &&
          document.querySelectorAll('main mjx-container').length===n,i,{timeout:12000});
        assert.equal(await page.locator('main mjx-merror,[data-ch-render-error]').count(),0);
      }
      for (const suffix of ['mermaid.min.js','tex-chtml.js']) {
        assert.equal(responses.filter(res=>assetPath(res).endsWith(suffix)).length,1);
      }
    }
    await page.close();
  }
  fs.writeFileSync((process.env.CHIRPY_RESULTS || '.work')+'/performance.json',JSON.stringify({cards,pages},null,2)+'\n');
  console.log('Performance baseline (20 cards, median ms and renderer loads)',cards);
  console.table(pages);
}
