import {bandwidthVersion} from './baselines.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {PNG} from 'pngjs';
import {unzipSync,zipSync} from 'fflate';
import {reportPage,table} from './report-page.mjs';

const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const {version}=read('package.json');
const target=(name,ext='html')=>'dist/chirpy-'+name+'-'+version+'.'+ext;
const model=read(target('bandwidth','json'));
const digest=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const sha=digest('dist/chirpy-emlog.zip');
const {network}=model;
const manifest=read('dist/chirpy-emlog/assets/lib/compact/manifest.json');
const panel=read(target('cache','json'));
for(const doc of [model,panel]) {
  assert.equal(doc.sha,sha);
  assert.equal(doc.version,version);
}
assert.equal(network.length,123);
const assets=read(target('assets','json'));
const archive=unzipSync(fs.readFileSync(target('assets','zip')));
assert.deepEqual(JSON.parse(Buffer.from(archive['release.json'])),{version,id:assets.id});
assert.deepEqual(JSON.parse(Buffer.from(archive['manifest.json'])),assets);
assert.deepEqual(Object.keys(archive).sort(),[...Object.keys(assets.files),'release.json','manifest.json'].sort());
for(const [file,sum] of Object.entries(assets.files)) {
  assert(/^assets\//.test(file) && !/\.php$/i.test(file) && !file.includes('..'));
  assert.equal(createHash('sha256').update(archive[file]).digest('hex'),sum);
  assert.equal(digest('dist/chirpy-emlog/'+file),sum);
}
const assetCount=Object.keys(assets.files).length;
const assetSha=digest(target('assets','zip'));
const hosting={};
for(const engine of ['chromium','firefox','webkit']) {
  const {cases,id}=read('.work/hosting-'+engine+'.json');
  assert.equal(id,assets.id);
  assert.deepEqual(cases.valid.fallback,[]);
  assert.deepEqual(cases.click.fallback,[]);
  assert.equal(cases.private.requests,0);
  for(const key of ['offline','timeout','stale']) assert.equal(cases[key].mode,'local');
  assert(cases.font.fallback.includes('fonts') && cases.corrupt.fallback.some(f=>f.endsWith('emlog.js')));
  hosting[engine]=cases;
}
const groups=new Map();
for(const row of network) {
  assert(row.valid && isFinite(row.cls) && row.fcp>0 && row.lcp>0);
  const id=[row.scene,row.rate,row.visitor,row.mode].join('-')+(row.visitor?'-'+[row.delayMs,row.cpu,row.memory].join('-'):'');
  if(!groups.has(id)) groups.set(id,[]);
  groups.get(id).push(row);
  assert.equal(Object.values(row.byType).reduce((a,b)=>a+b,0),row.cdn.bytes+row.origin.bytes);
}
assert.equal(groups.size,41);
const pick=(rows,fn,i=1)=>rows.map(fn).sort((a,b)=>a-b)[i];
const label={home:'首页',post:'文章',diagram:'图表',previous:bandwidthVersion,cdn:'默认',smart:'低带宽访客',hosted:'完整镜像',cpu:'低性能主机',origin:'低带宽源站',
  minimal:'系统字体',local:'仅本站',failure:'阻断',plain:'纯文字',slow:'慢图',sized:'预留尺寸',smartPost:'精简文章'};
const total=r=>r.origin.bytes+r.cdn.bytes;
const amount=n=>n.toLocaleString('zh-CN');
const rows=[];
for(const values of groups.values()) {
  assert.deepEqual(values.map(r=>r.round),[1,2,3]);
  const r=values[0], mid=f=>pick(values,f);
  rows.push([label[r.scene]+' · '+label[r.mode],r.rate,r.visitor||'—',r.delayMs,r.cpu,r.memory,
    amount(mid(x=>x.origin.bytes)),amount(mid(x=>x.cdn.bytes)),amount(mid(total)),
    mid(x=>x.origin.requests+x.cdn.requests),Math.round(mid(x=>x.fcp)),Math.round(mid(x=>x.lcp)),
    Math.round(pick(values,x=>x.lcp,2)),Math.round(mid(x=>x.ready)),pick(values,x=>x.cls,2)]);
}
const reports=[];
const report=(kind,...args)=>reports.push(reportPage(model,target(kind),...args));
const at=(name,mode)=>groups.get(name+'-1-0-'+mode);
const budgets={home:{cdn:100000,smart:200000,hosted:18000},post:{cdn:120000,smart:240000,hosted:21000}};
for(const [scene,modes] of Object.entries(budgets)) for(const [mode,cap] of Object.entries(modes)) {
  assert(at(scene,mode).every(r=>r.origin.bytes<=cap && r.cls<0.1),'Origin or layout stability budget exceeded '+scene+' '+mode);
}
const delta=scene=>(100*(1-pick(at(scene,'smart'),total)/pick(at(scene,'cdn'),total))).toFixed(1);
const engines=['chromium','firefox','webkit'].map(engine=>[engine,read('.work/speed-'+engine+'.json')]);
const vitals=read('.work/vitals.json'),performance=read('.work/performance.json');
const live=fs.existsSync('.work/cdn116.json')?read('.work/cdn116.json'):[];
// Independent of the reference fragments, compare both font modes on the
// actual EMLOG page, including any partially visible floating buttons.
const photos='.work/screenshots/';
const fontPairs=fs.readdirSync(photos).filter(f=>/^cdn-layout-(?:mobile|tablet|desktop|dark)-.+-emlog\.png$/.test(f)).map(f=>{
  const [a,b]=[f,'smart-'+f.slice(4)].map(name=>PNG.sync.read(fs.readFileSync(photos+name)));
  assert(a.width===b.width && a.height===b.height,f);
  let count=0;
  for(let i=0;i<a.data.length;i+=4) if(a.data.readUInt32LE(i)!==b.data.readUInt32LE(i)) count++;
  return {name:f.slice(11,-10),width:a.width,height:a.height,count};
});
assert.equal(fontPairs.length,36);
for (const item of live) {
  assert(/^[\w./-]+$/.test(item.file) && !item.file.includes('..') && /^200 [0-9.]+$/.test(item.http));
  assert(item.matched && item.sha.toLowerCase()===digest('dist/chirpy-emlog/assets/lib/'+item.file));
}
for(const [,r] of engines) {
  assert.deepEqual([r.hero1,r.hero2,r.hero3],['thum-lake.jpg','lake.jpg','lake.jpg']);
  assert.deepEqual(r.dual,['night.svg','landscape.svg']);
  assert.equal(r.cooldown,0);
  assert(r.mirror && r.blocked0 && r.blocked1 && r.recovered && r.narrow && r.externalGlyphs && r.deferredCode);
  assert.deepEqual(r.partial.fallback,['dayjs/plugin/relativeTime.js']);
  assert.deepEqual(r.card,['thum-lake.jpg']);
  assert.deepEqual([...r.smart.full,...r.smart.localFull],[]);
  for(const key of ['lightbox','broken','missing','brokenCard','desktop']) assert.equal(r[key],'original');
}
assert(engines[0][1].slowFont.fontTimeout);
assert.equal(engines[0][1].defaultSlowLocal,0);
for(const mode of ['origin','cpu']) assert(at('home',mode).every(r=>r.origin.bytes<=budgets.home.cdn && r.cdn.bytes===at('home','cdn')[0].cdn.bytes));
assert(groups.get('home-3-1-cdn-100-4-32').every(r=>r.origin.bytes===at('home','cdn')[0].origin.bytes),
  'Throttling caused an unnecessary local font download');
assert(panel.groups['后台、权限与插件'].includes('恢复保留后续手动改动的字体模式'));
assert.equal(vitals.length,15);
assert(vitals.find(x=>x.cache==='toPost')?.cached>0);
const cached={cold:'冷访问',warm:'再次访问',toPost:'首页转文章'};
report('bandwidth','低带宽主机与访客体验',
  '低带宽访客配置使样本首页冷访问总量减少 <strong>'+delta('home')+'%</strong>，普通文章减少 <strong>'+delta('post')+'%</strong>。精简字体由本站传输。若源站出口紧张且 CDN 稳定，优先保留原版字体。',
  '<h2>源站流量与历史基准对照</h2>'+table(['1 Mbps',bandwidthVersion+' B','默认 B','较历史基准减少','访客方案 B','镜像 B'],['home','post'].map(scene=>{
    const origin=m=>pick(at(scene,m),r=>r.origin.bytes);
    return [label[scene],amount(origin('previous')),amount(origin('cdn')),(100-100*origin('cdn')/origin('previous')).toFixed(1)+'%',amount(origin('smart')),amount(origin('hosted'))];
  }))+'<h2>41 组条件，每组三轮冷访问</h2><p>Chromium '+model.chromium+'，390 × 844。表中流量为字节，速率为 Mbps，延迟和耗时为毫秒。除末列及最慢 LCP 外均取中位数。每列独立计算。滑动表格查看全部指标。</p>'+
  table(['页面与配置','源站','访客','延迟','CPU 倍数','PHP MiB','源站 B','CDN B','总计 B','请求','FCP','LCP','最慢 LCP','就绪','最高 CLS'],rows)+
  '<p>未限访客时，源站模拟延迟 60 ms，CDN 为 20 Mbps、40 ms，CPU 放慢 4 倍，PHP 限额 32 MiB。有下行限制时两条链路共享访客带宽，延迟按表设置，对照组固定 3 Mbps、100 ms、CPU 放慢 4 倍、PHP 限额 32 MiB，每次只改一项。PHP 限额不等同于模拟服务器 CPU。</p>'+
  '<p>文本用 gzip 6 估算传输量，其他资源按文件大小计数。模拟不含 DNS、握手、HTTP 头、丢包或数据库时间。就绪值含字体等待和 160 ms 采样，图表页还等待首幅 SVG。超时回退可能产生额外流量。三轮的最大值仅用于排查波动。</p>'+
  '<h2>真实 HTTP 缓存与跨页访问</h2><p>本机私有端口、仅本站模式、无网络限速。transferSize 只统计模板静态资源。缓存复用看实际命中次数，字节与上表的压缩模拟不可直接比较。</p>'+
  table(['样本','访问','传输 B','资源','复用','LCP ms','CLS'],vitals.map(r=>[label[r.name],cached[r.cache],amount(r.bytes),r.resources,r.cached,r.lcp,r.cls])));
report('cdn','CDN 故障与自动恢复',
  '三种引擎均通过单文件失败、两次连续阻断、冷却和恢复。冷却期间外部请求为 <strong>0</strong>。故障记忆默认关闭。',
  '<h2>完整静态镜像</h2><p>版本 '+assets.version+'，标识 '+assets.id+'。静态包 '+assetCount+' 个资源已逐个核对 SHA-256。站点保留本地入口和全部副本，正文上传图与插件输出保持原地址。</p>'+
  table(['引擎','完整加载请求','离线、过期、超时','损坏回退','点击加载','受限外部请求'],Object.entries(hosting).map(([engine,c])=>
    [engine,c.valid.remote,'全部回本站',c.corrupt.fallback.length+' 个','图表和公式独立',c.private.requests]))+
  '<p>完整镜像使用本地模拟的 HTTPS 响应。校验 release.json 后才插入资源。主脚本和样式需通过 SHA-384，字体与图片使用加载失败回退。受限组包含登录预览、密码页、受保护文章和强制本地。</p>'+
  '<h2>隔离故障注入</h2>'+table(['引擎','镜像请求','首轮脚本回退','次轮回退','冷却请求','恢复请求','字体超时'],
    engines.map(([name,r])=>[name,r.mirror,r.blocked0,r.blocked1,r.cooldown,r.recovered,r.slowFont?'已回退':'未模拟']))+
  '<p>单文件阻断只回退 relativeTime.js。镜像使用本机拦截返回锁定文件。开启故障记忆后，同一标签页在五分钟内连续两次失败，随后五分钟使用本站。测试将到期时间写到过去，验证下次访问恢复。普通脚本预加载等待 2.2 秒，Mermaid 为 10 秒。默认模式让浏览器处理字体失败。启用故障记忆或自有镜像后，原版字体连续三秒没有加载进展才会尝试本站，已经开始的下载可能继续。</p>'+
  '<h2>1 Mbps 首页对照</h2>'+table(['模式','源站 B','CDN B','就绪 ms'],['cdn','failure','local','smart','hosted'].map(m=>{
    const set=at('home',m);
    return [label[m],amount(pick(set,r=>r.origin.bytes)),amount(pick(set,r=>r.cdn.bytes)),Math.round(pick(set,r=>r.ready))];
  }))+'<p>阻断为立即拒绝，无法代表慢连接。匿名页脚本校验 SHA-384，字体按 CSS 回退。浏览器可查看 window.chirpyDelivery?.status。登录、预览及密码内容继续使用随包文件。</p>'+
  '<h2>公开 CDN 单点抽测</h2>'+(live.length?table(['锁定文件','状态','秒','与安装包相同'],live.map(r=>[r.file,...r.http.split(' '),'是']))+
  '<p>一次请求只代表测试地点当时的情况，不代表其他地区或持续可用率。未验证站长的私有镜像。</p>':'<p>本轮未执行外网抽测。</p>'));
const fonts=manifest.fonts;
const sum=k=>fonts.reduce((s,r)=>s+r[k],0);
const image=engines[0][1].imageBytes;
report('resources','字体、图片与前端资源',
  '扫描所得 '+manifest.icons.length+' 个图标码位。八个字体文件合计从 '+amount(sum('full'))+' B 精简至 <strong>'+amount(sum('compact'))+' B</strong>。实际页面按字重选择，完整文件保留供回退。',
  '<h2>资源包核对</h2><p>主题安装包 '+amount(fs.statSync('dist/chirpy-emlog.zip').size)+' B，另有可选静态包 '+amount(fs.statSync(target('assets','zip')).size)+' B。静态资源原始 '+amount(assets.raw)+' B，按类型 gzip 估算 '+amount(assets.gzip)+' B，同内容重复文件 '+assets.duplicates.length+' 对。整包大小与页面请求量分开核算。</p>'+
  '<h2>字体清单</h2>'+table(['原文件','原始 B','精简 B','减少'],fonts.map(r=>[r.rel.split('/').at(-1),amount(r.full),amount(r.compact),(100-100*r.compact/r.full).toFixed(1)+'%']))+
  '<h2>字体实际请求</h2>'+table(['引擎','原版首页','精简首页','系统首页','精简文章','意外整套回退'],engines.map(([name,r])=>
    [name,...['original','smart','minimal'].map(k=>r[k].small.length+r[k].full.length+r[k].localFull.length),r.smartPost.length,0]))+
  '<p>首页另插入未收录的第三方图标和西里尔字形，三个引擎均能补载完整字体。系统字体选项可能改变字形和换行，推荐配置选用智能精简。</p>'+
  '<details><summary>相同页面原版字体与智能精简直接对比，36 组中 '+fontPairs.filter(r=>!r.count).length+' 组像素完全相同</summary>'+
  table(['区域','原始尺寸','不同像素'],fontPairs.map(r=>[r.name,r.width+' × '+r.height,r.count]))+'</details>'+
  '<h2>缩略图、原图与阅读</h2>'+table(['引擎','390 px 封面','1440 px 正文','灯箱','缩略图错误','延后高亮及打印','320 px 换行'],engines.map(([e,r])=>
    [e,r.card[0],'原图','原图','正文与封面回原图','通过','通过']))+
  '<p>选择测试使用合成 PNG，480 × 252 和 1200 × 630 分别为 '+image.thumb+' 与 '+image.original+' B。只验证选图，不能推算实际照片节省比例。缩略图缺失或裁剪比例不符时沿用原图。保留作者 HTML。390 px 文章头图在 DPR 1 选缩略图，DPR 2 和 3 选原图。启用头图优化后，深色首访只请求夜图，切换浅色再加载日图。</p>'+
  '<h2>按内容加载</h2><p>使用本地静态资源，未压缩文件大小。延迟组为远处图表与公式进入视口前。</p>'+
  table(['样本','请求','文件 B','节点数'],Object.entries(performance.pages).map(([k,r])=>[k,r.requests,amount(r.bytes),r.nodes]))+
  '<p>管理员一键配置预览、提交、旧表单冲突、恢复与手动改动保留均在临时 EMLOG 验证。正常安装无需下载额外工具。</p>');
fs.writeFileSync(target('speed','json'),JSON.stringify({version,sha,assetSha,assetCount,hosting,budgets,manifest,fontPairs,engines:Object.fromEntries(engines),live,vitals,performance},null,2)+'\n');

const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
const browser=await chromium.launch({executablePath:process.env.CHIRPY_CHROME||(fs.existsSync(chrome)?chrome:undefined)});
try {
  for(const name of reports) for(const width of [320,1440]) {
    const page=await browser.newPage({viewport:{width,height:900},colorScheme:width===320?'dark':'light'});
    await page.goto(pathToFileURL(name).href);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && !/undefined|NaN/.test(document.body.innerText)));
    assert(await page.locator('tbody tr').count()>=6);
    await page.close();
  }
  const review=await browser.newPage();
  const audit=target('audit');
  await review.goto(pathToFileURL(audit).href);
  const count=await review.evaluate(async()=>{
    const set=(id,key)=>{
      const n=document.getElementById(id);
      n.value=key;
      n.dispatchEvent(new Event('change'));
    };
    let pairs=0,all=0;
    const decode=async()=>{
      const pics=[...document.querySelectorAll('#canvas img')];
      for(const img of pics){img.loading='eager';await img.decode();}
      return pics.length;
    };
    for(const row of rows) {
      set('route',row.id);
      set('view',row.mode);
      for(const [region,s] of Object.entries(row.shots)) {
        set('region',region);
        if(await decode()!==Number(!!s.a)+Number(!!s.b)) throw Error('Missing screenshots');
        all++;
        if(s.diff) {
          buttons[1].click();
          if(!document.querySelector('#canvas input')) throw Error('Slider missing');
          buttons[2].click();
          if(await decode()!==1) throw Error('Missing difference image');
          pairs++;
        }
      }
    }
    return [all,pairs,Object.keys(images).length];
  });
  const auditData=read('.work/audit/report/results.json');
  const shots=auditData.records.flatMap(r=>Object.values(r.shots));
  const pairs=shots.filter(s=>s.pixels!=null).length;
  assert.equal(shots.length,270);
  assert(pairs>0);
  assert.equal(shots.filter(s=>s.diff).length,pairs);
  const filesInReport=new Set(shots.flatMap(s=>[s.a,s.b,s.diff]).filter(Boolean));
  assert.deepEqual(count,[shots.length,pairs,filesInReport.size]);
  assert.equal(auditData.version,version);
  assert.equal(auditData.records.length,118);
  for(const r of auditData.records) for(const site of [r.emlog,r.jekyll]) {
    assert(!site.errors.length && !site.repeatPixels && !site.overflow && !site.interactions?.failure && !site.missingImages?.length,r.id);
  }
  const files={};
  for(const file of [audit,...reports,...['speed','cache','bandwidth'].map(name=>target(name,'json'))]) {
    files[file.slice(5)]=fs.readFileSync(file);
  }
  files[version+'.tsv']=fs.readFileSync('.work/audit/report/measurements.tsv');
  const bundle=target('reports','zip');
  fs.writeFileSync(bundle,zipSync(files,{level:6}));
  const archive=unzipSync(fs.readFileSync(bundle));
  for(const [key,data] of Object.entries(files)) assert(data.equals(archive[key]),key);
  console.log('Audit, difference viewer and report archive verified.',count,bundle);
} finally {await browser.close();}
console.log('Verified 123 cold visits, 15 HTTP cache samples and three offline reports.',sha);
