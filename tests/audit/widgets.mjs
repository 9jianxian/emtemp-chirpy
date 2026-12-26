import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';

// Exercise EMLOG's real plugin, caches, models and routes in a separate database.
export async function verifyWidgets(origin,enable) {
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  const executablePath=process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined);
  const browser=await chromium.launch({executablePath});
  try {
    const page=await browser.newPage({viewport:{width:1440,height:960}});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    const visit=async path=>{
      const response=await page.goto(origin+path);
      assert.equal(response.status(),200);
      assert.doesNotMatch(await page.content(),/Fatal error|Warning:|Notice:|Deprecated:/);
      await page.waitForSelector('main');
    };
    await visit('/');
    assert.equal(await page.locator('#access-lastmod').count(),1);
    assert.equal(await page.locator('.ch-widgets').count(),0);
    assert.equal(await page.locator('#reader-pick, #reader-books, #reader-notes').count(),0);
    enable();
    await visit('/?record=201908');
    const panel=page.locator('#panel-wrapper .ch-widgets');
    const keys=await panel.locator('[data-widget]').evaluateAll(nodes=>nodes.map(n=>n.dataset.widget));
    assert.deepEqual(keys,['search','reader_books','newlog','hotlog','tag','sort','archive','calendar','blogger','newcomm',
      'twitter','link','custom_wg_3','reader_notes','custom_wg_7']);
    const widget=name=>panel.locator('[data-widget="'+name+'"]');
    assert.equal(await panel.locator('> :first-child #reader-pick').count(),1);
    assert.equal(await widget('reader_books').locator('h3').textContent(),'阅读 & <设计>');
    await widget('reader_notes').locator('button').click();
    assert.equal(await widget('reader_notes').locator('button').innerText(),'已收藏');
    const text=await panel.innerText();
    assert.doesNotMatch(text,/草稿评论|未审核评论|加密评论|私密微语|隐藏链接|后半部分需要被截断|保留的公开微语|unexpected-widget/);
    for (const part of ['读者热议','我的书签','这条评论来自公开文章','第一条微语','本周更新','第二个组件','Cotes Chung']) {
      assert(text.includes(part),part+' missing from '+text);
    }
    assert.equal(await widget('newlog').locator('li').count(),2);
    assert.equal(await widget('hotlog').locator('li').count(),1);
    assert.equal(await widget('hotlog').locator('a').innerText(),'讨论最多');
    assert.equal(await widget('twitter').locator('.ch-note strong').innerText(),'第一条微语');
    assert.equal(await widget('link').locator('a').getAttribute('href'),'https://example.org');
    assert.equal(await widget('newcomm').locator('a').count(),1);
    assert.equal(await widget('archive').locator('a').first().getAttribute('href'),origin+'/?record=201908');
    assert.equal(await widget('archive').locator('small').first().innerText(),'5');
    const day=widget('calendar').locator('.ch-days a').first();
    const url=await day.getAttribute('href');
    assert.match(url,/\?record=201908\d\d$/);
    await Promise.all([page.waitForURL(url),day.click()]);
    assert(await page.locator('#post-list article').count()>0);
    await Promise.all([page.waitForURL('**/?post=202#31'),widget('newcomm').locator('a').click()]);
    await page.waitForSelector('#comments [id="31"]');
    assert.deepEqual(errors,[]);
    console.log('EMLOG tpl_options, 12 native widgets, plugin hook, callbacks, limits, permissions and routes passed.');
  } finally {await browser.close();}
}
