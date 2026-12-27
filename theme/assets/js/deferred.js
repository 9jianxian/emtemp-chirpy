// Explicit lazy loading or non-blocking CDN diagrams. All URLs come from the compiled view.
(() => {
  const sources = document.currentScript.dataset;
  const content = document.querySelector('main article > .content');
  if (!content) return;

  function script(url, id) {
    if (window.chirpyDelivery?.load) return window.chirpyDelivery.load(url,id);
    return new Promise((resolve,reject)=>{
      const el=document.createElement('script');
      if (id) el.id=id;
      el.onload=resolve;
      el.onerror=()=>{el.remove();reject(new Error('Resource unavailable'));};
      el.src=url;
      document.head.append(el);
    });
  }

  function near(nodes,init,render,immediate=false,label='') {
    if (!nodes.length) return;
    let ready, queue=Promise.resolve();
    const waiting=new Set(nodes);
    const observer=window.IntersectionObserver && new IntersectionObserver(entries=>{
      enqueue(entries.filter(e=>e.isIntersecting).map(e=>e.target));
    },{rootMargin:'650px 0px'});
    function enqueue(items) {
      const batch=items.filter(n=>waiting.delete(n));
      if (!batch.length) return;
      batch.forEach(n=>observer?.unobserve(n));
      if (!waiting.size) observer?.disconnect();
      queue=queue.then(async()=>{
        ready ||= init();
        await ready;
        await render(batch);
        document.dispatchEvent(new Event('scroll'));
      }).catch(()=>{
        // Leave the author's readable source in place. Never retry via an external CDN.
        for (const node of batch) node.setAttribute('data-ch-render-error','');
      });
    }
    const flush=()=>enqueue([...waiting]);
    if (label) {
      const button=document.createElement('button');
      button.type='button';
      button.className='post-tag ch-load-media';
      button.textContent=label;
      button.addEventListener('click',()=>{
        button.remove();
        flush();
      },{once:true});
      if(nodes[0]===content) content.prepend(button);
      else nodes[0].before(button);
      return;
    }
    if (!observer || immediate) return flush();
    nodes.forEach(n=>observer.observe(n));
    window.addEventListener('beforeprint',flush,{once:true});
  }

  // Wait for Chirpy's page module and the Markdown DOM adjustments.
  const start=async()=>{
    if (window.chirpyDelivery) await window.chirpyDelivery.ready;
    if (sources.diagrams) {
      const diagrams=[...content.querySelectorAll('pre > code.language-mermaid')].map(n=>n.parentElement);
      near(diagrams,()=>window.chirpyDelivery?.diagrams() ?? script(sources.diagrams),batch=>new Promise((resolve,reject)=>{
        document.dispatchEvent(new CustomEvent('chirpy-render-diagrams',{detail:{
          codes:batch.map(pre=>pre.querySelector('code.language-mermaid')),
          done:ok=>ok?resolve():reject(new Error('Diagram rendering failed'))
        }}));
      }), 'immediate' in sources,'clickDiagrams' in sources?'加载本页图表':'');
    }
    if (sources.math) {
      const groups=[];
      // Parsedown may emit display math as a bare text node between two blocks.
      for (const node of [...content.childNodes]) {
        if (node.nodeType!==1 && node.nodeType!==3) continue;
        if (node.matches?.('pre,code,script,style,.highlighter-rouge') || !/[$]|\\[([]/.test(node.textContent)) continue;
        if (node.nodeType===3) {
          const span=document.createElement('span');
          node.replaceWith(span);
          span.append(node);
          groups.push(span);
        } else groups.push(node);
      }
      // Keep equation labels, macros and cross-block delimiters in document order.
      const ordered=groups.some(el=>/\\(?:label|ref|eqref|newcommand|def|begin|tag)\b/.test(el.textContent) ||
        (el.textContent.match(/\$\$/g)||[]).length%2 ||
        (el.textContent.match(/\\\[/g)||[]).length!==(el.textContent.match(/\\\]/g)||[]).length);
      near(ordered?[content]:groups,async()=>{
        await script(sources.config);
        window.MathJax.startup={...window.MathJax.startup,typeset:false};
        await script(sources.math,'MathJax-script');
        await window.MathJax.startup.promise;
      },batch=>window.MathJax.typesetPromise(batch),false,'clickMath' in sources?'加载本页公式':'');
    }
  };
  if(document.readyState==='loading' || !window.chirpyDelivery?.load)
    document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();
