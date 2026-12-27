import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import subset from 'subset-font';
import converter from 'fontverter';

// Keep copyright, version and licence records. Give derivatives independent
// family, unique, full, typographic and PostScript names before WOFF2 encoding.
function renameFont(input,name) {
  const src=Buffer.from(input), count=src.readUInt16BE(4);
  const dir=Buffer.from(src.subarray(0,12+16*count)), chunks=[dir];
  let offset=dir.length, head;
  const sum=buf=>{
    let n=0;
    for(let i=0;i<buf.length;i+=4) n=(n+buf.readUInt32BE(i))>>>0;
    return n;
  };
  for(let i=12;i<dir.length;i+=16) {
    const tag=dir.toString('ascii',i,i+4), start=dir.readUInt32BE(i+8);
    let table=Buffer.from(src.subarray(start,start+dir.readUInt32BE(i+12)));
    if(tag==='head') {head=offset;table.writeUInt32BE(0,8);}
    if(tag==='name') {
      const n=table.readUInt16BE(2),first=table.readUInt16BE(4);
      const records=Buffer.from(table.subarray(0,6+12*n)), strings=[];
      records.writeUInt16BE(0,0);
      records.writeUInt16BE(records.length,4);
      let pos=0;
      for(let j=6;j<records.length;j+=12) {
        const id=records.readUInt16BE(j+6), at=first+records.readUInt16BE(j+10);
        let text=table.subarray(at,at+records.readUInt16BE(j+8));
        if([1,3,4,6,16,18,21,25].includes(id)) {
          text=records.readUInt16BE(j)===1?Buffer.from(name):Buffer.from(name,'utf16le').swap16();
        }
        records.writeUInt16BE(text.length,j+8);
        records.writeUInt16BE(pos,j+10);
        strings.push(text);
        pos+=text.length;
      }
      table=Buffer.concat([records,...strings]);
    }
    dir.writeUInt32BE(offset,i+8);
    dir.writeUInt32BE(table.length,i+12);
    const padded=Buffer.concat([table,Buffer.alloc((4-table.length%4)%4)]);
    dir.writeUInt32BE(sum(padded),i+4);
    chunks.push(padded);
    offset+=padded.length;
  }
  const result=Buffer.concat(chunks);
  if(!head) throw Error('Missing font header');
  result.writeUInt32BE((0xb1b0afba-sum(result))>>>0,head+8);
  return result;
}

export async function lightFonts(out,read,put) {
  const lib=out+'/assets/lib/', fa=lib+'fontawesome-free/css/all.min.css';
  const icons=read(fa);
  const inputs=fs.readdirSync(out,{recursive:true}).filter(f=>/\.(?:php|js|css|json)$/.test(f) &&
    !f.replaceAll('\\','/').startsWith('assets/lib/') && !f.startsWith('vendor'));
  const sources=inputs.map(f=>read(path.join(out,f))).join('\n');
  const used=new Set(sources.match(/\bfa-[a-z0-9-]+/g));
  const points=new Set();
  for(const [,selectors,value] of icons.matchAll(/([^{}]+)\{--fa:"(\\[0-9a-f]+ ?|\\?.)"/gi)) {
    if(!selectors.match(/fa-[\w-]+/g)?.some(n=>used.has(n))) continue;
    const hex=value.match(/^\\([0-9a-f]+) ?$/i);
    points.add(hex ? parseInt(hex[1],16) : value.at(-1).codePointAt(0));
  }
  for(const [,hex] of sources.matchAll(/\\([ef][0-9a-f]{3})\b/gi)) points.add(parseInt(hex,16));
  for(const [ch] of sources.matchAll(/[\ue000-\uf8ff]/gu)) points.add(ch.codePointAt(0));
  if(points.size<20) throw Error('Review Font Awesome selector mapping');
  const ids=[...points].sort((a,b)=>a-b);
  const latin=Array.from({length:224},(_,n)=>32+n).concat([0x2013,0x2014,0x2018,0x2019,0x201c,0x201d,0x2022,0x2026,0x2190,0x2192]);
  const range=ids.map(v=>'U+'+v.toString(16)).join(',');
  // Make the full and compact icon ranges disjoint. Firefox and WebKit
  // otherwise request both files even for a page made entirely of known icons.
  const outside=[];
  // Never advertise whitespace in the fallback, including the probes used
  // by WebKit and Firefox to measure a font before laying out its icons.
  let begin=0x21;
  for(const end of [...ids,0xf900]) {
    if(begin<end) outside.push('U+'+begin.toString(16)+(end===begin+1?'':'-'+(end-1).toString(16)));
    begin=end+1;
  }
  const fallback=icons.replace(/@font-face\{font-family:"Font Awesome 7 [^}]+\}/g,
    s=>s.slice(0,-1)+';unicode-range:'+outside.join(',')+'}');
  put(lib+'fontawesome-free/css/compact.min.css',fallback);
  const digest=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,12);
  const rules=[],minimal=[],stats=[];
  const originals=[...read(lib+'fonts/main.css').matchAll(/@font-face\{[^}]+\}/g),
    ...icons.matchAll(/@font-face\{font-family:"Font Awesome 7 [^}]+\}/g)];
  if(originals.length!==8) throw Error('Review font family or weight changes');
  for (const [face] of originals) {
    const icon=face.includes('Font Awesome');
    const name=face.match(/url\("?([^")]+\.woff2)/)[1];
    const rel=icon?'fontawesome-free/webfonts/'+path.basename(name):'fonts/'+name;
    const full=fs.readFileSync(lib+rel);
    const sfnt=await subset(full,String.fromCodePoint(...(icon?ids:latin)),{
      targetFormat:'sfnt',preserveNameIds:[0,13,14]});
    const bytes=await converter.convert(renameFont(sfnt,'ChirpySubset'+stats.length),'woff2');
    const file='ch-'+digest(bytes)+'.woff2';
    put(lib+'compact/'+file,bytes);
    stats.push({file,rel,full:full.length,compact:bytes.length});
    const header=face.split('src:')[0].replace('font-display:block','font-display:swap');
    const rule=header+'src:url('+file+') format("woff2"),url(../'+rel+') format("woff2");unicode-range:'+
      (icon?range:'U+20-FF,U+2013-2014,U+2018-2019,U+201C-201D,U+2022,U+2026,U+2190,U+2192')+'}';
    // A wildcard full face would also download for every CJK character,
    // although neither original text family supplies those glyphs.
    if(!icon) rules.push(header+'src:url(../'+rel+') format("woff2");unicode-range:U+100-52F,U+1C80-1FFF,U+2000-2BFF,U+A640-A69F,U+FB00-FB06}');
    rules.push(rule);
    if(icon) minimal.push(rule);
    else minimal.push(header+'src:local("Arial"),local("Roboto"),local("Helvetica Neue"),local("DejaVu Sans"),url('+file+')}');
  }
  put(lib+'compact/smart.css',rules.join('\n'));
  put(lib+'compact/minimal.css',minimal.join('\n'));
  put(lib+'compact/manifest.json',JSON.stringify({icons:ids,fonts:stats}));
  put(lib+'compact/NOTICE.txt','Modified subsets for Chirpy. Original font files are retained in ../fonts and ../fontawesome-free.\n'+
    icons.slice(0,icons.indexOf('*/')+2)+'\n'+read(lib+'fonts/Source_Sans_Pro/OFL.txt').split('\n')[0]+'\n'+
    read(lib+'fonts/Lato/OFL.txt'));
  console.log('Compact font build:',ids.length,'icons,',stats.reduce((n,f)=>n+f.compact,0),'bytes');
}
