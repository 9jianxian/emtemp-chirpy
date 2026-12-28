import assert from 'node:assert/strict';
import {checkFrame,watchAdminConsole} from './panel.mjs';
import {chromium,firefox,webkit} from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {createHash} from 'node:crypto';

const privateResponse=res=>/private, no-store/.test(res.headers()['cache-control']||'');
const entry='#ch-install,link[rel=manifest],script[data-ch-pwa]';
const nativeInstall=page=>page.evaluate(()=>
  document.querySelectorAll('link[rel=manifest]').length===1 &&
  document.querySelectorAll('script[data-ch-pwa]').length===1 &&
  !document.querySelector('#ch-install') && !document.body.textContent.includes('安装此站点为应用'));
const acceptsNativePrompt=page=>page.evaluate(()=>{
  const event=new Event('beforeinstallprompt',{cancelable:true});
  return window.dispatchEvent(event) && !event.defaultPrevented &&
    !document.querySelector('#tail-wrapper > footer ~ *');
});
async function signIn(client,origin,key,sample) {
  assert.equal((await client.request.post(origin+'/sample-user',
    {headers:{'X-Audit-Key':key},form:{sample}})).status(),204);
}

// Only the disposable installation changes. Force the browser's update check
// for deterministic timing, but leave activation entirely to the worker.
async function silentUpdates(page,origin,file) {
  const original=fs.readFileSync(file,'utf8');
  const revision=original.match(/const current = "([a-f0-9]{24})"/)[1];
  const next='3'.repeat(24);
  assert.notEqual(revision,next);
  const article=await page.context().newPage();
  const tabs=[page,article];
  try {
    await article.goto(origin+'/?post=303');
    await article.locator('#comment').fill('未提交的评论',{timeout:6000});
    for (const tab of tabs) {
      assert.equal(await tab.locator('#notification,[aria-label="Update"]').count(),0);
      await tab.evaluate(()=>{
        window.swChanges=0;
        navigator.serviceWorker.addEventListener('controllerchange',()=>window.swChanges++);
      });
    }
    for (const [id,count] of [[next,1],[revision,2]]) {
      fs.writeFileSync(file,original.replace(revision,id));
      await page.evaluate(async()=>{await (await navigator.serviceWorker.ready).update();});
      await page.waitForFunction(async id=>{
        const prefix='chirpy-emlog:%2F:';
        const names=(await caches.keys()).filter(name=>name.startsWith(prefix));
        return names.length===1 && names[0]===prefix+id;
      },id,{polling:100,timeout:15000});
      for (const tab of tabs) {
        await tab.waitForFunction(n=>window.swChanges===n &&
          navigator.serviceWorker.controller?.state==='activated',count,{polling:100,timeout:10000});
        assert.equal(await tab.locator('#notification,[aria-label="Update"]').count(),0);
        assert(await tab.evaluate(async()=>!(await navigator.serviceWorker.ready).waiting));
      }
      assert.equal(await article.locator('#comment').inputValue(),'未提交的评论');
    }
  } finally {
    fs.writeFileSync(file,original);
    await article.close();
  }
}

