import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';

// Only the generated loopback site, with empty SMTP settings and disposable accounts.
export async function verifyComments(origin) {
  assert.equal(new URL(origin).hostname,'127.0.0.1');
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  const executablePath=process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined);
  const browser=await chromium.launch({executablePath});
  try {
    const page=await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(6000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    const panel=page.locator('#comments');
    const visit=async id=>{
      const response=await page.goto(origin+'/?post='+id);
      assert.equal(response.status(),200);
      assert.doesNotMatch(await page.content(),/Fatal error|Warning:|Notice:|Deprecated:|待审内容|临时审核回复/);
      await panel.waitFor();
    };
    await visit(212);
    assert.match(await panel.innerText(),/历史评论/);
    assert.equal(await panel.locator('form,[data-reply]').count(),0);
    await visit(211);
    assert.equal(await panel.locator('.ch-role').innerText(),'博主');
    assert.match(await panel.innerText(),/公开回复/);
    await panel.locator('nav a').filter({hasText:'2'}).click();
    await page.waitForURL('**comment-page=2#comments');
    assert.match(await panel.innerText(),/上一页评论/);
    assert.doesNotMatch(await panel.innerText(),/本页评论/);
    await visit(211);
    await panel.locator('[data-reply="51"]').click();
    await panel.locator('[name=comment]').fill('临时审核回复');
    await panel.locator('[name=comname]').fill('测试访客');
    const [response]=await Promise.all([
      page.waitForResponse(r=>r.request().method()==='POST' && r.url()===origin+'/index.php?action=addcom'),
      panel.locator('[type=submit]').click()
    ]);
    assert.equal(response.status(),200);
    assert.match(await response.text(),/审核/);
    await visit(211);
    assert.deepEqual(errors,[]);
    console.log('EMLOG comment permissions, threads, pagination and moderated submission passed.');
  } finally {await browser.close();}
}
