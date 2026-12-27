import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

const repo='9jianxian/emtemp-chirpy', upstream='cotes2020/jekyll-theme-chirpy';
const target='main', bot='github-actions[bot]';
const sha=value=>{assert.match(value,/^[a-f0-9]{40}$/);return value;};
const version=/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;
const read=file=>fs.readFileSync(file,'utf8');
const json=file=>JSON.parse(read(file));
const prefix='/repos/'+repo, source='/repos/'+upstream;
const upstreamUrl='https://github.com/'+upstream;

async function github(path,method='GET',data) {
  assert(path.startsWith(prefix+'/') || (method==='GET' && path.startsWith(source+'/')) ||
    (method==='POST' && path==='/graphql'));
  const response=await fetch('https://api.github.com'+path,{
    method, redirect:'error',signal:AbortSignal.timeout(30000),
    headers:{Authorization:'Bearer '+process.env.GH_TOKEN,Accept:'application/vnd.github+json','Content-Type':'application/json'},
    body:data && JSON.stringify(data)
  });
  if (!response.ok) throw Object.assign(Error(method+' '+path+' returned '+response.status),{status:response.status});
  return response.json();
}
async function optional(request) {
  try {return await request();} catch (e) {if (e.status!==404) throw e;return null;}
}

// Only inspect public metadata. Releases have priority, even if master has moved on.
export async function inspect(api,locked) {
  const master=sha((await api(source+'/commits/master')).sha);
  const release=await optional(()=>api(source+'/releases/latest'));
  let commit=master, tag='';
  let tracked;
  const compare=async target=>(await api(source+'/compare/'+sha(locked.commit)+'...'+sha(target))).status;
  if (release && !release.draft && !release.prerelease) {
    assert.match(release.tag_name,/^v?\d+\.\d+\.\d+$/);
    const stable=sha((await api(source+'/commits/'+release.tag_name)).sha);
    if (stable!==locked.commit && await compare(stable)==='ahead') {
      // A declined release must not permanently hide subsequent commits.
      tracked=await history(api);
      if (!dismissed(tracked.issues,release.tag_name,stable)) {
        commit=stable;
        tag=release.tag_name;
      } else if (stable===master) return null;
    }
  }
  if (commit===locked.commit) return null;
  if (!tag) assert.equal(await compare(commit),'ahead','Upstream history changed. Review ancestry manually.');
  if (!tag && dismissed((tracked??await history(api)).issues,'commit',commit)) return null;
  return {commit,tag};
}

// Reconstruct the exact two allowed changes from trusted local files and GitHub
// metadata. Never unpack artifacts, execute upstream code or install dependencies here.
export async function candidateLock(api,plan) {
  const commit=sha(plan.commit);
  const pkg=await api(source+'/contents/package.json?ref='+commit);
  const {version:v}=JSON.parse(Buffer.from(pkg.content,'base64').toString('utf8'));
  assert.match(v,version);
  const tree=await api(source+'/git/trees/'+commit+'?recursive=1');
  assert.equal(tree.truncated,false);
  const lib=tree.tree.find(row=>row.path==='assets/lib' && row.mode==='160000' && row.type==='commit');
  return {version:v,commit,assets:sha(lib?.sha)};
}

export function filesForReview(previous,next,homepage) {
  const link=lock=>'[Chirpy '+lock.version+']('+upstreamUrl+'/commit/'+sha(lock.commit)+')';
  assert.match(next.version,version);
  const marker=/<!-- release -->[\s\S]*?<!-- \/release -->/g;
  const blocks=homepage.match(marker);
  assert.equal(blocks?.length,1);
  assert.equal(blocks[0].split(link(previous)).length,2);
  return [
    {path:'upstream.lock.json',content:JSON.stringify(next,null,2)+'\n'},
    {path:'README.md',content:homepage.replace(marker,()=>blocks[0].replace(link(previous),link(next)))}
  ].map(file=>({...file,mode:'100644',type:'blob'}));
}

const pattern=/^<!-- chirpy-watch (commit|v?\d+\.\d+\.\d+) ([a-f0-9]{40}) ([a-f0-9]{40}) (passed|failed) -->/;
const automation=/^automation\/chirpy-[a-f0-9]{40}$/;
const dismissed=(issues,kind,commit)=>issues.some(i=>i.kind===kind && i.commit===commit && i.state==='closed');
async function history(api) {
  const issues=[],pulls=[];
  for (let page=1;;page++) {
    const rows=await api(prefix+'/issues?state=all&creator=github-actions%5Bbot%5D&per_page=100&page='+page);
    for (const item of rows) {
      const marker=pattern.exec(item.body);
      if (item.user?.login!==bot || !marker) continue;
      const [,kind,commit,base,status]=marker;
      (item.pull_request?pulls:issues).push({...item,kind,commit,base,status});
    }
    if (rows.length<100) break;
  }
  return {issues,pulls};
}

