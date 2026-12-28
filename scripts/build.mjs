import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { installer, optionalSpeech } from './installer.mjs';
import * as sass from 'sass';
import semver from 'semver';
import { compile } from './compile.mjs';
import { bundleMarkdown } from './markdown.mjs';
import { bundlePrism } from './prism.mjs';
import { once } from './bindings.mjs';
import { adaptReader } from './reader.mjs';
import {delivery,deliveryView} from './delivery.mjs';
import {lightFonts} from './fonts.mjs';
import {prepareAssets,splitIcons,hosting,hostView} from './hosting.mjs';
import {adapterKey, classify, startCandidate, verified} from './upstream.mjs';
import {compareBuilds} from './comparison.mjs';

const root = process.cwd();
const read = file => fs.readFileSync(file, 'utf8');
const json = file => JSON.parse(read(file));
const [mode = '--build', ref = 'master'] = process.argv.slice(2);
const preview = ['--candidate','--candidate-if-changed'].includes(mode);
const control=process.env.CHIRPY_CONTROL;
if (control) {
  delete process.env.CHIRPY_CONTROL;
  if (mode!=='--build'||!/^run-[a-zA-Z0-9]+$/.test(control)) throw Error('Invalid comparison folder');
  const folder=path.resolve('.work/candidates',control,'stable');
  fs.mkdirSync(folder);
  process.env.CHIRPY_RESULTS=folder;
}
if ((!preview && !['--sync', '--check', '--build', '--if-changed'].includes(mode)) || !/^[\w][\w./-]*$/.test(ref) || ref.includes('..')) {
  throw Error('Use npm run sync -- <branch|tag|commit>');
}
const lock = json('upstream.lock.json');
const emlogVersion = json('package.json').version;
if (semver.valid(emlogVersion) !== emlogVersion) throw Error('Invalid EMLOG theme version');
const git = (repo, ...args) => execFileSync('git', ['-C', repo, ...args], {
  maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit']
});
const upstream = 'https://github.com/cotes2020/jekyll-theme-chirpy.git';
const library = 'https://github.com/cotes2020/chirpy-static-assets.git';
const isSha = value => /^[a-f0-9]{40}$/.test(value);
let commit = lock.commit;
if (mode !== '--build') {
  commit = isSha(ref) ? ref : git('.', 'ls-remote', upstream, 'refs/heads/' + ref, 'refs/tags/' + ref, 'refs/tags/' + ref + '^{}')
    .toString().trim().split('\n').at(-1).split('\t')[0];
  if (!isSha(commit)) throw Error('Unknown upstream ref ' + ref);
  console.log(lock.commit === commit ? 'Already current: ' + commit : 'Upstream: ' + lock.commit + ' -> ' + commit);
  if (mode === '--check' || (mode === '--if-changed' && lock.commit === commit && fs.existsSync('dist/chirpy-emlog.zip'))) process.exit(0);
}
fs.mkdirSync('.work', { recursive: true });
let candidate;
if (preview) {
  const dir='.work/candidates';
  const key=adapterKey();
  if (mode==='--candidate-if-changed' && (commit===lock.commit || verified(dir,commit,key))) {
    console.log('No pending candidate.');
    process.exit(0);
  }
  candidate=startCandidate(dir,lock,commit,key);
  process.on('exit',code=>{if(code!==0) candidate.fail();});
}
const stage = fs.mkdtempSync(path.resolve('.work/build-'));
process.on('exit', () => fs.rmSync(stage, {recursive:true, force:true}));
const src = stage + '/source';
const out = stage + '/chirpy-emlog';
const put = (file, data) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
};
function checkout(name, url, id, target) {
  if (!isSha(id)) throw Error('Invalid commit for ' + name);
  const dir = '.work/' + name;
  if (!fs.existsSync(dir)) execFileSync('git', ['init', '-q', '--bare', dir]);
  if (!git(dir, 'rev-parse', '--git-dir').length) throw Error('Invalid cache');
  const found = execFileSync('git', ['-C', dir, 'cat-file', '--batch-check=%(objecttype)'], {input:id+'\n'}).toString().trim();
  if (found !== 'commit') git(dir, 'fetch', '-q', '--no-tags', '--depth=1', url, id);
  if (!target) return dir;
  const archive = unzipSync(git(dir, '-c', 'core.autocrlf=false', 'archive', '--format=zip', id));
  for (const [file, data] of Object.entries(archive)) {
    if (file.endsWith('/')) continue;
    if (!path.resolve(target, file).startsWith(path.resolve(target) + path.sep)) throw Error('Invalid archive entry');
    put(target + '/' + file, data);
  }
  return dir;
}
const repo = checkout('upstream', upstream, commit, src);
const assets = git(repo, 'ls-tree', commit, 'assets/lib').toString().split(/\s+/)[2];
if (candidate) {
  checkout('upstream',upstream,lock.commit);
  const files=git(repo,'diff','--no-renames','--name-only','-z',lock.commit,commit,'--').toString().split('\0').filter(Boolean);
  candidate.update('静态资源与依赖',{assets,changes:classify(files)});
}
if (mode === '--build' && assets !== lock.assets) throw Error('Asset lock mismatch');
checkout('lib', library, assets, stage + '/lib');
const pkg = json(src + '/package.json');
const next = { version: pkg.version, commit, assets };
candidate?.update('检查构建入口',{version:pkg.version});
console.log('Chirpy ' + pkg.version + ' @ ' + commit.slice(0, 10) + ' / assets @ ' + assets.slice(0, 10));

