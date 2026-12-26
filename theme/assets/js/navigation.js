(() => {
  for (const button of document.querySelectorAll('#sidebar .ch-menu-row button')) {
    const sub = document.getElementById(button.getAttribute('aria-controls'));
    function toggle(open) {
      button.setAttribute('aria-expanded',String(open));
      sub.hidden = !open;
    }
    button.addEventListener('click',()=>toggle(sub.hidden));
    button.closest('li').addEventListener('keydown',event=>{
      if (event.key === 'Escape' && !sub.hidden) {
        event.stopPropagation();
        toggle(false);
        button.focus();
      }
    });
    const parent = button.previousElementSibling;
    if (parent.getAttribute('href') === '#') parent.addEventListener('click',event=>{
      event.preventDefault();
      toggle(sub.hidden);
    });
  }

  const wechat = document.querySelector('#sidebar a[data-ch-qr]');
  if (!wechat || !window.HTMLDialogElement) return;
  wechat.addEventListener('click',event=>{
    event.preventDefault();
    const dialog = document.createElement('dialog');
    dialog.className = 'ch-wechat';
    dialog.setAttribute('aria-label','微信二维码');
    const picture = new Image();
    picture.src = wechat.href;
    picture.alt = '微信二维码';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '关闭';
    close.onclick = ()=>dialog.close();
    dialog.append(picture,close);
    document.body.append(dialog);
    dialog.addEventListener('click',e=>{if (e.target === dialog) dialog.close();});
    dialog.addEventListener('close',()=>{dialog.remove(); wechat.focus();},{once:true});
    dialog.showModal();
  });
})();
