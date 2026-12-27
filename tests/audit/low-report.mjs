import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const version=JSON.parse(fs.readFileSync('package.json')).version;
const base='dist/chirpy-low-'+version;
const model=JSON.parse(fs.readFileSync(base+'.json'));
assert.equal(model.version,version);
assert.equal(model.sha,createHash('sha256').update(fs.readFileSync('dist/chirpy-emlog.zip')).digest('hex'));
assert.equal(model.search.raw.length,72);
assert.equal(model.network.length,21);
const {network,search}=model;
const reports=[];
const label={home:'首页',post:'文章',diagram:'图表页'};
const format=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:2});
const table=(head,rows)=>'<div class="viewport" tabindex="0"><table><thead><tr>'+
  head.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+
  rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
function report(file,title,sub,content) {
  const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title} · Chirpy ${version}</title><style>
  :root{color-scheme:light dark;--ink:#20232a;--faint:#616773;--blue:#1769a8;--line:#dde1e7;--surface:#f7f9fc}
  @media(prefers-color-scheme:dark){:root{--ink:#ddd;--faint:#b2b5bf;--blue:#8bc8ff;--line:#393b41;--surface:#24262b}}
  *{box-sizing:border-box}body{font:16px/1.7 system-ui,sans-serif;margin:0 auto;max-width:68rem;padding:clamp(.85rem,4vw,3rem);color:var(--ink)}
  header,footer{color:var(--faint);font-size:.88rem;overflow-wrap:anywhere}h1{font-size:clamp(1.7rem,5vw,2.6rem);line-height:1.3}
  h2{margin-top:2rem;font-size:1.2rem}strong{color:var(--blue)}.intro{background:var(--surface);border-left:.25rem solid var(--blue);padding:1rem}
  .viewport{overflow:auto}table{font-variant-numeric:tabular-nums;border-collapse:collapse;width:100%;white-space:nowrap}
  th,td{border-bottom:1px solid var(--line);text-align:right;padding:.6rem .7rem}th:first-child,td:first-child{text-align:left}
  footer{margin-top:2.5rem;border-top:1px solid var(--line);padding-top:1rem}meter{accent-color:var(--blue)}
  </style><header>Chirpy for EMLOG　/　${version}　·　独立环境测试</header>
  <h1>${title}</h1><p class="intro">${sub}</p>${content}
  <footer>安装包 SHA-256　${model.sha}<br>对照安装包 SHA-256　${model.baseline}</footer></html>`;
  fs.writeFileSync(file,html);
  reports.push(file);
}
const sizes=[],paints=[];
for (const rate of [1,2,3]) for(const scene of Object.keys(label)) {
  const pick=mode=>network.find(r=>r.mode===mode && r.scene===scene && r.rate===rate);
  const a=pick('previous'),b=pick('cdn');
  assert(a.origin.bytes>b.origin.bytes && b.cdn.bytes>0 && !a.cdn.bytes);
  if(rate===1) {
    const percent=((1-b.origin.bytes/a.origin.bytes)*100).toFixed(1);
    sizes.push([label[scene],format(a.origin.bytes),format(b.origin.bytes),format(b.cdn.bytes),
      '<meter min="0" max="100" value="'+percent+'"></meter> '+percent+'%']);
  }
  paints.push([rate+' Mbps',label[scene],a.lcp,b.lcp,Math.round(a.ready),Math.round(b.ready)]);
}
const failure=network.find(r=>r.mode==='failure'),local=network.find(r=>r.mode==='local');
assert(!failure.cdn.bytes && !local.cdn.bytes && failure.valid && local.valid);
report(base+'.html','低带宽主机的源站流量','对比 1.12.0 本地加载和 1.13.0 默认加速。<strong>源站流量下降，读者仍需下载字体和脚本。</strong> 站点上传的照片、视频和其他插件资源需要单独评估。',
  '<h2>首次打开页面 · 字节</h2>'+table(['页面','旧版源站','新版源站','新版 CDN','源站节省'],sizes)+
  '<p>三档的样本内容与字节数相同。1 Mbps 首页选用仅本站时为 '+format(local.origin.bytes)+' 字节，模拟公共请求立即失败后回退为 '+format(failure.origin.bytes)+' 字节。</p>'+
  '<h2>冷启动观察 · 毫秒</h2>'+table(['源站','页面','旧版 LCP','新版 LCP','旧版检查点','新版检查点'],paints)+
  '<p>LCP 为观察期间最大内容绘制时间。检查点在页面加载、脚本就绪、字体完成、图表页出现 SVG 后再等 160 ms，包含测试等待，不能视为可交互时间。</p>'+
  '<h2>复测条件</h2><p>Chromium '+model.chromium+'，390 × 844，浏览器 CPU 放慢 4 倍。每个场景一次，按压缩后字节排队。源站延迟 60 ms，模拟 CDN 20 Mbps、40 ms。两个队列独立，文本使用 gzip 6。素材取自两版 ZIP，未连接真实 CDN，未计 DNS、TLS、响应头、丢包或 PHP 处理时间。单次绘制时间受机器负载影响。</p>');
const rows=search.rows.map(r=>[r.version,r.plugin?'开':'关',r.query==='长文样本'?20:0,r.queries,r.rows,r.ms,r.sqlMs,
  format(r.peak/1048576),r.optionCalls+'/9']);
for(const r of search.rows) {
  assert.equal(r.optionCalls,r.plugin && r.version==='1.12.0'?9:0);
  assert.equal(r.queries,(r.query==='长文样本'?23:2)+(r.optionCalls?2:0));
}
report('dist/chirpy-search-'+version+'.html','实时搜索与模板设置插件','开启 tpl_options 后，公开结果与空结果均减少 <strong>2 次 SQL</strong>。含密码文章时仍读取隐私设置。两版返回的卡片字段及顺序一致。',
  '<h2>每组九次的中位数</h2>'+table(['版本','插件','卡片','SQL 次数','返回行','总 ms','SQL ms','峰值 MiB','页面选项查询出现次数'],rows)+
  '<p>返回行统计数据库实际返回的结果行。峰值为 PHP 进程本次请求分配的内存。最后一列按包含页面选择器查询的请求数统计。</p>'+
  '<h2>测试条件和边界</h2><p>临时 EMLOG，1,000 篇合成文章，PHP '+search.raw[0].php+'，32 MiB 内存上限。插件单独启用，主题持久缓存关闭。每组预热一次后新旧版本交替请求，共 72 次计时。原生搜索和权限不变，时间受同机其他进程影响。此测试不代表线上容量。</p>');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser=await chromium.launch({executablePath:process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined)});
try {
  for(const name of reports) for(const width of [320,1440]) {
    const page=await browser.newPage({viewport:{width,height:900},colorScheme:width===320?'dark':'light'});
    await page.goto(pathToFileURL(name).href);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.equal(await page.locator('tbody tr').count(),name.includes('search')?8:12);
    await page.close();
  }
} finally {await browser.close();}
console.log('Verified both offline reports and 21 network / 72 search observations.');
