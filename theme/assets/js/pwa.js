// This entry and the registration endpoint always come from the application origin.
(() => {
  const script = document.currentScript;
  if (!window.isSecureContext || window.top !== window) return;
  const scope = new URL(script.dataset.scope, location.href);
  if (scope.origin !== location.origin || !scope.pathname.endsWith('/') || scope.search || scope.hash ||
      !location.pathname.startsWith(scope.pathname)) return;

  if (script.hasAttribute('data-follow')) {
    const root=document.documentElement;
    const tags=document.querySelectorAll('meta[name="theme-color"]');
    if (tags.length) {
      const update=()=>tags.forEach(meta=>{
        const dark=root.dataset.bsTheme ? root.dataset.bsTheme==='dark' : matchMedia('(prefers-color-scheme: dark)').matches;
        meta.content=dark?'#1b1b1e':'#f7f7f7';
      });
      matchMedia('(prefers-color-scheme: dark)').addEventListener('change',update);
      new MutationObserver(update).observe(root,{attributes:true,attributeFilter:['data-bs-theme']});
      update();
    }
  }
  const standalone=matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const iosHint=script.hasAttribute('data-ios') && (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1));
  if (standalone || iosHint) {
    const note=document.createElement('div');
    note.className='small mb-3';
    if (standalone) {
      const home=document.createElement('a');
      home.href=scope.href;
      home.textContent='返回首页';
      note.append(home);
    } else {
      note.textContent='在 Safari 的共享菜单中选择「添加到主屏幕」。';
    }
    document.querySelector('#tail-wrapper > footer')?.after(note);
  }

  if (script.dataset.chPwa !== 'offline' || !('serviceWorker' in navigator)) return;
  const workers = navigator.serviceWorker;
  const url = new URL('?chirpy_pwa=worker', scope).href;
  const owned = reg => reg.scope === scope.href &&
    [reg.active,reg.installing,reg.waiting].filter(Boolean).every(worker => worker.scriptURL === url);
  async function start() {
    // Do not take over another PWA's scope or silently shadow a parent worker.
    const existing = await workers.getRegistration(scope.href);
    if (existing && !owned(existing)) return;
    const reg = await workers.register(url, {scope:scope.href,updateViaCache:'none'});
    if (!owned(reg)) return;
    const toast = document.getElementById('notification');
    if (!toast) return;
    const update = toast.querySelector('[aria-label="Update"]');
    const close = toast.querySelector('[data-bs-dismiss="toast"]');
    const hide = () => toast.classList.remove('show');
    let dismissed;
    const show = () => {
      if (reg.active && reg.waiting && reg.waiting !== dismissed && owned(reg)) toast.classList.add('show');
      else hide();
    };
    close.addEventListener('click', () => { dismissed = reg.waiting; hide(); });
    update.addEventListener('click', () => {
      if (reg.waiting && owned(reg)) reg.waiting.postMessage('SKIP_WAITING');
      hide();
    });
    // Activating an update must not reload another tab or discard a draft.
    workers.addEventListener('controllerchange', hide);
    const watch = () => {
      reg.installing?.addEventListener('statechange', show);
      show();
    };
    reg.addEventListener('updatefound', watch);
    watch();
  }
  start().catch(() => {}); // Restricted browsing or CSP still permits normal reading.
})();
