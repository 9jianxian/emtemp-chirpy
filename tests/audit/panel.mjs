import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';

// CSP violations can leave a working page without throwing a JS exception.
// Listen before navigation so styles injected by the native head are covered.
export function watchAdminConsole(page,errors) {
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',message=>{
    if (message.type()==='error') {
      const source=message.location().url?.split('/').pop().split('?')[0] || 'admin';
      const reason=/Content Security Policy/i.test(message.text())?'CSP violation':message.text().slice(0,120);
      errors.push(source+' '+reason);
    }
  });
}

export async function checkFrame(page,id,check) {
  const report=await page.evaluate(id=>{
    const active=document.querySelector('#menu_data .active[aria-current=page]');
    const hasRule=selector=>[...document.querySelectorAll('head style')].some(style=>
      style.sheet && [...style.sheet.cssRules].some(rule=>rule.selectorText===selector && rule.style.position==='fixed'));
    return {
      layer:hasRule('.lay-mini-shade'),message:hasRule('.coco-msg-stage'),
      root:!!document.querySelector('#main-container main.ch-admin#'+id),
      menu:active?.id, expanded:document.getElementById('menu_data')?.classList.contains('show'),
      core:!!document.querySelector('#menu_data_orders') && !!document.querySelector('#menu_data_credits') &&
        !!document.querySelector('#shortcutModal') && !!window.jQuery && !!window.em_csrf_token,
      nested:document.querySelectorAll('iframe,link[href*="jekyll-theme-chirpy"],link[href*="fontawesome-free"]').length
    };
  },id);
  console.log(id,'admin frame',report);
  check(id+' 原生主栏、订单积分、页脚与菜单高亮',report.root && report.core && report.expanded &&
    report.menu==='menu_chirpy_'+id && !report.nested);
  check(id+' 原生弹窗和消息样式均已生效',report.layer && report.message);
}

