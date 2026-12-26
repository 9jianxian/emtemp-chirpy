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
  const pages={};
  for (const [name,query] of Object.entries({
    home:'',plain:'?post=1&plain=1',headings:'?post=2&headings=1',
    photos:'?post=2&reading=1',diagram:'?post=9&justDiagram=1',complex:'?post=2&complex=1&zoom=1'
  })) {
    const page=await open({width:1440,height:960});
    const pending=[];
    page.on('response',res=>{
      if (res.url().startsWith(host+'content/templates/')) {
        pending.push(res.body().then(bytes=>[new URL(res.url()).pathname.split('/assets/')[1],bytes.length]));
      }
    });
    await page.goto(host+query);
    if (name==='headings') {
      await page.waitForFunction(()=>document.querySelectorAll('#toc .toc-link').length===160);
      await page.locator('main .content h2').last().evaluate(n=>n.scrollIntoView({behavior:'instant'}));
      await page.waitForFunction(()=>document.querySelector('#toc-wrapper').scrollTop>0);
    }
    if (name==='complex'||name==='diagram') await page.waitForSelector('main .mermaid svg',{timeout:15000});
    if (name==='complex') await page.waitForSelector('mjx-container',{timeout:15000});
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    });
    const metrics=await page.evaluate(()=>{
      const nav=performance.getEntriesByType('navigation')[0];
      return {loadedMs:Math.round(nav.loadEventEnd),nodes:document.querySelectorAll('main *').length};
    });
    const assets=await Promise.all(pending);
    const loaded=assets.map(([file])=>file).join(' ');
    const has=pattern=>assert.match(loaded,pattern,name+' missing '+pattern);
    const absent=pattern=>assert.doesNotMatch(loaded,pattern,name+' requested '+pattern);
    if (name!=='complex') absent(/diagram\.(js|css)|lib\/mathjax/);
    if (!['complex','diagram'].includes(name)) absent(/lib\/mermaid/);
    if (!['photos','complex'].includes(name)) absent(/lib\/glightbox/);
    if (!['photos','headings','complex'].includes(name)) absent(/lib\/tocbot/);
    absent(/lib\/prism|lib\/clipboard|lib\/qr\.js|playback\.(js|css)/);
    if (name==='headings') has(/tocbot\.min\.js/);
    if (name==='photos') has(/glightbox\.min\.js/);
    if (name==='complex') {
      has(/mermaid\.min\.js/);
      has(/tex-chtml\.js/);
      has(/diagram\.js/);
    }
    pages[name]={requests:assets.length,bytes:assets.reduce((n,[,size])=>n+size,0),...metrics};
    await page.close();
  }
  fs.writeFileSync('.work/performance.json',JSON.stringify({cards,pages},null,2)+'\n');
  console.log('Performance baseline (20 cards, median ms and renderer loads)',cards);
  console.table(pages);
}
