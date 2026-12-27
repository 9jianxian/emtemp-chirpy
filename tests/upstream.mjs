import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {classify,startCandidate,verified} from '../scripts/upstream.mjs';
import {compareBuilds} from '../scripts/comparison.mjs';
import {PNG} from 'pngjs';

const base=JSON.parse(fs.readFileSync('upstream.lock.json','utf8'));
const files=['_includes/nav.html','_sass/a.scss','_javascript/x.js','assets/lib','rollup.config.js','_posts/b.md','other'];
const changes=classify(files);
assert.deepEqual(changes.map(f=>f.area),['模板、语言与配置','样式','交互','静态资源','构建入口与依赖','上游样本','其他']);
fs.mkdirSync('.work',{recursive:true});
const scratch=fs.mkdtempSync('.work/test-candidate-');
try {
  const good=startCandidate(scratch,base,base.commit,'key');
  good.update('检查',{changes});
  good.pass(base,Buffer.from('test'));
  assert(verified(scratch,base.commit,'key'));
  for (const name of ['stable','']) {
    const dir=path.join(good.folder,name);
    fs.mkdirSync(path.join(dir,'screenshots'),{recursive:true});
    fs.writeFileSync(path.join(dir,'performance.json'),JSON.stringify({pages:{home:{requests:1,bytes:12,loadedMs:15,nodes:8}}}));
    if(name) fs.writeFileSync(path.join(dir,'chirpy-emlog.zip'),'test');
    for (const kind of ['reference','emlog']) {
      const img=new PNG({width:2,height:1});
      img.data.fill(255);
      if (!name && kind==='emlog') img.data[0]=0;
      fs.writeFileSync(path.join(dir,'screenshots','home-'+kind+'.png'),PNG.sync.write(img));
    }
  }
  assert.deepEqual(compareBuilds(good.folder,10),{total:1,changed:1,stableBytes:4,candidateBytes:10});
  const table=JSON.parse(fs.readFileSync(path.join(good.folder,'comparison.json')));
  assert.deepEqual(table.rows,[{name:'home',ref:0,theme:1,before:0,after:1,check:'仅移植图变化'}]);
  assert(!verified(scratch,base.commit,'other'));
  assert(!verified(scratch,'new','key'));
  const bad=startCandidate(scratch,base,'a'.repeat(40),'key');
  bad.update('编译',{changes});bad.fail();
  assert(!fs.existsSync(bad.folder+'/chirpy-emlog.zip'));
  assert.equal(JSON.parse(fs.readFileSync(bad.folder+'/report.json')).status,'failed');
  assert(verified(scratch,base.commit,'key'));
  fs.appendFileSync(good.folder+'/chirpy-emlog.zip','invalid');
  assert(!verified(scratch,base.commit,'key'));
} finally {fs.rmSync(scratch,{recursive:true,force:true});}

const run=arg=>spawnSync(process.execPath,['scripts/build.mjs','--candidate-if-changed',arg],{encoding:'utf8'});
assert.notEqual(run('../unsafe').status,0);
const same=run(base.commit);
assert.equal(same.status,0,same.stderr);
assert.match(same.stdout,/No pending candidate/);
assert.deepEqual(JSON.parse(fs.readFileSync('upstream.lock.json')),base);
console.log('Upstream scope, verification cache, unchanged lock and failed candidate isolation passed.');
