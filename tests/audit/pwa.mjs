import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createHash} from 'node:crypto';

export async function verifyPwa(origin,key,seed,app,version) {
  assert.equal(new URL(origin).hostname,'127.0.0.1');
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser=await chromium.launch({executablePath:process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined)});
  const checks=[], errors=[];
  const check=(label,ok)=>{assert(ok,label); console.log('OK',label); checks.push(label);};
  const root=origin+'/', worker=root+'?chirpy_pwa=worker', manifest=root+'?chirpy_pwa=manifest';
  const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark'});
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  const api=page.request;
  const registrations=()=>page.evaluate(async()=> (await navigator.serviceWorker.getRegistrations()).map(reg=>reg.active?.scriptURL));
  const keys=()=>page.evaluate(async()=>caches.keys());
  async function until(label,predicate) {
    for(let i=0;i<120;i++) {
      if(await predicate()) return;
      await delay(100);
    }
    assert.fail(label+JSON.stringify([await registrations(),await keys()]));
  }
  const paths=()=>page.evaluate(async()=> {
    const list=[];
    for (const name of await caches.keys()) {
      const c=await caches.open(name);
      for (const req of await c.keys()) list.push(req.url);
    }
    return list;
  });
  const theme=app+'/content/templates/chirpy-emlog';
  const file=theme+'/views/worker.js';
  const active=fs.readFileSync(file,'utf8');
  try {
    await page.goto(root);
    check('默认无应用入口和注册',!(await page.locator('[data-ch-pwa],#ch-install,link[rel=manifest]').count()) &&
      !(await registrations()).length && (await api.get(manifest)).status()===404);
    const verifyHook=(html,hook,before,after)=>{
      const marker='<!--probe-'+hook+'-->';
      assert.equal(html.split(marker).length,2,hook+' once');
      assert(html.indexOf(before)>=0 && html.indexOf(before)<html.indexOf(marker) && html.indexOf(marker)<html.indexOf(after),hook);
    };
    for(const route of ['','?post=303','?post=320','?chirpy=archives','?chirpy=categories','?chirpy=tags','?post=305']) {
      const html=await (await api.get(root+route)).text();
      verifyHook(html,'index_head','<head','</head>');
      verifyHook(html,'index_footer','<body','</body>');
      if (!route) verifyHook(html,'index_loglist_top','<body','id="post-list"');
      if (route==='?post=303') verifyHook(html,'log_related','普通正文','<!--probe-index_footer');
    }
    check('开发模式下七类页面的四个核心挂载点及文章参数',true);
    seed('pwa-install');
    await page.reload();
    const response=await api.get(manifest);
    const appInfo=await response.json();
    check('同源动态清单和名称截断',response.headers()['content-type'].startsWith('application/manifest+json') &&
      appInfo.short_name==='阅读 & "Chirpy' && appInfo.name && appInfo.scope==='/' && appInfo.start_url==='/' && appInfo.id==='/' &&
      appInfo.display==='standalone' && appInfo.icons.length===2);
    for (const size of [192,512]) {
      const icon=appInfo.icons.find(i=>i.sizes===size+'x'+size);
      const u=new URL(icon.src,manifest);
      assert.equal(u.origin,origin);
      const bytes=await (await api.get(u.href)).body();
      assert.equal(bytes.readUInt32BE(16),size);
      assert.equal(bytes.readUInt32BE(20),size);
    }
    const cdp=await page.context().newCDPSession(page);
    const parsed=await cdp.send('Page.getAppManifest');
    check('Chrome 实际解析清单及双尺寸图标，仅安装不注册',parsed.url===manifest &&
      !parsed.errors.length && !(await registrations()).length);
    await page.evaluate(()=>{
      const prompt=new Event('beforeinstallprompt',{cancelable:true});
      window.promptCount=0;
      prompt.prompt=async()=>{window.promptCount++;};
      prompt.userChoice=Promise.resolve({outcome:'dismissed'});
      window.dispatchEvent(prompt);
    });
    await page.locator('#ch-install button').click();
    check('安装由用户主动触发一次，取消后隐藏',await page.evaluate(()=>window.promptCount===1 && document.querySelector('#ch-install').hidden));
    seed('pwa-on');
    const js=await api.get(worker), headers=js.headers();
    check('脚本类型、缓存、同源、防嗅探和方法限制',headers['content-type'].startsWith('application/javascript') &&
      headers['cache-control'].includes('no-store') && headers['x-content-type-options']==='nosniff' &&
      headers['cross-origin-resource-policy']==='same-origin' && headers['content-security-policy'].includes("connect-src 'self'") &&
      (await api.post(worker)).status()===405 && !(await api.get(worker+'&extra=1')).headers()['content-type'].includes('javascript'));
    const admin=await browser.newPage();
    assert.equal((await admin.request.post(root+'sample-user',{headers:{'X-Audit-Key':key},form:{sample:0}})).status(),204);
    for (const [client,url] of [[admin,root],[page,root+'?post=305'],[page,root+'?preview=1'],[page,root+'?post=307']]) {
      const result=await client.request.get(url);
      assert.doesNotMatch(await result.text(),/chirpy_pwa=|js\/pwa\.js|id="ch-install"/);
      if (result.status()===200) assert.match(result.headers()['cache-control']||'',/private, no-store/,url);
    }
    check('登录、预览、密码和未发布页无入口，脚本不含身份数据',
      await (await admin.request.get(worker)).text()===await js.text());
    await admin.close();
    const search=await api.get(root+'?keyword=sample&chirpy_results=1');
    check('实时搜索 JSON 禁止缓存',search.headers()['content-type'].includes('application/json') &&
      search.headers()['cache-control'].includes('private, no-store'));
    await page.evaluate(async()=>{
      await caches.open('other-app');
      await caches.open('chirpy-emlog:%2Fblog%2F:111111111111111111111111');
      await caches.open('chirpy-emlog:%2F:222222222222222222222222');
    });
    await page.reload();
    await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated');
    const existing=await keys();
    check('只清理本目录旧版本，不碰同域应用和其他目录',existing.includes('other-app') && existing.some(k=>k.includes('blog')) &&
      !existing.some(k=>k.endsWith('22222222')) && (await registrations())[0]===worker);
    await page.goto(root+'?post=303');
    await page.goto(root+'?chirpy=tags');
    await page.goto(root+'?keyword=sample');
    await page.goto(root+'?post=305');
    await page.goto(root);
    const cached=await paths();
    const files=JSON.parse(active.match(/const files = (.+);/)[1]);
    const allowed=Object.entries(files).map(([path,digest])=>root+'content/templates/chirpy-emlog/assets/'+path+'?v='+digest.slice(0,12));
    console.log('Cached assets',cached.length);
    check('真实浏览后仅保存白名单资源，无动态页面、搜索、密码或外域数据',
      cached.some(url=>url.includes('.css?')) && cached.some(url=>url.includes('/emlog.js?')) && cached.every(url=>allowed.includes(url)));
    const destination=cached.find(url=>url.includes('/emlog.js?'));
    await page.evaluate(async url=>{
      const name=(await caches.keys()).find(key=>key.startsWith('chirpy-emlog:%2F:'));
      await (await caches.open(name)).put(url,new Response('corrupted',{headers:{'Content-Type':'text/javascript'}}));
    },destination);
    await page.goto(root+'?post=303');
    check('损坏资源被替换',await page.evaluate(async url=>(await (await caches.match(url)).text()).length>100,destination));
    await page.context().setOffline(true);
    const offline=await page.goto(root);
    check('断网仅返回无脚本 503 提示页，手机深色无溢出',offline.status()===503 && offline.fromServiceWorker() &&
      offline.headers()['cache-control']==='no-store' && await page.evaluate(()=>document.title==='暂时离线' &&
      !document.scripts.length && document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:'.work/audit/offline-mobile.png'});
    await page.context().setOffline(false);
    await Promise.all([page.waitForNavigation(),page.getByRole('link',{name:'重新加载'}).click()]);
    check('恢复联网重试后重新读取首页',await page.locator('#post-list').isVisible());
    const next=active.replace(/const current = "[a-f0-9]{24}"/,'const current = "333333333333333333333333"');
    assert.notEqual(next,active);
    fs.writeFileSync(file,next);
    await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
    const toast=page.locator('#notification');
    await toast.waitFor({state:'visible'});
    await toast.locator('.btn-close').click();
    check('可暂缓更新',await toast.isHidden());
    await page.reload();
    await page.evaluate(()=>{window.keepDraft='unfinished';});
    await toast.locator('[aria-label="Update"]').click();
    await until('更新激活',async()=> (await keys()).includes('chirpy-emlog:%2F:'+'3'.repeat(24)) &&
      !(await keys()).some(k=>k.startsWith('chirpy-emlog:%2F:')&&!k.endsWith('33333333')));
    check('确认更新后不重载当前页面',await page.evaluate(()=>window.keepDraft==='unfinished'));
    seed('pwa-off');
    await page.goto(root+'?post=303');
    await until('停用注销',async()=>!(await registrations()).length);
    await page.reload();
    check('关闭后自动注销并删除本站缓存，保留其他应用',!(await keys()).some(k=>k.startsWith('chirpy-emlog:%2F:')) &&
      (await keys()).includes('other-app') && (await api.get(manifest)).status()===404);
    const other=await browser.newPage();
    await other.goto(root);
    await other.evaluate(async()=>{await navigator.serviceWorker.register('/other-worker.js'); await navigator.serviceWorker.ready;});
    seed('pwa-on');
    await other.reload();
    check('已有同作用域应用时不接管',await other.evaluate(async()=> (await navigator.serviceWorker.ready).active.scriptURL.endsWith('/other-worker.js')));
    await other.close();
    assert.deepEqual(errors,[]);
    const log=fs.readFileSync(path.dirname(app)+'/emlog.log','utf8');
    assert.doesNotMatch(log,/PHP (?:Warning|Fatal error|Notice|Deprecated):[^\n]*templates[\\/]chirpy-emlog/);
    check('开发模式下主题无 PHP 诊断和浏览器脚本错误',true);
    fs.writeFileSync('.work/audit/pwa.json',JSON.stringify({version,browser:browser.version(),checks,cached:cached.length,
      sha256:createHash('sha256').update(fs.readFileSync('dist/chirpy-emlog.zip')).digest('hex')},null,2));
  } finally {
    fs.writeFileSync(file,active);
    await browser.close();
  }
}
