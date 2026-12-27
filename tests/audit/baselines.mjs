import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import semver from 'semver';

// Fixed historical experiments. Never silently substitute the newest installer.
export const scaleVersion='1.11.0', lowVersion='1.12.0', bandwidthVersion='1.14.0';
const known=new Map([
  [scaleVersion,'99ab49ff3405cf9aa249cada5a85252dbe76b69c36aacd187a09f00326e43fae'],
  [lowVersion,'c2bb313f58e163d033987981fb291042b5bc2b8900e8169c008fb8503770ea1d'],
  [bandwidthVersion,'9215b44ea06e90cf32e9da3bfcd6d6ea2c5469c9b73d24b51143d9cd48afb978']
]);
export function historicalZip(version) {
  assert(known.has(version));
  const data=fs.readFileSync('.work/stable-'+version+'.zip');
  assert.equal(createHash('sha256').update(data).digest('hex'),known.get(version));
  return data;
}

// Only the final, checked-in measurements use a bare semantic version.
export function previousAudit(version,files=fs.readdirSync('docs/audit')) {
  assert(semver.valid(version));
  const previous=files.filter(file=>/^\d+\.\d+\.\d+\.tsv$/.test(file))
    .map(file=>file.slice(0,-4)).filter(v=>semver.valid(v)&&semver.lt(v,version)).sort(semver.rcompare)[0];
  if (!previous && semver.gte(version,'1.15.0')) throw Error('Missing earlier dual-site baseline for '+version);
  return previous;
}
