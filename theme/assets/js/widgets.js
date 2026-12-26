// Active only when EMLOG has rendered at least one sidebar component.
(() => {
  const panel = document.querySelector('#panel-wrapper .ch-widgets');
  const trigger = document.getElementById('ch-widget-trigger');
  if (!panel || !trigger) return;

  const calendar = panel.querySelector(':scope > [data-widget="calendar"] > .ch-calendar');
  if (calendar) {
    const days = JSON.parse(calendar.dataset.days);
    const grid = calendar.querySelector('.ch-days');
    const heading = calendar.querySelector('.ch-month strong');
    const month = calendar.dataset.month;
    const cursor = new Date(Date.UTC(+month.slice(0, 4), +month.slice(4) - 1, 1));
    const pad = n => String(n).padStart(2, '0');
    function draw() {
      const year = cursor.getUTCFullYear();
      const index = cursor.getUTCMonth();
      const length = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
      heading.textContent = year + ' 年 ' + (index + 1) + ' 月';
      grid.replaceChildren();
      for (let day = 1; day <= length; day++) {
        const date = year + pad(index + 1) + pad(day);
        const cell = document.createElement(days[date] ? 'a' : 'span');
        if (day === 1) cell.style.gridColumnStart = (cursor.getUTCDay() + 6) % 7 + 1;
        if (days[date]) {
          cell.href = days[date];
          cell.setAttribute('aria-label', heading.textContent + ' ' + day + ' 日的文章');
        }
        if (date === calendar.dataset.today) cell.setAttribute('aria-current', 'date');
        cell.textContent = day;
        grid.append(cell);
      }
    }
    for (const arrow of calendar.querySelectorAll('[data-step]')) {
      arrow.addEventListener('click', () => {
        cursor.setUTCMonth(cursor.getUTCMonth() + Number(arrow.dataset.step));
        draw();
      });
    }
    draw();
  }

  // Move the same nodes so form values, custom widgets and IDs remain unique.
  const host = panel.parentNode;
  const edges = () => {
    panel.classList.toggle('ch-scroll-up', panel.scrollTop > 1);
    panel.classList.toggle('ch-scroll-down', panel.scrollHeight - panel.clientHeight - panel.scrollTop > 1);
  };
  panel.addEventListener('scroll', edges, {passive:true});
  const observer = new ResizeObserver(edges);
  observer.observe(panel);
  for (const section of panel.children) observer.observe(section);
  const dialog = document.createElement('dialog');
  dialog.id = 'ch-widget-dialog';
  dialog.setAttribute('aria-label', '站点边栏');
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'ch-widget-close';
  close.setAttribute('aria-label', '关闭边栏');
  close.innerHTML = '<i class="fas fa-xmark" aria-hidden="true"></i>';
  dialog.append(close);
  document.body.append(dialog);
  trigger.setAttribute('aria-controls', dialog.id);
  function movePanel(parent, before) {
    // A state-preserving move also keeps embedded plugin frames alive.
    if (parent.moveBefore) parent.moveBefore(panel, before);
    else parent.insertBefore(panel, before);
  }
  trigger.addEventListener('click', () => {
    movePanel(dialog, null);
    dialog.showModal();
    trigger.setAttribute('aria-expanded', 'true');
  });
  // Native close events are queued. Restore synchronously and ignore stale
  // events if someone opens the drawer again before the event is delivered.
  function restore() {
    if (dialog.open || panel.parentNode !== dialog) return;
    movePanel(host, host.firstChild);
    trigger.setAttribute('aria-expanded', 'false');
  }
  function dismiss() {
    dialog.close();
    restore();
  }
  close.addEventListener('click', dismiss);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss();
  });
  dialog.addEventListener('click', event => {
    if (event.target === dialog && event.clientX < dialog.getBoundingClientRect().left) dismiss();
  });
  dialog.addEventListener('close', restore);
  matchMedia('(min-width: 1200px)').addEventListener('change', event => {
    if (event.matches && dialog.open) dismiss();
  });
})();
