import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';

// Load the real template in its own browser, outside the PHP timing series.
export async function archiveMetrics(origin,posts,tuned) {
  assert.equal(new URL(origin).hostname,'127.0.0.1');
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  const executablePath=process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined);
  const browser=await chromium.launch({executablePath});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844},locale:'zh-CN'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    const session=await page.context().newCDPSession(page);
    await session.send('Performance.enable');
    const res=await page.goto(origin+'/?chirpy=archives',{timeout:180000});
    assert.equal(res.status(),200);
    const layout=await page.evaluate(async()=>{
      await document.fonts.ready;
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      const doc=document.documentElement;
      const nav=performance.getEntriesByType('navigation')[0];
      return {entries:document.querySelectorAll('#archives li').length,elements:document.getElementsByTagName('*').length,
        load:+nav.loadEventEnd.toFixed(1),height:doc.scrollHeight,overflow:doc.scrollWidth-innerWidth};
    });
    const metrics=Object.fromEntries((await session.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
    assert.equal(layout.entries,tuned?100:posts);
    assert.equal(layout.overflow,0);
    assert.deepEqual(errors,[]);
    const result={posts,tuned,browser:browser.version(),...layout,heap:metrics.JSHeapUsedSize,
      layoutMs:+(metrics.LayoutDuration*1000).toFixed(1)};
    console.log('Archive in Chrome',JSON.stringify(result));
    return result;
  } finally { await browser.close(); }
}
