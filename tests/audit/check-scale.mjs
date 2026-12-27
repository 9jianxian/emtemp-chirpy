import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright';

// Recheck saved results without starting a database. Exercise the report
// offline as well so a missing series cannot silently turn into a zero bar.
const version=JSON.parse(fs.readFileSync('package.json')).version;
const base='dist/chirpy-scale-'+version;
const data=JSON.parse(fs.readFileSync(base+'.json'));
const sizes=Object.keys(data.populations);
for(const row of data.summary) {
  const samples=data.records.filter(r=>r.posts===row.posts && r.route===row.route && r.version===row.version);
  assert.equal(samples.length,7);
  for(const key of ['ms','sqlMs','peak','queries','bytes','rows']) {
    const median=samples.map(r=>r[key]).sort((a,b)=>a-b)[3];
    assert.equal(+median.toFixed(3),row[key],key);
  }
}
if(data.load.length) {
  assert.equal(data.load.length,10);
  assert.equal(data.sustained.writes,4);
  assert(data.sustained.seconds>=30);
  assert.equal(data.sustained.rows.length,data.sustained.count);
  assert.deepEqual([...new Set(data.sustained.rows.filter(r=>r.route==='edited').map(r=>r.stamp))],[1,2,3,4]);
  assert.equal(data.longforms.length,21);
  assert.equal(data.cold.length,8);
  assert.equal(data.cold.filter(r=>r.parts.links).length,1);
  assert.equal(data.browser.length,4);
  for(const run of data.load) {
    assert.equal(run.rows.length,128);
    assert.equal(new Set(run.rows.filter(r=>r.route==='post').map(r=>r.article)).size,17);
    assert.equal(new Set(run.rows.filter(r=>r.route==='search').map(r=>r.term)).size,4);
    for(const route of ['home','post','tags','search']) assert.equal(run.rows.filter(r=>r.route===route).length,32);
    const sorted=run.rows.map(r=>r.latency).sort((a,b)=>a-b);
    for(const p of [50,95,99]) assert.equal(run['p'+p],+sorted[Math.ceil(p*sorted.length/100)-1].toFixed(2));
    assert.equal(new Set(run.rows.map(r=>r.pid)).size,run.concurrency);
    assert(run.overlap<=run.concurrency && (run.concurrency===1 || run.overlap>1));
  }
}
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser=await chromium.launch({executablePath:process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined)});
try {
  const page=await browser.newPage({offline:true,viewport:{width:1090,height:850}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(base+'.html').href);
  if(data.load.length) {
    assert.equal(await page.locator('#load tr').count(),10);
    assert.equal(await page.locator('#rate tr').count(),2);
    assert.equal(await page.locator('#dom tr').count(),4);
    assert.equal(await page.locator('#long tr').count(),3);
    assert(await page.locator('#plans tr').count()>0);
  }
  for(const size of sizes) for(const metric of ['ms','sqlMs','peak','bytes','queries','rows']){
    await page.selectOption('#size',size);
    await page.selectOption('#metric',metric);
    const expected=data.summary.filter(r=>r.posts===Number(size)).length;
    assert.equal(await page.locator('#stats tr').count(),expected);
    assert.equal(await page.locator('#raw tr').count(),expected*7);
    assert.equal(await page.locator('#chart .bar').count(),expected);
  }
  await page.setViewportSize({width:375,height:800});
  for(const item of await page.locator('summary:visible').all()) await item.click();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  console.log(data.summary.length*6,'medians,',data.load.length,'load groups and',sizes.length*6,'offline views passed.');
} finally { await browser.close(); }
