import { deflateRawSync } from 'node:zlib';
import { Zip, ZipPassThrough } from 'fflate';

// One complete buffer per entry. Keep archive names, timestamps and order stable.
class Entry extends ZipPassThrough {
  compression = 8;
  process(bytes, final) {
    if (!final) throw Error('Expected a complete file');
    this.ondata(null, deflateRawSync(bytes,{level:9}),true);
  }
}
export const optionalSpeech = /^assets\/lib\/mathjax\/sre\/mathmaps\/(?:af|ca|da|de|es|fr|hi|it|ko|nb|nn|sv)\.json$/;
export function installer(files, lite=false) {
  const chunks=[];
  const zip=new Zip((error,bytes)=>{
    if (error) throw error;
    chunks.push(bytes);
  });
  for (const [name,bytes] of Object.entries(files)) {
    if (lite && optionalSpeech.test(name.slice('chirpy-emlog/'.length))) continue;
    const entry=new Entry(name);
    entry.mtime=new Date(2020,0,1);
    zip.add(entry);
    entry.push(bytes,true);
  }
  zip.end();
  return Buffer.concat(chunks);
}
