import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {watchAdminConsole} from './panel.mjs';

async function inspectAdminPages(admin,origin,key,check) {
  const page=await admin.context().newPage();
  const errors=[];
  page.setDefaultTimeout(8000);
  watchAdminConsole(page,errors);
  page.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+new URL(r.url()).pathname);});
  await page.route('**/*',route=>{
    const request=route.request();
    if (new URL(request.url()).origin!==origin) return route.abort();
    if (request.isNavigationRequest()) return route.continue({headers:{...request.headers(),'X-Audit-Read':key}});
    return route.continue();
  });
  const paths=['index','article','page','comment','sort','tag','data','data?action=credits','link','navbar',
    'plugin','user','widgets','setting','media'];
  for(const name of paths) {
    const start=errors.length;
    const url=origin+'/admin/'+name.replace(/^(\w+)/,'$1.php');
    const result=await page.goto(url);
    await page.waitForTimeout(250);
    if (name==='setting') check('基础信息保留页脚 HTML 高度属性',
      (await page.locator('textarea[name="footer_info"]').inputValue()).includes("height='5px'"));
    const state=await page.evaluate(()=>({
      shell:!!document.querySelector('#main-container'),
      leaked:!!document.querySelector('[data-ch-settings],.ch-admin,script[src*="chirpy-emlog/assets/js/"]'),
      php:/Fatal error:|Warning:|Notice:|Deprecated:/.test(document.body.innerText)
    }));
    if (!state.shell || state.leaked || state.php || result.status()!==200 || page.url()!==url)
      errors.push(name+' '+result.status()+' '+JSON.stringify(state));
    console.log('Native admin',name,errors.slice(start));
  }
  assert.deepEqual(errors,[]);
  check('15 个原生后台页面无控制台错误或主题面板资源串入',true);
  await page.close();
}

