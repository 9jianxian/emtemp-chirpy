import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parse} from 'yaml';
import {inspect,notify,filesForReview,candidateLock} from '../scripts/upstream-review.mjs';

const read=file=>fs.readFileSync(file,'utf8');
const workflow=parse(read('.github/workflows/upstream.yml'));
const {discover,preview,notify:writer}=workflow.jobs;
assert.deepEqual(workflow.permissions,{contents:'read'});
assert.deepEqual(writer.permissions,{contents:'write',issues:'write','pull-requests':'write'});
assert.deepEqual(writer.needs,['discover','preview']);
assert.match(writer.if,/always\(\).*needs.discover.result == 'success'/);
assert.equal(workflow.concurrency['cancel-in-progress'],false);
assert.deepEqual(discover.permissions,{contents:'read',issues:'read'});
assert(!preview.permissions);
for (const job of [discover,preview,writer]) assert.equal(job.steps[0].with['persist-credentials'],false);
assert.equal(writer.steps[0].with.ref,preview.steps[0].with.ref);
assert.equal(writer.steps[0].with.ref,'${{ needs.discover.outputs.base }}');
assert.deepEqual(writer.steps.filter(s=>s.run).map(s=>s.run),['node scripts/upstream-review.mjs notify']);
assert(writer.steps.every(s=>!s.uses || /^actions\/(?:checkout|setup-node)@v6$/.test(s.uses)));
assert(!JSON.stringify(preview).includes('github.token'));
assert.match(JSON.stringify(preview),/npm run candidate/);
assert.doesNotMatch(read('scripts/upstream-review.mjs'),/\/reviews|\/merge\b|force:\s*true/);

const locked=JSON.parse(read('upstream.lock.json')),homepage=read('README.md');
const repo='9jianxian/emtemp-chirpy',dev='feat/chirpy-upstream-sync';
const base='a'.repeat(40),one='1'.repeat(40),two='2'.repeat(40),three='3'.repeat(40);
const context={base,locked,homepage,run:'1234',passed:true};
const changes={commit:one,tag:''};
const stable={commit:two,tag:'v8.0.0'};
const missing=()=>{throw Object.assign(Error('Not found'),{status:404});};

