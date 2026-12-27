import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {classify,startCandidate,verified} from '../scripts/upstream.mjs';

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
