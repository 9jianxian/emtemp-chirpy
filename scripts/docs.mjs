import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const mode=process.argv[2];
assert(['build','check'].includes(mode));
const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n');
const {version,scripts}=JSON.parse(read('package.json'));
const lock=JSON.parse(read('upstream.lock.json'));
const schema=JSON.parse(execFileSync('php',['-r','define("EMLOG_ROOT",1);require "theme/options.php";echo json_encode($options);'],{encoding:'utf8'}));
const groups=schema.TplOptionsNavi.values;
delete schema.TplOptionsNavi;
const fields=Object.entries(schema);
const control={checkon:'开关',radio:'单选',text:'文本',number:'数字',image:'图片'};
const show={
  ch_icons:'启用 EMLOG 导航后显示',ch_intro:'关于页未绑定时显示',
  ch_notice:'选择自定义声明后显示',ch_notice_url:'选择自定义声明后显示',ch_notice_footer:'选择自定义声明后显示',
  ch_viewer_caption:'增强图片查看器',ch_viewer_download:'增强图片或图表放大',ch_viewer_max:'增强图片或图表放大',
  ch_mirror:'公共 CDN 生效时',ch_static_host:'完整静态托管生效时',ch_cdn_memory:'允许外部资源时',
  ch_related_slots:'开启推荐缓存',ch_cache_epoch:'启用标签或推荐缓存',ch_cache_ttl:'启用标签或推荐缓存',
  ch_click_media:'隐私模式会强制开启'
};
const cell=s=>String(s??'').replaceAll('|','&#124;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('\n',' ');
const lines=['# 模板设置手册','',
  'Chirpy for EMLOG '+version+' · '+Object.keys(groups).length+' 组 · '+fields.length+' 个存储字段。来自[设置定义](../theme/options.php)和[表单联动](../theme/assets/js/settings.js)。更新定义后运行 `npm run docs:build`。','',
  '在「外观 → 模板」启用 Chirpy 和 tpl_options 后进入设置。更改自动保存。可恢复单项、当前分组或全部配置。暂时隐藏的值仍保留。','',
  '图表和公式分别由一个下拉框控制两个旧键。都关闭时正常加载，两项同时开启时点击加载优先。「公共资源」的兼容值沿用旧站点配置，新站默认使用公共 CDN。隐私模式、限制执行和强制本地常量优先。','',
  '[使用示例](FEATURES.md) · [性能方案](PERFORMANCE.md) · [资源来源](CDN.md) · [隐私](SECURITY.md) · [返回索引](README.md)'];
const quote=s=>'`'+s+'`';
for(const [group,title] of Object.entries(groups)){
  lines.push('','## '+title,'','| 设置及存储键 | 控件 | 默认值 | 可选值、使用条件及说明 |','| --- | --- | --- | --- |');
  const items=fields.filter(([,s])=>s.labels===group);
  assert(items.length,group);
  for(const [key,s] of items){
    const combined=/^ch_(lazy|click)_(math|diagrams)$/.test(key);
    const type=combined?'合并下拉':key==='ch_about'?'页面搜索':key==='ch_toc_depth'?'下拉':s.multi?'多行文本':control[s.type];
    assert(type,key);
    const def=s.type==='checkon'?(String(s.default)==='1'?'开启':'关闭'):s.type==='radio'?s.values[s.default]:s.default===''?'留空':s.default;
    assert(def!==undefined,key);
    const opts=key==='ch_about'?'可选已发布的独立页面':s.type==='radio'?Object.values(s.values).join(' / '):
      s.type==='number'?[s.min,key==='ch_since'?'当年':s.max].filter(v=>v!=null).join(' – ')+(s.unit||''):'';
    const depends=key.startsWith('ch_pwa_')?'启用 PWA 后显示':show[key];
    lines.push('| '+cell(s.name)+'<br>'+quote(key)+' | '+type+' | '+cell(def)+' | '+[opts,depends,s.description].filter(Boolean).map(cell).join('。')+' |');
  }
}
for(const [key,s] of fields) assert(Object.hasOwn(groups,s.labels),key);
function generated(file,data) {
  if(mode==='build') fs.writeFileSync(file,data);
  else assert.equal(read(file)===data,true,'Run npm run docs:build for '+file);
}
generated('docs/CONFIGURATION.md',lines.join('\n')+'\n');
const homepage=read('README.md');
const meta='<!-- release -->\n**Chirpy for EMLOG '+version+'** · [Chirpy '+lock.version+'](https://github.com/cotes2020/jekyll-theme-chirpy/commit/'+lock.commit+') · '+fields.length+' 个设置字段\n\n[下载完整版](https://github.com/9jianxian/emtemp-chirpy/releases/latest/download/chirpy-emlog.zip) · [轻量版](https://github.com/9jianxian/emtemp-chirpy/releases/latest/download/chirpy-emlog-lite.zip) · [静态资源包](https://github.com/9jianxian/emtemp-chirpy/releases/download/v'+version+'/chirpy-assets-'+version+'.zip)\n<!-- /release -->';
const marker=/<!-- release -->[\s\S]*?<!-- \/release -->/g;
assert.equal(homepage.match(marker)?.length,1);
generated('README.md',homepage.replace(marker,()=>meta));
let links=0;
function inspect(file) {
  const content=read(file).replace(/```[\s\S]*?```/g,'');
  for (const [,href] of content.matchAll(/\]\(([^\s)]+)\)/g)) {
    if(/^(?:https?:|mailto:|#)/i.test(href)) continue;
    const to=path.resolve(path.dirname(file),decodeURIComponent(href.split('#')[0]));
    assert(!path.relative('.',to).startsWith('..') && fs.existsSync(to),file+' → '+href);
    links++;
  }
  if(!file.replaceAll('\\','/').includes('reports/history/')) {
    for(const [,script] of content.matchAll(/npm(?:\.cmd)? run ([\w:-]+)/g)) assert(Object.hasOwn(scripts,script),file+' → '+script);
  }
}
const guides=['README.md','CHANGELOG.md','AGENTS.md',...fs.readdirSync('docs',{recursive:true}).filter(x=>x.endsWith('.md')).map(x=>path.join('docs',x))];
guides.forEach(inspect);
console.log('Documentation:',guides.length,'pages,',links,'local links,',fields.length,'settings');
