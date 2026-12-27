import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {minify} from 'terser';
import {PNG} from 'pngjs';
import {zipSync} from 'fflate';
import {once} from './bindings.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const sri=b=>'sha384-'+createHash('sha384').update(b).digest('base64');
const prefix='<?= ch_e(TEMPLATE_URL) ?>assets/';

export function prepareAssets(out,read,put) {
  // Compile a separate article entry. Never execute Markdown/Prism code on lists.
  const js=out+'/assets/js/', adapter=read(js+'emlog.js');
  const start=adapter.indexOf("  // Use Chirpy's own Rouge"), end=adapter.indexOf('  // Keep the source of the cover');
  if(start<0 || end<=start) throw Error('Review article entry boundaries');
  put(js+'body.js',adapter.slice(0,end)+'\n})();');
  put(js+'emlog.js',adapter.slice(0,start)+adapter.slice(end));
  // Re-encode only the generated copies, retaining the decoded pixels and colour metadata.
  for(const file of ['web-app-manifest-192x192.png','favicon-96x96.png']) {
    const name=out+'/assets/img/favicons/'+file;
    const bytes=fs.readFileSync(name);
    if(/iCCP|sRGB|gAMA|cHRM/.test(bytes.toString('latin1'))) continue;
    const image=PNG.sync.read(bytes);
    const optimized=PNG.sync.write(image,{deflateLevel:9,deflateStrategy:0});
    if(optimized.length<bytes.length && image.data.equals(PNG.sync.read(optimized).data)) put(name,optimized);
  }
}

// Separate the rarely used icon mappings from core rules, retaining aliases.
// The original licence and all font faces stay in the primary stylesheet.
export function splitIcons(out,read,put) {
  const dir=out+'/assets/lib/fontawesome-free/css/';
  const rules=JSON.parse(read(out+'/assets/lib/compact/manifest.json'));
  const codes=new Set(rules.icons);
  const extra=new Set();
  for(const name of ['all.min.css','cdn.min.css','compact.min.css']) {
    const slim=read(dir+name).replace(/([^{}]+)\{--fa:"(\\[0-9a-f]+ ?|\\?.)"\}/gi,(rule,selector,value)=>{
      const hex=value.match(/^\\([0-9a-f]+) ?$/i);
      if(codes.has(hex?parseInt(hex[1],16):value.at(-1).codePointAt(0))) return rule;
      extra.add(rule);
      return '';
    });
    put(dir+name,slim);
  }
  put(dir+'rules.css',read(dir+'all.min.css').replace(/@font-face\{[^}]+\}/g,''));
  if(extra.size<500) throw Error('Review Font Awesome mapping split');
  put(dir+'extra.css',read(dir+'all.min.css').split('*/')[0]+'*/\n'+[...extra].join(''));
}

export async function hosting(out,version,read,put) {
  const assets={}, hashes={}, files={}, seen=new Map(), duplicates=[];
  let raw=0,gzip=0;
  for(const name of fs.readdirSync(out+'/assets',{recursive:true}).sort()) {
    const file=path.join(out,'assets',name);
    if(!fs.statSync(file).isFile()) continue;
    const key='assets/'+name.replaceAll('\\','/');
    const bytes=fs.readFileSync(file);
    assets[key]=bytes;
    files[key]=sha(bytes);
    if(/\.(?:css|js)$/.test(key) && !/mathjax\/(?!tex-chtml)/.test(key)) hashes[key]=sri(bytes);
    raw+=bytes.length;
    gzip+=/\.(?:css|js|svg|json)$/.test(key)?gzipSync(bytes).length:bytes.length;
    if(seen.has(files[key])) duplicates.push([key,seen.get(files[key])]);
    seen.set(files[key],key);
  }
  const id=sha(JSON.stringify(files)).slice(0,20);
  const release=JSON.stringify({version,id});
  const loader=read('scripts/host-loader.js').replace('__INTEGRITY__',JSON.stringify(hashes))
    .replace('__RELEASE__',JSON.stringify(release));
  const bootstrap=Buffer.from(read(out+'/assets/js/dist/theme.min.js')+'\n;'+(await minify(loader)).code);
  const entry='assets/js/dist/host.min.js';
  put(out+'/'+entry,bootstrap);
  assets[entry]=bootstrap;
  files[entry]=sha(bootstrap);
  const manifest={version,id,files,duplicates,raw:raw+bootstrap.length,gzip:gzip+gzipSync(bootstrap).length};
  const base='chirpy-assets-'+version;
  const pack=()=>zipSync({...assets,'release.json':Buffer.from(release),'manifest.json':Buffer.from(JSON.stringify(manifest,null,2))},
    {level:7,mtime:new Date(2020,0,1)});
  return {base,pack,manifest};
}

