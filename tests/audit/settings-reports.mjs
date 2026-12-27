import {previousAudit} from './baselines.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {reportPage,table} from './report-page.mjs';

const read=f=>fs.readFileSync(f,'utf8');
const json=f=>JSON.parse(read(f));
const hash=(bytes,algorithm='sha256')=>createHash(algorithm).update(bytes).digest('hex');
const {version}=json('package.json');
const sha=hash(fs.readFileSync('dist/chirpy-emlog.zip'));
const base='.work/audit/', settings=json(base+'settings.json'), cache=json('dist/chirpy-cache-'+version+'.json');
const report=json(base+'report/results.json'),lock=json('upstream.lock.json');
for (const data of [settings,cache,report]) assert.equal(data.version,version);
assert.equal(settings.sha256,sha);
assert.equal(report.sha256,sha);
assert.equal(cache.sha,sha);
assert.deepEqual(report.upstream,lock);
assert.equal(report.records.length,118);
for(const row of report.records) for(const site of [row.jekyll,row.emlog]) {
  assert(!site.errors.length && !site.repeatPixels && !site.overflow && !site.interactions?.failure && !site.missingImages?.length,row.id);
}
const engines=json(base+'pwa-engines.json');
assert.equal(engines.version,version);
assert.equal(engines.sha256,sha);
assert.deepEqual(engines.engines.map(x=>x.engine).sort(),['firefox','webkit']);
assert(engines.engines.every(x=>x.offline===503));
const control=JSON.parse(execFileSync('php',['-r','define("EMLOG_ROOT",1);require "dist/chirpy-emlog/options.php";echo json_encode($options);']));
const labels=control.TplOptionsNavi.values;
delete control.TplOptionsNavi;
const keys=Object.keys(control);
assert.equal(keys.length,settings.controls);
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const file=(id,title,summary,body)=>console.log(reportPage({version,sha},'dist/chirpy-'+id+'-'+version+'.html',title,summary,body));
const picture=(name,alt)=>'<details><summary>'+alt+'</summary><img style="max-width:100%" alt="'+alt+'" src="data:image/png;base64,'+
  fs.readFileSync(base+name+'.png').toString('base64')+'"></details>';
const list=rows=>'<ol>'+rows.map(x=>'<li>'+escape(x)+'</li>').join('')+'</ol>';
const theme=json(base+'theme.json'), pwa=json(base+'pwa.json');
for(const data of [theme,pwa]) {
  assert.equal(data.version,version);
  assert.equal(data.sha256,sha);
}
file('theme-audit','安装包、PWA 与安全检查','本次检查针对独立测试站和下方摘要对应的 ZIP。未评估生产主机、服务器证书或实际安装的插件。'+
  '本页汇总可复测项目，人工检查和部署注意事项见仓库 docs/SECURITY.md。',
  '<h2>生成文件</h2>'+table(['核对项目','实测'],[
    ['安装包字节',theme.bytes],['安装包文件',theme.files],['PHP 语法及直访保护',theme.phpFiles],
    ['轻量安装包字节',theme.lite.bytes],['共享文件摘要',theme.integrity],
    ['前后台视图包含语句',theme.includes],['页面布局',theme.views],['许可文件',theme.licenses],
    ['与独立镜像逐字节核对的资源',theme.assets],['设置项',settings.controls],['管理与缓存检查',cache.total]])+
  '<p>跳过项目为 '+escape(cache.skipped.join('、')||'无')+'。</p>'+
  '<h2>安装和更新</h2><p>Chromium '+escape(pwa.browser)+'。安装提示由事件模拟，实际注册和断网重试由浏览器执行。</p>'+
  picture('offline-mobile','查看手机离线页')+list(pwa.checks)+
  '<h2>静态缓存范围</h2><p>本次观察到 '+pwa.cached+' 个资源。以下路径均相对于本站主题 assets 目录。每项须匹配构建参数和 SHA-256。</p>'+
  list(theme.workerFiles)+'<h2>上线前</h2><p>确认 HTTPS、站点目录和反向代理缓存规则。仅在可信作者和插件环境中使用原始 HTML。对公网请求有隐私限制时请选择仅本站。切换主题前先停用离线功能。</p>');
const renderTypes={checkon:'开关',text:'文本',number:'数字',image:'图片与地址',radio:'单选'};
const ui=(k,s)=>k==='ch_about'?'搜索选择':k==='ch_toc_depth'?'下拉选择':
  /^ch_pwa_(theme|bg)$/.test(k)?'文本与取色器':
  /^ch_(click|lazy)_(diagrams|math)$/.test(k)?'合并加载方式':s.multi?'多行文本':renderTypes[s.type];
const preset=(k,s)=>k==='ch_assets'?'公共 CDN':s.type==='checkon'?s.default==='1'?'开启':'关闭':
  s.values?.[s.default] || s.default || '留空';
