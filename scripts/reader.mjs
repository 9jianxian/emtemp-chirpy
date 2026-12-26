import {once} from './bindings.mjs';

// Apply checked edits only to the disposable Rollup source tree.
export function adaptReader(src,read,put) {
  const base=src+'/_javascript/modules/components/';
  for (const kind of ['desktop','mobile']) {
    const path=base+'toc/toc-'+kind+'.js';
    let js=once(read(path),"contentSelector: '.content'", "contentSelector: 'main > article > .content'");
    js=once(js,"headingSelector: 'h2, h3, h4'",`headingSelector: ['h2','h3','h4','h5','h6']
      .slice(0,Number(document.querySelector('main > article')?.dataset.chDepth || 4)-1).join(', ')`);
    if (kind==='mobile') {
      js=once(js,'collapseDepth: 4,','collapseDepth: 4, disableTocScrollSync: true,');
      js=once(js,/    const activeItem = [^\n]+\n    activeItem.scrollIntoView\([^\n]+/,`    const panel = $popup.querySelector('#toc-popup-content');
    const active = panel.querySelector('.is-active-link');
    if (active) {
      const middle = active.getBoundingClientRect().top + active.offsetHeight / 2;
      panel.scrollTop += middle - panel.getBoundingClientRect().top - panel.clientHeight / 2;
    } else panel.scrollTop = 0;`);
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
  put(popup,once(read(popup),'  if (hasDualImages && Theme.isToggleable) {',`
  const cover = document.querySelector('header .popup img[data-ch-dark]');
  if (cover) {
    new MutationObserver(() => {
      current.destroy();
      selector = Theme.isDark ? darkImages : lightImages;
      current = GLightbox({ selector });
    }).observe(cover.parentElement, { attributes: true, attributeFilter: ['href'] });
  } else if (hasDualImages && Theme.isToggleable) {`));
}
