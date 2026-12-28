import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {zipSync} from 'fflate';

// Exercise the actual Linux publish steps offline. The shell has no token and
// gh is a function accepting only the expected API reads and a simulated upload.
export function testArtifact(shell,steps) {
  const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
  const root=fs.mkdtempSync(path.resolve('.work/release-test-'));
  const names=['chirpy-emlog.zip','chirpy-emlog-lite.zip','chirpy-assets-1.2.3.zip','chirpy-assets-1.2.3.json'];
  const sums=names.map(name=>hash(name)+'  '+name+'\n').join('');
  const mock=[
    'gh() {',
    '  case "$*" in',
    '    "api repos/test/repo/actions/artifacts/21/zip") cat mock.zip ;;',
    '    "api repos/test/repo/git/ref/heads/main --jq .object.sha") echo "$MAIN" ;;',
    '    "api repos/test/repo/git/ref/tags/v1.2.3 --jq .object.sha") echo "$TAG" ;;',
    '    "release create v1.2.3 --verify-tag --latest "*) echo simulated-release ;;',
    '    *) exit 42 ;;',
    '  esac',
    '}'
  ].join('\n');
  try {
    for (const scenario of ['valid','digest','file','main','tag']) {
      const cwd=path.join(root,scenario);
      fs.mkdirSync(cwd);
      const files=Object.fromEntries(names.map(name=>['v1.2.3/'+name,Buffer.from(name)]));
      files['notes.md']=Buffer.from('notes');
      files['v1.2.3/SHA256SUMS.txt']=Buffer.from(sums);
      if (scenario==='file') files['v1.2.3/chirpy-emlog.zip']=Buffer.from('changed');
      const bytes=zipSync(files);
      fs.writeFileSync(path.join(cwd,'mock.zip'),bytes);
      const env={PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,GH_REPO:'test/repo',
        GITHUB_REPOSITORY:'test/repo',GITHUB_REF_NAME:'v1.2.3',GITHUB_SHA:'head',ARTIFACT_ID:'21',
        SHA256:scenario==='digest'?'0'.repeat(64):hash(bytes),MAIN:scenario==='main'?'moved':'head',
        TAG:scenario==='tag'?'other':'head'};
      const result=spawnSync(shell,['--noprofile','--norc','-ec',mock+'\n'+steps],{env,cwd,encoding:'utf8'});
      if (result.error) throw result.error;
      assert.equal(result.status===0,scenario==='valid',scenario+' '+result.status+' '+result.stdout+result.stderr);
      assert.equal(result.stdout.includes('simulated-release'),scenario==='valid',scenario);
      if (scenario==='digest') assert(!fs.existsSync(path.join(cwd,'release')));
    }
  } finally {
    fs.rmSync(root,{recursive:true,force:true});
  }
}
