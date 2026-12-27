import assert from 'node:assert/strict';
import vm from 'node:vm';

// Subdirectory deployment and request routing in CI, without a database or
// network. The separate audit:pwa suite checks a real Chromium registration.
export function checkWorker(page) {
  const manifest=JSON.parse(page('pwa=1&chirpy_pwa=manifest'));
  for (const key of ['start_url','id','scope']) assert.equal(manifest[key],'/blog/');
  assert(manifest.icons.every(icon=>icon.src.startsWith('/blog/content/templates/chirpy-emlog/')));
  const origin='https://example.test', scope=origin+'/blog/';
  function load(mode,base=scope) {
    const events={};
    const self={location:new URL('?chirpy_pwa=worker',scope),registration:{scope:base},
      addEventListener:(type,cb)=>{events[type]=cb;}};
    vm.runInNewContext(page('pwa='+mode+'&chirpy_pwa=worker'),{self,URL,fetch:()=>Promise.resolve(null)},{timeout:1000});
    return events;
  }
  assert.throws(()=>load('offline',origin+'/'),/Invalid PWA scope/);
  for (const mode of ['0','1','unknown']) assert.equal(load(mode).fetch,undefined);
  const active=load('offline');
  const routed=(path,options={})=>{
    let handled=false;
    const request={url:new URL(path,scope).href,mode:'navigate',destination:'document',method:'GET',headers:new Headers(),...options};
    active.fetch({request,respondWith:()=>{handled=true;}});
    return handled;
  };
  for(const path of ['', '?post=17','post/19','8.html','post-9.html','?chirpy=archives','?page=2']) assert(routed(path),path);
  for(const path of ['/','/another/','/blog2/','admin/','admin/index.php','user/','content/uploadfile/file.js',
    'https://other.test/blog/','?keyword=sample','?post=1&preview=1','?chirpy_pwa=worker','?chirpy_results=1','api/']) {
    assert(!routed(path),path);
  }
  for (const options of [{method:'POST'},{destination:'iframe'},{headers:new Headers({Range:'bytes=1-2'})},
    {headers:new Headers({Authorization:'test'})},{mode:'same-origin',destination:'script'}]) assert(!routed('',options));
  assert(!routed('content/templates/chirpy-emlog/assets/js/emlog.js?v=other',{mode:'same-origin',destination:'script'}));
}
