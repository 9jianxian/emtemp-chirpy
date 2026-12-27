(() => {
  const root=document.querySelector('main.ch-admin');
  const active=document.getElementById('menu_chirpy_'+root.dataset.chPanel);
  const group=document.getElementById('menu_data');
  active?.classList.add('active');
  active?.setAttribute('aria-current','page');
  group?.classList.add('show');
  const toggle=document.querySelector('[data-target="#menu_data"]');
  toggle?.classList.remove('collapsed');
  toggle?.setAttribute('aria-expanded','true');
  document.title=root.querySelector('h1').textContent+' · '+document.title;
  root.addEventListener('submit',event=>{
    const button=event.submitter;
    if (button?.dataset.confirm && !confirm(button.dataset.confirm)) event.preventDefault();
  });
})();