// Never execute a changed build program silently. Only the two reviewed entry points run.
for (const [file, expected] of Object.entries({
  'rollup.config.js': 'dcfb038659d62945f4b1413865d88b7d803d5c8858cc5d4c499e7418b06322c6',
  'purgecss.js': '09c6bbdbb97fb64042ad632fa6d07717ceff7f62ed14631610f554b87fc12948',
  '_includes/refactor-content.html': 'ccc9fa8ff570a9256ce271550b96c6b92d94d1c254d0b2a16e097e08aa1c5eb7'
})) {
  const hash = createHash('sha256').update(read(src + '/' + file).replaceAll('\r\n', '\n')).digest('hex');
  if (hash !== expected) throw Error('Review upstream changes before updating adapter: ' + file + ' ' + hash);
}
for (const [dep, range] of Object.entries({...pkg.dependencies, ...pkg.devDependencies})) {
  const local = 'node_modules/' + dep + '/package.json';
  if (json('package.json').devDependencies[dep] && !semver.satisfies(json(local).version, range)) {
    throw Error('Update locked dependency ' + dep + ' to satisfy ' + range);
  }
}
fs.cpSync('theme', out, {recursive:true});
candidate?.update('编译资源与视图');
bundleMarkdown(checkout, stage, out);
const run = (args, cwd = src) => execFileSync(process.execPath, args, {cwd, stdio:'inherit'});
if (candidate) {
  candidate.update('独立重建锁定版本');
  execFileSync(process.execPath,['scripts/build.mjs','--build'],{cwd:root,stdio:'inherit',
    env:{...process.env,CHIRPY_BROWSER:'1',CHIRPY_CONTROL:path.basename(candidate.folder)}});
  candidate.update('编译候选版本');
}
const bootstrap = '/node_modules/bootstrap/dist/css/bootstrap.min.css';
put(src + bootstrap, read(root + bootstrap));
adaptReader(src, read, put);
// Only suppress bullets on actual tasks. Loose list items wrap their first line in <p>.
const base = src + '/_sass/base/_base.scss';
let styles = once(read(base), '  ul.task-list {', '  :is(ul, ol).task-list {');
styles = once(styles, /\n    li \{\s+list-style-type: none;/, '\n    > li.task-list-item {\n      list-style-type: none;');
styles = once(styles, /\/\* checkbox icon \*\/\s+> i \{/, '> i, > p:first-child > i {');
put(base, styles);
run(['purgecss.js']);
run([root + '/node_modules/rollup/dist/bin/rollup', '-c', '--bundleConfigAsCjs', '--environment', 'BUILD:production', '--silent']);
const scss = compile(src, out, {version:emlogVersion, assets:next.assets});
const css = sass.compileString(scss, {loadPaths:[src + '/_sass'], style:'compressed', quietDeps:true}).css;
if (!css.includes('#sidebar') || !css.includes('.col-md-5')) throw Error('Missing Chirpy/Bootstrap CSS');
put(out + '/assets/css/jekyll-theme-chirpy.css', css + '\n' + read('scripts/responsive.css'));
for (const file of ['commons','home','categories','page','post','misc','theme']) {
  const js = '/assets/js/dist/' + file + '.min.js';
  put(out + js, read(src + js));
}
// The upstream manifest contains Liquid and an index.html start URL.
fs.cpSync(src + '/assets/img', out + '/assets/img', {recursive:true,
  filter:file=>path.basename(file)!=='site.webmanifest'});
const lib = out + '/assets/lib';
put(lib + '/qr.js', read('node_modules/qrcode-generator/dist/qrcode.mjs'));
put(lib + '/qr.LICENSE', read('scripts/qr.LICENSE'));
for (const name of ['fontawesome-free','dayjs','clipboard','glightbox','tocbot','loading-attribute-polyfill','mermaid','LICENSE']) {
  fs.cpSync(stage + '/lib/' + name, lib + '/' + name, {recursive:true});
}
// Keep the same font faces, omit legacy duplicates from the installer.
fs.cpSync(stage + '/lib/fonts', lib + '/fonts', {recursive:true, filter:file => !/\.(woff|ttf)$/.test(file)});
const fonts = lib + '/fonts/main.css';
put(fonts, read(fonts).replaceAll(/,url\("[^"]+\.(?:woff|ttf)"\) format\("[^"]+"\)/g, ''));
if (/\.(woff|ttf)"/.test(read(fonts))) throw Error('Review upstream font fallbacks');
for (const name of ['tex-chtml.js', 'input/tex/extensions','sre','LICENSE']) {
  fs.cpSync(stage + '/lib/mathjax/' + name, lib + '/mathjax/' + name, {recursive:true});
}
const font = 'node_modules/@mathjax/mathjax-newcm-font';
if (!read(lib + '/mathjax/tex-chtml.js').includes(json(font + '/package.json').version)) throw Error('Check MathJax font version');
fs.cpSync(font + '/chtml', lib + '/mathjax/mathjax-newcm-font/chtml', {recursive:true});
bundlePrism(src, out);
put(out + '/LICENSE', read(src + '/LICENSE'));
put(out + '/LICENSE.emlog', read('LICENSE'));
put(lib + '/bootstrap.LICENSE', read('node_modules/bootstrap/LICENSE'));
put(lib + '/popper.LICENSE', read('node_modules/@popperjs/core/LICENSE.md'));
put(lib + '/sources.md', read(stage + '/lib/README.md'));
put(out + '/upstream.json', JSON.stringify(next,null,2));
await lightFonts(out,read,put);
prepareAssets(out,read,put);
await delivery(out,next.assets,read,put);
splitIcons(out,read,put);
const hosted=await hosting(out,emlogVersion,read,put);
// Preload only the two regular faces, using the same URLs as the locked CSS.
const fontPreloads = ['Source Sans Pro','Lato'].map(family=>{
  const faces=read(fonts).match(/@font-face\{[^}]*\}/g).filter(rule=>
    rule.includes('font-weight:400;') && rule.replaceAll('"','').includes('font-family:'+family+';'));
  const file=faces[0]?.match(/url\("([\w/-]+\.woff2)"\)/)?.[1];
  if (faces.length!==1 || !file || !fs.existsSync(lib+'/fonts/'+file)) throw Error('Review local font '+family);
  return '<link rel="preload" as="font" type="font/woff2" crossorigin href="<?= ch_e(TEMPLATE_URL) ?>assets/lib/fonts/'+file+'">';
}).join('\n  ');
// Only compiled static URLs receive a cache key. Leave author and plugin HTML alone.
const keys=new Map();
for (const name of fs.readdirSync(out+'/views').filter(f=>f.endsWith('.php'))) {
  const file=out+'/views/'+name;
  let html=read(file);
  if (name!=='missing.php') {
    const style='<link rel="stylesheet" href="<?= ch_e(TEMPLATE_URL) ?>assets/css/jekyll-theme-chirpy.css">';
    html=once(html,style,fontPreloads+'\n  '+style);
    html=hostView(deliveryView(html,fontPreloads));
  }
  put(file,html.replace(/<\?= ch_e\(TEMPLATE_URL\) \?>(assets\/[\w./-]+\.(?:js|css))(?=")/g,(url,asset)=>{
    if (!keys.has(asset)) keys.set(asset,createHash('sha256').update(fs.readFileSync(out+'/'+asset)).digest('hex').slice(0,12));
    return url+'?v='+keys.get(asset);
  }));
}
// Only immutable same-site entries actually referenced by the generated views.
// Keep workers outside the static mirror, including the small retirement script.
const allow = {};
for (const asset of ['css/jekyll-theme-chirpy.css','js/emlog.js','js/pwa.js','js/body.js',
  'js/dist/home.min.js','js/dist/post.min.js','js/dist/page.min.js']) {
  const key = 'assets/'+asset;
  const digest = createHash('sha256').update(fs.readFileSync(out+'/'+key)).digest('hex');
  if (keys.get(key)!==digest.slice(0,12)) throw Error('Review PWA versioned asset '+key);
  allow[asset]=digest;
}
const worker=read('scripts/worker.js').replaceAll('\r\n','\n');
const retire=once(worker,/if \(current\) \{\n  const files = __ASSETS__;[\s\S]*$/, '');
put(out+'/views/retire.js',once(retire,'__REVISION__',"''"));
const active=once(once(worker,'__ASSETS__',JSON.stringify(allow)), '__OFFLINE__',
  JSON.stringify(read('scripts/offline.html').replaceAll('\r\n','\n')));
// The worker embeds the offline page and the digests of all seven cacheable
// files. Changes to unrelated assets or release metadata need no cache reset.
const revision=createHash('sha256').update(active).digest('hex').slice(0,24);
put(out+'/views/worker.js',once(active,'__REVISION__',JSON.stringify(revision)));
const files = fs.readdirSync(out, {recursive:true}).filter(f => fs.statSync(path.join(out,f)).isFile()).sort();
const integrity={};
for (const file of files) {
  const name=file.replaceAll('\\','/');
  if (!optionalSpeech.test(name)) integrity[name]=createHash('sha256').update(fs.readFileSync(path.join(out,file))).digest('hex');
}
put(out+'/views/integrity.json',JSON.stringify(integrity));
files.push('views/integrity.json');
candidate?.update('PHP 与同步回归');
run(['tests/upstream.mjs'],root);
for (const file of files.filter(f=>f.endsWith('.php'))) execFileSync('php',['-l',path.join(out,file)]);
run(['tests/smoke.mjs', out], root);
candidate?.update('浏览器交互、截图与性能');
if (candidate) process.env.CHIRPY_RESULTS=path.resolve(candidate.folder);
if (mode !== '--build' || process.env.CHIRPY_BROWSER === '1') run(['tests/browser.mjs', out], root);
const zip = {};
for (const f of files) zip['chirpy-emlog/' + f.replaceAll('\\','/')] = fs.readFileSync(path.join(out,f));
const data = installer(zip);
if(data.length>5*1024*1024) throw Error('Theme ZIP exceeds 5 MiB. Review packaged assets.');
if (control) {
  put(process.env.CHIRPY_RESULTS+'/chirpy-emlog.zip',data);
  process.exit(0);
}
if (candidate) {
  candidate.update('对照组件和性能');
  candidate.update('对照完成',{comparison:compareBuilds(candidate.folder,data.length)});
  candidate.pass(next,data);
  console.log('Verified candidate: '+candidate.folder+'/chirpy-emlog.zip');
  process.exit(0);
}
put(stage + '/chirpy-emlog.zip', data);
const lite = installer(zip,true);
if (lite.length>4.5*1024*1024) throw Error('Lightweight ZIP exceeds 4.5 MiB.');
put(stage + '/chirpy-emlog-lite.zip', lite);
put(stage+'/'+hosted.base+'.zip',hosted.pack());
put(stage+'/'+hosted.base+'.json',JSON.stringify(hosted.manifest,null,2));
fs.mkdirSync('dist', {recursive:true});
for (const file of ['chirpy-emlog','chirpy-emlog.zip','chirpy-emlog-lite.zip']) {
  const target = 'dist/' + file;
  if (fs.existsSync(target)) {
    try {
      fs.renameSync(target, stage + '/previous-' + file);
    } catch (error) {
      // Windows may hold the directory open while allowing files to be replaced.
      // Only update a pristine previous build, with no obsolete or unknown files.
      if (file !== 'chirpy-emlog' || process.platform !== 'win32' || error.code !== 'EPERM' ||
          fs.lstatSync(target).isSymbolicLink() || !fs.existsSync('dist/chirpy-emlog.zip')) throw error;
      const previous = unzipSync(fs.readFileSync('dist/chirpy-emlog.zip'));
      for (const name of fs.readdirSync(target,{recursive:true})) {
        const local = path.join(target,name);
        const entry = fs.lstatSync(local);
        if (entry.isDirectory()) continue;
        const old = previous['chirpy-emlog/'+name.replaceAll('\\','/')];
        if (!entry.isFile() || !files.includes(name) || !old || !fs.readFileSync(local).equals(old)) throw error;
      }
      for (const name of files) {
        const dest = path.join(target,name);
        const bytes = fs.readFileSync(path.join(out,name));
        if (!fs.existsSync(dest) || !fs.readFileSync(dest).equals(bytes)) put(dest,bytes);
      }
      console.log('Updated verified build files inside the open Windows directory.');
      continue;
    }
  }
  fs.renameSync(stage + '/' + file, target);
}
for(const ext of ['.zip','.json']) fs.renameSync(stage+'/'+hosted.base+ext,'dist/'+hosted.base+ext);
if (mode !== '--build') put('upstream.lock.json', JSON.stringify(next,null,2)+'\n');
console.log('dist/chirpy-emlog.zip (' + (data.length / 1048576).toFixed(2) + ' MiB)');
