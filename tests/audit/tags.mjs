import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';

// Run against the unpacked ZIP, real front controller and the disposable DB.
export async function verifyTags(origin) {
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  const executablePath=process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined);
  const browser=await chromium.launch({executablePath});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:960}});
    page.setDefaultTimeout(5000);
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    const visit=async path=>assert.equal((await page.goto(origin+path)).status(),200,path);
    const follow=async (link,tag,titles)=>{
      await Promise.all([
        page.waitForURL(url=>url.origin===origin && url.searchParams.get('tag')===tag),
        link.click()
      ]);
      assert.equal(await page.locator('#page-tag h1 span').innerText(),String(titles.length));
      assert.deepEqual(await page.locator('#page-tag li a').allTextContents(),titles);
    };
    const name='编程 C++ & C#';
    const expected=[name,'typography','A&amp;B','favicon','getting started','writing'];
    await visit('/');
    for (const panel of ['#panel-wrapper','#search-hints']) {
      assert.deepEqual(await page.locator(panel+' a.post-tag').allTextContents(),expected,panel);
    }
    await visit('/?chirpy=tags');
    const counts=await page.locator('#tags a').evaluateAll(nodes=>Object.fromEntries(
      nodes.map(a=>[a.firstChild.textContent.trim(),Number(a.querySelector('span').textContent)])));
    assert.deepEqual(counts,{[name]:3,'A&amp;B':1,typography:2,favicon:1,'getting started':1,writing:1});
    await follow(page.locator('#tags a').filter({hasText:name}),name,['TagProbe Three','TagProbe Two','TagProbe One']);
    await visit('/?post=101');
    const links=page.locator('.post-tags a');
    assert.deepEqual(await links.allTextContents(),['A&amp;B',name]);
    await follow(links.first(),'A&amp;B',['TagProbe One']);
    const response=await page.request.get(origin+'/?keyword=TagProbe&chirpy_results=1');
    const {data}=await response.json();
    assert.deepEqual(data.map(row=>row.tags),[name,name,'A&amp;B, '+name]);
    console.log('EMLOG tag counts, both panels, detail links, article and search passed.');
  } finally {
    await browser.close();
  }
}
