// Optional rate controls leave play, subtitles, volume and full screen to the browser.
(() => {
  for (const media of document.querySelectorAll('main article > .content :is(video,audio)[controls]')) {
    if (media.closest('pre,code') || !('playbackRate' in media)) continue;
    const label = document.createElement('label');
    label.className = 'ch-playback';
    const select = document.createElement('select');
    const name = media.getAttribute('aria-label') || (media.tagName==='VIDEO' ? '视频' : '音频');
    select.setAttribute('aria-label',name+'播放速度');
    for (const rate of [.5,.75,1,1.25,1.5,1.75,2]) select.add(new Option(rate+'×',String(rate)));
    const sync = () => {
      const rate = String(media.playbackRate);
      if (![...select.options].some(option=>option.value===rate)) select.add(new Option(rate+'×',rate));
      select.value = rate;
    };
    select.addEventListener('change',()=>{
      try { media.playbackRate=Number(select.value); } catch { sync(); }
    });
    media.addEventListener('ratechange',sync);
    sync();
    label.append('播放速度',select);
    const caption = media.nextElementSibling;
    (caption?.matches('em') ? caption : media).after(label);
  }
})();
