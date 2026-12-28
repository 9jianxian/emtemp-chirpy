// Review the two release archives, not the working tree. All PHP checks run
// against extracted files with no CMS, credentials or site data.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {unzipSync} from 'fflate';

const version=JSON.parse(fs.readFileSync('package.json')).version;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const zip=fs.readFileSync('dist/chirpy-emlog.zip');
const files=unzipSync(zip);
const hosted=unzipSync(fs.readFileSync('dist/chirpy-assets-'+version+'.zip'));
const prefix='chirpy-emlog/';
const buf=file=>Buffer.from(files[prefix+file]);
const read=file=>buf(file).toString('utf8');
const php=(code,input)=>execFileSync('php',['-r',code],{input,encoding:'utf8'});
const names=Object.keys(files).map(file=>{
  assert(file.startsWith(prefix) && !/[\\:\0]/.test(file) && !file.split('/').some(s=>!s||s.startsWith('.')),file);
  assert(!/(?:^|\/)(?:tests?|node_modules|config\.php|install\.php|phpinfo\.php|vendor|\.env)(?:\/|$)|\.(?:sql|log|bak|pem|key|zip|phar|phtml|ini|map)$/i.test(file),file);
  return file.slice(prefix.length);
});
assert.equal(new Set(names.map(k=>k.toLowerCase())).size,names.length);
assert(zip.length<5*1024*1024);
const small=fs.readFileSync('dist/chirpy-emlog-lite.zip');
assert(small.length<=4.5*1024*1024);
const light=unzipSync(small);
const omitted=names.filter(name=>!light[prefix+name]);
assert.deepEqual(omitted.sort(),'af ca da de es fr hi it ko nb nn sv'.split(' ').map(l=>'assets/lib/mathjax/sre/mathmaps/'+l+'.json'));
for (const [name,bytes] of Object.entries(light)) assert.equal(hash(bytes),hash(files[name]),name);
const integrity=JSON.parse(read('views/integrity.json'));
assert.deepEqual(Object.keys(integrity).sort(),names.filter(n=>!omitted.includes(n)&&n!=='views/integrity.json').sort());
for (const [file,digest] of Object.entries(integrity)) assert.equal(hash(buf(file)),digest,file);
assert(!names.includes('install_prompt.php'));
assert.doesNotMatch(read('assets/js/pwa.js'),/beforeinstallprompt|appinstalled|ch-install|安装此站点为应用/i);
for (const key of ['header','footer','callback','echo_log','log_list','page','module','side','404','pw','user','plugins','options']) {
  assert(names.includes(key+'.php'),key);
}
const header=read('header.php');
assert.match(header,/^Template Url: https:\/\/www\.emlog\.net\/template\/detail\/1322$/m);
assert.equal(header.match(/^Version: (.+)$/m)[1],version);
for (const field of ['Template Name','Author','Author Url','Template Url','Description']) assert(header.includes(field+': '));
assert.match(read('options.php'),/\/\*@support tpl_options\*\//);
assert.equal(php('echo implode(",",array_slice(getimagesizefromstring(stream_get_contents(STDIN)),0,3));',buf('preview.jpg')),'500,300,2');
const licenses=names.filter(n=>/license/i.test(n));
for (const match of ['LICENSE','LICENSE.emlog','assets/lib/LICENSE','lib/markdown/parsedown-LICENSE.txt',
  'lib/markdown/parsedown-extra-LICENSE.txt','lib/markdown/parsedown-extended-LICENSE.md']) assert(licenses.includes(match));
assert.deepEqual(JSON.parse(read('upstream.json')),JSON.parse(fs.readFileSync('upstream.lock.json')));

const phpFiles=names.filter(name=>name.endsWith('.php'));
const tmp=fs.mkdtempSync(path.resolve('.work/installer-check-'));
assert.equal(path.dirname(tmp),path.resolve('.work'));
let includes=0;
try {
  for (const file of phpFiles) {
    const source=read(file);
    assert.match(source.slice(0,650),/if\s*\(!defined\('EMLOG_ROOT'\)\)\s*\{\s*exit\('error!'\);/,file);
    const dest=path.join(tmp,file);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.writeFileSync(dest,buf(file));
    execFileSync('php',['-l',dest]);
    const tokens=JSON.parse(php(`$code=[];foreach(token_get_all(stream_get_contents(STDIN),TOKEN_PARSE) as $t){
      if(is_array($t)&&in_array($t[0],[T_COMMENT,T_DOC_COMMENT,T_WHITESPACE,T_INLINE_HTML,T_CONSTANT_ENCAPSED_STRING,T_ENCAPSED_AND_WHITESPACE],true)) continue;
      $code[]=is_array($t)?$t[1]:$t;
    }echo json_encode($code,JSON_INVALID_UTF8_SUBSTITUTE);`,source));
    const code=tokens.join(' ');
    assert.doesNotMatch(code,/\$_(?:GET|POST|REQUEST|FILES|COOKIE)\b|\b(?:unserialize|eval|exec|system|shell_exec|proc_open|popen|passthru|phpinfo|curl_exec|fsockopen|stream_socket_client)\s*\(/i,file);
    assert.doesNotMatch(source,/\b(?:ALTER|CREATE|DROP|TRUNCATE)\s+TABLE\b|\b(?:file_get_contents|fopen|readfile)\s*\(\s*['"]https?:/i,file);
    for (let i=0;i<tokens.length;i++) {
      if (!/^(?:require|include)(_once)?$/i.test(tokens[i])) continue;
      const target=tokens.slice(i+1,i+7).join('');
      if(file==='admin_frame.php' && target.startsWith('View::getAdmView(')) {
        assert.equal(tokens[i],'include');
      } else assert.match(target,/^\\?View::getView\(/,file);
      includes++;
    }
    assert.equal(execFileSync('php',['-d','display_errors=1',dest],{encoding:'utf8'}).trim(),'error!',file);
  }
} finally {
  fs.rmSync(tmp,{recursive:true,force:true});
}

const views=names.filter(n=>/^views\/.*\.php$/.test(n) && n!=='views/missing.php');
assert.equal(views.length,8);
function once(html,needle) {assert.equal(html.split(needle).length,2,needle);}
// EMLOG checks the entry files. Generated layouts must dispatch each hook once.
once(header,"doAction('index_head')");
once(header,"doAction('index_navi_ext')");
once(read('footer.php'),"doAction('index_footer')");
once(read('log_list.php'),"doAction('index_loglist_top')");
for (const file of ['echo_log.php','page.php']) once(read(file),"doAction('log_related', $logData)");
once(read('widgets.php'),"doAction('diff_side')");
for (const name of views) {
  const html=read(name);
  assert.doesNotMatch(html,/\bdoAction\s*\(/,name);
  once(html,'ch_index_head()');
  once(html,'ch_index_navi_ext()');
  once(html,"View::getView('site_notes')");
  once(html,"View::getView('footer')");
  const credit=html.match(/<footer\b[\s\S]*?<\/footer>/)?.[0];
  assert(credit,name);
  once(credit,'href="https://www.emlog.net/"');
  once(credit,'href="https://github.com/9jianxian/emtemp-chirpy"');
  once(credit,'title="v'+version+'"');
  assert(!credit.includes('github.com/cotes2020/jekyll-theme-chirpy'),name);
  assert.doesNotMatch(html,/install_prompt|ch-install|安装此站点为应用/,name);
  assert.match(html,/<footer\b[^>]*>[\s\S]*?View::getView\('site_notes'\)[^<]*<\/footer>\s*<\/div>[\s\S]*?View::getView\('footer'\)[\s\S]*?<\/body>/,name);
  assert.equal(html.split('$contentHook()').length-1,Number(/^views\/(home|category|tag)\.php$/.test(name)),name);
  assert.equal(html.split("View::getView('comments')").length-1,Number(/^views\/(post|page)\.php$/.test(name)),name);
  once(html,'?chirpy_pwa=manifest');
  once(html,'data-ch-pwa=');
  const direct=html.replace(/<template data-ch-assets>[\s\S]*?<\/template>/g,'');
  assert(!direct.includes('data-ch-assets'));
  once(direct,'ch_index_head()');
  once(direct,'?chirpy_pwa=manifest');
  once(direct,'data-ch-pwa=');
  assert.doesNotMatch(html,/<(?:script|link)\b[^>]*(?:src|href)="https?:/i,name);
}
once(read('comments.php'),'$contentHook()');
const frame=read('admin_frame.php');
assert.match(frame,/style-src 'self'; style-src-elem 'self' \$nativeStyles; style-src-attr 'unsafe-inline';/);
assert.equal(frame.match(/'sha256-[A-Za-z0-9+/]{43}='/g)?.length,2,'review native style blocks');
assert.doesNotMatch(frame,/(?:script-src|style-src(?:-elem)?) [^;]*'unsafe-inline'/);
assert.deepEqual([...frame.matchAll(/View::getAdmView\(([^)]+)\)/g)].map(m=>m[1]),["'header'","'footer'"]);
for (const rule of ["private, no-store","frame-ancestors 'none'","form-action 'self'","script-src 'nonce-",
  'X-Content-Type-Options: nosniff','View::output()']) assert(frame.includes(rule),rule);
for (const name of ['performance_admin.php','cache_admin.php','health_admin.php']) {
  const panel=read(name);
  for (const rule of ["ROLE!=='admin'","'POST'","hash_equals(","LoginAuth::getToken()","ch_admin_headers()",
    "ch_admin_start(","ch_admin_end("]) assert(panel.includes(rule),name+' '+rule);
  assert.doesNotMatch(panel,/<(?:html|body|iframe|head)>|jekyll-theme-chirpy\.css/i);
}
assert.match(read('catalog.php'),/hash_hmac\(/);
assert.match(read('catalog.php'),/hash_equals\(/);
assert.match(read('module.php'),/Output::ok\(\$results\)/);
const sw=read('views/worker.js');
const revision=sw.match(/const current = "([a-f0-9]{24})";/)[1];
assert.equal(revision,hash(sw.replace('"'+revision+'"','__REVISION__')).slice(0,24));
assert.doesNotMatch(sw,/SKIP_WAITING/);
assert.doesNotMatch(read('assets/js/pwa.js'),/SKIP_WAITING|controllerchange|notification|\.reload\(/);
const allowed=JSON.parse(sw.match(/const files = (.+);/)[1]);
assert.equal(Object.keys(allowed).length,7);
for (const [name,digest] of Object.entries(allowed)) {
  assert(/^(css|js)\/[\w./-]+\.(js|css)$/.test(name));
  assert.equal(hash(buf('assets/'+name)),digest);
}
assert.doesNotMatch(sw,/importScripts\(|https?:\/\/(?!www\.w3\.org)|__(?:ASSETS|REVISION|OFFLINE)__/);
assert.doesNotMatch(read('views/retire.js'),/addEventListener\('fetch'/);
const manifest=JSON.parse(Buffer.from(hosted['manifest.json']));
assert.equal(manifest.version,version);
assert.deepEqual(JSON.parse(Buffer.from(hosted['release.json'])),{version,id:manifest.id});
for (const [file,bytes] of Object.entries(hosted)) {
  if (['release.json','manifest.json'].includes(file)) continue;
  assert(file.startsWith('assets/')&&!file.includes('..')&&!/\.(?:php|phtml|sql|webmanifest)$/i.test(file),file);
  assert.equal(hash(bytes),manifest.files[file],file);
  assert.equal(hash(buf(file)),manifest.files[file],file);
}
assert.deepEqual(Object.keys(manifest.files).sort(),names.filter(n=>n.startsWith('assets/')).sort());
assert.equal(Object.keys(hosted).length,Object.keys(manifest.files).length+2);
const result={version,php:php('echo PHP_VERSION;'),sha256:hash(zip),bytes:zip.length,files:names.length,
  lite:{bytes:small.length,sha256:hash(small),omitted},integrity:Object.keys(integrity).length,
  phpFiles:phpFiles.length,includes,views:views.length,licenses:licenses.length,assets:Object.keys(manifest.files).length,
  workerFiles:Object.keys(allowed),sha256ByFile:Object.fromEntries(names.map(n=>[n,hash(buf(n))]))};
console.log('Verified',version,'on PHP',result.php,zip.length,'bytes, SHA-256',result.sha256);
console.log(names.length,'files,',phpFiles.length,'PHP guards,',includes,'includes,',views.length,'layouts,',
  licenses.length,'license files,',result.assets,'static assets,',result.workerFiles.length,'PWA entries');
fs.mkdirSync('.work/audit',{recursive:true});
fs.writeFileSync('.work/audit/theme.json',JSON.stringify(result,null,2)+'\n');
