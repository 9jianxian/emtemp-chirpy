import fs from 'node:fs';
import path from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { PNG } from 'pngjs';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { reference } from './reference.mjs';
import { checkWidgets } from './widgets.mjs';
import { checkArticle, sampleImage } from './article.mjs';
import { checkBrowsing } from './browsing.mjs';
import { checkReading, checkEngine, checkAnchors } from './reading.mjs';
import { checkAlerts, checkComplex, checkEmbeds } from './complex.mjs';
import { checkFormulas } from './math.mjs';
import { checkPerformance } from './performance.mjs';
import { checkLayout, checkViewport, checkDeferred } from './layout.mjs';
import {checkStability} from './stability.mjs';
import {checkViewer} from './viewer.mjs';
import {checkVitals} from './vitals.mjs';
import {checkDelivery,publicAssets} from './delivery.mjs';
import {checkHosting,openHosted} from './hosting.mjs';
import {checkSpeed} from './speed.mjs';

if (!process.argv[2]) {
  execFileSync(process.execPath, ['scripts/build.mjs'], {stdio:'inherit',env:{...process.env,CHIRPY_BROWSER:'1'}});
  process.exit(0);
}
const root = path.resolve(process.argv[2]);
const src = process.argv[3] ? path.resolve('.work/upstream') : path.resolve(root, '../source');
const shots = path.resolve(process.env.CHIRPY_RESULTS || '.work','screenshots');
fs.mkdirSync(shots,{recursive:true});
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const executablePath = process.env.CHIRPY_CHROME || (fs.existsSync(chrome) ? chrome : undefined);
const engine = process.argv[3] || 'chromium';
const browser = await ({chromium, firefox, webkit})[engine].launch(engine==='chromium'?{executablePath}:{});
const host = 'http://127.0.0.1:19839/blog/';
const prefix = host + 'content/templates/chirpy-emlog/';
const errors = [];
const screenshot = async (page, name) => {
  await page.evaluate(()=>document.fonts.ready);
  await page.screenshot({path:shots+'/'+name+'.png',animations:'disabled'});
};
async function open(viewport, scale=1, hasTouch=false, context) {
  const options={viewport,hasTouch,deviceScaleFactor:scale, timezoneId:'Asia/Shanghai',locale:'zh-CN'};
  if (context===true) context=await browser.newContext(options);
  const page = context ? await context.newPage() : await browser.newPage(options);
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('console',e=>{if(e.type()==='error') console.error(e.text())});
  await page.route('**/*',async route=>{
    const url = new URL(route.request().url());
    // WebKit's native media controls create same-origin blob URLs for their icons.
    if (engine==='webkit' && url.protocol==='blob:' && url.origin===new URL(host).origin &&
        ['image','xhr'].includes(route.request().resourceType())) return route.continue();
    if (url.href.startsWith(host+'samples/')) {
      const name=url.pathname.split('/').pop().split('.')[0];
      if (name==='broken') return route.fulfill({body:'',contentType:'image/svg+xml'});
      return route.fulfill({body:sampleImage(name),contentType:'image/svg+xml'});
    }
    if (url.href.startsWith(prefix+'assets/')) {
      const file = path.resolve(root,url.pathname.split('/chirpy-emlog/')[1]);
      if (file.startsWith(root+path.sep) && fs.existsSync(file)) return route.fulfill({path:file});
    }
    if (url.origin + url.pathname === host) {
      const body = execFileSync('php',['tests/fixture.php',root,url.search.slice(1)],{encoding:'utf8'});
      return route.fulfill({body,contentType:url.searchParams.has('chirpy_results') ? 'application/json':'text/html; charset=utf-8'});
    }
    errors.push(url.href);
    return route.abort();
  });
  return page;
}
let comparison = '';
async function openCDN(viewport) {
  const page=await open(viewport);
  const file=publicAssets(root);
  await page.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({
    path:file(r.request().url()),headers:{'Access-Control-Allow-Origin':'*'}
  }));
  return page;
}
let phase = 'setup';
function reportFailure(error,origin='test') {
  if (process.env.GITHUB_ACTIONS!=='true') return;
  // Include only test locations and measurements, never page contents or URLs.
  const locations = error?.stack?.match(/tests\/[\w-]+\.mjs:\d+/g)?.slice(0,3) || [];
  const count = value => ['number','boolean'].includes(typeof value) ? String(value) : '';
  const detail = [comparison, count(error?.actual), count(error?.expected)].filter(Boolean).join(' ');
  console.error('::error::Browser regression '+phase+' '+origin+' '+locations.join(' ')+' '+detail.replace(/[^a-zA-Z0-9 ._-]/g,''));
}
// This observer also covers asynchronous event handlers and preserves Node's
// nonzero exit status for uncaught exceptions and unhandled rejections.
process.on('uncaughtExceptionMonitor',reportFailure);
async function compare(page, referenceHtml, name, selector = '#post-list', initReference) {
  comparison = name;
  const list = page.locator(selector);
  if (selector === '#post-list') assert.equal(await list.locator('article').count(),5);
  const actual = PNG.sync.read(await list.screenshot({animations:'disabled', path:shots+'/'+name+'-emlog.png'}));
  await list.evaluate((node,{html,selector})=>{
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const parsed = doc.querySelector(selector) || doc.querySelector(node.id ? '#'+node.id : node.localName);
    if (!parsed) throw Error('Missing reference for '+node.localName+'#'+node.id);
    node.replaceWith(parsed);
  },{html:referenceHtml,selector});
  if (initReference) await initReference(page);
  if (selector === '#post-list') assert.equal(await list.locator('article').count(),5);
  const expected = PNG.sync.read(await list.screenshot({animations:'disabled',path:shots+'/'+name+'-reference.png'}));
  comparison += ' '+actual.width+'x'+actual.height+' vs '+expected.width+'x'+expected.height;
  assert.equal(actual.width,expected.width);
  assert.equal(actual.height,expected.height);
  let different=0;
  for (let i=0; i<expected.data.length; i+=4) {
    if (!actual.data.subarray(i,i+4).equals(expected.data.subarray(i,i+4))) different++;
  }
  const ratio = different / (actual.width*actual.height);
  comparison += ' '+different+' different pixels';
  console.log(name + ': ' + different + ' different pixels (' + (100*ratio).toFixed(4) + '%)');
  assert(ratio<0.001, 'Visual difference exceeds 0.1%');
  comparison = '';
}
async function checkTasks(page, referenceHtml, post, mode) {
  await page.goto(host+'?post='+post+'&tasks=1');
  const selector = 'main .content > ul:first-of-type';
  const tasks = page.locator(selector);
  assert.equal(await tasks.locator('> li > i.checked').count(),2);
  assert.equal(await tasks.locator('> li > i.fa-circle').count(),3);
  assert.doesNotMatch(await tasks.innerText(), /\[[ xX]\]/);
  assert.equal(await tasks.locator('del').innerText(),'已取消任务');
  const mixed = page.locator('main .content > ul:nth-of-type(2)');
  assert.equal(await mixed.locator('> li > i.checked + strong').count(),1);
  assert.equal(await mixed.locator('ul > li > i.fa-circle + code').count(),1);
  assert.equal(await mixed.locator('> li > i.checked + a').count(),1);
  const bullets = await mixed.locator('li:not(.task-list-item)').all();
  assert.equal(bullets.length,2);
  for (const bullet of bullets) {
    assert.notEqual(await bullet.evaluate(el=>getComputedStyle(el).listStyleType),'none');
  }
  assert.equal(await page.locator('main .content > ul:nth-of-type(3) li > p > i').count(),2);
  const literal = page.locator('main .content > ul:nth-of-type(4)');
  assert.equal(await literal.locator('i').count(),0);
  assert.equal(await literal.locator('input:enabled').count(),1);
  assert.equal(await page.locator('main ol.task-list > li > i').count(),2);
  assert.equal(await page.locator('.rouge-code').innerText(),'- [x] 保留代码示例');
  await compare(page,referenceHtml,'tasks-'+mode,selector);
}
try {
  if (process.argv[4]==='viewport') {
    await checkViewport(open,host);
    assert.deepEqual(errors,[]);
  } else if (process.argv[4]==='anchors') {
    await checkAnchors(open,host,engine);
    assert.deepEqual(errors,[]);
  } else if (process.argv[4]==='reading') {
    phase='reading';
    await checkReading(open,host,screenshot,compare,reference(root,src));
    assert.deepEqual(errors,[]);
  } else if (process.argv[4]==='viewer') {
    await checkViewer(open,host,engine);
    assert.deepEqual(errors,[]);
  } else if (process.argv[4]==='math') {
    await checkFormulas(open,host,engine);
    assert.deepEqual(errors,[]);
  } else if (process.argv[4]==='alerts') {
    await checkAlerts(open,host,engine);
    assert.deepEqual(errors,[]);
  } else if (process.argv[4]==='complex') {
    await checkComplex(open,host,screenshot,compare,src);
    assert.deepEqual(errors,[]);
  } else if (process.argv[4]==='hosting') {
    await checkHosting(open,host,root,engine);
    assert.deepEqual(errors,[]);
  } else if (process.argv[4]==='speed') {
    await checkSpeed(open,host,root,engine);
    assert.deepEqual(errors,[]);
  } else if (process.argv[4]==='delivery') {
    await checkDelivery(open,host,root);
    assert.deepEqual(errors,[]);
  } else if (process.argv[4]==='stability') {
    await checkStability(open,host,engine);
    assert.deepEqual(errors,[]);
  } else if (engine!=='chromium') {
    await checkViewer(open,host,engine);
    await checkHosting(open,host,root,engine);
    await checkSpeed(open,host,root,engine);
    await checkStability(open,host,engine);
    await checkEngine(open,host,engine);
    await checkFormulas(open,host,engine);
    await checkAlerts(open,host,engine);
    await checkEmbeds(open,host);
    await checkViewport(open,host);
    await checkDeferred(open,host);
    assert.deepEqual(errors,[]);
  } else if (process.argv[4]==='perf') {
    await checkPerformance(open,host,root);
    await checkVitals(browser,root);
    assert.deepEqual(errors,[]);
  } else {
    const original = reference(root,src);
    phase='layout';
    await checkLayout(open,host,compare,original.layout);
    phase='viewport';
    await checkViewport(open,host);
    phase='stability';
    await checkStability(open,host,engine);
    phase='viewer';
    await checkViewer(open,host,engine);
    phase='deferred';
    await checkDeferred(open,host);
    phase='body';
    await checkComplex(open,host,screenshot,compare,src);
    phase='alerts';
    await checkAlerts(open,host,engine);
    phase='math';
    await checkFormulas(open,host,engine);
    phase='reading';
    await checkReading(open,host,screenshot,compare,original);
    phase='delivery';
    await checkSpeed(open,host,root,engine);
    await checkDelivery(open,host,root);
    await checkLayout(openCDN,host,compare,original.layout,true);
    await checkLayout(openCDN,host,compare,original.layout,'smart');
    phase='hosting';
    await checkHosting(open,host,root,engine);
    await checkLayout(viewport=>openHosted(open,root,viewport),host,compare,original.layout,'hosted');
    phase='performance';
    if (!process.argv[3]) await checkPerformance(open,host,root);
    if (!process.argv[3]) await checkVitals(browser,root);
    if (!process.argv[3]) await checkExisting(original);
    assert.deepEqual(errors,[]);
  }
} catch (error) {
  process.off('uncaughtExceptionMonitor',reportFailure);
  reportFailure(error);
  throw error;
} finally {
  await browser.close();
}