file('settings','设置项与默认值审计',Object.keys(labels).length+' 组、'+keys.length+
  ' 个字段。保留 93 个原有键，新增 4 项查看器设置。已保存的关闭值继续生效。',
  '<p>关于页默认不绑定。版权默认不声明。图表和公式各由一个选择器控制两个旧字段。未配置的可选管理入口保持关闭。</p>'+
  Object.entries(labels).map(([group,name])=>'<h2>'+escape(name)+'</h2>'+table(['设置','字段','控件','默认值','设置说明'],
    keys.filter(k=>control[k].labels===group).map(k=>{
      const s=control[k];
      return [s.name,k,ui(k,s),preset(k,s),s.description||'—'].map(escape);
    }))).join(''));

file('settings-ui','设置控件、交互与专属页面',settings.checks.length+
  ' 项浏览器检查。临时 EMLOG 后台通过真实模板设置插件提交，验证非默认输入、全部恢复、旧值回显和代表性前台效果。',
  '<h2>后台设置</h2>'+picture('settings-1440','桌面设置')+picture('settings-360','手机设置')+list(settings.checks)+
  '<h2>管理员工具</h2>'+picture('cache-320','缓存管理')+picture('performance-320','性能方案')+
  picture('health-360','站点检查')+picture('health-pwa','本机 PWA 状态')+
  '<p>六种方案只影响八项设置。预览与实际配置分别显示。直接切换保留恢复起点。缓存刷新仅使数据失效，预热和清理分开执行。</p>'+
  list(Object.values(cache.groups).at(-1)));

const browsers=['chromium','firefox','webkit'];
const results=browsers.map(engine=>{
  const data=json('.work/speed-'+engine+'.json'), c=data.customTemplate;
  assert.deepEqual(c.fallback,['dayjs/plugin/relativeTime.js']);
  assert(c.requests>0);
  return [engine,c.requests,c.fallback.join(', '),data.blocked1];
});
let network='<p>本次未提供公网文件抽测记录。</p>';
if(fs.existsSync('.work/cdn-'+version+'.json')) {
  const records=json('.work/cdn-'+version+'.json');
  assert.equal(records.length,18);
  for (const item of records) {
    assert(!item.file.includes('..') && /^[\w./-]+$/.test(item.file));
    assert(item.matched && item.http.startsWith('200 '));
    assert.equal(hash(fs.readFileSync('dist/chirpy-emlog/assets/lib/'+item.file)).toUpperCase(),item.sha);
  }
  network=table(['公开文件','HTTP 与耗时（秒）','与本地一致'],records.map(x=>[escape(x.file),escape(x.http),'是']));
}
file('settings-cdn','公共 CDN 配置与故障回退','公开页面默认使用 jsDelivr。自定义地址可带 {commit}，本次锁定 '+lock.assets+'。',
  '<h2>模拟自定义目录</h2><p>浏览器拦截并提供本地锁定文件，单个脚本失败时只回退该文件。请求数含按需字体。整站阻断数据来自独立场景。</p>'+
  table(['浏览器','部分失败时请求数','单文件回退','整站阻断回退数'],results)+
  '<h2>独立抽测默认公网目录</h2><p>仅核对该轮文件内容，不推断其他供应商、运营商和地区的可用性。</p>'+network);

const rows=f=>read(f).trim().split(/\r?\n/).slice(1).map(s=>s.split('\t'));
const baseline=previousAudit(version);
const previous=new Map(rows('docs/audit/'+baseline+'.tsv').map(r=>[r.slice(0,3).join('/'),r.slice(3)]));
const measurements=rows(base+'report/measurements.tsv');
assert.equal(measurements.length,previous.size);
const delta=[];
for(const r of measurements) {
  const id=r.slice(0,3).join('/'), ref=previous.get(id);
  assert(ref,id);
  if(r.slice(3).join('/')!==ref.join('/')) delta.push([id,ref[2],r[5],ref[3],r[6]]);
}
file('settings-regression','升级兼容与双站回归',report.records.length+' 组页面与视口，'+measurements.length+
  ' 条区域记录。相较 '+baseline+'，'+delta.length+' 条测量变化。相同的差异计数不代表每个像素相同。',
  '<h2>兼容性</h2><p>旧 CC 开关继续区分授权与不声明。保留完整托管和公共库镜像的旧优先级。两项加载开关同时开启时点击优先。</p>'+
  '<p>缓存及面板 '+cache.total+' 项通过。未覆盖项目为 '+escape(cache.skipped.join('、')||'无')+'。</p>'+
  '<h2>变动记录</h2>'+table(['视口 / 页面 / 区域','旧像素差','新像素差','旧百分比','新百分比'],delta)+
  '<h2>双站结果</h2><p>短横线表示尺寸不一致或缺少对应区域。逐项参照保留内容数据和平台差异。</p>'+
  table(['视口','页面','区域','Jekyll','EMLOG','差异像素','差异百分比'],measurements));
