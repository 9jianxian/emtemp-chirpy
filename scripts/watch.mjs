import { spawnSync } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';

const candidate = process.argv[2] === '--candidate';
const minutes = Number(process.argv[candidate ? 3 : 2] || 10);
if (!Number.isInteger(minutes) || minutes < 1) throw Error('Pass the polling interval in whole minutes');
console.log('Tracking Chirpy master every ' + minutes + ' minutes. Ctrl+C stops the watcher.');
for (;;) {
  const run = spawnSync(process.execPath,['scripts/build.mjs',candidate ? '--candidate-if-changed' : '--if-changed'],{stdio:'inherit'});
  if (run.signal === 'SIGINT') break;
  if (run.status !== 0) console.error('Sync failed. Retrying at the next interval.');
  await setTimeout(minutes * 60_000);
}
