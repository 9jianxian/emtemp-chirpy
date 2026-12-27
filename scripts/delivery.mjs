import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {minify} from 'terser';
import {once} from './bindings.mjs';

const prefix='<?= ch_e(TEMPLATE_URL) ?>assets/';
const paths=['dayjs/dayjs.min.js','dayjs/locale/en.js','dayjs/plugin/relativeTime.js',
  'dayjs/plugin/localizedFormat.js','clipboard/clipboard.min.js','tocbot/tocbot.min.js',
  'glightbox/glightbox.min.js','loading-attribute-polyfill/loading-attribute-polyfill.umd.min.js',
  'mermaid/mermaid.min.js'];

export async function delivery(out,commit,read,put) {
  if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Invalid static asset commit');
  const base='https://cdn.jsdelivr.net/gh/cotes2020/chirpy-static-assets@'+commit+'/';
  const lib=out+'/assets/lib/', js=out+'/assets/js/';
  const manifest=paths.map(file=>{
    const bytes=fs.readFileSync(lib+file);
    return [file,'sha384-'+createHash('sha384').update(bytes).digest('base64'),
      createHash('sha256').update(bytes).digest('hex').slice(0,12)];
  });
  for (const [source,target] of [['fonts/main.css','fonts/cdn.css'],['fontawesome-free/css/all.min.css','fontawesome-free/css/cdn.min.css']]) {
    const css=read(lib+source);
    const result=css.replace(/url\("?([.\w/-]+\.woff2)"?\)(?: format\("woff2"\))?/g,(local,path)=>{
      const remote=new URL(path,base+source).href;
      if (!remote.startsWith(base) || !fs.existsSync(lib+remote.slice(base.length))) throw Error('Missing font '+path);
      return 'url("'+remote+'") format("woff2"),'+local;
    });
    if (result===css) throw Error('Review font paths for '+source);
    put(lib+target,result);
  }
  const faces=['fonts/cdn.css','fontawesome-free/css/cdn.min.css'].flatMap(file=>{
    return read(lib+file).match(/@font-face\{[^}]+\}/g).map(rule=>rule.replaceAll(base,'@mirror/')
      .replace(/url\("?((?!@mirror)[.\w/-]+\.woff2)"?\)/g,(_,name)=>
        'url("@local/'+new URL(name,base+file).href.slice(base.length)+'")'));
  });
  const loader=read('scripts/delivery-loader.js').replace('__BASE__',JSON.stringify(base))
    .replace('__FACES__',JSON.stringify(faces.join('')))
    .replace('__MANIFEST__',JSON.stringify(manifest));
  // Start preloads from the existing synchronous colour-mode entry.
  put(js+'dist/theme-cdn.min.js',read(js+'dist/theme.min.js')+'\n;'+(await minify(loader)).code);
  for (const file of fs.readdirSync(js).filter(f=>f.endsWith('.js'))) {
    put(js+file,(await minify(read(js+file),{format:{comments:'some'}})).code);
  }
  for (const name of ['commons','home','categories','page','post','misc']) {
    const path=js+'dist/'+name+'.min.js';
    put(path,'((start)=>window.chirpyDelivery?window.chirpyDelivery.ready.then(start):start())(()=>{\n'+read(path)+'\n});');
  }
}

// Build each page's allowlist from its compiled upstream dependencies.
// Keep the original defer path in local mode, even without a settings plugin.
export function deliveryView(html,preloads) {
  const entries=[];
  html=html.replace(/^( *)(<\?php if \(\$\w+\): \?>)?(<script defer src="<\?= ch_e\(TEMPLATE_URL\) \?>assets\/lib\/([\w./-]+\.js)"><\/script>)(<\?php endif; \?>)? *$/gm,
    (line,spaces,start,script,path,end)=>{
      const i=paths.indexOf(path);
      if (i<0 || !!start!==!!end) throw Error('Review JS dependency '+line);
      entries.push((start||'')+i+' '+(end||''));
      return spaces+'<?php if (!$cdn): ?>'+line.trim()+'<?php endif; ?>';
    });
  const theme='<script src="'+prefix+'js/dist/theme.min.js"></script>';
  html=once(html,theme,'<?php if ($cdn): ?><script data-libs="'+entries.join('')+'" data-mirror="<?= ch_e($mirror) ?>" '+
    '<?php if ($fontMode!=="original"): ?>data-compact <?php endif; ?>'+
    '<?php if ($rememberCdn): ?>data-remember <?php endif; ?>src="'+prefix+
    'js/dist/theme-cdn.min.js"></script><?php else: ?>'+theme+'<?php endif; ?>');
  for (const path of ['fonts/main.css','fontawesome-free/css/all.min.css']) {
    const link='<link rel="stylesheet" href="'+prefix+'lib/'+path+'">';
    // A late override of main.css may fetch the local fonts before a slow
    // origin delivers the loader. Supply only mappings until it chooses a host.
    const map=path.startsWith('fonts/')?'':link.replace('all.min.css','rules.css');
    const cdnLink='<?php if ($cdn && ($mirror || $rememberCdn)): ?>'+map+'<noscript>'+link+
      '</noscript><?php elseif ($cdn): ?>'+link.replace(/(main|all)(\.min)?\.css/,'cdn$2.css')
      .replace('rel=', 'referrerpolicy="no-referrer" rel=')+'<?php else: ?>'+link+'<?php endif; ?>';
    const alternate=path.startsWith('fonts/')?'':'<?php else: ?>'+link.replace('all.min.css','compact.min.css');
    html=once(html,link,'<?php if ($fontMode==="original"): ?>'+cdnLink+alternate+'<?php endif; ?>');
  }
  const mode=name=>'<link rel="stylesheet" href="'+prefix+'lib/compact/'+name+'.css">';
  const extra='<?php if ($fontMode==="smart"): ?>'+mode('smart')+'<?php elseif ($fontMode==="minimal"): ?>'+mode('minimal')+'<?php endif; ?>';
  const emlog='<script defer src="'+prefix+'js/emlog.js">';
  html=once(html,emlog,'<?php if ($isArticle): ?><script defer <?php if ($lowCpu): ?>data-low-cpu <?php endif; ?>src="'+prefix+
    'js/body.js"></script><?php endif; ?>'+emlog.replace('defer src','defer <?php if ($retryImages): ?>data-retry <?php endif; ?>src'));
  html=once(html,'<?php else: ?>'+theme+'<?php endif; ?>','<?php else: ?>'+theme+'<?php endif; ?>'+extra);
  return once(html,preloads,'<?php if (!$cdn && $fontMode==="original"): ?>'+preloads+'<?php endif; ?>');
}