function descriptionFor(plan,base,locked,passed,run) {
  const {tag,commit}=plan;
  const name=tag?'正式版 '+tag:'普通提交 '+commit.slice(0,10);
  const title='[Chirpy] '+name+' · '+(passed?'预演通过':'预演失败');
  const body=[
    '<!-- chirpy-watch '+(tag||'commit')+' '+commit+' '+base+' '+(passed?'passed':'failed')+' -->',
    tag?'[上游发布记录]('+upstreamUrl+'/releases/tag/'+tag+')':'上游 master 有新提交，尚未标记为正式版。',
    '当前锁定 [`'+locked.commit.slice(0,10)+'`]('+upstreamUrl+'/commit/'+locked.commit+') → [`'+commit+'`]('+upstreamUrl+'/commit/'+commit+')',
    '[查看差异]('+upstreamUrl+'/compare/'+locked.commit+'...'+commit+') · [预演日志与附件](https://github.com/'+repo+'/actions/runs/'+run+')',
    passed?'请核对 `upstream-review` 中的报告与截图。在本地复核并确认后再合并到 `'+target+'`。':
      '本次没有生成新草稿。请检查失败阶段和上游差异，修复后重新预演。之前的草稿不代表本次结果。',
    '本地复现：`npm run candidate -- '+commit+'`。合并不会发布版本，发版仍需人工确认。'
  ].join('\n\n');
  return {title,body};
}

// Reuse one draft while it is still exactly the bot's work. Never replace a
// ready PR, a maintainer's edit, or an unrelated ref, even with the same name.
async function draft(api,pulls,base,plan,files,description,issue) {
  const current=pulls.find(p=>p.state==='open');
  if (pulls.some(p=>p.commit===plan.commit && p.state==='closed')) return 'closed';
  let branch='automation/chirpy-'+plan.commit, previous;
  if (current) {
    const pr=await api(prefix+'/pulls/'+current.number);
    if (!pr.draft || pr.base.ref!==target || pr.head.repo?.full_name!==repo ||
        !automation.test(pr.head.ref) ||
        !pr.body.endsWith('<!-- chirpy-draft '+sha(pr.head.sha)+' -->')) return 'manual';
    if (current.commit===plan.commit && current.base===base && current.kind===(plan.tag||'commit')) return 'unchanged';
    branch=pr.head.ref;
    previous=pr.head.sha;
  }
  const parent=await api(prefix+'/git/commits/'+base);
  const tree=sha((await api(prefix+'/git/trees','POST',{base_tree:sha(parent.tree.sha),tree:files})).sha);
  const message='Review Chirpy '+plan.commit;
  let head;
  const ref='heads/'+branch;
  const found=await optional(()=>api(prefix+'/git/ref/'+ref));
  if (!previous && found) {
    // Resume after a PR API failure without overwriting an existing branch.
    head=sha(found.object.sha);
    const tip=await api(prefix+'/commits/'+head);
    assert(tip.author?.login===bot && tip.commit.message===message && tip.commit.tree.sha===tree &&
      tip.parents.length===1 && tip.parents[0].sha===base,'Unexpected automation branch');
  } else {
    if (previous) assert.equal(found?.object.sha,previous);
    head=sha((await api(prefix+'/git/commits','POST',{
      message,tree,parents:previous?[base,previous]:[base]
    })).sha);
    if (previous) await api(prefix+'/git/refs/'+ref,'PATCH',{sha:head,force:false});
    else await api(prefix+'/git/refs','POST',{ref:'refs/'+ref,sha:head});
  }
  const data={...description,body:description.body+'\n\n关联 #'+issue.number+'\n\n<!-- chirpy-draft '+head+' -->'};
  if (previous) await api(prefix+'/pulls/'+current.number,'PATCH',data);
  else await api(prefix+'/pulls','POST',{...data,base:target,head:branch,draft:true});
  return previous?'updated':'created';
}

