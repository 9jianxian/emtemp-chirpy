import fs from 'node:fs';
import {Liquid} from 'liquidjs';

// Each optional pack depends only on prism.js and earlier entries in its own list.
const packs = {
  prism:['core','markup','css','clike','javascript'],
  php:['markup-templating','php'],
  web:['typescript','jsx','tsx'],
  styles:['sass','scss'],
  shell:['bash','powershell','nginx','docker','diff'],
  data:['json','yaml','toml','ini','sql','markdown'],
  python:['python'],
  systems:['c','cpp','csharp'],
  languages:['ruby','go','rust','java','lua','kotlin','dart']
};
const aliases = {
  'c++':'cpp', 'c#':'csharp', zsh:'bash', ksh:'bash', console:'bash', rs:'rust',
  txt:'plaintext', text:'plaintext', plain:'plaintext', vue:'markup', vuejs:'markup'
};

export function bundlePrism(src, out) {
  const read=file=>fs.readFileSync(file,'utf8');
  const dir='node_modules/prismjs';
  const dest=out+'/assets/lib/prism';
  fs.mkdirSync(dest,{recursive:true});
  const metadata=JSON.parse(read(dir+'/components.json')).languages;
  const engine=new Liquid();
  const template=engine.parse(read(src+'/_includes/language-alias.html'));
  const labels={}, grammar={}, optional={};
  const register=(name,id,pack)=>{
    grammar[name]=id;
    if (pack!=='prism') optional[name]=pack;
    const language=({markup:'html',cpp:'c++'})[id] || id;
    const display=['vue','vuejs','xml','svg'].includes(name) ? name : language;
    const label=engine.renderSync(template,{include:{language:display}}).trim();
    if (!label || /[<>]/.test(label)) throw Error('Review Chirpy language alias for '+name);
    labels[name]=label;
  };
  const base=new Set(packs.prism);
  const files={};
  for (const [pack,ids] of Object.entries(packs)) {
    const loaded=new Set(pack==='prism'?[]:base);
    files[pack]=ids.map(id=>{
      const info=id==='core'?{}:metadata[id];
      for (const dep of [info.require??[]].flat()) {
        if (!loaded.has(dep)) throw Error('Missing Prism dependency '+dep+' before '+id);
      }
      loaded.add(id);
      if (id!=='core') {
        for (const name of [id,info.alias??[]].flat()) register(name,id,pack);
      }
      return read(dir+'/components/prism-'+id+'.min.js');
    }).join(';\n');
  }
  register('plaintext','plaintext','prism');
  for (const [name,id] of Object.entries(aliases)) register(name,id,optional[id]??'prism');
  files.prism='window.Prism={manual:true};\n'+files.prism+';\nPrism.chirpy='+JSON.stringify({labels,grammar})+';\n';
  for (const [pack,code] of Object.entries(files)) fs.writeFileSync(dest+'/'+pack+'.js',code);
  fs.writeFileSync(out+'/views/prism.json',JSON.stringify(optional));
  fs.copyFileSync(dir+'/LICENSE',dest+'/LICENSE');
}
