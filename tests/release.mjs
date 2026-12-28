import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parse} from 'yaml';
import {previousAudit} from './audit/baselines.mjs';
import {publishTag} from '../scripts/publish-tag.mjs';
import {releaseSource} from '../scripts/release-source.mjs';
import {testArtifact} from './release-artifact.mjs';
import './upstream-review.mjs';

const workflow=name=>parse(fs.readFileSync('.github/workflows/'+name+'.yml','utf8'));
const {permissions,on,jobs}=workflow('build');
assert.deepEqual(permissions,{contents:'read'});
assert.deepEqual(on,{push:{branches:['main']}});
assert.deepEqual(Object.keys(jobs),['package','installer']);
assert.equal(jobs.installer.needs,'package');
const release=workflow('release');
const {source,publish}=release.jobs;
assert.deepEqual(release.on,{push:{tags:['v*']}});
assert.deepEqual(release.permissions,{contents:'read',actions:'read'});
assert.equal(publish.needs,'source');
assert.deepEqual(publish.permissions,{contents:'write',actions:'read'});
assert.match(source.if,/github.ref_type == 'tag'/);
assert.match(source.if,/9jianxian\/emtemp-chirpy/);
assert(publish.steps.every(step=>!step.uses));
const commands=job=>job.steps.map(step=>step.run||'').join('\n');
assert.match(commands(source),/heads\/main.*GITHUB_SHA/);
assert.match(commands(source),/release-source\.mjs "\$GITHUB_SHA" "\$GITHUB_REF_NAME"/);
assert.match(commands(publish),/heads\/main.*GITHUB_SHA/);
assert.match(commands(publish),/tags\/\$tag.*GITHUB_SHA/);
assert.match(commands(jobs.installer),/for name in chirpy-emlog chirpy-emlog-lite/);
assert.deepEqual(jobs.installer.strategy.matrix.php,['7.4','8.2','8.3']);
assert.match(commands(jobs.installer),/sha256sum --strict -c SHA256SUMS.txt/);
assert.match(commands(publish),/artifacts\/\$ARTIFACT_ID\/zip[\s\S]*sha256sum --strict -c -[\s\S]*unzip/);
assert.match(commands(publish),/cmp - .*SHA256SUMS.txt[\s\S]*sha256sum --strict -c SHA256SUMS.txt/);
assert.match(commands(publish),/gh release create "\$tag" --verify-tag/);
assert.doesNotMatch(commands(source)+commands(publish),/--clobber|gh release delete|npm |scripts\/build|tests\/smoke/);
if (process.platform==='linux' || process.env.CHIRPY_TEST_BASH) {
  fs.mkdirSync('.work',{recursive:true});
  testArtifact(process.env.CHIRPY_TEST_BASH||'bash',commands(publish));
}
assert.deepEqual(workflow('upstream').permissions,{contents:'read'});
assert.equal(previousAudit('1.19.2',['1.19.0-first.tsv','1.18.0.tsv','1.19.0.tsv','1.19.2.tsv','1.20.0.tsv']),'1.19.0');
assert.equal(previousAudit('1.20.0',['1.9.0.tsv','1.19.2.tsv']),'1.19.2');
assert.throws(()=>previousAudit('1.19.2',[]));
// Exercise the real release guard with a simulated local/remote pair. No
// network, tags, or branch changes are permitted during this test.
const head='a'.repeat(40),other='b'.repeat(40),tag='v1.2.3';
const repository={id:17,full_name:'9jianxian/emtemp-chirpy'};
const run={id:42,path:'.github/workflows/build.yml',event:'push',head_sha:head,head_branch:'main',
  status:'completed',conclusion:'success',repository,head_repository:repository};
const artifact={id:21,name:'chirpy-emlog',expired:false,expires_at:'2099-01-01T00:00:00Z',
  digest:'sha256:'+'1'.repeat(64),workflow_run:{id:42,head_branch:'main',head_sha:head,repository_id:17,head_repository_id:17}};
const passed=['package',...jobs.installer.strategy.matrix.php.map(v=>'installer ('+v+')')]
  .map(name=>({name,head_sha:head,conclusion:'success'}));
function resolveBuild({runs=[run],checks=passed,artifacts=[{name:'screenshots'},artifact],version='1.2.3'}={}) {
  return releaseSource(head,tag,version,async route=>{
    switch(route) {
      case 'workflows/build.yml/runs?event=push&branch=main&head_sha='+head+'&per_page=1': return {workflow_runs:runs};
      case 'runs/42/jobs?filter=latest': return {jobs:checks};
      case 'runs/42/artifacts': return {artifacts};
      default: assert.fail('Unexpected Actions request: '+route);
    }
  });
}
assert.deepEqual(await resolveBuild(),{run:42,artifact:21,sha256:'1'.repeat(64)});
await assert.rejects(resolveBuild({version:'1.2.4'}),/Tag does not match/);
await assert.rejects(resolveBuild({runs:[]}),/matching main build/);
for (const bad of [{head_branch:'archive'},{head_sha:other},{event:'pull_request'},{path:'.github/workflows/upstream.yml'},
  {head_repository:{full_name:'other/fork'}},{status:'queued'},{conclusion:'failure'}])
  await assert.rejects(resolveBuild({runs:[{...run,...bad},run]}),/main build/i);
for (const checks of [passed.slice(1),passed.slice(0,-1),[...passed,{...passed[0]}],
  passed.map((job,i)=>i===1?{...job,conclusion:'skipped'}:job)])
  await assert.rejects(resolveBuild({checks}),/Missing or unsuccessful/);
for (const artifacts of [[],[artifact,artifact]]) await assert.rejects(resolveBuild({artifacts}),/Expected one/);
for (const bad of [{expired:true},{expires_at:'2000-01-01'},{id:'21'},{digest:'bad'},
  ...[{id:41},{head_sha:other},{head_branch:'archive'},{head_repository_id:99}]
    .map(change=>({workflow_run:{...artifact.workflow_run,...change}}))])
  await assert.rejects(resolveBuild({artifacts:[{...artifact,...bad}]}),assert.AssertionError);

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
  publishTag(tag,git,sha=>{
    assert.equal(sha,head);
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