export async function verifyPwaEngines(origin,seed,version,temporarySite,key,app) {
  assert.equal(new URL(origin).hostname,'127.0.0.1');
  const engines=[];
  seed('pwa-install');
  seed('pwa-on');
  for (const type of [firefox,webkit]) {
    const browser=await type.launch();
    try {
      const context=await browser.newContext({viewport:{width:390,height:844}});
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      const member=await browser.newPage();
      member.on('pageerror',e=>errors.push(e.message));
      await signIn(member,origin,key,0);
      const home=await member.goto(origin+'/');
      assert(privateResponse(home) && await nativeInstall(member));
      await member.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:15000});
      const draft=await member.goto(origin+'/?post=307');
      assert.equal(draft.status(),200);
      assert(privateResponse(draft) && !await member.locator(entry).count());
      await member.close();
      await page.goto(origin+'/');
      assert.equal(await page.locator('link[rel=manifest]').count(),1);
      const available=await page.evaluate(()=>window.isSecureContext && 'serviceWorker' in navigator);
      assert(available,type.name()+' worker support');
      await page.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:15000});
      const registration=await page.evaluate(async()=>{
        const reg=await navigator.serviceWorker.ready;
        return [reg.scope,reg.active.scriptURL];
      });
      assert.deepEqual(registration,[origin+'/',origin+'/?chirpy_pwa=worker']);
      await page.goto(origin+'/?post=303');
      assert(await page.locator('main .content').isVisible());
      await page.reload();
      const stored=await page.evaluate(async()=>{
        const name=(await caches.keys()).find(k=>k.startsWith('chirpy-emlog:%2F:'));
        return (await (await caches.open(name)).keys()).map(r=>r.url);
      });
      assert(stored.length>0 && stored.length<=7 && stored.every(url=>url.startsWith(origin+'/content/templates/chirpy-emlog/assets/')));
      await silentUpdates(page,origin,app+'/content/templates/chirpy-emlog/views/worker.js');
      console.log(type.name()+' silent update and rollback preserved both tabs and comment draft.');
      await temporarySite(false);
      const offline=await page.goto(origin+'/');
      assert.equal(offline.status(),503);
      assert.equal(await page.title(),'暂时离线');
      await temporarySite(true);
      await page.goto(origin+'/');
      assert(await page.locator('#post-list').isVisible());
      assert.deepEqual(errors,[]);
      const result={engine:type.name(),version:browser.version(),signedIn:true,cached:stored.length,offline:offline.status()};
      engines.push(result);
      console.log(result);
    } finally {await browser.close();}
  }
  fs.writeFileSync('.work/audit/pwa-engines.json',JSON.stringify({version,engines,
    sha256:createHash('sha256').update(fs.readFileSync('dist/chirpy-emlog.zip')).digest('hex')},null,2));
}

