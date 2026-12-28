// Loaded between the EMLOG content adapter and Chirpy's post bundle.
(() => {
  const article = document.querySelector('main > article');
  const content = article.querySelector(':scope > .content');
  const $ = selector => document.querySelector(selector);
  const desktop = matchMedia('(min-width:1200px)');
  const toc = $('#toc-wrapper');
  const popup = $('#toc-popup');
  // Keep the original position until the floating control overlaps an action.
  const back = $('#back-to-top');
  if (back && 'IntersectionObserver' in window) {
    const visible = new Set();
    const observe = new IntersectionObserver(entries=>{
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      back.classList.toggle('ch-over-actions',visible.size>0);
    },{rootMargin:'0px 0px -1px'});
    for (const target of document.querySelectorAll('.post-navigation, .share-wrapper')) observe.observe(target);
  }
  const qrURL = window.chirpyDelivery?.root ? new URL('assets/lib/qr.js',window.chirpyDelivery.root) :
    new URL('../lib/qr.js',document.currentScript.src);
  // Legacy fragments point at the title span inside the canonical heading.
  const headingById = id => {
    if (!id) return null;
    const target = document.getElementById(id);
    const h = target?.matches('span.me-2') ? target.parentElement : target;
    return h?.matches('h2,h3,h4,h5,h6') && content.contains(h) ? h : null;
  };
  const targetByHash = () => {
    try {
      return headingById(decodeURIComponent(location.hash.slice(1)));
    } catch { return null; }
  };

  // Keep keyboard and scroll feedback inside the panel, not the window.
  function reveal(panel, link) {
    if (!link || !panel.clientHeight) return;
    const outer = panel.getBoundingClientRect();
    const item = link.getBoundingClientRect();
    if (item.bottom > outer.bottom-20 || item.top < outer.top+30)
      panel.scrollTop += item.top-outer.top-panel.clientHeight/2;
  }
  if (toc && popup) {
    const list = $('#toc-popup-content');
    let pending;
    // The active link can change after showModal, especially if a resize or
    // scroll restore is still pending. Never scroll the page behind the dialog.
    const positionPopup = () => {
      if (!popup.open || desktop.matches) return;
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(()=>{
        if (!popup.open || desktop.matches || popup.hasAttribute('closing')) return;
        const active = list.querySelector('.is-active-link');
        popup.scrollTop = 0;
        if (!active) {
          list.scrollTop = 0;
          return;
        }
        const item = active.getBoundingClientRect();
        const panel = list.getBoundingClientRect();
        list.scrollTop += item.top - panel.top + (item.height - list.clientHeight) / 2;
      });
    };
    popup.addEventListener('animationend',positionPopup);
    list.addEventListener('transitionend',positionPopup);
    if (window.ResizeObserver) new ResizeObserver(positionPopup).observe(list);
    const sync = () => {
      const panel = desktop.matches ? toc : popup;
      for (const a of panel.querySelectorAll('.toc-link')) {
        if (!a.title) a.title = a.textContent.trim();
        if (a.classList.contains('is-active-link')) a.setAttribute('aria-current','location');
        else a.removeAttribute('aria-current');
      }
      if (desktop.matches) reveal(toc,toc.querySelector('.is-active-link'));
      else positionPopup();
    };
    const observer = new MutationObserver(sync);
    for (const panel of [toc,popup]) observer.observe(panel,{
      subtree:true,childList:true,attributes:true,attributeFilter:['class','open']
    });
    for (const button of document.querySelectorAll('.toc-trigger')) {
      button.setAttribute('aria-controls','toc-popup');
      button.setAttribute('aria-haspopup','dialog');
      button.setAttribute('aria-label','文章内容');
    }
    popup.setAttribute('aria-label','文章内容');
    $('#toc-popup-close').setAttribute('aria-label','关闭目录');
    let chosen;
    popup.addEventListener('click',event=>{
      if (event.target.closest('.toc-link')) chosen=true;
    });
    popup.addEventListener('close',()=>{
      if (chosen) {
        const h = targetByHash();
        if (h) {
          h.tabIndex = -1;
          h.focus({preventScroll:true});
        }
      }
      chosen = false;
    });
  }

  let progress;
  if (article.hasAttribute('data-ch-progress')) {
    progress = document.createElement('div');
    progress.id = 'ch-progress';
    progress.setAttribute('aria-hidden','true');
    document.body.append(progress);
  }
  const scope = article.dataset.chResume && 'chirpy:reading:' + new URL($('#avatar').href).pathname + ':';
  const key = scope && scope + article.dataset.chResume;
  const resetKey = scope && scope + 'reset';
  let generation;
  let cleared = false;
  let anchor = targetByHash(), previous;
  if (key) {
    try {
      generation = localStorage.getItem(resetKey);
      const raw = localStorage.getItem(key);
      let stored;
      try { stored=JSON.parse(raw); } catch { /* Remove a corrupt bookmark below. */ }
      if (stored && Number.isFinite(stored.time) && Date.now()>=stored.time &&
          Date.now()-stored.time < 30*86400000 && Number.isFinite(stored.fraction) &&
          stored.fraction>0 && stored.fraction<1) {
        if (!location.hash && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') previous = stored;
      } else if (raw!==null) localStorage.removeItem(key);
    } catch { /* Storage is optional. */ }
  }
  function fraction() {
    const r = content.getBoundingClientRect();
    return Math.max(0,Math.min(1,(64-r.top)/Math.max(1,r.height-innerHeight+64)));
  }
  // Save a section and its block offset, never the text of the paragraph.
  // Explicit URLs and browser history take priority over these local bookmarks.
  const isHeading = el => /^H[1-6]$/.test(el.tagName);
  // A short matching hint lets a moved paragraph survive insertions above it.
  // Do not persist the text itself, or scan the whole article on every scroll.
  function hint(node) {
    if (node.tagName!=='P') return null;
    const text=node.textContent.trim();
    if (!text) return null;
    let value=text.length;
    for (let i=0;i<Math.min(160,text.length);i++) value=(Math.imul(value,31)+text.charCodeAt(i))>>>0;
    return value;
  }
  function bookmark() {
    const mark = {time:Date.now(),fraction:fraction()};
    let heading, block=0, top, active;
    for (const node of content.children) {
      if (!node.getClientRects().length) continue;
      const rect=node.getBoundingClientRect();
      if (rect.top>64) break;
      if (isHeading(node)) {heading=node;block=0;}
      else block++;
      active=node;
      top=rect.top;
    }
    if (heading?.id) Object.assign(mark,{section:heading.id,block,offset:64-top,hint:hint(active)});
    return mark;
  }
  function destination(mark) {
    const heading=headingById(mark.section);
    if (heading?.parentElement===content && Number.isInteger(mark.block) && mark.block>=0 && Number.isFinite(mark.offset)) {
      let node=mark.block===0?heading:null;
      let i=0, nearest, distance=Infinity;
      for (let el=heading.nextElementSibling;mark.block && el && !isHeading(el);el=el.nextElementSibling) {
        if (!el.getClientRects().length) continue;
        if (++i===mark.block) node=el;
        if (Number.isInteger(mark.hint) && hint(el)===mark.hint && Math.abs(i-mark.block)<distance) {
          nearest=el;
          distance=Math.abs(i-mark.block);
        }
        if (node && (!Number.isInteger(mark.hint) || !distance)) break;
      }
      if (nearest) node=nearest;
      if (!node) return scrollY+heading.getBoundingClientRect().top-64;
      const rect=node.getBoundingClientRect();
      const offset=Math.min(Math.max(0,mark.offset),Math.max(0,rect.height+24));
      return scrollY+rect.top-64+offset;
    }
    const r=content.getBoundingClientRect();
    return scrollY+r.top-64+Math.max(0,r.height-innerHeight+64)*mark.fraction;
  }
  let frame, lastPaint=0;
  const lowCpu=!!document.querySelector('script[data-low-cpu]');
  function update() {
    frame = null;
    if (progress) {
      progress.hidden = !content.getClientRects().length;
      progress.style.transform = 'scaleX('+fraction()+')';
    }
  }
  function paint() {
    if (frame) return;
    if (!lowCpu) {frame=requestAnimationFrame(update);return;}
    frame=setTimeout(()=>requestAnimationFrame(()=>{
      lastPaint=performance.now();
      update();
    }),Math.max(0,80-(performance.now()-lastPaint)));
  }
  function reflow() {
    if (!content.getClientRects().length) return;
    if (anchor && anchor.isConnected) anchor.scrollIntoView({block:'start',behavior:'instant'});
    else if (previous) {
      scrollTo({top:destination(previous),behavior:'instant'});
    } else if (pin?.node.isConnected && !document.querySelector('dialog[open]')) {
      // Only correct the residual shift after native browser scroll anchoring.
      const delta=pin.node.getBoundingClientRect().top-pin.top;
      if (Math.abs(delta)>1) scrollBy({top:delta,behavior:'instant'});
    }
    paint();
    // Tocbot measures live heading offsets on scroll, including late image,
    // math and diagram layout. Do not rebuild the menu or steal focus.
    if (toc) document.dispatchEvent(new Event('scroll'));
  }
  let resting, idle;
  let pin, settle;
  const release = () => { anchor=null;previous=null;resting=null;pin=null;clearTimeout(settle); };
  for (const type of ['wheel','touchstart','pointerdown','keydown'])
    window.addEventListener(type,release,{passive:true,capture:true});
  window.addEventListener('hashchange',()=>{
    release();
    anchor=targetByHash();
    if (anchor) requestAnimationFrame(reflow);
  });
  if (progress) window.addEventListener('scroll',paint,{passive:true});
  if (article.hasAttribute('data-ch-steady')) {
    // One visible block, kept in memory only. Avoid walking a long document.
    const capture=()=>{
      clearTimeout(settle);
      settle=setTimeout(()=>{
        if (previous || anchor || document.hidden || document.querySelector('dialog[open]')) return;
        const r=content.getBoundingClientRect();
        if (r.top>80 || r.bottom<100) {pin=null;return;}
        let node=document.elementFromPoint(r.left+r.width/2,88);
        if (!node || node===content || !content.contains(node)) return;
        while (node.parentElement!==content) node=node.parentElement;
        pin={node,top:node.getBoundingClientRect().top};
      },180);
    };
    window.addEventListener('scroll',capture,{passive:true});
    window.addEventListener('pageshow',event=>{if(event.persisted) release(); capture();});
    window.addEventListener('pagehide',release);
    capture();
  }
  if (key) {
    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'post-tag ch-clear-reading';
    clear.textContent = '清除本站阅读记录';
    clear.setAttribute('aria-live','polite');
    const reset=()=>{
      cleared=true;
      clearTimeout(idle);
      previous=resting=null;
      clear.textContent='本站阅读记录已清除';
    };
    window.addEventListener('storage',event=>{
      if (event.key===resetKey || event.key===null) reset();
    });
    clear.addEventListener('click',()=>{
      try {
        for (let i=localStorage.length-1;i>=0;i--) {
          const name=localStorage.key(i);
          if (name?.startsWith(scope) && /^\d+$/.test(name.slice(scope.length))) localStorage.removeItem(name);
        }
        localStorage.setItem(resetKey,String(Date.now()));
        reset();
      } catch { clear.textContent = '浏览器限制了存储，点击重试'; }
    });
    (article.querySelector('.post-tail-wrapper') || article).append(clear);
    // Capture only after scrolling stops. Reapply on a width change, never on
    // a software keyboard height change, a history traversal or a fragment jump.
    window.addEventListener('scroll',()=>{
      clearTimeout(idle);
      idle=setTimeout(()=>{
        if (cleared || previous || anchor || location.hash || !content.getClientRects().length) return;
        const mark=bookmark();
        resting=mark.section && mark.fraction>0 && mark.fraction<1 ? {mark,width:innerWidth} : null;
      },180);
    },{passive:true});
    window.addEventListener('resize',()=>{
      if (resting && !location.hash && innerWidth!==resting.width && !previous && !anchor) previous=resting.mark;
    });
    window.addEventListener('pageshow',event=>{if (event.persisted) release();});
  }
  if (key) window.addEventListener('pagehide',()=>{
    if (cleared || !content.getClientRects().length) return;
    const mark=bookmark();
    try {
      // A background or frozen tab may not yet have received the storage event.
      if (localStorage.getItem(resetKey)!==generation) return;
      if (mark.fraction>0.01 && mark.fraction<0.99)
        localStorage.setItem(key,JSON.stringify(mark));
      else localStorage.removeItem(key);
    } catch { /* Restricted storage cannot block reading. */ }
  });
  let resizeFrame;
  function resized() {
    cancelAnimationFrame(resizeFrame);
    resizeFrame=requestAnimationFrame(reflow);
  }
  if (window.ResizeObserver) new ResizeObserver(()=>{
    // A pinned paragraph can be aligned before paint. No content sizes change.
    if (pin && !previous && !anchor) reflow();
    else resized();
  }).observe(content);
  window.addEventListener('resize',resized);
  document.fonts.ready.then(resized);
  window.addEventListener('load',resized,{once:true});

  function shareDialog(title, url, qr) {
    if ($('#ch-share-dialog')) return;
    const dialog=document.createElement('dialog');
    dialog.id='ch-share-dialog';
    dialog.setAttribute('aria-label',title);
    const caption=document.createElement('p');
    caption.textContent=title;
    const input=document.createElement('input');
    input.value=url;
    input.readOnly=true;
    input.setAttribute('aria-label','文章链接');
    input.addEventListener('focus',()=>input.select());
    const close=document.createElement('button');
    close.type='button';
    close.textContent='关闭';
    close.onclick=()=>dialog.close();
    dialog.append(caption);
    if (qr) dialog.append(qr);
    else dialog.append(input);
    dialog.append(close);
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    document.body.append(dialog);
    dialog.showModal();
    if (!qr) input.select();
  }
  $('#copy-link')?.addEventListener('chirpy-copy-failed',()=>{
    shareDialog('无法自动复制，请手动复制链接',location.href);
  });
  for (const button of document.querySelectorAll('.share-icons button[data-ch-share]')) {
    const url=new URL(button.dataset.url,document.baseURI).href;
    if (button.dataset.chShare==='native') {
      if (!navigator.share) continue;
      button.hidden=false;
      button.onclick=async()=>{
        try { await navigator.share({title:article.querySelector('h1').textContent.trim(),url}); }
        catch(e) { if (e.name!=='AbortError') shareDialog('请复制链接后分享',url); }
      };
    } else {
      button.onclick=async()=>{
        try {
          const {default:make}=await import(qrURL.href);
          const code=make(0,'M');
          code.addData(url);
          code.make();
          const count=code.getModuleCount();
          const canvas=document.createElement('canvas');
          canvas.setAttribute('aria-label','文章二维码');
          canvas.width=canvas.height=(count+8)*6;
          const ctx=canvas.getContext('2d');
          ctx.fillStyle='white';
          ctx.fillRect(0,0,canvas.width,canvas.height);
          ctx.fillStyle='black';
          for (let y=0;y<count;y++) for(let x=0;x<count;x++)
            if (code.isDark(y,x)) ctx.fillRect(24+x*6,24+y*6,6,6);
          shareDialog('使用微信扫一扫',url,canvas);
        } catch { shareDialog('无法生成二维码，请复制文章链接',url); }
      };
    }
  }
})();