export async function verifyPanel(origin,key,seed,app) {
  assert.equal(new URL(origin).hostname,'127.0.0.1');
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  const executablePath=process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined);
  const browser=await chromium.launch({executablePath});
  const checks=[];
  const check=(name,value)=>{assert(value,name);checks.push(name);console.log('OK',name);};
  try {
    const admin=await browser.newPage({viewport:{width:1440,height:900}});
    const guest=await browser.newPage();
    const errors=[];
    watchAdminConsole(admin,errors);
    admin.setDefaultTimeout(6000);
    await admin.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    const menu=origin+'/admin/index.php',url=menu+'?chirpy_cache=1';
    const performance=menu+'?chirpy_performance=1';
    const login=async (page,sample)=>{
      const res=await page.request.post(origin+'/sample-user',{headers:{'X-Audit-Key':key},form:{sample}});
      assert.equal(res.status(),204);
    };
    const send=(page,form)=>page.request.post(url,{form,maxRedirects:0});
    const locked=async (page,role)=>{
      const response=await page.request.get(menu);
      const html=await response.text();
      assert.equal(response.headers()['x-fixture-role'],({'访客':'visitor','编辑':'editor','作者':'writer'})[role]||'admin');
      check(role+'禁止读取和应用性能配置',!html.includes('Chirpy 性能优化') &&
        (await page.request.get(performance)).status()===403 &&
        (await page.request.post(performance,{form:{operation:'apply'}})).status()===403);
      check(role+'无菜单和读写权限',!html.includes('Chirpy 缓存') && (await page.request.get(url)).status()===403 &&
        (await send(page,{kind:'all',operation:'clear'})).status()===403);
    };
    await locked(guest,'访客');
    for (const [user,role] of [[1,'编辑'],[2,'作者']]) {
      const page=await browser.newPage();
      await login(page,user);
      await locked(page,role);
      await page.close();
    }
    await login(admin,0);
    const menuContent=await (await admin.request.get(menu)).text();
    check('管理员通过数据菜单进入',menuContent.includes('index.php?chirpy_cache=1'));
    const noToken=await send(admin,{kind:'all',operation:'clear',token:'missing-session'});
    check('尚未创建令牌时拒绝管理员变更',noToken.status()===403);
    const res=await admin.goto(url);
    assert.equal(res.status(),200);
    const policy=response=>response.headers()['x-content-type-options']==='nosniff' &&
      response.headers()['x-frame-options']==='DENY' && response.headers()['cache-control'].includes('private, no-store') &&
      ["default-src 'none'","frame-ancestors 'none'","form-action 'self'","base-uri 'none'"].every(rule=>
        response.headers()['content-security-policy']?.includes(rule));
    check('缓存面板禁止外部脚本、嵌入和跨站表单',policy(res) &&
      /script-src 'nonce-[^']+' 'self';/.test(res.headers()['content-security-policy']));
    check('拒绝混合后台操作',(await admin.request.get(url+'&chirpy_performance=1')).status()===403);
    await checkFrame(admin,'cache',check);
    // Reuse the real response policy on an isolated page. No intentional
    // violation should be mixed into the admin console being monitored.
    const probe=origin+'/policy-test';
    await guest.route(probe,route=>route.fulfill({
      contentType:'text/html',headers:{'content-security-policy':res.headers()['content-security-policy']},
      body:'<style>body { --audit-style: enabled }</style><body><script>window.auditScript=true</script>'
    }));
    await guest.goto(probe);
    check('管理页策略仍拦截未授权的样式块和脚本',await guest.evaluate(()=>
      !getComputedStyle(document.body).getPropertyValue('--audit-style') && !window.auditScript));
    const toggle=admin.locator('[data-target="#menu_data"]');
    await toggle.click();
    await admin.locator('#menu_data.collapse:not(.show)').waitFor({state:'attached'});
    await toggle.click();
    await admin.locator('#menu_data.collapse.show').waitFor();
    await admin.locator('#menu_chirpy_performance').click();
    await admin.waitForURL(performance);
    await admin.locator('#menu_chirpy_cache').click();
    await admin.waitForURL(url);
    const renewed=await admin.request.get(url);
    check('原生折叠菜单往返，响应随机令牌独立',await admin.locator('#menu_chirpy_cache.active').isVisible() &&
      policy(renewed) && res.headers()['content-security-policy']!==renewed.headers()['content-security-policy']);
    check('未启用的站点检查无菜单和跨页链接',await admin.locator('a[href*="chirpy_health"]').count()===0);
    assert.doesNotMatch(await admin.content(),/Fatal error|Warning:|Notice:|Deprecated:/);
    check('仅本次会话显示两类状态',res.headers()['cache-control'].includes('no-store') &&
      await admin.locator('#cache section').count()===2);
    const token=await admin.locator('input[name=token]').first().inputValue();
    const post=async(operation,kind,code=303,fields={})=>{
      const response=await send(admin,{token,kind,operation,...fields});
      assert.equal(response.status(),code,operation+' / '+kind);
    };
    await post('warm','tags'); await post('warm','related');
    const cacheDir=app+'/content/cache/';
    const dir=cacheDir+fs.readdirSync(cacheDir).find(n=>n.startsWith('chirpy12-'))+'/';
    const count=kind=>fs.readdirSync(dir).filter(n=>n.startsWith(kind+'-')&&n.endsWith('.php')).length;
    check('标签和推荐可独立预热',count('tags')===1 && count('related')>=1);
    await post('warm','tags');
    check('预热区分本次命中和新建',/新建 0，已命中 1，未写入 0/.test(await (await admin.request.get(url)).text()));
    for(const operation of ['diagnose','export','refresh']) {
      await post(operation,'all',403,{token:''});
      await post(operation,'tags',400);
    }
    await post('refresh','all');
    check('刷新按钮使原缓存失效',/已刷新缓存版本/.test(await (await admin.request.get(url)).text()));
    await post('warm','tags'); await post('warm','related');
    await post('diagnose','all');
    check('自检成功且没有残留',/读取校验与清理均通过/.test(await (await admin.request.get(url)).text()) &&
      !fs.readdirSync(dir).some(n=>n.startsWith('probe-')));
    const exported=await send(admin,{token,operation:'export',kind:'all'});
    const stats=await exported.json();
    check('仅导出允许的数量、开关和时间字段',exported.headers()['content-disposition'].includes('attachment') &&
      Object.keys(stats).join()==='available,skipped,tags,related' && stats.tags.live===1 &&
      [stats.tags,stats.related].every(o=>Object.keys(o).join()==='enabled,slots,live,stale,bytes,last,until' &&
        Object.values(o).every(v=>['number','boolean'].includes(typeof v))));
    const tags=fs.readFileSync(dir+'tags-0.php');
    const other=await browser.newPage();
    await login(other,0);
    await other.request.get(url);
    check('其他会话的有效令牌不能复用',(await send(other,{kind:'all',operation:'clear',token})).status()===403);
    await other.close();
    await post('clear','all',403,{token:''});
    await post('clear','all',403,{token:'invalid'});
    await post('warm','unknown',400);
    await post('clear','unknown',400);
    await admin.goto(url+'&operation=clear&kind=all');
    check('令牌缺失、错误、越界操作和 GET 均未清理',tags.equals(fs.readFileSync(dir+'tags-0.php')));
    const html=async (path,page=guest)=>{
      const response=await page.request.get(origin+'/'+path);
      assert.equal(response.status(),200,path);
      const text=await response.text();
      assert.doesNotMatch(text,/Fatal error|Warning:|Deprecated:|Notice:|绝密正文|保密内容/);
      return text;
    };
    check('仅统计非密码公开文章',/技术 C\+\+ &amp; C#<span class="text-muted">3</.test(await html('?chirpy=tags')));
    const json=JSON.parse(await html('?keyword='+encodeURIComponent('搜索演示 四')+'&chirpy_results=1')).data;
    check('密码搜索结果保留标题且隐藏标签',json.some(row=>row.title==='搜索演示 四'&&!row.tags));
    await post('clear','related');
    await html('?post=305');
    await html('?post=302',admin);
    await html('?post=302&preview=1');
    await html('?post=800');
    for (const id of [307,308,309]) await html('?post='+id,admin);
    check('密码、登录、预览和独立页面不写正文或新推荐',count('markdown')===0 && count('related')===0);
    check('连续两次请求均执行后续正文插件一次',await html('sample-filter')==='1' && await html('sample-filter')==='1');
    const article=await html('?post=302');
    const related=text=>text.match(/id="related-posts"[\s\S]*?<\/aside>/)?.[0]||'';
    check('公开正文不落盘且推荐排除密码文章',count('markdown')===0 && count('related')===1 &&
      related(article).includes('搜索演示 三') && !related(article).includes('搜索演示 四'));
    seed('protect');
    const afterPassword=await html('?post=302');
    check('已缓存推荐在改密后复核权限',!related(afterPassword).includes('搜索演示 三'));
    seed('unpublish');
    const afterReview=await html('?post=302');
    check('已缓存推荐在撤审后复核权限',related(article).includes('搜索演示 二') && !related(afterReview).includes('搜索演示 二'));
    seed('restore-public');
    const bodies=fs.readdirSync(dir).filter(n=>n.endsWith('.php')).map(n=>fs.readFileSync(dir+n,'utf8')).join('');
    check('数据文件无明文正文、插件输出、令牌或密码',!/(绝密正文|保密内容|正文独有词|filtered-once|test-fixture)/.test(bodies) && !bodies.includes(token));
    await admin.goto(url);
    check('面板显示有效数量和到期时间',/最早到期 \d\d-\d\d/.test(await admin.innerText('body')));
    for(const [width,colorScheme] of [[1440,'light'],[320,'dark']]) {
      await admin.emulateMedia({colorScheme});
      await admin.setViewportSize({width,height:800});
      await admin.locator('#cache button').first().focus();
      check('面板键盘与横向边界 '+width+' '+colorScheme,await admin.evaluate(()=>
        document.documentElement.scrollWidth<=innerWidth && document.activeElement.matches('button') &&
        getComputedStyle(document.querySelector('section')).borderRadius!=='0px'));
      await admin.screenshot({path:'.work/audit/cache-'+width+'.png',fullPage:true});
    }
    await post('clear','related');
    check('按类清除保留其他数据',!count('related') && count('tags') && !count('years') && !count('markdown'));
    await post('expired','all');
    await admin.goto(url);
    await admin.locator('details summary').click();
    admin.once('dialog',d=>d.dismiss());
    await admin.getByRole('button',{name:'确认清空'}).click();
    check('取消清理后保留当前页面和缓存',await admin.locator('details[open]').count()===1 && count('tags')>0);
    admin.on('dialog',d=>d.accept());
    await Promise.all([admin.waitForNavigation(),admin.getByRole('button',{name:'确认清空'}).click()]);
    check('实际表单提交后重定向显示清理结果',admin.url()===url && /清理了 \d+ 份数据/.test(await admin.locator('[role=status]').innerText()));
    check('管理员清空后两类数据均移除',['tags','years','related','markdown'].every(k=>!count(k)));
    check('管理员性能入口与缓存入口独立',menuContent.includes('index.php?chirpy_performance=1'));
    const [performanceResponse]=await Promise.all([
      admin.waitForNavigation(),admin.locator('#cache .ch-links a[href*="chirpy_performance"]').click()
    ]);
    check('同页跳转性能设置并提供缓存返回入口',admin.url()===performance &&
      await admin.locator('#performance .ch-links a[href*="chirpy_cache"]').count()===1);
    await checkFrame(admin,'performance',check);
    check('性能面板仅授权本次脚本，状态说明正常执行',policy(performanceResponse) &&
      performanceResponse.headers()['content-security-policy'].includes("script-src 'nonce-") &&
      (await admin.locator('#delivery').textContent()).includes('五分钟'));
    const original=await admin.locator('section').innerText();
    const form=await admin.locator('form').first().evaluate(n=>Object.fromEntries(new FormData(n)));
    check('六套方案可预览八项设置',await admin.locator('article').count()===8 && await admin.locator('#performance nav a').count()===6 && original.includes('智能精简'));
    check('每项均有可读说明',await admin.locator('article small').evaluateAll(list=>list.every(e=>e.innerText.length>6 && !e.innerText.includes('Array'))));
    for (const [name,status,fields] of [['令牌',403,{token:''}],['旧配置',409,{version:'invalid'}],['操作',409,{operation:'delete'}]]) {
      const res=await admin.request.post(performance,{form:{...form,operation:'apply',...fields}});
      check('拒绝无效'+name,res.status()===status);
    }
    for(const width of [320,1440]) {
      await admin.setViewportSize({width,height:900});
      await admin.emulateMedia({colorScheme:width===320?'dark':'light'});
      check('性能面板宽度 '+width,await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await admin.screenshot({path:'.work/audit/performance-'+width+'.png',fullPage:true});
    }
    const click=async name=>Promise.all([admin.waitForNavigation(),admin.getByRole('button',{name}).click()]);
    await click('一键应用低带宽配置');
    check('一键应用且可恢复',(await admin.innerText('body')).includes('已应用低带宽推荐配置') &&
      (await admin.locator('section').innerText()).includes('智能精简 → 原版'));
    const updated=await html('');
    check('前台精简样式实际生效',updated.includes('compact/smart.css'));
    const stale=await admin.request.post(performance,{form:{...form,operation:'apply'}});
    check('重复提交不会覆盖备份',[403,409].includes(stale.status()));
    await click('恢复原配置');
    check('恢复后预览和前台均还原',await admin.locator('section').innerText()===original &&
      !(await html('')).includes('compact/smart.css'));
    check('保留原缓存与密码隐私设置',/技术 C\+\+ &amp; C#<span class="text-muted">3</.test(await html('?chirpy=tags')) && count('tags')===1);
    const fields=()=>admin.locator('form').first().evaluate(n=>Object.fromEntries(new FormData(n)));
    const exportConfig=async()=>{
      const res=await admin.request.post(performance,{form:{...await fields(),operation:'export'}});
      assert.equal(res.status(),200);
      return res.json();
    };
    const optionsFile=await exportConfig();
    check('导出仅含枚举和开关',Object.keys(optionsFile.options).length===8 &&
        !/https|token|password|cache|assets/.test(JSON.stringify(optionsFile)) && optionsFile.format==='chirpy-performance-1');
    for(const cfg of [{...optionsFile,extra:'test'}, {...optionsFile,options:{...optionsFile.options,assets:'remote'}},
      {...optionsFile,options:{...optionsFile.options,mirror:'test'}}, {options:{}},'a'.repeat(4100)]) {
      const res=await admin.request.post(performance,{form:{...await fields(),operation:'preview',settings:JSON.stringify(cfg)}});
      assert.equal(res.status(),422);
    }
    check('拒绝额外字段、非法值和过大导入',true);
    for(const [id,label,font] of [['original','原版外观','original'],['origin','低带宽源站','original'],
        ['cpu','低性能主机','original'],['minimal','极简省流','minimal'],['local','本站优化','smart']]) {
      await admin.goto(performance+'&profile='+id);
      await click('应用'+label);
      const result=await exportConfig();
      check(label+'应用后选项与前台匹配',result.options.font_mode===font &&
        (id!=='local' || result.options.cdn_memory==='0' && !('assets' in result.options)) &&
        (id!=='minimal' || result.options.lazy_math==='1' && (await html('')).includes('compact/minimal.css')) &&
        (id!=='cpu' || result.options.image_size==='0' && result.options.low_cpu==='1') &&
        (id!=='origin' || result.options.card_thumbs==='1'));
      await click('恢复原配置');
      assert.deepEqual(await exportConfig(),optionsFile);
    }
    await admin.locator('details summary').first().click();
    await admin.locator('#ch-import').setInputFiles({name:'large.json',mimeType:'application/json',buffer:Buffer.alloc(4097)});
    check('本地拒绝超过 4096 字节的文件',await admin.locator('#ch-file-result').innerText()==='文件过大');
    await admin.locator('#ch-import').setInputFiles({name:'plan.json',mimeType:'application/json',
      buffer:Buffer.from(JSON.stringify({...optionsFile,options:{...optionsFile.options,font_mode:'smart'}}))});
    await admin.waitForFunction(()=>document.querySelector('#performance textarea').value.includes('smart'));
    await click('预览导入');
    check('导入预览不写库',!(await html('')).includes('compact/smart.css'));
    await click('应用导入预览');
    check('导入确认后才切换字体',(await html('')).includes('compact/smart.css'));
    await admin.goto(performance+'&profile=cpu');
    await click('切换到低性能主机');
    check('切换方案保留首次备份', (await exportConfig()).options.font_mode==='original');
    await click('恢复原配置');
    assert.deepEqual(await exportConfig(),optionsFile);
    await click('一键应用低带宽配置');
    seed('legacy-performance');
    await admin.reload();
    await click('恢复原配置');
    check('1.14 八项备份兼容恢复',await admin.locator('section').innerText()===original &&
      !(await html('')).includes('compact/smart.css'));
    await click('一键应用低带宽配置');
    seed('change-font');
    const conflict=await admin.locator('form').first().evaluate(n=>Object.fromEntries(new FormData(n)));
    const rejected=await admin.request.post(performance,{form:{...conflict,operation:'restore'}});
    check('预览后设置发生变化时拒绝旧表单',rejected.status()===409);
    await admin.reload();
    await click('恢复原配置');
    check('恢复保留后续手动改动的字体模式',(await html('')).includes('compact/minimal.css'));
    seed('disable-panel');
    await locked(admin,'关闭开关后管理员');
    assert.deepEqual(errors,[]);
    fs.writeFileSync('.work/audit/cache-panel.json',JSON.stringify(checks));
  } finally { await browser.close(); }
}