export async function notify(api,{base,plan,locked,passed,run,homepage}) {
  sha(base);
  sha(locked.commit);
  assert.match(run,/^\d+$/);
  if (plan) {
    sha(plan.commit);
    assert.match(plan.tag,/^(?:v?\d+\.\d+\.\d+)?$/);
  }
  if ((await api(prefix+'/commits/'+target)).sha!==base) return 'stale';
  const {issues,pulls}=await history(api);
  for (const item of issues.filter(i=>i.state==='open' && i.commit!==plan?.commit)) {
    if (item.commit===locked.commit ||
      (await api(source+'/compare/'+item.commit+'...'+locked.commit)).status==='ahead') {
      await api(prefix+'/issues/'+item.number,'PATCH',{state:'closed',state_reason:'completed'});
      item.state='closed';
    }
  }
  if (!plan) return 'current';
  const kind=plan.tag||'commit';
  const same=item=>item.kind===kind && item.commit===plan.commit;
  if (dismissed(issues,kind,plan.commit)) return 'dismissed';
  const description=descriptionFor(plan,base,locked,passed,run);
  let issue=issues.find(i=>i.kind===kind && i.state==='open');
  if (!issue) issue=await api(prefix+'/issues','POST',description);
  else if (!same(issue) || issue.base!==base || issue.status!==(passed?'passed':'failed'))
    await api(prefix+'/issues/'+issue.number,'PATCH',description);
  if (!passed) return 'failed';
  const next=await candidateLock(api,plan);
  return draft(api,pulls,base,plan,filesForReview(locked,next,homepage),description,issue);
}

// A closed review is not necessarily merged. Never delete a fork, a manual
// revision, or a ref that moved between the event and the deletion.
export async function cleanup(api,event) {
  const pr=event.pull_request;
  if (event.action!=='closed' || event.repository?.full_name!==repo ||
      pr?.merged!==true || pr.user?.login!==bot || pr.base?.ref!==target ||
      pr.base.repo?.full_name!==repo || pr.head?.repo?.full_name!==repo ||
      !automation.test(pr.head.ref) || pattern.exec(pr.body)?.[4]!=='passed' ||
      !pr.body.endsWith('<!-- chirpy-draft '+sha(pr.head.sha)+' -->')) return 'manual';
  const branch=pr.head.ref;
  const ref=await optional(()=>api(prefix+'/git/ref/heads/'+branch));
  if (!ref) return 'absent';
  if (ref.object.sha!==pr.head.sha) return 'changed';
  const open=await api(prefix+'/pulls?state=open&head='+encodeURIComponent('9jianxian:'+branch));
  if (open.length) return 'in-use';
  // GitHub updateRefs checks beforeOid atomically, including for deletions.
  const result=await api('/graphql','POST',{
    query:'mutation($input:UpdateRefsInput!){updateRefs(input:$input){clientMutationId}}',
    variables:{input:{repositoryId:event.repository.node_id,refUpdates:[{
      name:'refs/heads/'+branch,beforeOid:pr.head.sha,afterOid:'0'.repeat(40)
    }]}}
  });
  assert(!result.errors && result.data?.updateRefs,'Branch cleanup failed. Check the current head and permissions.');
  return 'removed';
}

async function main() {
  const env=process.env;
  assert.equal(env.GITHUB_REPOSITORY,repo);
  assert.equal(env.GITHUB_REF,'refs/heads/'+target);
  if (process.argv[2]==='cleanup') {
    assert.equal(env.GITHUB_EVENT_NAME,'pull_request');
    console.log('Upstream branch:',await cleanup(github,json(env.GITHUB_EVENT_PATH)));
    return;
  }
  const base=sha(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim());
  assert.equal(base,env.GITHUB_SHA);
  const locked=json('upstream.lock.json');
  if (process.argv[2]==='inspect') {
    const plan=await inspect(github,locked);
    console.log('Locked',locked.commit,'candidate',plan??'none');
    fs.appendFileSync(env.GITHUB_OUTPUT,'base='+base+'\ncommit='+(plan?.commit||'')+'\ntag='+(plan?.tag||'')+'\n');
    return;
  }
  assert.equal(process.argv[2],'notify');
  assert.equal(base,env.BASE);
  const plan=env.REVISION?{commit:env.REVISION,tag:env.RELEASE_TAG}:null;
  assert(plan?['success','failure'].includes(env.RESULT):env.RESULT==='skipped');
  const result=await notify(github,{base,plan,locked,passed:env.RESULT==='success',run:env.GITHUB_RUN_ID,homepage:read('README.md')});
  console.log('Upstream review:',result);
  if (result==='manual') console.log('::notice::Existing pull request is under manual review. Left untouched.');
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) await main();