function fixture() {
  const state={master:locked.commit,release:{tag_name:'v7.6.0'},tagCommit:locked.commit,
    rows:[],refs:new Map(),commits:new Map(),writes:[],trees:[],status:'ahead'};
  const api=async (path,method='GET',data)=>{
    if (path.startsWith('/repos/cotes2020/')) {
      assert.equal(method,'GET');
      if (path.endsWith('/commits/master')) return {sha:state.master};
      if (path.endsWith('/releases/latest')) return state.release??missing();
      if (path.endsWith('/commits/'+state.release?.tag_name)) return {sha:state.tagCommit};
      if (path.includes('/compare/')) return {status:path.endsWith('...'+locked.commit)?'behind':state.status};
      if (path.includes('/contents/package.json?ref=')) return {content:Buffer.from(JSON.stringify({version:state.version??'8.0.0'})).toString('base64')};
      if (path.includes('/git/trees/')) return {truncated:false,tree:[{path:'assets/lib',type:'commit',mode:'160000',sha:three}]};
      assert.fail(path);
    }
    assert(path.startsWith('/repos/'+repo+'/'));
    const route=path.slice(('/repos/'+repo).length);
    if (method==='GET') {
      if (route==='/commits/'+dev) return {sha:state.base??base};
      if (route.startsWith('/issues?')) return state.rows;
      if (route.startsWith('/git/commits/')) return {tree:{sha:three}};
      if (route.startsWith('/commits/')) return state.commits.get(route.split('/').at(-1))??missing();
      if (route.startsWith('/git/ref/heads/')) return {object:{sha:state.refs.get(route.slice('/git/ref/heads/'.length))??missing()}};
      if (route.startsWith('/pulls/')) {
        const item=state.rows.find(x=>x.number===Number(route.split('/').at(-1)));
        return {...item,head:{ref:item.head,repo:{full_name:repo},sha:state.refs.get(item.head)},base:{ref:item.base}};
      }
      assert.fail(path);
    }
    state.writes.push({method,route,data});
    if (route==='/git/trees') {
      assert.deepEqual(data.tree.map(f=>f.path),['upstream.lock.json','README.md']);
      state.trees.push(data.tree);
      return {sha:'b'.repeat(40)};
    }
    if (route==='/git/commits') {
      assert.equal(data.parents[0],state.base??base);
      const sha=String(10+state.commits.size).repeat(20);
      state.commits.set(sha,{commit:{message:data.message,tree:{sha:data.tree}},author:{login:'github-actions[bot]'},parents:data.parents.map(sha=>({sha}))});
      return {sha};
    }
    if (route==='/git/refs' || route.startsWith('/git/refs/heads/automation/')) {
      const branch=method==='POST'?data.ref.slice('refs/heads/'.length):route.slice('/git/refs/heads/'.length);
      assert.match(branch,/^automation\/chirpy-[0-9a-f]{40}$/);
      if (method==='PATCH') {
        assert.equal(data.force,false);
        assert.equal(state.commits.get(data.sha).parents[1].sha,state.refs.get(branch));
      } else assert(!state.refs.has(branch));
      state.refs.set(branch,data.sha);
      return {};
    }
    if (route==='/issues' || route==='/pulls') {
      if (route==='/pulls') {
        assert.equal(data.draft,true);
        assert.equal(data.base,dev);
        if (state.block) throw Error('PR creation disabled');
      }
      const row={number:state.rows.length+1,state:'open',user:{login:'github-actions[bot]'},...data};
      if (route==='/pulls') row.pull_request={};
      state.rows.unshift(row);
      return row;
    }
    assert.match(route,/^\/(?:issues|pulls)\/\d+$/);
    assert.equal(method,'PATCH');
    const row=state.rows.find(x=>x.number===Number(route.split('/').at(-1)));
    return Object.assign(row,data);
  };
  return {state,api,run:(plan,options)=>notify(api,{...context,plan,...options})};
}
{
  const {api,state}=fixture();
  assert.equal(await inspect(api,locked),null);
  // The current v7.6.0 release predates the locked master snapshot.
  state.tagCommit=three;
  state.status='behind';
  assert.equal(await inspect(api,locked),null);
  state.status='ahead';
  state.tagCommit=locked.commit;
  state.master=one;
  assert.deepEqual(await inspect(api,locked),changes);
  state.master=three;
  state.release={tag_name:stable.tag};
  state.tagCommit=two;
  assert.deepEqual(await inspect(api,locked),stable);
  state.release.prerelease=true;
  assert.equal((await inspect(api,locked)).commit,three);
  state.release=null;
  assert.equal((await inspect(api,locked)).commit,three);
  state.status='diverged';
  await assert.rejects(inspect(api,locked));
  state.release={tag_name:'v8.0.0\ninvalid'};
  await assert.rejects(inspect(api,locked));
  state.master='unsafe\ninput';
  await assert.rejects(inspect(api,locked));
  state.version='8.0.0\nunsafe';
  await assert.rejects(candidateLock(api,changes));
  assert.throws(()=>filesForReview(locked,locked,'missing marker'));
}
{
  const {state,run}=fixture();
  assert.equal(await run(null),'current');
  assert.equal(await run(changes,{base:two}),'stale');
  await assert.rejects(run({...changes,tag:'not a release'}));
  assert.equal(state.writes.length,0);
  assert.equal(await run(changes,{passed:false}),'failed');
  assert.equal(await run(changes,{passed:false,run:'456'}),'failed');
  assert.equal(state.writes.length,1);
  assert.match(state.rows[0].title,/普通提交.*预演失败/);
  assert.equal(await run(changes),'created');
  assert.equal(state.rows.length,2);
  const count=state.writes.length;
  assert.equal(await run(changes,{run:'9876'}),'unchanged');
  assert.equal(state.writes.length,count);
  assert.equal(await run({...changes,commit:two}),'updated');
  assert.equal(state.rows.length,2);
  assert.equal(await run(stable),'updated');
  assert.equal(state.rows.length,3);
  assert.match(state.rows[0].title,/正式版 v8\.0\.0/);
  const [lock,readme]=state.trees.at(-1);
  assert.deepEqual(JSON.parse(lock.content),{version:'8.0.0',commit:two,assets:three});
  assert(readme.content.includes('/commit/'+two));
  const pr=state.rows.find(row=>row.pull_request);
  pr.draft=false;
  const heads=state.commits.size;
  assert.equal(await run({...changes,commit:three}),'manual');
  assert.equal(state.commits.size,heads);
  pr.draft=true;
  state.refs.set(pr.head,one);
  assert.equal(await run({...changes,commit:three}),'manual');
  pr.state='closed';
  assert.equal(await run(stable),'closed');
  assert.equal(await run(null,{locked:{...locked,commit:two}}),'current');
  assert(state.rows.every(item=>item.state==='closed'));
}
{
  const {state,run}=fixture();
  state.block=true;
  await assert.rejects(run(changes),/disabled/);
  assert.equal(state.rows.length,1);
  state.block=false;
  assert.equal(await run(changes),'created');
  assert.equal(state.commits.size,1);
  state.rows[1].state='closed';
  assert.equal(await run(changes),'dismissed');
  state.rows[1].user.login='another-user';
  assert.equal(await run(changes),'unchanged');
  assert.equal(state.rows.length,3);
}
{
  const {state,run}=fixture();
  assert.equal(await run(changes),'created');
  state.base=three;
  assert.equal(await run(changes),'stale');
  assert.equal(await run(changes,{base:three}),'updated');
  assert.equal(state.rows.length,2);
  const heads=state.commits.size;
  assert.equal(await run(stable,{base:three,passed:false}),'failed');
  assert.equal(state.commits.size,heads);
  assert.equal(state.rows.filter(row=>row.pull_request).length,1);
  assert.equal(await run(stable,{base:three}),'updated');
  assert.equal(state.refs.size,1);
}
{
  const {state,api,run}=fixture();
  state.release={tag_name:stable.tag};
  state.tagCommit=two;
  state.master=two;
  await run(stable,{passed:false});
  state.rows[0].state='closed';
  assert.equal(await inspect(api,locked),null);
  state.master=three;
  assert.deepEqual(await inspect(api,locked),{commit:three,tag:''});
  state.rows[0].state='open';
  assert.deepEqual(await inspect(api,locked),stable);
}
console.log('Upstream release priority, notification deduplication, draft ownership, retries and permissions passed.');