export async function verifySettings(origin,key,seed,app,version) {
  assert.equal(new URL(origin).hostname,'127.0.0.1');
  const file=app+'/content/templates/chirpy-emlog/options.php';
  const schema=JSON.parse(execFileSync('php',['-r','define("EMLOG_ROOT",1);require $argv[1];echo json_encode($options);',file]));
  const groups=schema.TplOptionsNavi.values;
  delete schema.TplOptionsNavi;
  const keys=Object.keys(schema);
  assert.equal(keys.length,98);
  const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  const browser=await chromium.launch({executablePath:process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined)});
  const checks=[], errors=[];
  const check=(label,ok)=>{assert(ok,label);console.log('OK',label);checks.push(label);};
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  const admin=await context.newPage();
  const guest=await browser.newPage();
  const editor=origin+'/admin/template.php?setting=1';
  const form=admin.locator('form[data-ch-editor]');
  admin.setDefaultTimeout(6500);
  watchAdminConsole(admin,errors);
  admin.on('response',r=>{if(r.status()>=400 && !r.url().includes('favicon')) console.log(r.status(),new URL(r.url()).pathname);});
  await admin.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const html=async (path='',client=guest)=>(await client.request.get(origin+'/'+path)).text();
  const article=()=>html('?post=302');
  const values=()=>form.evaluate(f=>Object.fromEntries(new FormData(f)));
  const load=async()=>{
    await admin.goto(editor);
    await form.waitFor();
    await admin.waitForFunction(()=>document.querySelector('#ch_about select'));
  };
  const tab=async name=>{
    await admin.locator('.vtpl-nav li').filter({hasText:groups['ch-'+name]}).evaluate(el=>el.click());
    await admin.waitForFunction(name=>document.querySelector('.option.ch-'+name+':not(.ch-inactive)').getBoundingClientRect().width>0,name);
  };
  const change=async action=>{
    const [res]=await Promise.all([admin.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes('plugin.php?plugin=tpl_options')),action()]);
    assert.equal((await res.json()).code,0);
  };
  const text=async(name,value)=>change(async()=>{
    const field=form.locator('[name="ch_'+name+'"]:not([type=hidden])');
    await field.fill(value);
    await field.blur();
  });
  const choose=(k,v)=>change(()=>form.locator('#ch_'+k+' input[type=radio][value="'+v+'"]').evaluate(el=>el.click()));
  try {
    check('匿名请求无法访问测试后台',(await guest.request.get(editor)).status()===403);
    assert.equal((await admin.request.post(origin+'/sample-user',{headers:{'X-Audit-Key':key},form:{sample:0}})).status(),204);
    await inspectAdminPages(admin,origin,key,check);
    await admin.goto(origin+'/?post=303');
    const badge=admin.locator('footer > .ch-site-notes img[alt="备案图标"]');
    await badge.evaluate(img=>img.decode());
    check('页脚使用 EMLOG 保存的 HTML，96 像素图标显示为 5 像素',
      await badge.evaluate(img=>img.naturalHeight===96 && img.height===5 && img.width===5));
    const templateList=origin+'/admin/template.php';
    const preloaded=admin.waitForResponse(r=>r.request().method()==='GET' &&
      new URL(r.url()).searchParams.get('template')==='chirpy-emlog');
    await admin.goto(templateList);
    assert.equal((await preloaded).status(),200);
    await admin.waitForFunction(()=>window.jQuery.active===0);
    check('模板列表未挂载设置前不创建编辑器注册表',await admin.evaluate(()=>typeof window.editorMap==='undefined'));
    const shortcut=admin.locator('#menu_tpl_setting');
    if (!await shortcut.isVisible()) await admin.locator('[data-target="#menu_view"]').click();
    await shortcut.click();
    await form.waitFor();
    // tpl_options 4.2.13 reads the editor registry 100 ms after mounting the form.
    await admin.waitForTimeout(180);
    assert.deepEqual(errors,[]);
    check('列表预加载后通过外观菜单首次打开设置无延迟异常',admin.url()===editor &&
      await admin.evaluate(()=>!!window.editorMap));
    await load();
    await admin.waitForTimeout(180);
    check('直接访问模板设置无延迟异常',!errors.length);
    const initial=await values();
    for(const [k,spec] of Object.entries(schema)) {
      assert(Object.hasOwn(initial,k),k);
      const selector={radio:'input[type=radio]',checkon:'input[role=switch]',number:'input[type=number]',
        text:spec.multi?'textarea':'input[type=text]',image:'.tpl-block-upload input[type=file]'}[spec.type];
      assert(await form.locator('#'+k+' '+selector).count(),k+' '+selector);
    }
    check('12 组 98 项均有对应控件，未绑定关于页不误选',initial.ch_about==='0' && Object.keys(groups).length===12 &&
      (await html()).includes('?chirpy=about') && initial.ch_image_retry==='1');
    check('旧配置默认关闭 PWA，隐藏短名称',initial.ch_pwa==='0' && await form.locator('#ch_pwa_short').isHidden());
    await tab('read');
    const alertToggle=form.locator('#ch_github_alerts [role=switch]');
    const toggleAlerts=()=>change(()=>alertToggle.evaluate(el=>el.click()));
    const original=await article();
    check('旧配置保留 Chirpy 提示块',initial.ch_github_alerts==='0' &&
      original.includes('class="prompt-tip"') && !original.includes('alerts.css'));
    await toggleAlerts();
    await load();
    await tab('read');
    const github=await article();
    check('阅读体验开关保存回显，已发布文章使用 GitHub 提示块',await alertToggle.isChecked() &&
      github.includes('class="markdown-alert markdown-alert-tip"') && github.includes('alerts.css') &&
      !github.includes('class="prompt-tip"') && !(await html()).includes('alerts.css'));
    await toggleAlerts();
    const restored=await article();
    check('关闭后恢复原样并停用额外样式',restored.includes('class="prompt-tip"') &&
      !restored.includes('markdown-alert') && !restored.includes('alerts.css'));
    await tab('pwa');
    await choose('pwa','offline');
    await text('pwa_theme','#123abc');
    await change(()=>form.locator('#ch_pwa_bg input[type=color]').evaluate(el=>{
      el.value='#fafafa';
      el.dispatchEvent(new Event('change',{bubbles:true}));
    }));
    check('背景取色器同步文本并保存',(await values()).ch_pwa_bg==='#fafafa' &&
      (await (await guest.request.get(origin+'/?chirpy_pwa=manifest')).json()).background_color==='#fafafa');
    check('自定义应用主题色写入清单',(await (await guest.request.get(origin+'/?chirpy_pwa=manifest')).json()).theme_color==='#123abc');
    await text('pwa_short','主屏阅读');
    check('离线选项与短名称生效',(await guest.request.get(origin+'/?chirpy_pwa=manifest')).status()===200 &&
      (await html()).includes('data-ch-pwa="offline"'));
    await choose('pwa','0');
    check('关闭后保留应用名称，移除安装入口',(await values()).ch_pwa_short==='主屏阅读' && !(await html()).includes('data-ch-pwa'));
    check('1.15 单选、社交链接、目录和授权沿用',initial.ch_cc==='1' && initial.ch_toc_depth==='3' &&
      initial.ch_gitlab==='https://gitlab.example.org/demo' && (await article()).includes('CC BY 4.0'));
    await tab('profile');
    await change(()=>form.locator('#ch_about select').selectOption('320'));
    check('关于页绑定后简介隐藏',await form.locator('#ch_intro').isHidden() && !(await html()).includes('?chirpy=about'));
    await change(()=>form.locator('#ch_about select').selectOption('0'));
    await text('intro','我的简介');
    check('主动解绑并显示自定义简介',(await html('?chirpy=about')).includes('我的简介'));
    const registry=await admin.evaluateHandle(()=>window.editorMap);
    await admin.locator('.tpl-options-close').first().click();
    await admin.locator('.tpl-options-setting[data-template="chirpy-emlog"]').first().click();
    await form.waitFor();
    await admin.waitForTimeout(180);
    check('再次打开保留插件原有编辑器注册表',await admin.evaluate(saved=>saved===window.editorMap,registry));
    await registry.dispose();
    check('同一页重新打开保留最近成功保存的内容',(await values()).ch_intro==='我的简介');
    await tab('article');
    await choose('cc','custom');
    await text('notice','未经许可禁止转载 <b>示例</b>');
    await text('notice_url','https://example.org/terms');
    await text('notice_footer','作者保留权利');
    const post=await article();
    check('自定义声明转义，文末链接及页脚独立',post.includes('&lt;b&gt;示例&lt;/b&gt;')&&post.includes('https://example.org/terms')&&
      !post.includes('creativecommons') && (await html()).includes('作者保留权利'));
    await choose('cc','0');
    check('关闭后前台无声明且保留文本',!(await article()).includes('作者保留权利') && (await values()).ch_notice_footer==='作者保留权利');
    await tab('media');
    check('旧配置使用增强查看器，默认图注、八倍上限、下载关闭，保留旧图表放大',
      initial.ch_viewer==='enhanced' && initial.ch_viewer_caption==='1' && initial.ch_viewer_max==='8' &&
      initial.ch_viewer_download==='0' && initial.ch_diagram_zoom==='1');
    await choose('viewer_max','4');
    await choose('viewer','legacy');
    check('仅图表放大时仍可设置缩放上限',await form.locator('#ch_viewer_max').isVisible() &&
      await form.locator('#ch_viewer_caption').isHidden());
    const toggleDiagram=()=>change(()=>form.locator('#ch_diagram_zoom [role=switch]').evaluate(el=>el.click()));
    await toggleDiagram();
    for (const mode of ['off','legacy']) {
      await choose('viewer',mode);
      const output=await html('?post=301');
      check(mode+' 前台按设置载入图片资源',output.includes('第一张图') && !output.includes('/viewer.js') &&
        output.includes('data-ch-legacy')===(mode==='legacy') && output.includes('/glightbox.min.css')===(mode==='legacy'));
      check(mode+' 隐藏增强选项，保留已选上限',await form.locator('#ch_viewer_caption').isHidden() &&
        await form.locator('#ch_viewer_max').isHidden() && (await values()).ch_viewer_max==='4');
    }
    await toggleDiagram();
    await choose('viewer','enhanced');
    await choose('viewer_max','8');
    await change(()=>form.locator('#ch_lazy_math select').selectOption('2'));
    await tab('cdn');
    await text('mirror','https://cdn.example.org/lib@{commit}/');
    const commit=JSON.parse(fs.readFileSync('upstream.lock.json')).assets;
    check('自定义公共库与预览使用固定提交',(await html()).includes('https://cdn.example.org/lib@'+commit+'/') &&
      (await form.locator('.ch-effective').innerText()).includes(commit));
    check('登录页面强制本地',!(await html('',admin)).includes('theme-cdn.min.js'));
    await choose('assets','local');
    check('仅本站隐藏地址并保留输入',await form.locator('#ch_mirror').isHidden() && !(await html()).includes('theme-cdn.min.js'));
    await choose('assets','public');
    await load();
    const saved=await values();
    check('重载保留地址、显式关闭和点击模式',saved.ch_assets==='public' && saved.ch_mirror.includes('{commit}') && saved.ch_cc==='0'
      && saved.ch_click_math==='1' && saved.ch_lazy_math==='0');
    await tab('cdn');
    await form.locator('[name=ch_mirror]').fill('https://invalid.example/?x');
    await form.locator('[name=ch_mirror]').blur();
    check('无效地址在提交前提示，访客继续使用旧值',(await form.locator('.ch-actions output').innerText()).includes('未保存')
      && (await html()).includes('https://cdn.example.org/lib@'));
    admin.on('dialog',d=>d.accept());
    await change(()=>form.locator('#ch_mirror .ch-action').click());
    check('单项恢复默认公共库',(await html()).includes('data-mirror=""'));
    const flip=()=>change(()=>form.evaluate(f=>{
      for (const el of f.querySelectorAll('[role=switch]')) el.checked=!el.checked;
      window.jQuery(f).trigger('submit');
    }));
    await flip();
    const toggled=await values();
    await load();
    const after=await values();
    for(const k of keys) if(schema[k].type==='checkon') {
      assert.notEqual(saved[k],toggled[k],k);
      assert.equal(after[k],toggled[k],k);
    }
    check('全部原生开关双向保存并回显',true);
    await flip();
    await tab('scale');
    await text('cache_ttl','45');
    await text('related_slots','330');
    const panel=await html('admin/index.php?chirpy_cache=1',admin);
    check('缓存面板读取自定义分钟和容量',panel.includes('45 分钟') && panel.includes('/ 330 有效'));
    await change(()=>form.getByText('恢复本组',{exact:true}).click());
    check('分组恢复保留其他组的已保存值',(await values()).ch_related_slots==='256' && (await values()).ch_notice_footer==='作者保留权利');
    await change(()=>form.getByText('恢复全部默认值',{exact:true}).click());
    await load();
    const reset=await values();
    for(const k of keys) assert.equal(reset[k],k==='ch_assets'?'public':schema[k].default,k);
    check('全部恢复与声明默认值一致，管理入口默认关闭',(await admin.request.get(origin+'/admin/index.php?chirpy_cache=1')).status()===403);
    for(const width of [1440,360]) {
      await admin.setViewportSize({width,height:900});
      for(const name of Object.keys(groups)) {
        await tab(name.slice(3));
        await admin.evaluate(()=>window.jQuery('.option').finish());
        assert(await admin.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),name+' '+width);
      }
      await tab('cdn');
      await admin.evaluate(()=>window.jQuery('.option').finish());
      await admin.screenshot({path:'.work/audit/settings-'+width+'.png',fullPage:true});
    }
    check('桌面和手机逐组检查无页面横向溢出',true);
    // Set each original storage key through the real form. Exercise both 1.15 flags
    // together for the two merged selectors, including the historical click priority.
    const sample={ch_about:'320',ch_cc:'custom',ch_assets:'hosted',ch_toc_depth:'6',
      ch_viewer:'legacy',ch_viewer_max:'12',
      ch_pwa_theme:'#123abc',ch_pwa_bg:'#ddeeff',
      ch_archive_mode:'year',ch_font_mode:'smart',ch_since:'2019',ch_related_slots:'258',
      ch_cache_ttl:'77',ch_mirror:'https://cdn.example.org/lib/',ch_static_host:'https://static.example.org/v1/',
      ch_notice_url:'https://example.org/terms',ch_links:'站点|https://example.org/|fas fa-book',
      ch_icons:'首页|fas fa-house',ch_email:'demo@example.org',ch_twitter:'tester',ch_github:'tester'};
    for(const [key,s] of Object.entries(schema)) {
      if (s.type==='checkon') sample[key]=s.default==='1'?'0':'1';
      else if (s.type==='image') sample[key]=origin+'/content/templates/chirpy-emlog/assets/img/favicons/favicon-96x96.png';
      else if (s.type==='radio') sample[key]??='1';
      else sample[key]??=s.name.includes('完整网址')?'https://example.org/'+key:'测试 '+key;
    }
    await change(()=>form.evaluate((f,sample)=>{
      for(const [name,value] of Object.entries(sample)) {
        for (const el of f.querySelectorAll('[name="'+name+'"]:not([type=hidden])')) {
          if (['radio','checkbox'].includes(el.type)) el.checked=el.value===value;
          else el.value=value;
        }
      }
      window.jQuery(f).trigger('submit');
    },sample));
    await load();
    const written=await values();
    for (const k of keys) assert.equal(written[k],sample[k],k+' after save');
    check('98 项非默认输入全部保存及重载，旧双开关以点击为准',
      await form.locator('#ch_lazy_math select').inputValue()==='2' && await form.locator('#ch_lazy_diagrams select').inputValue()==='2');
    check('隐私模式临时禁用完整托管',!(await article()).includes('data-host='));
    const headers=(await guest.request.get(origin+'/?post=302')).headers();
    check('隐私和 CSP 观察模式独立下发',headers['referrer-policy']==='no-referrer' &&
      headers['content-security-policy-report-only']?.includes("script-src 'self'") && !headers['content-security-policy']);
    await tab('security');
    await choose('csp','2');
    const strict=await guest.request.get(origin+'/?post=302');
    check('限制执行只允许本站脚本',strict.headers()['content-security-policy']?.includes("script-src 'self'") &&
      !strict.headers()['content-security-policy-report-only'] && !(await strict.text()).includes('data-host='));
    await choose('csp','0');
    await change(()=>form.evaluate(f=>{
      f.querySelector('#ch_privacy input[role=switch]').checked=false;
      window.jQuery(f).trigger('submit');
    }));
    check('完整托管独立生效并保留公共地址',(await article()).includes('data-host="https://static.example.org/v1/"'));
    await tab('profile');
    await tab('social');
    await form.locator('#ch_links summary').click();
    await change(()=>form.locator('#ch_links .ch-row button').click());
    await load();
    check('移除最后一条社交链接后自动保存空值',(await values()).ch_links==='');
    assert.equal((await values()).ch_navigation,'1');
    const menu=(await html()).match(/<ul class="nav ch-menu">[\s\S]*?<\/nav>/)?.[0]||'';
    check('EMLOG 导航显示补齐的分类和已有标签，保留隐藏归档',
      menu.includes('?chirpy=categories') && menu.includes('?chirpy=tags') && !menu.includes('?chirpy=archives'));
    await choose('navigation','0');
    check('关闭导航扩展后仍使用 Chirpy 原版',!(await html()).includes('class="nav ch-menu"'));
    seed('hide-about');
    check('绑定页隐藏后回到主题简介',(await html()).includes('?chirpy=about'));
    assert.deepEqual(errors,[]);
    fs.writeFileSync('.work/audit/settings.json',JSON.stringify({version,sha256:createHash('sha256').update(fs.readFileSync('dist/chirpy-emlog.zip')).digest('hex'),checks,controls:keys.length},null,2));
  } catch(e) {
    console.error((await admin.locator('body').innerText()).slice(0,330));
    await admin.screenshot({path:'.work/audit/settings-error.png'});
    throw e;
  } finally {await browser.close();}
}
