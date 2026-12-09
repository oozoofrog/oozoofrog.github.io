// Tests for scripts/lint-comic.mjs. Run: npm run test:comic-lint
// Synthetic images are generated into a temp directory; no fixture images are committed.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { evaluateVisionReview, lintImage, lintManifest, loadSpec } from './lint-comic.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const STYLE_DIR = join(ROOT, 'comic-style/ligne-claire-calm');
const CLI = join(ROOT, 'scripts/lint-comic.mjs');
const spec = loadSpec();
const sample = JSON.parse(readFileSync(join(STYLE_DIR, 'sample-manifest.json'), 'utf8'));
let tmp;

before(() => { tmp = mkdtempSync(join(tmpdir(), 'lint-comic-')); });
after(() => rmSync(tmp, { recursive: true, force: true }));

const rules = (issues) => issues.filter((i) => i.level === 'error').map((i) => i.rule);

// ---------- manifest ----------
function manifestWith(mutate) {
  const m = structuredClone(sample);
  m.reference.path = join(STYLE_DIR, 'reference.jpg');
  mutate(m);
  const file = join(tmp, `m-${Math.random().toString(36).slice(2)}.json`);
  writeFileSync(file, JSON.stringify(m));
  return lintManifest(file, spec);
}

test('sample manifest passes', () => {
  assert.deepEqual(rules(lintManifest(join(STYLE_DIR, 'sample-manifest.json'), spec)), []);
});

test('panic word fails MOOD-001', () => {
  const r = rules(manifestWith((m) => { m.panels[0].prompt += ' The frog panics in shock.'; }));
  assert.ok(r.includes('MOOD-001'), r.join());
});

test('off-style token fails STYLE-003', () => {
  const r = rules(manifestWith((m) => { m.panels[0].prompt += ' Soft watercolor wash.'; }));
  assert.ok(r.includes('STYLE-003'), r.join());
});

test('missing ligne claire concept fails STYLE-002', () => {
  const r = rules(manifestWith((m) => { m.panels[0].prompt = m.panels[0].prompt.replace('ligne claire', 'cartoon'); }));
  assert.ok(r.includes('STYLE-002'), r.join());
});

test('wrong styleId fails STYLE-001', () => {
  assert.ok(rules(manifestWith((m) => { m.styleId = 'pencil-wash-v1'; })).includes('STYLE-001'));
});

test('English prose label fails TEXT-001', () => {
  const r = rules(manifestWith((m) => { m.panels[0].labels.push('Dilution refrigerator'); }));
  assert.ok(r.includes('TEXT-001'), r.join());
});

test('allowed label tokens pass the pattern', () => {
  const re = new RegExp(spec.promptContract.allowedLabelPattern, 'u');
  for (const ok of ['₩30,000,000', '$415,294', '$200', '10 mK', '532 nm', '2.87 GHz', '1 T', 'CW-ODMR', 'NV', 'SPDC', 'NMR', 'LD250']) {
    assert.ok(re.test(ok), ok);
  }
  for (const bad of ['Dilution refrigerstor', 'Rabi oscillation', '예산', 'price: $415,294', '']) {
    assert.ok(!re.test(bad), bad);
  }
});

test('Western shorthand on Korean Won fails TEXT-KRW', () => {
  for (const bad of ['₩30M', '₩500K', '₩1.2B']) {
    const r = rules(manifestWith((m) => {
      m.panels[0].labels[0] = bad;
      m.panels[0].prompt = m.panels[0].prompt.replace('"₩30,000,000"', `"${bad}"`);
    }));
    assert.ok(r.includes('TEXT-KRW'), `${bad}: ${r.join()}`);
  }
});

test('Western shorthand on Korean Won in alt text fails TEXT-KRW', () => {
  const r = rules(manifestWith((m) => { m.panels[0].alt = '공책에 ₩30M 예산이 적혀 있다.'; }));
  assert.ok(r.includes('TEXT-KRW'), r.join());
});

test('₩ together with 원 fails TEXT-KRW', () => {
  const r = rules(manifestWith((m) => { m.panels[0].caption = '예산은 ₩3,000만 원.'; }));
  assert.ok(r.includes('TEXT-KRW'), r.join());
});

test('full-digit Won and dollar labels pass the manifest lint', () => {
  for (const [krw, usd] of [['₩30,000,000', '$415,294'], ['₩30,000,000', '$200']]) {
    const r = rules(manifestWith((m) => {
      m.panels[0].labels = [krw, usd];
      m.panels[0].prompt = m.panels[0].prompt.replace('"$415,294"', `"${usd}"`);
    }));
    assert.deepEqual(r, [], `${krw} ${usd}`);
  }
  assert.ok([...'₩30,000,000'].length <= spec.promptContract.maxLabelLength);
});

test('Hangul in prompt fails TEXT-002 and undeclared quoted text fails TEXT-003', () => {
  const r = rules(manifestWith((m) => { m.panels[0].prompt += ' A sign reads "예산 초과".'; }));
  assert.ok(r.includes('TEXT-002'), r.join());
  assert.ok(r.includes('TEXT-003'), r.join());
});

