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
assert.equal(cache.sha,sha);
assert.deepEqual(report.upstream,lock);
assert(report.records.length && report.records.every(r=>!r.jekyll.errors.length && !r.emlog.errors.length));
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
const renderTypes={checkon:'开关',text:'文本',number:'数字',image:'图片与地址',radio:'单选'};
const ui=(k,s)=>k==='ch_about'?'搜索选择':k==='ch_toc_depth'?'下拉选择':
  /^ch_(click|lazy)_(diagrams|math)$/.test(k)?'合并加载方式':s.multi?'多行文本':renderTypes[s.type];
const preset=(k,s)=>k==='ch_assets'?'公共 CDN':s.type==='checkon'?s.default==='1'?'开启':'关闭':
  s.values?.[s.default] || s.default || '留空';
file('settings','设置项与默认值审计',Object.keys(labels).length+' 组、'+keys.length+
  ' 个字段。保留全部旧键，新增三项版权设置。只有加载失败时的重试按钮改为默认提供。已保存的关闭值继续生效。',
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
if(fs.existsSync('.work/cdn116.json')) {
  const records=json('.work/cdn116.json');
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
const previous=new Map(rows('docs/audit/1.15.0.tsv').map(r=>[r.slice(0,3).join('/'),r.slice(3)]));
const measurements=rows(base+'report/measurements.tsv');
assert.equal(measurements.length,previous.size);
const delta=[];
for(const r of measurements) {
  const id=r.slice(0,3).join('/'), ref=previous.get(id);
  assert(ref,id);
  if(r.slice(3).join('/')!==ref.join('/')) delta.push([id,ref[2],r[5],ref[3],r[6]]);
}
file('settings-regression','升级兼容与双站回归',report.records.length+' 组页面与视口，'+measurements.length+
  ' 条区域记录。相较 1.15.0，'+delta.length+' 条测量变化。相同的差异计数不代表每个像素相同。',
  '<h2>兼容性</h2><p>旧 CC 开关继续区分授权与不声明。保留完整托管和公共库镜像的旧优先级。两项加载开关同时开启时点击优先。</p>'+
  '<p>缓存及面板 '+cache.total+' 项通过。未覆盖项目为 '+escape(cache.skipped.join('、')||'无')+'。</p>'+
  '<h2>变动记录</h2>'+table(['视口 / 页面 / 区域','旧像素差','新像素差','旧百分比','新百分比'],delta)+
  '<h2>双站结果</h2><p>短横线表示尺寸不一致或缺少对应区域。逐项参照保留内容数据和平台差异。</p>'+
  table(['视口','页面','区域','Jekyll','EMLOG','差异像素','差异百分比'],measurements));
