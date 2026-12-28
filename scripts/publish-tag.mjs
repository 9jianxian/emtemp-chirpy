import assert from 'node:assert/strict';

// A normal push advances main. A release only names an already published
// commit. Recheck both sides after the long-running local verification.
export function publishTag(tag,git,verify) {
  assert.match(tag,/^v\d+\.\d+\.\d+$/);
  const remote=/^(?:https:\/\/github\.com\/|git@github\.com:)9jianxian\/emtemp-chirpy(?:\.git)?$/;
  const head=git('rev-parse','HEAD');
  const ref='refs/tags/'+tag;
  function check() {
    assert.equal(git('branch','--show-current'),'main','Release from main only');
    assert.equal(git('status','--porcelain'),'','Commit all changes first');
    assert.equal(git('rev-parse','HEAD'),head,'Local HEAD changed');
    assert.match(git('remote','get-url','origin'),remote);
    assert.match(git('remote','get-url','--push','--all','origin'),remote);
    const refs=new Map(git('ls-remote','--refs','origin','refs/heads/main',ref)
      .split('\n').map(row=>row.split('\t').reverse()));
    assert.equal(refs.get('refs/heads/main'),head,'Push and verify the same commit on origin/main first');
    assert(!refs.has(ref),'Tag already exists');
    assert.equal(git('tag','--list',tag),'','Local tag already exists');
  }
  check();
  verify(head);
  check();
  git('push','--no-follow-tags','origin',head+':'+ref);
}
