// Compiled into the colour-mode entry. Only the build supplies URLs and SRI values.
(() => {
  const entry=document.currentScript;
  const base=__BASE__, manifest=__MANIFEST__;
  const root=new URL('../../lib/',entry.src);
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
    return async()=>((await preload && await execute(true)) || execute(false));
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

  window.chirpyDelivery={ready:Promise.all([day,ready]),diagrams:()=>library(8)()};
})();
