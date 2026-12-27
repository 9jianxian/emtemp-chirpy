import {once} from './bindings.mjs';

// Apply checked edits only to the disposable Rollup source tree.
export function adaptReader(src,read,put) {
  const base=src+'/_javascript/modules/components/';
  // Keep the locked theme's SVG source backup and mode-switch behavior.
  const diagram=base+'mermaid.js';
  put(diagram,once(read(diagram),'export function loadMermaid() {',`export function loadMermaid() {
  if (document.querySelector('script[data-diagrams][data-ch-defer]')) {
    let listening=false;
    document.addEventListener('chirpy-render-diagrams', async ({detail})=>{
      const nodes=[];
      try {
        for (const code of detail.codes) {
          setNode(code);
          nodes.push(code.parentElement.nextElementSibling);
        }
        mermaid.initialize({theme:themeMap[Theme.resolvedTheme],startOnLoad:false});
        await mermaid.run({nodes});
        if (!listening && Theme.isToggleable) {
          window.addEventListener('message',refreshTheme);
          listening=true;
        }
        detail.done(true);
      } catch {
        nodes.forEach(pre=>{
          pre.previousSibling.classList.remove('d-none');
          pre.remove();
        });
        detail.done(false);
      }
    });
    return;
  }`));
  for (const kind of ['desktop','mobile']) {
    const path=base+'toc/toc-'+kind+'.js';
    let js=once(read(path),"contentSelector: '.content'", "contentSelector: 'main > article > .content'");
    js=once(js,"headingSelector: 'h2, h3, h4'",`headingSelector: ['h2','h3','h4','h5','h6']
      .slice(0,Number(document.querySelector('main > article')?.dataset.chDepth || 4)-1).join(', ')`);
    if (kind==='mobile') {
      js=once(js,'collapseDepth: 4,','collapseDepth: 4, disableTocScrollSync: true,');
      // reader.js follows the active link through the open event and subsequent reflow.
      js=once(js,/    const activeItem = [^\n]+\n    activeItem.scrollIntoView\([^\n]+/,'');
      js=once(js,/    \$popup.toggleAttribute\(CLOSING\);[\s\S]+?    this.lockScroll\(false\);/,`    if (!$popup.open || $popup.hasAttribute(CLOSING)) return;
    $popup.setAttribute(CLOSING, '');
    this.lockScroll(false);
    const done = event => {
      if (event && event.target !== $popup) return;
      clearTimeout(timer);
      $popup.removeEventListener('animationend', done);
      $popup.removeAttribute(CLOSING);
      $popup.close();
    };
    const timer = setTimeout(done, 400);
    $popup.addEventListener('animationend', done);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();`);
    }
    put(path,js);
  }
  const clipboard=base+'clipboard.js';
  let js=once(read(clipboard),'const target = e.target;', 'const target = e.currentTarget;');
  js=once(js,'navigator.clipboard.writeText(window.location.href).then(() => {',
    'Promise.resolve().then(() => navigator.clipboard.writeText(window.location.href)).then(() => {');
  js=once(js,'}, TIMEOUT);\n    });\n  });\n\n  btnCopyLink',`}, TIMEOUT);
    }).catch(() => target.dispatchEvent(new Event('chirpy-copy-failed')));
  });

  btnCopyLink`);
  js=once(js,'Tooltip.getInstance(e.target).hide();','Tooltip.getInstance(e.currentTarget).hide();');
  put(clipboard,js);
  // GLightbox snapshots URLs on initialization. When a custom cover switches
  // variants (or falls back after a load error), rebuild its list once.
  const popup=base+'img-popup.js';
  const legacy=once(read(popup),'export function imgPopup() {',`export function imgPopup() {
  if (!document.body.hasAttribute('data-ch-legacy') || typeof GLightbox !== 'function') return;`);
  put(popup,once(legacy,'  if (hasDualImages && Theme.isToggleable) {',`
  const cover = document.querySelector('header .popup img[data-ch-dark]');
  if (cover) {
    new MutationObserver(() => {
      current.destroy();
      selector = Theme.isDark ? darkImages : lightImages;
      current = GLightbox({ selector });
    }).observe(cover.parentElement, { attributes: true, attributeFilter: ['href'] });
  } else if (hasDualImages && Theme.isToggleable) {`));
}
