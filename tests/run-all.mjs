// npm test: engine unit tests (if present) + all five route playthroughs.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROUTES = ['none', 'hal', 'jas', 'ilyas', 'lucan'];
const PARALLEL = Math.max(1, +(process.env.SBN_PARALLEL || 5));

function run(cmd, args, label) {
  return new Promise(resolve => {
    const t0 = Date.now();
    const p = spawn(cmd, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    p.stdout.on('data', d => { out += d; });
    p.stderr.on('data', d => { out += d; });
    p.on('close', code => resolve({ label, code, out, secs: ((Date.now() - t0) / 1000).toFixed(1) }));
  });
}

const results = [];
if (fs.existsSync(path.join(ROOT, 'tests', 'lint-script.mjs'))) {
  process.stdout.write('script lint … ');
  const r = await run(process.execPath, ['tests/lint-script.mjs'], 'lint');
  console.log(r.code === 0 ? `ok in ${r.secs}s` : 'FAILED');
  if (r.code !== 0) console.log(r.out.split('\n').slice(-30).join('\n'));
  results.push(r);
}
{
  process.stdout.write('compat lint … ');
  const r = await run(process.execPath, ['tests/compat-lint.mjs'], 'compat');
  console.log(r.code === 0 ? `ok in ${r.secs}s` : 'FAILED');
  if (r.code !== 0) console.log(r.out.split('\n').slice(-30).join('\n'));
  results.push(r);
}
const unitDir = path.join(ROOT, 'tests', 'unit');
if (fs.existsSync(unitDir)) {
  process.stdout.write('unit tests … ');
  const files = fs.readdirSync(unitDir).filter(f => /\.test\.mjs$/.test(f)).map(f => path.join('tests', 'unit', f));
  const r = await run(process.execPath, ['--test', ...files], 'unit');
  const m = r.out.match(/# pass (\d+)[\s\S]*?# fail (\d+)/);
  console.log(r.code === 0 ? `ok${m ? ` (${m[1]} passed)` : ''} in ${r.secs}s` : 'FAILED');
  if (r.code !== 0) console.log(r.out.split('\n').filter(l => /not ok|fail|Error|expected|actual/i.test(l)).slice(0, 40).join('\n'));
  results.push(r);
} else console.log('unit tests: (no tests/unit directory)');

{
  process.stdout.write('ui checks … ');
  const r = await run(process.execPath, ['tests/ui.mjs'], 'ui');
  console.log(r.code === 0 ? `ok in ${r.secs}s` : 'FAILED');
  if (r.code !== 0) console.log(r.out.split('\n').filter(l => /FAIL/.test(l)).join('\n'));
  results.push(r);
}

{
  process.stdout.write('battle load retry … ');
  const rl = await run(process.execPath, ['tests/battle-load-retry.mjs'], 'battle-load-retry');
  console.log(rl.code === 0 ? `ok in ${rl.secs}s` : 'FAILED\n' + rl.out.trim());
  results.push(rl);
}
{
  process.stdout.write('battle view checks … ');
  const r = await run(process.execPath, ['tests/battle-view.mjs'], 'battle-view');
  console.log(r.code === 0 ? `ok in ${r.secs}s` : 'FAILED');
  if (r.code !== 0) console.log(r.out.split('\n').filter(l => /FAIL|error/i.test(l)).slice(0, 20).join('\n'));
  results.push(r);
}
console.log(`playthroughs (${PARALLEL} at a time) …`);
const queue = ROUTES.slice();
async function worker() {
  while (queue.length) {
    const route = queue.shift();
    const r = await run(process.execPath, ['tests/playthrough.mjs', route, '--quiet'], route);
    const summary = r.out.split('\n').find(l => l.startsWith('route=')) || `route=${route} FAIL (no summary)`;
    console.log('  ' + summary);
    for (const l of r.out.split('\n').filter(l => /\] DEFEAT/.test(l))) console.log('    ' + l.slice(0, 400));
    if (r.code !== 0) {
      const tail = r.out.split('\n').filter(l => l && !l.startsWith('route=')).slice(-12).join('\n    ');
      if (tail) console.log('    ' + tail);
    }
    results.push(r);
  }
}
await Promise.all(Array.from({ length: Math.min(PARALLEL, ROUTES.length) }, worker));
// balance drift: defeats each route suffered (retried; a route fails only on the same fight lost 3 times)
const drift = ROUTES.map(rt => { const r = results.find(x => x.label === rt); const m = r && r.out.match(/defeats=(\d+)( \[[^\]]*\])?/); return `${rt}:${m ? m[1] + (m[2] || '') : '?'}`; });
console.log('defeats per route — ' + drift.join('  '));
const failed = results.filter(r => r.code !== 0);
console.log(failed.length ? `\n${failed.length} FAILED: ${failed.map(f => f.label).join(', ')}` : `\nall ${results.length} passed`);
process.exit(failed.length ? 1 : 0);
