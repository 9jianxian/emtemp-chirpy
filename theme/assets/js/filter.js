(() => {
  const root = document.querySelector('#ch-tag-filter');
  const list = document.querySelector('#tags');
  if (!root || !list) return;
  const input = root.querySelector('input');
  const output = root.querySelector('output');
  const normalize = s => s.normalize('NFKC').trim().toLowerCase();
  const items = [...list.children].map(el => [el, normalize(el.querySelector('a').firstChild.textContent)]);
  function update() {
    const term = normalize(input.value);
    let count = 0;
    for (const [el, name] of items) {
      el.hidden = !name.includes(term);
      if (!el.hidden) count++;
    }
    output.textContent = term ? (count ? '找到 ' + count + ' 个标签' : '没有匹配的标签') : '';
  }
  input.addEventListener('input', e => { if (!e.isComposing) update(); });
  input.addEventListener('compositionend', update);
  input.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !e.isComposing) { e.stopPropagation(); input.value = ''; update(); }
  });
  root.hidden = false;
  window.addEventListener('pageshow', update);
  update();
})();