async function checkExisting(original) {
  phase='widgets';
  await checkWidgets(open,host,screenshot);
  phase='browsing';
  await checkBrowsing(open,host,screenshot,compare,original);
  phase='article';
  await checkArticle(open,host,screenshot,compare,original);
  phase='site';
  const page = await open({width:1440,height:960});
  await page.goto(host);
  await screenshot(page,'desktop');
  await compare(page,original.home,'desktop');
  await page.locator('#mode-toggle').click();
  await page.locator('.dropdown-item[data-theme-mode=dark]').click();
  await page.waitForSelector('html[data-bs-theme=dark]');
  await page.goto(host);
  await page.waitForSelector('html[data-bs-theme=dark]');
  await screenshot(page,'dark');
  await compare(page,original.home,'dark');
  await page.goto(host+'?summaries=1');
  const summaries = await page.locator('#post-list .card-text p').allTextContents();
  assert.deepEqual(summaries.slice(0,3),['手写摘要与重点、链接 & 旧字','正文回退 [code] 与 任务','此文章受密码保护。']);
  await page.locator('#search-input').fill('summaries');
  await page.waitForSelector('#search-results article');
  assert.deepEqual(await page.locator('#search-results article p').allTextContents(),summaries);
  await page.locator('#search-input').fill('escape');
  await page.locator('#search-results h2').filter({hasText:'<img'}).waitFor();
  assert.equal(await page.locator('#search-results img').count(),0);
  assert.equal(await page.locator('#search-results article p').first().innerText(),'<img src=x onerror=alert(1)>');
  assert.match(await page.locator('#search-results h2').first().innerText(),/^<img/);
  await page.locator('#search-input').fill('none');
  await page.waitForSelector('#search-results > p');
  await page.goto(host+'?post=1&tagcase=1');
  const popular=['编程 C++ & C#','A&amp;B',...Array.from({length:8},(_,i)=>'样本'+(i+1))];
  assert.deepEqual(await page.locator('#panel-wrapper a.post-tag').allTextContents(),popular);
  assert.deepEqual(await page.locator('.post-tags a').allTextContents(),['A&amp;B','编程 C++ & C#']);
  await page.locator('#panel-wrapper a.post-tag').first().click();
  await page.waitForSelector('#page-tag');
  assert.equal(new URL(page.url()).searchParams.get('tag'),popular[0]);
  await page.goto(host+'?chirpy=categories');
  await page.locator('a.category-trigger').click();
  await page.waitForSelector('.collapse:not(.show)',{state:'attached'});
  await page.goto(host+'?post=2');
  await page.waitForSelector('#toc .toc-link');
  assert.equal(await page.locator('#toc .toc-link').count(),4);
  await page.waitForSelector('#准备工作-1');
  await page.locator('.code-header button').click();
  await page.waitForSelector('.code-header .fa-check');
  await page.locator('[data-reply]').click();
  assert.equal(await page.locator('input[name=pid]').inputValue(),'1');
  await page.locator('#cancel-reply').click();
  assert.equal(await page.locator('input[name=pid]').inputValue(),'0');
  await page.goto(host+'?post=2&rich=1');
  await page.waitForSelector('.mermaid svg');
  await page.waitForSelector('mjx-container');
  await page.locator('.popup img').click();
  await page.waitForSelector('#ch-gallery');
  await page.keyboard.press('Escape');
  await page.goto(host+'?post=1&plain=1');
  assert.equal(await page.locator('#toc').count(),0);
  await checkTasks(page,original.tasks,2,'dark');
  await page.close();
  const mobile = await open({width:390,height:844});
  await mobile.goto(host);
  await screenshot(mobile,'mobile');
  await compare(mobile,original.home,'mobile');
  await mobile.locator('#sidebar-trigger').click();
  await mobile.waitForSelector('body[sidebar-display]');
  await mobile.goto(host+'?tagcase=1');
  await mobile.locator('#search-trigger').click();
  await mobile.waitForSelector('#search-hints a.post-tag');
  assert.deepEqual(await mobile.locator('#search-hints a.post-tag').allTextContents(),popular);
  await mobile.goto(host+'?post=2');
  await compare(mobile,original.header,'mobile-article-header','main > article > header');
  await mobile.locator('#toc-solo-trigger').click();
  await mobile.waitForSelector('#toc-popup[open] .toc-link');
  await mobile.locator('#toc-popup-close').click();
  await mobile.waitForSelector('#toc-popup',{state:'hidden'});
  await checkTasks(mobile,original.tasks,9,'mobile');
  await mobile.close();
  const light = await open({width:1440,height:960});
  await light.goto(host+'?post=2');
  await screenshot(light,'article');
  await compare(light,original.header,'article-header','main > article > header');
  await checkTasks(light,original.tasks,2,'light');
  await light.close();
  const preview = await open({width:1500,height:900},1/3);
  await preview.goto(host);
  await preview.evaluate(()=>document.fonts.ready);
  await preview.screenshot({path:shots+'/preview.jpg',quality:93,animations:'disabled'});
  console.log('Chirpy desktop and mobile interactions passed.');
}
