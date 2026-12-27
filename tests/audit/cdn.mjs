// Optional, read-only public network check. Never run during installation or offline tests.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

const root='dist/chirpy-emlog/';
const {assets}=JSON.parse(fs.readFileSync(root+'upstream.json'));
assert.match(assets,/^[a-f0-9]{40}$/);
const template=process.argv[2] || 'https://cdn.jsdelivr.net/gh/cotes2020/chirpy-static-assets@{commit}/';
const base=template.replace('{commit}',assets).replace(/\/?$/,'/');
assert(/^https:\/\/(?:[a-z0-9-]+\.)+[a-z0-9-]+(?::\d{1,5})?(?:\/[\w.@-]+)*\/$/i.test(base) &&
  !base.includes('..') && !/\/\.(\/|$)/.test(base) && base.length<=257,'Expected an HTTPS library directory');
console.log('Library directory',base);
const files=new Set();
const read=f=>fs.readFileSync(root+'assets/'+f,'utf8');
for(const css of ['lib/fonts/cdn.css','lib/fontawesome-free/css/cdn.min.css']) {
  const urls=read(css).match(/https:\/\/cdn\.jsdelivr\.net\/gh\/cotes2020\/chirpy-static-assets@[0-9a-f]{40}\/[\w./-]+\.woff2/g);
  for(const url of urls) files.add(url.split(assets+'/')[1]);
}
for(const [,name] of read('js/dist/theme-cdn.min.js').matchAll(/\["([\w./-]+\.js)","sha384-/g)) files.add(name);
assert.equal(files.size,18,'Review upstream assets');
const sha=b=>createHash('sha256').update(b).digest('hex').toUpperCase();
const rows=[];
for(const file of files) {
  assert(file && !file.includes('..'));
  const digest=sha(fs.readFileSync(root+'assets/lib/'+file));
  const result=execFileSync('curl',['-fsS','--max-time','18','--retry','1','-w','\n%{http_code} %{time_total}',
    base+file],{maxBuffer:12*1024*1024});
  const end=result.lastIndexOf(10);
  const http=result.subarray(end+1).toString();
  const matched=sha(result.subarray(0,end))===digest;
  rows.push({file,http,sha:digest,matched});
  console.log(file,http,matched);
}
const version=JSON.parse(fs.readFileSync('package.json')).version;
fs.writeFileSync('.work/'+(process.argv[2]?'custom-cdn':'cdn-'+version)+'.json',JSON.stringify(rows,null,2)+'\n');
assert(rows.every(r=>r.matched && r.http.startsWith('200 ')));
