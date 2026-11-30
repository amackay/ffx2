// Cross-browser guard: greps the shipped JS/CSS for constructs that break (or silently degrade) outside
// Chromium — iOS/macOS Safari 15+, Firefox — so they can't creep back in. Static only, no browser needed.
// usage: node tests/compat-lint.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = [];
(function rec(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) rec(p); else if (/\.(js|css)$/.test(f)) files.push(p);
  }
})(path.join(ROOT, 'js'));
files.push(path.join(ROOT, 'css', 'style.css'));

const problems = [];
const bad = (f, i, msg, line) => problems.push(`${path.relative(ROOT, f)}:${i + 1}  ${msg}\n      ${line.trim().slice(0, 160)}`);

// JS: [pattern, why] — each is unsupported in at least one target (Safari 15, Firefox ESR)
const JS_BANNED = [
  [/\(\?<[=!]/, 'regex lookbehind: a SyntaxError that kills the whole module in Safari < 16.4'],
  [/\bstructuredClone\s*\(/, 'structuredClone: Safari < 15.4'],
  [/\brequestIdleCallback\b/, 'requestIdleCallback: absent in Safari'],
  [/\.roundRect\s*\(/, 'ctx.roundRect: Safari < 16, Firefox < 112'],
  [/\.filter\s*=[^=>]/, 'ctx.filter: unsupported in Safari — use an offscreen tint / source-atop fallback'],
  [/\b(letterSpacing|wordSpacing|fontKerning|fontStretch|textRendering)\s*=/, 'canvas text properties: Safari < 17 / Firefox'],
  [/\bcreateConicGradient\b/, 'conic gradients: Safari < 16.1'],
  [/\.reset\(\s*\)/, 'ctx.reset(): Safari < 18, Firefox < 113'],
  [/\.(at|findLast|findLastIndex|toSorted|toReversed|toSpliced)\(/, 'ES2022/23 array methods: Safari < 15.4 / 16'],
  [/\bObject\.hasOwn\b/, 'Object.hasOwn: Safari < 15.4'],
  [/(\?\?|\|\||&&)=/, 'logical assignment: Safari < 14'],
  [/^\s*static\s*\{/, 'class static blocks: Safari < 16.4'],
  [/\bsetValueCurveAtTime\b/, 'setValueCurveAtTime: unreliable in Firefox'],
  [/\bAudioWorklet|audioWorklet\b/, 'AudioWorklet: needs separate module + secure context; Safari quirks'],
  [/navigator\.vibrate/, 'navigator.vibrate: absent in Safari'],
  [/\brequestFullscreen\b|screen\.orientation\b/, 'Fullscreen / screen.orientation: absent on iPhone'],
];
// allowed only behind a feature test on the same line
const JS_GUARDED = [
  [/\.cancelAndHoldAtTime\s*\(/, /if \([^)]*cancelAndHoldAtTime\)/, 'cancelAndHoldAtTime: absent in Firefox — feature-test it'],
  [/\.createStereoPanner\s*\(/, /createStereoPanner\s*&&|&&\s*ctx\.createStereoPanner/, 'StereoPannerNode: Safari < 14.1 — feature-test it'],
  [/new OffscreenCanvas\b/, /typeof OffscreenCanvas/, 'OffscreenCanvas: Safari < 16.4 — feature-test it'],
  [/new (window\.)?AudioContext\b/, /webkitAudioContext/, 'AudioContext: needs the webkitAudioContext fallback'],
];

for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const lines = src.split('\n');
  if (f.endsWith('.js')) {
    lines.forEach((line, i) => {
      const code = line.replace(/^\s*\/\/.*$/, '').replace(/\s\/\/\s.*$/, '');
      for (const [re, why] of JS_BANNED) if (re.test(code)) bad(f, i, why, line);
      for (const [re, guard, why] of JS_GUARDED) if (re.test(code) && !guard.test(code)) bad(f, i, why, line);
      // localStorage throws when storage is blocked (Safari "Block All Cookies", some private modes)
      if (/\blocalStorage\b/.test(code)) {
        const ctx = lines.slice(Math.max(0, i - 8), i + 1).join('\n');
        if (!/\btry\s*\{/.test(ctx)) bad(f, i, 'localStorage access outside try/catch', line);
      }
    });
  } else {
    let supportsDepth = -1, depth = 0;
    lines.forEach((line, i) => {
      if (/@supports\b/.test(line)) supportsDepth = depth;
      if (/(?<![-\w])backdrop-filter\s*:/.test(line) && !/-webkit-backdrop-filter\s*:/.test(line)) bad(f, i, 'backdrop-filter without -webkit-backdrop-filter (Safari < 18)', line);
      if (/color-mix\(/.test(line) && supportsDepth < 0) bad(f, i, 'color-mix() outside @supports (Safari < 16.2, Firefox < 113; with var() it resets the property)', line);
      if (/:has\(/.test(line)) bad(f, i, ':has() — Safari < 15.4, Firefox < 121', line);
      if (/@container|container-type/.test(line)) bad(f, i, 'container queries — Safari < 16', line);
      if (/\d(dvh|svh|lvh|dvw|svw|lvw)\b/.test(line)) bad(f, i, 'dynamic viewport units — Safari < 15.4: give a fallback declaration first and allowlist here', line);
      if (/^\s*&/.test(line)) bad(f, i, 'CSS nesting — Safari < 16.5', line);
      for (const ch of line) {
        if (ch === '{') depth++;
        else if (ch === '}') { depth--; if (supportsDepth >= 0 && depth <= supportsDepth) supportsDepth = -1; }
      }
    });
  }
}

// Syntax floor: every module must parse as ES2020 (≈ Safari 14 / Firefox 78). Uses acorn when present.
let acorn = null;
try { acorn = await import('/opt/node-tools/node_modules/acorn/dist/acorn.mjs'); } catch (e) {
  try { acorn = createRequire(import.meta.url)('acorn'); } catch (e2) { /* optional */ }
}
if (acorn) {
  for (const f of files.filter(x => x.endsWith('.js'))) {
    try { acorn.parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 2020, sourceType: 'module' }); }
    catch (e) { problems.push(`${path.relative(ROOT, f)}  does not parse as ES2020 (${e.message}) — newer syntax breaks older Safari`); }
  }
} else console.log('  (acorn not found: ES2020 syntax-floor check skipped)');

if (problems.length) {
  console.log(`compat lint: ${problems.length} problem(s)\n  FAIL ` + problems.join('\n  FAIL '));
  process.exit(1);
}
console.log(`compat lint: ok (${files.length} files${acorn ? ', ES2020 syntax floor' : ''})`);
