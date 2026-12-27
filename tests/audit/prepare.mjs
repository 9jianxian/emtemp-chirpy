// Build the real upstream site. No EMLOG views, styles, JavaScript or LiquidJS.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {parse, stringify} from 'yaml';
import assert from 'node:assert/strict';

const root = process.cwd();
const work = path.resolve('.work/audit');
const read = file => fs.readFileSync(file,'utf8');
const lock = JSON.parse(read('upstream.lock.json'));
assert.deepEqual(JSON.parse(read('dist/chirpy-emlog/upstream.json')), lock, 'Build the locked installer first');
fs.mkdirSync(work,{recursive:true});
const src = fs.mkdtempSync(work + '/jekyll-');
const run = (bin, args, options={}) => execFileSync(bin,args,{cwd:src,stdio:'inherit',windowsHide:true,...options});
const git = args => run('git',args,{stdio:'pipe',encoding:'utf8'}).trim();
const bundle = args => run('ruby',['-e',"load Gem.bin_path('bundler','bundle')",'--',...args],{
  env:{...process.env,JEKYLL_ENV:'production',BUNDLE_GEMFILE:src+'/Gemfile'}
});

// A cold build cache has FETCH_HEAD but no branches. Fetch the exact object.
function checkout(cache, id, dir) {
  assert.match(id,/^[a-f0-9]{40}$/);
  run('git',['init','-q',dir]);
  run('git',['-C',dir,'fetch','-q','--depth=1','--no-tags','--update-shallow',root+'/.work/'+cache,id]);
  run('git',['-C',dir,'-c','core.autocrlf=false','checkout','-q','--detach',id]);
  assert.equal(git(['-C',dir,'rev-parse','HEAD']), id);
}
checkout('upstream',lock.commit,'.');
assert.equal(git(['ls-tree','HEAD','assets/lib']).split(/\s+/)[2],lock.assets);
checkout('lib',lock.assets,'assets/lib');
const css = 'node_modules/bootstrap/dist/css/bootstrap.min.css';
fs.mkdirSync(path.dirname(src+'/'+css),{recursive:true});
fs.copyFileSync(css,src+'/'+css);
run(process.execPath,['purgecss.js']);
assert.ok(fs.existsSync(src+'/_sass/vendors/_bootstrap.scss'));
run(process.execPath,[root+'/node_modules/rollup/dist/bin/rollup','-c','--bundleConfigAsCjs','--environment','BUILD:production','--silent']);
const config = {
  lang:'zh-CN', title:'Chirpy', tagline:'记录技术与生活', paginate:3,
  assets:{self_host:{enabled:true}}, cdn:'', avatar:'/assets/img/favicons/web-app-manifest-192x192.png',
  social:{name:'Cotes Chung',links:['https://github.com/cotes2020/']}
};
fs.writeFileSync(src+'/_audit.yml',stringify(config));
fs.copyFileSync('tests/audit/2019-08-10-baseline.md',src+'/_posts/2019-08-10-baseline.md');
fs.copyFileSync('tests/audit/guide-jekyll.md',src+'/guide.md');
fs.copyFileSync('tests/audit/gallery-jekyll.md',src+'/gallery.md');
const posts = fs.readdirSync(src+'/_posts').filter(f=>f.endsWith('.md')).sort().map((file,i)=>{
  const raw = read(src+'/_posts/'+file);
  const [,front,body] = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  const data = parse(front);
  const date = Date.parse(data.date.replace(' ','T').replace(' +','+'))/1000;
  assert.ok(Number.isFinite(date),file);
  return {...data,id:i+1,slug:file.slice(11,-3),date,body,hash:createHash('sha256').update(body).digest('hex')};
});
assert.ok(posts.some(p=>p.slug==='text-and-typography'));
const rubyLock='tests/audit/Gemfile.lock';
fs.copyFileSync(rubyLock,src+'/Gemfile.lock');
if (process.argv.includes('--install')) {
  bundle(['config','set','--local','path',work+'/gems']);
  bundle(['install']);
} else if (fs.existsSync(work+'/gems')) {
  bundle(['config','set','--local','path',work+'/gems']);
}
bundle(['check']);
bundle(['exec','jekyll','build','--config','_config.yml,_audit.yml','--trace']);
for (const p of posts) assert.ok(fs.existsSync(src+'/_site/posts/'+p.slug+'/index.html'),p.slug);
assert.equal(git(['diff','--name-only','--','_includes','_layouts','_posts','_plugins','_javascript','_sass']), '');
assert.ok(fs.existsSync(src+'/_site/guide/index.html'));
const guides=['jekyll','emlog'].map(engine=>({
  slug:'guide-'+engine,hash:createHash('sha256').update(read('tests/audit/guide-'+engine+'.md')).digest('hex')
}));
assert.ok(fs.existsSync(src+'/_site/gallery/index.html'));
for (const slug of ['gallery-jekyll','gallery-emlog']) guides.push({slug,
  hash:createHash('sha256').update(read('tests/audit/'+slug+'.md')).digest('hex')});
const meta = {source:path.basename(src),lock,config,posts,guides};
fs.writeFileSync(work+'/site.json',JSON.stringify(meta,null,2));
console.log('Built independent Jekyll production site:',src+'/_site');
