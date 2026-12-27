// Compiled into the colour-mode entry. Only the build supplies URLs and SRI values.
(() => {
  const entry=document.currentScript;
  const base=entry.dataset.mirror || __BASE__, manifest=__MANIFEST__;
  const root=new URL('../../lib/',entry.src);
  const remember=entry.hasAttribute('data-remember');
  const key='chirpy:delivery:'+root.pathname+':'+base;
  let state={};
  if (remember) {
    try {state=JSON.parse(sessionStorage.getItem(key)) || {};} catch {}
  }
  const paused=remember && state.until>Date.now() && state.until<=Date.now()+300000;
  const status={mode:paused?'local':entry.dataset.mirror?'mirror':'cdn',fallback:[],fontTimeout:false};
  let failed=false;
  function failure(id) {
    if (!status.fallback.includes(id)) status.fallback.push(id);
    if (!remember || paused || failed) return;
    failed=true;
    try {
      const until=state.failed>Date.now()-300000 ? Date.now()+300000 : 0;
      sessionStorage.setItem(key,JSON.stringify({failed:Date.now(),until}));
    } catch {}
  }
  // Apply the same locked font faces to a configured mirror. A local face
  // takes precedence during a cooldown or after an unusually slow font load.
  const faces=__FACES__;
  const compact=entry.hasAttribute('data-compact');
  function fonts(url) {
    const style=document.createElement('style');
    style.textContent=faces.replaceAll('@mirror/',()=>url).replaceAll('@local/',()=>root.href);
    entry.after(style);
    return style;
  }
  let override=!compact && (remember || entry.dataset.mirror)?fonts(paused?root.href:base):null;
  if (override && !paused && document.fonts) {
    let timer;
    const pending=()=>[...document.fonts].filter(f=>f.status==='loading' &&
      /Source Sans Pro|Lato|Font ?Awesome/.test(f.family));
    function watch() {
      clearTimeout(timer);
      if (status.fontTimeout || !pending().length) return;
      timer=setTimeout(()=>{
        if (!pending().length) return;
        status.fontTimeout=true;
        failure('fonts');
        override?.remove();
        override=fonts(root.href);
      },3000);
    }
    document.fonts.addEventListener('loading',()=>{
      // Slow links may take several seconds to fetch a whole family. A
      // completed face is progress, so restart the inactivity deadline.
      for (const face of pending()) face.loaded.then(watch,watch);
      watch();
    });
    document.fonts.addEventListener('loadingdone',()=>clearTimeout(timer));
  }
  function library(id) {
    const [file,integrity,key]=manifest[id];
    const local=new URL(file+'?v='+key,root).href;
    const remote=base+file;
    function pin(node) {
      node.crossOrigin='anonymous';
      node.referrerPolicy='no-referrer';
      node.integrity=integrity;
    }
    function execute(useCDN) {
      return new Promise(resolve=>{
        const script=document.createElement('script');
        if (useCDN) pin(script);
        script.onload=()=>resolve(true);
        script.onerror=()=>{ script.remove(); resolve(false); };
        script.src=useCDN?remote:local;
        document.head.append(script);
      });
    }
    // A late preload cannot execute after the local fallback. Resolve failures
    // independently so a single blocked library does not repeat every download.
    const preload=new Promise(resolve=>{
      if (paused) return resolve(false);
      const link=document.createElement('link');
      if (!('integrity' in link) || !link.relList?.supports('preload')) return resolve(false);
      const timer=setTimeout(()=>finish(false),id===8?10000:2200);
      function finish(ok) {
        clearTimeout(timer);
        link.onload=link.onerror=null;
        if (!ok) link.remove();
        resolve(ok);
      }
      link.rel='preload';
      link.as='script';
      pin(link);
      link.onload=()=>finish(true);
      link.onerror=()=>finish(false);
      link.href=remote;
      document.head.append(link);
    });
    return async()=>{
      if (await preload && await execute(true)) return true;
      if (!paused) failure(file);
      return execute(false);
    };
  }

  const selected=entry.dataset.libs.match(/\d+/g)?.map(Number) || [];
  const tasks=new Map(selected.map(id=>[id,library(id)]));
  const day=tasks.get(0)?.();
  tasks.delete(0);
  const ready=Promise.all([...tasks].map(async ([id,run])=>{
    // The locale's UMD wrapper needs the Day.js global. Other UMDs are independent.
    if (id===1) await day;
    return run();
  }));

  const complete=Promise.all([day,ready]).then(()=>{
    if (remember && !paused && selected.length) {
      // A successful script preload may finish before the first font request.
      // Keep the previous failure until both have settled, without delaying UI.
      const clear=()=>Promise.resolve(document.fonts?.ready).then(()=>{
        if (!failed) try {sessionStorage.removeItem(key);} catch {}
      });
      if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',clear,{once:true});
      else clear();
    }
  });
  window.chirpyDelivery={ready:complete,diagrams:()=>library(8)(),status};
})();
