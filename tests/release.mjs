import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parse} from 'yaml';
import {previousAudit} from './audit/baselines.mjs';
import {publishTag} from '../scripts/publish-tag.mjs';
import './upstream-review.mjs';

const workflow=name=>parse(fs.readFileSync('.github/workflows/'+name+'.yml','utf8'));
const {permissions,on,jobs}=workflow('build');
assert.deepEqual(permissions,{contents:'read'});
assert.deepEqual(on.push.branches,['main']);
assert.deepEqual(on.push.tags,['v*']);
assert.deepEqual(jobs.publish.needs,['package','installer']);
assert.deepEqual(jobs.publish.permissions,{contents:'write'});
assert.match(jobs.publish.if,/github.ref_type == 'tag'/);
assert.match(jobs.publish.if,/9jianxian\/emtemp-chirpy/);
assert(jobs.publish.steps.every(step=>!step.uses || step.uses.startsWith('actions/download-artifact@')));
const commands=job=>job.steps.map(step=>step.run||'').join('\n');
assert.match(commands(jobs.package),/refs\/remotes\/origin\/main/);
assert.match(commands(jobs.publish),/heads\/main.*GITHUB_SHA/);
assert.match(commands(jobs.publish),/tags\/\$tag.*GITHUB_SHA/);
assert.match(commands(jobs.installer),/for name in chirpy-emlog chirpy-emlog-lite/);
assert.deepEqual(jobs.installer.strategy.matrix.php,['7.4','8.2','8.3']);
assert.match(commands(jobs.publish),/sha256sum --strict -c SHA256SUMS.txt/);
assert.match(commands(jobs.publish),/gh release create "\$tag" --verify-tag/);
assert.doesNotMatch(commands(jobs.publish),/--clobber|gh release delete|npm run build/);
assert.deepEqual(workflow('upstream').permissions,{contents:'read'});
assert.equal(previousAudit('1.19.2',['1.19.0-first.tsv','1.18.0.tsv','1.19.0.tsv','1.19.2.tsv','1.20.0.tsv']),'1.19.0');
assert.equal(previousAudit('1.20.0',['1.9.0.tsv','1.19.2.tsv']),'1.19.2');
assert.throws(()=>previousAudit('1.19.2',[]));
// Exercise the real release guard with a simulated local/remote pair. No
// network, tags, or branch changes are permitted during this test.
const head='a'.repeat(40),other='b'.repeat(40),tag='v1.2.3';
function simulate(before={},during={}) {
  const url='https://github.com/9jianxian/emtemp-chirpy.git';
  const state={branch:'main',remote:head,local:head,url,pushUrl:url,...before};
  let verified=false;
  const git=(...args)=>{
    switch (args.join(' ')) {
      case 'branch --show-current': return state.branch;
      case 'status --porcelain': return state.dirty?'M README.md':'';
      case 'rev-parse HEAD': return state.local;
      case 'remote get-url origin': return state.url;
      case 'remote get-url --push --all origin': return state.pushUrl;
      case 'tag --list '+tag: return state.localTag?tag:'';
      case 'ls-remote --refs origin refs/heads/main refs/tags/'+tag:
        return state.remote+'\trefs/heads/main'+(state.tag?'\n'+head+'\trefs/tags/'+tag:'');
      case 'push --no-follow-tags origin '+head+':refs/tags/'+tag:
        assert(verified);
        pushes++;
        return;
      default: assert.fail('Unexpected git command: '+args.join(' '));
    }
  };
  publishTag(tag,git,()=>{
    if (state.failed) throw Error('Failed verification');
    Object.assign(state,during);
    verified=true;
  });
}
let pushes=0;
for (const bad of [{branch:'archive'},{branch:''},{dirty:true},{localTag:true},{tag:true},
  {remote:other},{remote:''},{url:'wrong'},{pushUrl:'wrong'}]) {
  assert.throws(()=>simulate(bad));
  assert.throws(()=>simulate({},bad));
}
assert.throws(()=>simulate({failed:true}),/Failed verification/);
assert.throws(()=>simulate({},{local:other}),/Local HEAD changed/);
assert.equal(pushes,0);
simulate();
assert.equal(pushes,1);
console.log('Main-only releases, tag guards, workflow and baseline checks passed.');