test('active 532 nm laser without goggles fails SAFE-001', () => {
  const r = rules(manifestWith((m) => {
    m.panels[1].prompt = m.panels[1].prompt.replace(', wearing laser safety goggles,', '').replace('green diode laser', 'green 532 nm diode laser');
  }));
  assert.ok(r.includes('SAFE-001'), r.join());
});

test('Korean AI slop fails KO-003, long line KO-001, too many lines KO-002', () => {
  const r = rules(manifestWith((m) => {
    m.panels[0].caption = '결론적으로 혁신적인 예산이다.';
    m.panels[1].caption = '이 줄은 스물네 글자를 훌쩍 넘겨서 말풍선 한 줄에 들어가지 않는다';
    m.panels[1].dialogue = [{ speaker: 'oozoofrog', text: '하나\n둘\n셋\n넷' }];
  }));
  for (const id of ['KO-001', 'KO-002', 'KO-003']) assert.ok(r.includes(id), `${id} in ${r.join()}`);
});

test('missing alt text fails A11Y-001', () => {
  assert.ok(rules(manifestWith((m) => { delete m.panels[0].alt; })).includes('A11Y-001'));
});

test('missing character lock fails CHAR-001', () => {
  const r = rules(manifestWith((m) => { m.panels[0].prompt = m.panels[0].prompt.replace('round thin dark glasses', 'a hat'); }));
  assert.ok(r.includes('CHAR-001'), r.join());
});

test('wrong reference sha256 fails REF-002, missing file fails REF-001', () => {
  assert.ok(rules(manifestWith((m) => { m.reference.sha256 = '0'.repeat(64); })).includes('REF-002'));
  assert.ok(rules(manifestWith((m) => { m.reference.path = join(tmp, 'nope.jpg'); })).includes('REF-001'));
});

test('invalid JSON fails SCHEMA-001', () => {
  const file = join(tmp, 'broken.json');
  writeFileSync(file, '{ "styleId": ');
  assert.deepEqual(rules(lintManifest(file, spec)), ['SCHEMA-001']);
});

// ---------- image ----------
const W = 1200, H = 900;
const CREAM = [244, 234, 210], INK = [31, 31, 31];
const PASTELS = [[212, 163, 115], [154, 164, 90], [127, 151, 168], [233, 196, 106], [163, 177, 138], [239, 228, 212]];
const NEONS = [[255, 0, 200], [0, 255, 240], [255, 40, 0], [120, 0, 255], [0, 255, 60], [255, 230, 0]];

// Cream wall, 8 px panel border, a 5 x 4 grid of outlined flat rectangles; the upper-left lettering zone stays empty.
function drawPanel({ fills = PASTELS, clutterZone = false, noise = 0 } = {}) {
  const buf = Buffer.alloc(W * H * 3);
  const put = (x, y, [r, g, b]) => { const i = (y * W + x) * 3; buf[i] = r; buf[i + 1] = g; buf[i + 2] = b; };
  const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) put(x, y, c); };
  rect(0, 0, W, H, CREAM);
  let k = 0;
  for (let gy = 0; gy < 4; gy++) {
    for (let gx = 0; gx < 5; gx++) {
      const x0 = 480 + gx * 140, y0 = 300 + gy * 145;
      if (x0 + 130 > W - 12 || y0 + 135 > H - 12) continue;
      rect(x0, y0, x0 + 130, y0 + 135, INK);
      rect(x0 + 5, y0 + 5, x0 + 125, y0 + 130, fills[k++ % fills.length]);
    }
  }
  rect(40, 600, 440, 860, INK);
  rect(46, 606, 434, 854, fills[0]);
  for (let i = 0; i < 8; i++) { rect(0, i, W, i + 1, INK); rect(0, H - 1 - i, W, H - i, INK); rect(i, 0, i + 1, H, INK); rect(W - 1 - i, 0, W - i, H, INK); }
  if (clutterZone) for (let y = 40; y < 250; y++) for (let x = 40; x < 430; x++) if ((x >> 3) % 2 !== (y >> 3) % 2) put(x, y, INK);
  if (noise) {
    let seed = 7;
    for (let i = 0; i < buf.length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      buf[i] = Math.max(0, Math.min(255, buf[i] + ((seed % (2 * noise + 1)) - noise)));
    }
  }
  return buf;
}
const toPng = (raw, w = W, h = H) => sharp(raw, { raw: { width: w, height: h, channels: 3 } }).png().toBuffer();
async function imageRules(name, bytes) {
  const file = join(tmp, name);
  writeFileSync(file, bytes);
  return rules((await lintImage(file, spec)).issues);
}

test('reference.jpg passes image lint', async () => {
  assert.deepEqual(rules((await lintImage(join(STYLE_DIR, 'reference.jpg'), spec)).issues), []);
});

