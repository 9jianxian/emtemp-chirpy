import assert from 'node:assert/strict';
import {appendFileSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const repo='9jianxian/emtemp-chirpy';
const validId=id=>Number.isSafeInteger(id)&&id>0;

async function read(route) {
  const headers={Accept:'application/vnd.github+json'};
  const token=process.env.GH_TOKEN||process.env.GITHUB_TOKEN;
  if (token) headers.Authorization='Bearer '+token;
  const response=await fetch('https://api.github.com/repos/'+repo+'/actions/'+route,{
    headers,redirect:'error',signal:AbortSignal.timeout(30000)
  });
  if (!response.ok) throw Error('GitHub Actions metadata: HTTP '+response.status+' (check API quota or Actions read access)');
  return response.json();
}

// Select the newest matching main push, even if it failed. Never fall back to
// an older success, a pull request build or a same-name artifact from another run.
export async function releaseSource(sha,tag,version,api=read) {
  assert.match(sha,/^[a-f0-9]{40}$/);
  assert.match(tag,/^v\d+\.\d+\.\d+$/);
  assert.equal(tag,'v'+version,'Tag does not match package.json');
  const {workflow_runs:[run]}=await api('workflows/build.yml/runs?event=push&branch=main&head_sha='+sha+'&per_page=1');
  assert(run && validId(run.id) && run.path==='.github/workflows/build.yml' &&
    run.event==='push' && run.head_branch==='main' && run.head_sha===sha &&
    run.repository.full_name===repo && run.head_repository.full_name===repo,
    'No matching main build for '+sha);
  assert(run.status==='completed' && run.conclusion==='success','Main build '+run.id+' has not passed');
  const base='runs/'+run.id+'/';
  const {jobs}=await api(base+'jobs?filter=latest');
  for (const name of ['package','installer (7.4)','installer (8.2)','installer (8.3)']) {
    const matches=jobs.filter(job=>job.name===name);
    assert(matches.length===1 && matches[0].conclusion==='success' && matches[0].head_sha===sha,
      'Missing or unsuccessful '+name+' in run '+run.id);
  }
  const {artifacts}=await api(base+'artifacts');
  const files=artifacts.filter(item=>item.name==='chirpy-emlog');
  assert.equal(files.length,1,'Expected one chirpy-emlog artifact in run '+run.id);
  const file=files[0],source=file.workflow_run;
  assert(validId(file.id) && file.expired===false && Date.parse(file.expires_at)>Date.now(),
    'Release artifact unavailable or expired. Re-run the main build.');
  assert(source.id===run.id && source.head_sha===sha && source.head_branch==='main' &&
    source.repository_id===run.repository.id && source.head_repository_id===run.repository.id,
    'Release artifact source mismatch');
  assert.match(file.digest,/^sha256:[0-9a-f]{64}$/);
  return {run:run.id,artifact:file.id,sha256:file.digest.slice(7)};
}

if (process.argv[1] && resolve(process.argv[1])===import.meta.filename) {
  const {version}=JSON.parse(readFileSync('package.json','utf8'));
  const {run,artifact,sha256}=await releaseSource(process.argv[2],process.argv[3],version);
  console.log('Verified main build https://github.com/'+repo+'/actions/runs/'+run+', artifact '+artifact+', SHA-256 '+sha256);
  if (process.env.GITHUB_OUTPUT)
    appendFileSync(process.env.GITHUB_OUTPUT,'artifact='+artifact+'\nsha256='+sha256+'\n');
}