export function hostView(html) {
  const start=html.indexOf('<link rel="icon" type="image/png"');
  const rss=html.indexOf('<link rel="alternate" type="application/rss+xml"');
  const hook="<?php doAction('index_head'); ?>";
  const second=html.indexOf(hook)+hook.length;
  const end=html.indexOf('</head>');
  if(start<0 || rss<=start || second<=rss || end<=second) throw Error('Review hosted head boundaries');
  const group=block=>'<?php if ($staticHost): ?><template data-ch-assets><?php endif; ?>'+block+
    '<?php if ($staticHost): ?></template><?php endif; ?>';
  const css='<noscript><link rel="stylesheet" href="'+prefix+'css/jekyll-theme-chirpy.css">'+
    '<link rel="stylesheet" href="'+prefix+'lib/fontawesome-free/css/all.min.css">'+
    '<link rel="stylesheet" href="'+prefix+'lib/fonts/main.css"></noscript>';
  const boot='<?php if ($staticHost): ?><script data-host="<?= ch_e($staticHost) ?>" '+
    '<?php if ($rememberCdn): ?>data-remember <?php endif; ?>src="'+prefix+'js/dist/host.min.js"></script>'+css+'<?php endif; ?>';
  let first=html.slice(start,rss);
  const iconEnd=first.indexOf('<link rel="apple-touch-icon"');
  if(iconEnd<0 || !first.slice(0,iconEnd).includes('favicon.svg')) throw Error('Review upstream icons');
  first='<?php if ($favicon): ?><link rel="icon" href="<?= ch_e($favicon) ?>"><?php else: ?>'+
    '<link rel="icon" type="image/png" href="'+prefix+'img/favicons/favicon-96x96.png" sizes="96x96"><?php endif; ?>\n'+first.slice(iconEnd);
  first=once(first,prefix+'img/favicons/apple-touch-icon.png','<?= ch_e($touchIcon ?: TEMPLATE_URL."assets/img/favicons/apple-touch-icon.png") ?>');
  const extra='<link rel="stylesheet" href="'+prefix+'lib/fontawesome-free/css/extra.css">';
  first+='<?php if ($extraIcons): ?>'+extra+'<?php endif; ?>';
  const avatar='<img src="<?= ch_e($avatar) ?>"';
  const result=html.slice(0,start)+group(first)+html.slice(rss,second)+group(html.slice(second,end))+boot+
    '<noscript>'+extra+'</noscript>'+html.slice(end);
  let view=once(result,avatar,'<?php if ($staticHost && $defaultAvatar): ?><noscript><img src="<?= ch_e($avatar) ?>" width="112" height="112" alt="avatar"></noscript><?php endif; ?>'+
    '<img <?php if ($staticHost && $defaultAvatar): ?>data-ch-avatar<?php else: ?>src="<?= ch_e($avatar) ?>"<?php endif; ?>');
  for(const [value,attrs] of [['$image','$imageAttrs'],["$item['image']","$item['image_attrs']"]]) {
    const needle='<img src="<?= ch_e('+value+') ?>"';
    if(!view.includes(needle)) continue;
    const dual="strpos("+attrs+",'data-ch-select')!==false";
    view=once(view,needle,'<?php if ('+dual+'): ?><noscript>'+needle+' alt=""></noscript><?php endif; ?>'+
      '<img <?= '+dual+' ? "data-ch-day" : "src" ?>="<?= ch_e('+value+') ?>"');
  }
  return view;
}