test('synthetic flat pastel panel passes image lint', async () => {
  assert.deepEqual(await imageRules('good.png', await toPng(drawPanel())), []);
});

test('JPEG bytes in a .png file fail IMG-MIME', async () => {
  const jpeg = await sharp(drawPanel(), { raw: { width: W, height: H, channels: 3 } }).jpeg().toBuffer();
  assert.ok((await imageRules('fake.png', jpeg)).includes('IMG-MIME'));
});

test('dark panel fails IMG-LUMA', async () => {
  const raw = drawPanel().map((v) => Math.round(v * 0.45));
  assert.ok((await imageRules('dark.png', await toPng(raw))).includes('IMG-LUMA'));
});

test('neon panel fails IMG-NEON', async () => {
  assert.ok((await imageRules('neon.png', await toPng(drawPanel({ fills: NEONS })))).includes('IMG-NEON'));
});

test('monochrome panel fails IMG-MONO', async () => {
  const raw = drawPanel();
  for (let i = 0; i < raw.length; i += 3) {
    const l = Math.round(0.2126 * raw[i] + 0.7152 * raw[i + 1] + 0.0722 * raw[i + 2]);
    raw[i] = raw[i + 1] = raw[i + 2] = l;
  }
  assert.ok((await imageRules('mono.png', await toPng(raw))).includes('IMG-MONO'));
});

test('cluttered lettering zone fails IMG-ZONE-CLUTTER', async () => {
  assert.ok((await imageRules('clutter.png', await toPng(drawPanel({ clutterZone: true })))).includes('IMG-ZONE-CLUTTER'));
});

test('textured fills fail IMG-FLAT', async () => {
  assert.ok((await imageRules('noisy.png', await toPng(drawPanel({ noise: 6 })))).includes('IMG-FLAT'));
});

test('small and wrong-aspect images fail IMG-DIM and IMG-ASPECT', async () => {
  const small = await sharp(await toPng(drawPanel())).resize(800, 600).png().toBuffer();
  assert.ok((await imageRules('small.png', small)).includes('IMG-DIM'));
  const wide = await sharp(await toPng(drawPanel())).resize(1600, 900, { fit: 'fill' }).png().toBuffer();
  assert.ok((await imageRules('wide.png', wide)).includes('IMG-ASPECT'));
});

// ---------- CLI ----------
test('CLI default run exits 0 and --json reports ok', () => {
  const out = JSON.parse(execFileSync(process.execPath, [CLI, '--json'], { encoding: 'utf8' }));
  assert.equal(out.ok, true);
  assert.equal(out.results.length, 2);
});

test('CLI exits 1 on a failing manifest', () => {
  const file = join(tmp, 'cli-bad.json');
  writeFileSync(file, JSON.stringify({ ...sample, styleId: 'other' }));
  assert.equal(spawnSync(process.execPath, [CLI, 'manifest', file]).status, 1);
});

test('vision without GEMINI_API_KEY exits 2 without sending a request', () => {
  const env = { ...process.env };
  delete env.GEMINI_API_KEY;
  const r = spawnSync(process.execPath, [CLI, 'vision', join(STYLE_DIR, 'reference.jpg'), '--json'], { env, encoding: 'utf8' });
  assert.equal(r.status, 2);
  const out = JSON.parse(r.stdout);
  assert.equal(out.results[0].skipped, true);
  assert.equal(out.results[0].issues[0].rule, 'VISION-KEY');
});

// ---------- vision review judgment (no API call) ----------
const goodReview = () => ({
  character: { score: 5, notes: '' },
  flatFill: { score: 5, notes: '' },
  calmMood: { score: 5, notes: '' },
  visibleText: [{ text: '₩30,000,000', misspelled: false, intended: '₩30,000,000', orientation: 'upright' }],
  characterFacing: { direction: 'left', matchesUpperLeftBubble: true, notes: '' },
  verdict: 'pass',
});
const allRules = (issues) => issues.map((i) => `${i.level}:${i.rule}`);

test('upright text and left-facing character pass vision review', () => {
  assert.deepEqual(evaluateVisionReview(goodReview(), spec, { expect: ['₩30,000,000'] }), []);
});

test('upside_down and sideways text fail VISION-ORIENT', () => {
  for (const orientation of ['upside_down', 'sideways']) {
    const review = goodReview();
    review.visibleText[0].orientation = orientation;
    const r = allRules(evaluateVisionReview(review, spec));
    assert.ok(r.includes('error:VISION-ORIENT'), `${orientation}: ${r.join()}`);
  }
});

test('character facing away from the upper-left bubble warns VISION-GAZE', () => {
  const review = goodReview();
  review.characterFacing = { direction: 'right', matchesUpperLeftBubble: false, notes: 'faces the window' };
  const issues = evaluateVisionReview(review, spec);
  assert.deepEqual(allRules(issues), ['warning:VISION-GAZE']);
  assert.deepEqual(rules(issues), []);
});
