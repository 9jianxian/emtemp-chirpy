import assert from 'node:assert/strict';

export function sampleImage(name) {
  const sizes={ch_default_cover:[1200,630],ch_touch_icon:[180,180],ch_favicon:[96,96],landscape:[1200,630],night:[1200,630],portrait:[360,560],icon:[54,54],captcha:[88,34]};
  if (!Object.hasOwn(sizes,name)) throw Error('Unknown fixture image '+name);
  const [w,h]=sizes[name];
  const content=name==='captcha' ?
    '<rect width="100%" height="100%" fill="#ebf1f7"/><text fill="#325170" x="12" y="24" font-family="monospace" font-size="20" letter-spacing="4">7D2K</text>' :
    (name==='icon'?'':'<rect width="100%" height="100%" fill="'+(name==='night'?'#202a3b':'#dcebf4')+'"/>')+
    '<circle fill="#df9951" cx="50%" cy="50%" r="23%"/>';
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'">'+content+'</svg>';
}

const content='main article > .content';
const labels=['JavaScript','Sass','SCSS','Vue.js','Shell','Docker','Nginx','Ini','Lua','Kotlin',
  'Dart','TypeScript','PHP','C++','C#','YAML','Not-a-parser','Plaintext','Python'];

async function checkContent(page) {
  const article=page.locator(content);
  await article.locator('.mermaid svg').waitFor();
  await article.locator('mjx-container').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await article.locator('mjx-merror, .mermaid .code-header').count(),0);
  for (const tag of ['h1','h2','h3','h4','h5','h6','strong','em','del','p code.highlighter-rouge',
    'ul ul.task-list','ol','blockquote blockquote','hr','details','.img-link + em']) {
    assert(await article.locator(tag).first().isVisible(),tag);
  }
  for (const type of ['tip','info','warning','danger']) {
    const prompt=article.locator('blockquote.prompt-'+type);
    assert.doesNotMatch(await prompt.innerText(),/\[!/);
    assert.notEqual(await prompt.evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
  }
  const table=article.locator('.table-wrapper');
  assert.deepEqual(await table.locator('th').evaluateAll(els=>els.map(n=>getComputedStyle(n).textAlign)),['left','center','right']);
  assert(await table.evaluate(el=>el.scrollWidth>el.clientWidth && getComputedStyle(el).overflowX==='auto'));
  await article.locator('summary').click();
  assert.equal(await article.locator('details[open]').count(),1);
  const photos=article.locator('a.popup img');
  assert.equal(await photos.count(),3);
  for(const photo of await photos.all()) {
    await photo.scrollIntoViewIfNeeded();
    await photo.evaluate(el=>el.decode());
    assert(await photo.evaluate(el=>el.clientWidth<=el.naturalWidth && el.clientWidth<=innerWidth));
  }
  assert.equal(await article.locator('.footnotes hr').count(),0);
  assert.equal(await article.locator('a.footnote').count(),2);
  assert.equal(await article.locator('.footnotes a.reversefootnote').count(),2);
  for (const selector of ['a.footnote','a.reversefootnote']) {
    const a=article.locator(selector).first();
    const target=await a.getAttribute('href');
    assert(await a.evaluate(el=>!!document.getElementById(el.hash.slice(1))));
    assert(await a.evaluate(el=>parseFloat(getComputedStyle(document.getElementById(el.hash.slice(1))).scrollMarginTop)>=64));
    await a.click();
    await page.waitForURL(url=>url.hash===target);
  }
  const cover=page.locator('main article > header .preview-img img');
  assert.equal(await cover.getAttribute('alt'),'日落 & 远山');
  assert.equal(await page.locator('main article > header figcaption').innerText(),'日落 & 远山');
  await cover.click();
  await page.waitForSelector('.glightbox-container');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.glightbox-container',{state:'detached'});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}

async function checkCode(page) {
  const blocks=page.locator(content+' > div.highlighter-rouge');
  const info=await blocks.evaluateAll(els=>els.map(el=>{
    const pre=el.querySelector('.rouge-code pre');
    const num=el.querySelector('.lineno');
    return {
      title:el.querySelector('[data-label-text]').dataset.labelText,
      tokens:pre.querySelectorAll('.token').length,
      correct:num.textContent===pre.textContent.split('\n').map((_,i)=>i+1).join('\n'),
      aligned:num.offsetHeight===pre.offsetHeight,
      copy:!!el.querySelector('.code-header button')
    };
  }));
  assert.deepEqual(info.map(i=>i.title),labels);
  for (const {title,tokens,correct,aligned,copy} of info) {
    assert(copy && correct && (aligned || title==='Plaintext'),title+' line numbers');
    assert.equal(tokens>0,!['Plaintext','Not-a-parser'].includes(title),title+' highlighting');
  }
  assert.equal(await blocks.locator('.rouge-code img, .rouge-code .tag').count(),0);
  const colors=await page.locator('div.language-sass .rouge-code').evaluate(el=>
    ['.k','.s','.o'].map(s=>getComputedStyle(el.querySelector(s)).color));
  assert.notEqual(colors[0],colors[1]);
  const long=blocks.last();
  assert(await long.locator('.highlight').evaluate(el=>el.scrollWidth>el.clientWidth));
  const text=await long.locator('.rouge-code pre').textContent();
  assert.match(text,/def example\(\):\n\n    return/);
  await page.context().grantPermissions(['clipboard-read','clipboard-write']);
  await long.locator('button').click();
  await long.locator('.fa-check').waitFor();
  assert.equal((await page.evaluate(()=>navigator.clipboard.readText())).replaceAll('\r\n','\n').trimEnd(),text);
  return colors;
}

async function checkDiscussion(page,host,name,screenshot) {
  const comments=page.locator('#comments');
  assert.equal(await comments.locator('.ch-comment').count(),4);
  assert.equal(await comments.locator('.ch-thread .ch-thread .ch-thread').count(),1);
  assert.equal(await comments.locator('.ch-role').innerText(),'博主');
  assert.equal(await comments.locator('.ch-poster a').count(),0);
  assert.equal(await comments.locator('.ch-comment-pages a').getAttribute('href'),'?post=2&comment-page=2#comments');
  assert.equal(await comments.locator('[name=comname]').inputValue(),'读者 & 朋友');
  assert.match(await comments.innerText(),/审核通过/);
  await comments.scrollIntoViewIfNeeded();
  await page.waitForSelector('#commentform.ch-in-view');
  if (page.viewportSize().width<1200) assert(!await page.locator('#back-to-top').isVisible());
  await screenshot(comments,'discussion-'+name);
  const field=comments.locator('textarea');
  if (await page.locator('html[data-mode="dark"]').count()) {
    assert.equal(await field.evaluate(el=>getComputedStyle(el).colorScheme),'dark');
  }
  await comments.locator('[data-reply="32"]').click();
  assert(await field.evaluate(el=>document.activeElement===el));
  assert.equal(await comments.locator('#reply-to').textContent(),'回复 Chirpy');
  await field.fill('保留草稿');
  const submitted=await comments.locator('form').evaluate(el=>Object.fromEntries(new FormData(el)));
  assert.equal(submitted.pid,'32');
  assert.equal(submitted.gid,'2');
  assert.equal(submitted.comment,'保留草稿');
  await page.keyboard.press('Escape');
  assert.equal(await comments.locator('[name=pid]').inputValue(),'0');
  assert.equal(await field.inputValue(),'保留草稿');
  await comments.locator('[name=imgcode]').fill('1234');
  await comments.locator('#refresh-captcha').click();
  assert.match(await comments.locator('#captcha').getAttribute('src'),/\?_=/);
  assert.equal(await comments.locator('[name=imgcode]').inputValue(),'');
  assert.equal(await comments.locator('form').getAttribute('action'),'/blog/index.php?action=addcom');
  assert.equal(await comments.locator('form').evaluate(el=>el.checkValidity()),false);
  assert.equal(await page.locator('#related-posts .card').count(),3);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}

export async function checkArticle(open,host,screenshot,compare,reference) {
  let light;
  for (const [name,width,height,dark] of [['desktop',1440,1080,false],['dark',1440,1080,true],['mobile',390,844,false],['narrow',320,780,true]]) {
    const page=await open({width,height});
    await page.emulateMedia({colorScheme:dark?'dark':'light'});
    const packs=[];
    page.on('request',r=>{if (r.url().includes('/lib/prism/')) packs.push(r.url().split('/').at(-1))});
    await page.goto(host+'?post=2&components=1&banner='+encodeURIComponent('日落 & 远山')+'&discussion=thread');
    assert.deepEqual(packs.sort(),['data.js','languages.js','php.js','prism.js','python.js','shell.js','styles.js','systems.js','web.js']);
    await checkContent(page);
    const colors=await checkCode(page);
    if (dark) assert.notDeepEqual(colors,light);
    else light=colors;
    await checkDiscussion(page,host,name,screenshot);
    if (name!=='narrow') {
      await compare(page,reference.notes,'footnotes-'+name,content+' > .footnotes');
      const jsBlock=content+' > div.language-js';
      const stringOffset=()=>page.locator(jsBlock+' .s1').evaluate(el=>
        el.getBoundingClientRect().left-el.closest('pre').getBoundingClientRect().left);
      const actual=await stringOffset();
      await compare(page,reference.code,'javascript-'+name,jsBlock);
      assert.equal(actual,await stringOffset(),name+' JavaScript string offset');
    }
    await page.locator('div.language-sass').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await screenshot(page,'highlights-'+name);
    if (name==='desktop' || name==='mobile') {
      for (const count of [1,2,3]) {
        await page.goto(host+'?post=2&plain=1&related='+count);
        const cards=await page.locator('#related-posts .card').evaluateAll(els=>els.map(n=>{
          const {top,width}=n.getBoundingClientRect();
          return [top,width,n.scrollWidth<=n.clientWidth+1];
        }));
        assert.equal(cards.length,count);
        assert(cards.every(([y,w,fits],i)=>fits && Math.abs(w-cards[0][1])<1 &&
          (name==='desktop'?y===cards[0][0]:!i||y>cards[i-1][0])));
      }
    }
    await page.close();
  }
  console.log('Article typography, syntax packs, clipboard, images, footnotes, related cards and comments passed.');
}