export async function verifyPwa(origin,key,seed,app,version) {
  assert.equal(new URL(origin).hostname,'127.0.0.1');
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  const executablePath=process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined);
  const browser=await chromium.launch({executablePath});
  let profile;
  const checks=[], errors=[];
  const check=(label,ok)=>{assert(ok,label); console.log('OK',label); checks.push(label);};
  const root=origin+'/', worker=root+'?chirpy_pwa=worker', manifest=root+'?chirpy_pwa=manifest';
  const context=await browser.newContext({viewport:{width:390,height:844},colorScheme:'dark'});
  const page=await context.newPage();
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
  const paths=(client=page)=>client.evaluate(async()=> {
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
  const files=JSON.parse(active.match(/const files = (.+);/)[1]);
  const allowed=Object.fromEntries(Object.entries(files).map(([path,digest])=>
    [root+'content/templates/chirpy-emlog/assets/'+path+'?v='+digest.slice(0,12),digest]));
  const verifyStaticOnly=async client=>{
    const records=await client.evaluate(async()=>{
      const items=[];
      for (const name of await caches.keys()) {
        const cache=await caches.open(name);
        for (const req of await cache.keys()) {
          const response=await cache.match(req);
          const hash=await crypto.subtle.digest('SHA-256',await response.arrayBuffer());
          items.push({url:req.url,digest:Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join(''),
            headers:[...req.headers.keys()]});
        }
      }
      return items;
    });
    console.log('Verified static cache candidates',records.length);
    assert(records.length>0 && records.length<=7);
    for (const {url,digest,headers} of records) {
      assert.equal(digest,allowed[url],url);
      assert.deepEqual(headers,[]);
    }
  };
  try {
    await page.goto(root);
    check('默认无应用入口和注册',!(await page.locator('[data-ch-pwa],#ch-install,link[rel=manifest]').count()) &&
      !(await registrations()).length && (await api.get(manifest)).status()===404);
    const verifyHook=(html,hook,before,after)=>{
      const marker='<!--probe-'+hook+'-->';
      assert.equal(html.split(marker).length,2,hook+' once');
      assert(html.indexOf(before)>=0 && html.indexOf(before)<html.indexOf(marker) && html.indexOf(marker)<html.indexOf(after),hook);
    };
    const cards='id="post-list"', titles='<ul class="content ps-0">';
    for(const [route,list,body] of [
      ['',cards],['?sort=2',titles],['?tag='+encodeURIComponent('技术 C++ & C#'),titles],
      ['?author=1',cards],['?record=202101',cards],['?keyword=搜索演示',cards],
      ['?post=303',null,'普通正文'],['?post=320',null,'独立页面内容'],
      ['?chirpy=archives'],['?chirpy=categories'],['?chirpy=tags'],['?post=305']
    ]) {
      const html=await (await api.get(root+route)).text();
      verifyHook(html,'index_head','<head','</head>');
      verifyHook(html,'index_navi_ext','<nav ','</nav>');
      verifyHook(html,'index_footer','</footer>','</body>');
      if (list) verifyHook(html,'index_loglist_top','<main ',list);
      else assert(!html.includes('<!--probe-index_loglist_top'),route);
      assert.equal(html.split('<!--probe-log_related-').length-1,Number(!!body),route);
      if (body) verifyHook(html,'log_related-'+route.split('=')[1],body,
        html.includes('id="comments"')?'id="comments"':'<!--probe-index_footer');
    }
    const live=await (await api.get(root+'?keyword=搜索演示&chirpy_results=1')).text();
    assert(!live.includes('<!--probe-'));
    assert.equal(JSON.parse(live).code,0);
    check('开发模式下验证四个必备挂载点、导航扩展、文章和页面参数及实时搜索隔离',true);
    const panel=root+'admin/index.php?chirpy_health=1';
    const login=(client,sample)=>signIn(client,origin,key,sample);
    const manager=await browser.newPage();
    watchAdminConsole(manager,errors);
    await login(manager,0);
    check('面板未开启时管理员也不能运行',(await manager.request.get(panel)).status()===403);
    const disabled=await manager.request.get(root);
    check('登录时默认关闭，首页禁止缓存且不提供安装入口',privateResponse(disabled) &&
      !(await disabled.text()).includes('chirpy_pwa=manifest'));
    fs.mkdirSync(app+'/content/uploadfile/202612',{recursive:true});
    fs.copyFileSync(theme+'/assets/img/favicons/web-app-manifest-192x192.png',app+'/content/uploadfile/202612/app.png');
    seed('pwa-install');
    check('访客无法访问站点检查',(await api.get(panel)).status()===403);
    for (const role of [1,2]) {
      const staff=await browser.newPage();
      await login(staff,role);
      check(['','编辑无权检查','作者无权检查'][role],(await staff.request.get(panel)).status()===403);
      await staff.close();
    }
    const access=await manager.goto(panel);
    await checkFrame(manager,'health',check);
    check('检查页禁止缓存与嵌入，默认不执行',access.status()===200 && privateResponse(access) &&
      access.headers()['x-frame-options']==='DENY' && !await manager.locator('article').count());
    const run=async(token,operation='export')=>manager.request.post(panel,{form:{token,operation}});
    check('操作拒绝空令牌及错误令牌',(await run('')).status()===403 && (await run('bad')).status()===403);
    await manager.locator('[value=inspect]').click();
    await manager.locator('#check-files').waitFor();
    await manager.setViewportSize({width:360,height:720});
    check('移动端检查结果不溢出',await manager.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await manager.screenshot({path:'.work/audit/health-360.png',fullPage:true});
    const token=await manager.locator('#health [name=token]').inputValue();
    check('仅安装时无注册按钮，后台拒绝注册操作',
      !await manager.locator('[data-operation=register]').count() && (await (await run(token,'register')).json()).offline===false);
    const exported=await run(token);
    check('导出响应禁止缓存',privateResponse(exported));
    const report=await exported.json();
    const inspect=report.checks;
    assert.equal(inspect.files.state,'ok',JSON.stringify(inspect.files));
    check('完整文件、外部图标回退与代理未知状态',inspect.icons.state==='advice' && inspect.headers.state==='unknown' &&
      Object.keys(inspect).length===13 && (await run(token,'unknown')).status()===400);
    check('导出不含主机、内容、路径、身份或会话值',
      [token,origin,app,'fixture','我的阅读站','example.org','uploadfile','127.0.0.1'].every(v=>!JSON.stringify(report).includes(v)));
    const asset=theme+'/assets/js/health.js', saved=fs.readFileSync(asset);
    try {
      fs.appendFileSync(asset,'\n// fixture');
      check('发现文件变化',(await (await run(token)).json()).checks.files.state==='fix');
    } finally { fs.writeFileSync(asset,saved); }
    await manager.close();
    await page.reload();
    const response=await api.get(manifest);
    const appInfo=await response.json();
    check('自定义名称、简介、主题色、错误背景和双尺寸回退',appInfo.name==='我的阅读站' &&
      appInfo.description==='应用简介' && appInfo.theme_color==='#124780' && appInfo.background_color==='#ffffff' &&
      appInfo.icons[0].src==='/content/uploadfile/202612/app.png' && appInfo.icons[1].src.endsWith('web-app-manifest-512x512.png'));
    for (const [mode,color] of [['light','#f7f7f7'],['dark','#1b1b1e']]) {
      await page.evaluate(mode=>{document.documentElement.dataset.bsTheme=mode;},mode);
      check('窗口颜色跟随 '+mode,await page.evaluate(color=>[...document.querySelectorAll('meta[name=theme-color]')].every(m=>m.content===color),color));
    }
    for (const standalone of [false,true]) {
      const mobile=await browser.newPage({userAgent:'iPhone Safari',viewport:{width:390,height:844}});
      await mobile.addInitScript(value=>Object.defineProperty(navigator,'standalone',{value}),standalone);
      await mobile.goto(root);
      const note=mobile.locator('#tail-wrapper > footer + div.small');
      check(standalone?'独立窗口返回首页':'可选 iOS 说明仅显示文字',await nativeInstall(mobile) &&
        await note.isVisible() && !await note.locator('button').count() && (standalone
          ? await note.locator('a').getAttribute('href')===root && await note.innerText()==='返回首页'
          : (await note.innerText()).includes('添加到主屏幕') && !await note.locator('a').count()));
      await mobile.close();
    }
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
    check('仅安装模式保留浏览器安装事件，页脚无安装按钮或占位',
      await acceptsNativePrompt(page) && await nativeInstall(page));
    // A signed-in owner testing the feature for the first time has never
    // visited a public page as a guest in this browser profile.
    // Playwright's regular newPage uses an off-the-record context. A temporary
    // persistent profile lets Chrome evaluate installability without that veto.
    profile=await chromium.launchPersistentContext('',{executablePath,viewport:{width:360,height:740}});
    const fresh=await profile.newPage();
    watchAdminConsole(fresh,errors);
    const localStatus=fresh.locator('#ch-browser [role=status]');
    const localOp=async (op,expected)=>{
      await fresh.locator('#ch-browser [data-operation='+op+']').click();
      await fresh.waitForFunction(text=>document.querySelector('#ch-browser [role=status]').textContent.includes(text),expected);
    };
    await login(fresh,0);
    const only=await fresh.goto(root);
    check('登录时仅安装模式提供清单，不注册离线服务',privateResponse(only) &&
      await nativeInstall(fresh) && !await fresh.locator('#notification').count() &&
      !await fresh.evaluate(async()=> (await navigator.serviceWorker.getRegistrations()).length));
    seed('pwa-on');
    await fresh.goto(panel);
    check('浏览器独立判断安全环境与同源，未依赖服务端 HTTPS 标志',
      (await fresh.locator('#ch-environment').innerText()).includes('安全环境，与 EMLOG 站点地址同源') &&
      await fresh.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await localOp('read','未注册');
    check('后台没有安装入口，查看状态不触发首次注册',
      !await fresh.locator(entry).count() && (await localStatus.innerText()).includes('注册本机服务') &&
      !await fresh.evaluate(async()=> (await navigator.serviceWorker.getRegistrations()).length));
    await localOp('update','未注册');
    check('手动注册必须使用有效会话令牌',
      (await fresh.request.post(panel,{form:{operation:'register',token:'bad'}})).status()===403);
    seed('pwa-off');
    await localOp('register','离线模式已关闭');
    check('旧页面不会为已关闭的模式注册服务',!await fresh.evaluate(async()=> (await navigator.serviceWorker.getRegistrations()).length));
    seed('pwa-on');
    await localOp('register','已注册并激活');
    await localOp('register','无需重复操作');
    await localOp('read','缓存版本');
    const manual=await fresh.evaluate(async()=> (await navigator.serviceWorker.getRegistrations()).map(r=>[r.scope,r.active?.scriptURL]));
    check('登录状态手动注册并激活，重复操作只有一个同源注册',
      (await localStatus.innerText()).includes('已注册') && manual.length===1 && manual[0][0]===root && manual[0][1]===worker);
    await fresh.setViewportSize({width:1440,height:960});
    const home=await fresh.goto(root);
    check('登录后离线模式保留原生安装事件，页脚无占位，仍禁止缓存并隐藏来源',
      await acceptsNativePrompt(fresh) && await nativeInstall(fresh) &&
      privateResponse(home) && home.headers()['referrer-policy']==='no-referrer');
    // The same registered worker can control both pages. Chrome evaluates
    // installability from the manifest of the current document independently.
    const installSession=await fresh.context().newCDPSession(fresh);
    const inspectInstall=async()=>{
      const app=await installSession.send('Page.getAppManifest');
      const {installabilityErrors}=await installSession.send('Page.getInstallabilityErrors');
      const result={manifest:app.url,errors:installabilityErrors.map(e=>e.errorId),
        worker:await fresh.evaluate(()=>navigator.serviceWorker.controller?.scriptURL)};
      console.log('Chrome installability',result);
      return result;
    };
    const signedIn=await inspectInstall();
    check('登录时离线服务已接管首页，Chrome 安装条件检查通过',
      signedIn.worker===worker && signedIn.manifest===manifest && !signedIn.errors.length);
    for (const route of ['?post=303','?post=320','?chirpy=tags','?chirpy=categories','?chirpy=archives','?keyword=sample']) {
      const result=await fresh.goto(root+route);
      assert(result.status()===200 && privateResponse(result) && await nativeInstall(fresh),route);
    }
    check('登录访问公开文章、独立页面、索引和搜索，均可安装且禁止缓存 HTML',true);
    for (const [route,marker] of [['?post=307','搜索演示 草稿'],['?post=308','搜索演示 定时'],
      ['?post=309','搜索演示 待审核'],['?post=303&preview=1','普通正文'],['?post=305','ch-password']]) {
      const result=await fresh.goto(root+route);
      assert(result.status()===200 && (await fresh.content()).includes(marker),route);
      assert(privateResponse(result) && !await fresh.locator(entry+',#notification').count(),route);
    }
    await fresh.locator('#ch-logpwd').fill('x');
    const [unlock]=await Promise.all([fresh.waitForNavigation(),fresh.locator('#ch-password button').click()]);
    const unlocked=await fresh.goto(root+'?post=305');
    check('草稿、定时、待审、预览、密码页和解锁后正文均无入口且禁止缓存',
      privateResponse(unlock) && privateResponse(unlocked) && (await fresh.content()).includes('绝密正文') &&
      !await fresh.locator(entry+',#notification').count());
    const controlledPanel=await fresh.goto(panel);
    assert.equal(controlledPanel.status(),200);
    assert.equal(await fresh.locator(entry).count(),0);
    assert.equal(controlledPanel.fromServiceWorker(),false);
    assert(privateResponse(controlledPanel));
    await verifyStaticOnly(fresh);
    check('登录后访问后台和私密内容，缓存键无请求头，缓存内容逐项匹配公开静态文件摘要',true);
    await fresh.context().clearCookies();
    await fresh.goto(root);
    const signedOut=await inspectInstall();
    check('同一浏览器退出登录后保留离线服务，Chrome 重新识别清单',
      signedOut.worker===worker && signedOut.manifest===manifest && !signedOut.errors.length);
    const lockedAgain=await fresh.goto(root+'?post=305');
    check('退出后重新校验密码，未复用已解锁正文',privateResponse(lockedAgain) &&
      await fresh.locator('#ch-password').isVisible() && !(await fresh.content()).includes('绝密正文'));
    await verifyStaticOnly(fresh);
    await installSession.detach();
    await profile.close();
    profile=null;
    for (const role of [0,1,2]) {
      const member=await browser.newPage();
      await login(member,role);
      const article=await member.goto(root+'?post=303');
      await member.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated',null,{timeout:10000});
      check(['管理员','编辑','作者'][role]+'首次访问公开文章自动注册，无需退出登录',
        privateResponse(article) && await nativeInstall(member) &&
        await member.evaluate(()=>navigator.serviceWorker.controller.scriptURL)===worker);
      await member.close();
    }
    // Simulate proxy errors only in this disposable browser. Deliberately
    // reject registration, then exercise the same-origin diagnostic request.
    const proxy=await browser.newPage();
    await login(proxy,0);
    await proxy.addInitScript(()=>{
      navigator.serviceWorker.register=async()=>{throw new TypeError('test network failure');};
    });
    await proxy.goto(panel);
    let requests=0;
    for (const [response,message] of [
      [{status:302,headers:{Location:'/unexpected-redirect'}},'重定向'],
      [{status:200,contentType:'text/html',body:'<p>cached homepage</p>'},'HTML'],
      [{status:502,body:'upstream failed'},'HTTP 502']
    ]) {
      await proxy.route(worker,route=>{requests++;return route.fulfill(response);},{times:1});
      await proxy.locator('[data-operation=register]').click();
      await proxy.locator('#ch-browser [role=status]').filter({hasText:message}).waitFor({timeout:6000});
    }
    check('手动注册失败时区分代理重定向、HTML 和 HTTP 错误',requests===3);
    await proxy.route(panel,async route=>{
      const response=await route.fetch();
      const html=await response.text();
      await route.fulfill({response,body:html.replace('data-scope="'+root+'"','data-scope="https://example.invalid/"')});
    });
    await proxy.reload();
    check('站点与当前浏览器来源不同，提示检查协议、域名和端口并禁止操作',
      (await proxy.locator('#ch-environment').innerText()).includes('不同源') &&
      await proxy.locator('[data-operation=register]').isDisabled());
    await proxy.close();
    const js=await api.get(worker), headers=js.headers();
    check('脚本类型、缓存、同源、防嗅探和方法限制',headers['content-type'].startsWith('application/javascript') &&
      headers['cache-control'].includes('no-store') && headers['x-content-type-options']==='nosniff' &&
      headers['cross-origin-resource-policy']==='same-origin' && headers['content-security-policy'].includes("connect-src 'self'") &&
      (await api.post(worker)).status()===405 && !(await api.get(worker+'&extra=1')).headers()['content-type'].includes('javascript'));
    const admin=await browser.newPage();
    await login(admin,0);
    for (const [client,url] of [[admin,root+'?preview=1'],[page,root+'?post=305'],[page,root+'?preview=1'],[page,root+'?post=307']]) {
      const result=await client.request.get(url);
      assert.doesNotMatch(await result.text(),/chirpy_pwa=|js\/pwa\.js|id="ch-install"/);
      if (result.status()===200) assert.match(result.headers()['cache-control']||'',/private, no-store/,url);
    }
    const signedManifest=await admin.request.get(manifest);
    const signedWorker=await admin.request.get(worker);
    check('预览、密码和未发布页无入口，登录与访客清单和脚本字节相同且禁止缓存',
      privateResponse(signedManifest) && privateResponse(signedWorker) &&
      await signedManifest.text()===await response.text() && await signedWorker.text()===await js.text());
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
    await verifyStaticOnly(page);
    console.log('Cached assets',cached.length);
    check('真实浏览后仅保存白名单资源，无动态页面、搜索、密码或外域数据',
      cached.some(url=>url.includes('.css?')) && cached.some(url=>url.includes('/emlog.js?')) && cached.every(url=>allowed[url]));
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
    const tools=await page.context().newPage();
    watchAdminConsole(tools,errors);
    await login(tools,0);
    await tools.goto(panel);
    const status=tools.locator('[role=status]');
    const operation=async (op,substring)=>{
      await tools.locator('[data-operation='+op+']').click();
      await until(op,async()=> (await status.innerText()).includes(substring));
    };
    await operation('read','缓存版本');
    await tools.screenshot({path:'.work/audit/health-pwa.png',fullPage:true});
    check('浏览器显示当前缓存版本和内容大小',/[a-f0-9]{24}，共 [1-7] 项，内容约 .+ KiB/.test(await status.innerText()));
    tools.once('dialog',d=>d.dismiss());
    await operation('clear','已取消');
    assert((await paths()).length>0);
    tools.once('dialog',d=>d.accept());
    await operation('clear','共 0 项');
    check('确认后清空当前目录缓存，保留其他应用',!(await paths()).length && (await keys()).includes('other-app'));
    await operation('update','已检查更新');
    await tools.close();
    await page.context().clearCookies();
    await page.reload();
    await until('清理后再次写入',async()=> (await paths()).length>0);
    await silentUpdates(page,origin,file);
    check('双标签页静默更新和回滚，无弹窗、不重载、保留评论草稿',true);
    check('升级和回滚后保留其他应用和安装目录的缓存',(await keys()).includes('other-app') &&
      (await keys()).includes('chirpy-emlog:%2Fblog%2F:111111111111111111111111'));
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
    await login(other,0);
    await other.goto(panel);
    await other.locator('[data-operation=register]').click();
    await other.locator('#ch-browser [role=status]').filter({hasText:'已有其他服务'}).waitFor();
    check('后台手动操作不接管其他应用',await other.evaluate(async()=> (await navigator.serviceWorker.ready).active.scriptURL.endsWith('/other-worker.js')));
    await other.close();
    assert.deepEqual(errors,[]);
    const log=fs.readFileSync(path.dirname(app)+'/emlog.log','utf8');
    assert.doesNotMatch(log,/PHP (?:Warning|Fatal error|Notice|Deprecated):[^\n]*templates[\\/]chirpy-emlog/);
    check('开发模式下主题无 PHP 诊断和浏览器脚本错误',true);
    fs.writeFileSync('.work/audit/pwa.json',JSON.stringify({version,browser:browser.version(),checks,cached:cached.length,
      sha256:createHash('sha256').update(fs.readFileSync('dist/chirpy-emlog.zip')).digest('hex')},null,2));
  } finally {
    fs.writeFileSync(file,active);
    await profile?.close();
    await browser.close();
  }
}
