#!/usr/bin/env node
// Deterministic linter for comic panels in the ligne-claire-calm-v1 style.
// Usage: node scripts/lint-comic.mjs [manifest <file> | image <file-or-dir> | vision <image>] [--json] [--spec <file>]
// With no mode it lints the sample manifest and the reference image.
// Exit codes: 0 pass (warnings allowed), 1 lint errors, 2 usage error or check not run.
import { createHash } from 'node:crypto';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_SPEC = join(ROOT, 'comic-style/ligne-claire-calm/style-spec.json');
const DEFAULT_MANIFEST = join(ROOT, 'comic-style/ligne-claire-calm/sample-manifest.json');
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

export function loadSpec(path = DEFAULT_SPEC) {
  const spec = JSON.parse(readFileSync(path, 'utf8'));
  spec.__dir = dirname(resolve(path));
  return spec;
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const issue = (rule, message, where, level = 'error') => ({ rule, level, message, ...(where ? { where } : {}) });
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A banned token matches whole-word starts, tolerates space/hyphen/no separator between its words,
// and allows suffixes: "jaw drop" matches "jaw-dropping", "shock" matches "shocked".
const tokenRegex = (token) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${token.split(/\s+/).map(escapeRe).join('[\\s-]*')}`, 'iu');
const HANGUL = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/u;
// Double and curly quotes only; ASCII single quotes double as apostrophes ("the frog's desk").
const QUOTED = /"([^"]+)"|“([^”]+)”|‘([^’]+)’/gu;

function lintKoreanText(text, where, rules, issues) {
  for (const pattern of rules.bannedPhrases) {
    if (new RegExp(pattern, 'u').test(text)) issues.push(issue('KO-003', `AI-slop phrase /${pattern}/ in Korean text`, where));
  }
}

// ---------- manifest ----------
export function lintManifest(manifestPath, spec = loadSpec()) {
  const issues = [];
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  } catch (err) {
    return [issue('SCHEMA-001', `cannot read manifest as JSON: ${err.message}`)];
  }
  const pc = spec.promptContract;
  const ko = pc.koreanLetteringRules;

  if (manifest.styleId !== spec.styleId) {
    issues.push(issue('STYLE-001', `styleId must be "${spec.styleId}", got ${JSON.stringify(manifest.styleId)}`));
  }

  // Reference lock: declared hash, spec hash and file bytes must all agree.
  const ref = manifest.reference ?? {};
  if (typeof ref.path !== 'string' || typeof ref.sha256 !== 'string') {
    issues.push(issue('SCHEMA-001', 'reference.path and reference.sha256 are required strings'));
  } else {
    const refPath = resolve(dirname(resolve(manifestPath)), ref.path);
    if (!existsSync(refPath)) {
      issues.push(issue('REF-001', `reference image not found: ${ref.path}`));
    } else {
      const actual = sha256(readFileSync(refPath));
      if (ref.sha256 !== spec.reference.sha256) {
        issues.push(issue('REF-002', `declared reference sha256 ${ref.sha256} does not match the locked ${spec.reference.sha256}`));
      }
      if (actual !== spec.reference.sha256) {
        issues.push(issue('REF-002', `reference file bytes hash to ${actual}, locked value is ${spec.reference.sha256}`));
      }
    }
  }

  if (!Array.isArray(manifest.panels) || manifest.panels.length === 0) {
    issues.push(issue('SCHEMA-001', 'panels must be a non-empty array'));
    return issues;
  }

  const labelRe = new RegExp(pc.allowedLabelPattern, 'u');
  const krw = pc.koreanCurrency;
  const krwRes = (krw?.bannedPatterns ?? []).map((b) => ({ ...b, re: new RegExp(b.pattern, b.flags ?? 'u') }));
  const lintKrw = (text, field, where) => {
    if (typeof text !== 'string') return;
    for (const b of krwRes) {
      const m = text.match(b.re);
      if (m) issues.push(issue(krw.rule ?? 'TEXT-KRW', `${field} ${JSON.stringify(m[0])}: ${b.message}`, where));
    }
  };
  const moodRes = pc.bannedMood.map((t) => [t, tokenRegex(t)]);
  const offRes = pc.bannedOffStyle.map((t) => [t, tokenRegex(t)]);
  const safety = pc.safetyRule;
  const triggerRes = safety.triggers.map((t) => [t, tokenRegex(t)]);
  const ids = new Set();

  manifest.panels.forEach((panel, index) => {
    const where = `panels[${index}]${panel?.id ? ` (${panel.id})` : ''}`;
    if (typeof panel?.id !== 'string' || !panel.id) issues.push(issue('SCHEMA-001', 'panel.id is required', where));
    else if (ids.has(panel.id)) issues.push(issue('SCHEMA-001', `duplicate panel id ${panel.id}`, where));
    else ids.add(panel.id);
    if (typeof panel?.prompt !== 'string' || !panel.prompt.trim()) {
      issues.push(issue('SCHEMA-001', 'panel.prompt is required', where));
      return;
    }
    const prompt = panel.prompt;
    const lower = prompt.toLowerCase();

    // Korean Won notation: checked in every text field, raster and lettering alike.
    lintKrw(prompt, 'prompt', where);
    if (Array.isArray(panel.labels)) panel.labels.forEach((l, i) => lintKrw(l, `labels[${i}]`, where));
    lintKrw(panel.caption, 'caption', where);
    if (Array.isArray(panel.dialogue)) panel.dialogue.forEach((d, i) => lintKrw(d?.text, `dialogue[${i}].text`, where));
    lintKrw(panel.alt, 'alt', where);

    for (const concept of pc.requiredConcepts) {
      if (!concept.anyOf.some((p) => lower.includes(p.toLowerCase()))) {
        issues.push(issue('STYLE-002', `prompt lacks required concept "${concept.id}" (any of: ${concept.anyOf.join(' | ')})`, where));
      }
    }
    for (const concept of spec.character.requiredConcepts) {
      if (!concept.anyOf.some((p) => lower.includes(p.toLowerCase()))) {
        issues.push(issue('CHAR-001', `prompt lacks character lock "${concept.id}" (any of: ${concept.anyOf.join(' | ')})`, where));
      }
    }
    for (const [token, re] of offRes) {
      if (re.test(prompt)) issues.push(issue('STYLE-003', `off-style token "${token}" in prompt`, where));
    }
    for (const [token, re] of moodRes) {
      if (re.test(prompt)) issues.push(issue('MOOD-001', `banned mood token "${token}" in prompt`, where));
    }

    // Raster text: only short tokens declared in labels may be drawn.
    const labels = panel.labels ?? [];
    if (!Array.isArray(labels)) issues.push(issue('SCHEMA-001', 'panel.labels must be an array', where));
    else {
      if (labels.length > pc.maxLabelsPerPanel) {
        issues.push(issue('TEXT-004', `${labels.length} labels; at most ${pc.maxLabelsPerPanel} per panel`, where));
      }
      for (const label of labels) {
        if (typeof label !== 'string' || !labelRe.test(label) || [...label].length > pc.maxLabelLength) {
          issues.push(issue('TEXT-001', `label ${JSON.stringify(label)} is not a short numeric/unit/model token`, where));
        }
      }
    }
    if (HANGUL.test(prompt)) {
      issues.push(issue('TEXT-002', 'Hangul in the raster prompt; put Korean in caption/dialogue', where));
    }
    for (const m of prompt.matchAll(QUOTED)) {
      const quoted = m[1] ?? m[2] ?? m[3];
      if (!labels.includes(quoted)) {
        issues.push(issue('TEXT-003', `quoted text ${JSON.stringify(quoted)} in prompt is not a declared label`, where));
      }
    }

    const triggered = triggerRes.filter(([, re]) => re.test(prompt)).map(([t]) => t);
    if (triggered.length && !safety.requiresAnyOf.some((p) => lower.includes(p.toLowerCase()))) {
      issues.push(issue('SAFE-001', `prompt mentions ${triggered.join(', ')} but not ${safety.requiresAnyOf.join(' or ')}`, where));
    }

    // Korean lettering lives outside the raster.
    let lineCount = 0;
    const checkLines = (text, field) => {
      if (typeof text !== 'string') {
        issues.push(issue('SCHEMA-001', `${field} must be a string`, where));
        return;
      }
      for (const line of text.split('\n')) {
        lineCount += 1;
        const len = [...line].length;
        if (len > ko.maxCharsPerLine) {
          issues.push(issue('KO-001', `${field} line has ${len} chars; max ${ko.maxCharsPerLine}: ${JSON.stringify(line)}`, where));
        }
      }
      lintKoreanText(text, `${where} ${field}`, ko, issues);
    };
    if (panel.caption !== undefined) checkLines(panel.caption, 'caption');
    if (panel.dialogue !== undefined) {
      if (!Array.isArray(panel.dialogue)) issues.push(issue('SCHEMA-001', 'dialogue must be an array of {speaker, text}', where));
      else panel.dialogue.forEach((d, i) => checkLines(d?.text, `dialogue[${i}].text`));
    }
    if (lineCount > ko.maxLinesPerPanel) {
      issues.push(issue('KO-002', `${lineCount} lettering lines; max ${ko.maxLinesPerPanel} per panel`, where));
    }
    if (typeof panel.alt !== 'string' || !panel.alt.trim()) {
      issues.push(issue('A11Y-001', 'alt text is required so the post reads with images off', where));
    } else lintKoreanText(panel.alt, `${where} alt`, ko, issues);
  });
  return issues;
}

// ---------- image ----------
export function sniffFormat(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return 'unknown';
}
const EXT_FORMAT = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.png': 'png', '.webp': 'webp' };

const linearize = (c) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const relLum = (r, g, b) => 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
const contrast = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const hexRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// All metrics are computed on an sRGB copy scaled to analysisWidth, so they do not depend on the source size.
export async function analyzePixels(buf, t) {
  const { data, info } = await sharp(buf)
    .flatten({ background: '#ffffff' })
    .resize({ width: t.analysisWidth })
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;
  const ch = info.channels;
  const N = W * H;
  const L = new Float32Array(N);
  let sumL = 0, highSat = 0, gray = 0, ink = 0;
  let sRg = 0, sYb = 0, sRg2 = 0, sYb2 = 0;
  for (let i = 0; i < N; i++) {
    const r = data[i * ch], g = data[i * ch + 1], b = data[i * ch + 2];
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    L[i] = l;
    sumL += l;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    if (mx >= t.highSaturation.minValue && (mx - mn) / mx > t.highSaturation.minSaturation) highSat++;
    if (mx - mn < t.grayPixelMaxChroma) gray++;
    if (l < t.inkLumaMax) ink++;
    const rg = r - g, yb = 0.5 * (r + g) - b;
    sRg += rg; sYb += yb; sRg2 += rg * rg; sYb2 += yb * yb;
  }
  const mRg = sRg / N, mYb = sYb / N;
  const colorfulness =
    Math.hypot(Math.sqrt(Math.max(0, sRg2 / N - mRg * mRg)), Math.sqrt(Math.max(0, sYb2 / N - mYb * mYb))) +
    0.3 * Math.hypot(mRg, mYb);

  let flat = 0, inner = 0;
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      inner++;
      if (Math.hypot(L[i + 1] - L[i - 1], L[i + W] - L[i - W]) < t.flatGradientMax) flat++;
    }
  }

  const z = t.safeZone;
  const x0 = Math.max(1, Math.floor(W * z.x[0])), x1 = Math.min(W - 1, Math.floor(W * z.x[1]));
  const y0 = Math.max(1, Math.floor(H * z.y[0])), y1 = Math.min(H - 1, Math.floor(H * z.y[1]));
  const textLum = relLum(...hexRgb(z.textColor));
  let zn = 0, zs = 0, zs2 = 0, zEdge = 0, zLegible = 0, zr = 0, zg = 0, zb = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = y * W + x;
      const r = data[i * ch], g = data[i * ch + 1], b = data[i * ch + 2];
      zn++; zs += L[i]; zs2 += L[i] * L[i]; zr += r; zg += g; zb += b;
      if (Math.hypot(L[i + 1] - L[i - 1], L[i + W] - L[i - W]) > z.edgeGradientMin) zEdge++;
      if (contrast(relLum(r, g, b), textLum) >= z.minContrast) zLegible++;
    }
  }
  const zMean = zs / zn;
  const round = (v, d = 4) => Number(v.toFixed(d));
  return {
    meanLuma: round(sumL / N, 1),
    highSaturationRatio: round(highSat / N),
    colorfulness: round(colorfulness, 1),
    grayRatio: round(gray / N),
    inkRatio: round(ink / N),
    flatRatio: round(flat / inner),
    zoneMeanLuma: round(zMean, 1),
    zoneLumaStd: round(Math.sqrt(Math.max(0, zs2 / zn - zMean * zMean)), 1),
    zoneEdgeRatio: round(zEdge / zn),
    zoneMeanContrast: round(contrast(relLum(zr / zn, zg / zn, zb / zn), textLum), 2),
    zoneLegibleRatio: round(zLegible / zn),
  };
}

export async function lintImage(path, spec = loadSpec()) {
  const issues = [];
  const t = spec.imageThresholds;
  const buf = readFileSync(path);
  const ext = extname(path).toLowerCase();
  const format = sniffFormat(buf);
  if (EXT_FORMAT[ext] !== format) {
    issues.push(issue('IMG-MIME', `extension ${ext || '(none)'} but bytes are ${format}`));
  }
  if (format === 'unknown') return { issues, metrics: null };

  const size = buf.length;
  if (size > spec.fileSize.errorBytes) issues.push(issue('IMG-SIZE', `${size} bytes exceeds ${spec.fileSize.errorBytes}`));
  else if (size > spec.fileSize.warnBytes) {
    issues.push(issue('IMG-SIZE', `${size} bytes exceeds the ${spec.fileSize.warnBytes}-byte web budget; compress before publishing`, null, 'warning'));
  }

  let meta;
  try {
    meta = await sharp(buf).metadata();
  } catch (err) {
    issues.push(issue('IMG-READ', `cannot decode image: ${err.message}`));
    return { issues, metrics: null };
  }
  const r = spec.reference;
  if (meta.width < r.minWidth || meta.height < r.minHeight) {
    issues.push(issue('IMG-DIM', `${meta.width}x${meta.height} is below ${r.minWidth}x${r.minHeight}`));
  }
  const aspect = meta.width / meta.height;
  if (Math.abs(aspect - r.aspectRatio) > r.aspectTolerance) {
    issues.push(issue('IMG-ASPECT', `aspect ${aspect.toFixed(4)} outside ${r.aspectRatio} ± ${r.aspectTolerance}`));
  }

  const m = await analyzePixels(buf, t);
  const check = (rule, ok, message) => { if (!ok) issues.push(issue(rule, message)); };
  check('IMG-LUMA', m.meanLuma >= t.meanLuma.min && m.meanLuma <= t.meanLuma.max,
    `mean luma ${m.meanLuma} outside [${t.meanLuma.min}, ${t.meanLuma.max}] (too dark or washed out)`);
  check('IMG-NEON', m.highSaturationRatio <= t.highSaturationRatio.max,
    `high-saturation ratio ${m.highSaturationRatio} > ${t.highSaturationRatio.max} (neon/oversaturated)`);
  check('IMG-MONO', m.colorfulness >= t.colorfulness.min && m.grayRatio <= t.grayRatio.max,
    `colorfulness ${m.colorfulness} (min ${t.colorfulness.min}), gray ratio ${m.grayRatio} (max ${t.grayRatio.max}): monochrome or near-gray`);
  check('IMG-INK', m.inkRatio >= t.inkRatio.min && m.inkRatio <= t.inkRatio.max,
    `ink ratio ${m.inkRatio} outside [${t.inkRatio.min}, ${t.inkRatio.max}] (missing crisp outlines or heavy black fills)`);
  check('IMG-FLAT', m.flatRatio >= t.flatRatio.min,
    `flat-fill ratio ${m.flatRatio} < ${t.flatRatio.min} (textured, hatched or painterly fills)`);
  const z = t.safeZone;
  check('IMG-ZONE-LUMA', m.zoneMeanLuma >= z.minMeanLuma, `lettering zone mean luma ${m.zoneMeanLuma} < ${z.minMeanLuma}`);
  check('IMG-ZONE-CLUTTER', m.zoneLumaStd <= z.maxLumaStd && m.zoneEdgeRatio <= z.maxEdgeRatio,
    `lettering zone std ${m.zoneLumaStd} (max ${z.maxLumaStd}), edge ratio ${m.zoneEdgeRatio} (max ${z.maxEdgeRatio}): cluttered`);
  check('IMG-ZONE-CONTRAST', m.zoneMeanContrast >= z.minContrast && m.zoneLegibleRatio >= z.minLegibleRatio,
    `contrast vs ${z.textColor} ${m.zoneMeanContrast}:1 (min ${z.minContrast}), legible pixels ${m.zoneLegibleRatio} (min ${z.minLegibleRatio})`);
  return { issues, metrics: { width: meta.width, height: meta.height, bytes: size, format, ...m } };
}

function listImages(target) {
  if (!statSync(target).isDirectory()) return [target];
  return readdirSync(target)
    .filter((f) => IMAGE_EXTS.has(extname(f).toLowerCase()))
    .sort()
    .map((f) => join(target, f));
}

// ---------- vision (optional, costs an API call) ----------
const VISION_RUBRIC = `You are a strict comic style reviewer. Image 1 is the locked style reference; use it for style and character only, never for text (its own labels may be misspelled). Image 2 is the candidate panel.
Return JSON only with this shape:
{"character":{"score":0-5,"notes":""},"flatFill":{"score":0-5,"notes":""},"calmMood":{"score":0-5,"notes":""},
 "visibleText":[{"text":"exact transcription","misspelled":true|false,"intended":"likely intended spelling","orientation":"upright"|"upside_down"|"sideways"}],
 "characterFacing":{"direction":"left"|"front"|"right","matchesUpperLeftBubble":true|false,"notes":""},"verdict":"pass"|"fail"}
character: same green frog engineer with round thin dark glasses, relaxed shirt or cardigan, calm wry smile; no popping eyes or panic.
flatFill: Franco-Belgian ligne claire, even-weight clean ink outlines, flat pastel or earth fills, no hatching, watercolor, halftone or painterly texture.
calmMood: calm, unhurried home workshop; no shock, sweat drops, speed lines or explosions.
visibleText: transcribe every visible text token in image 2 character by character, including misspellings; never correct them.
orientation: judge each token strictly from the viewer's perspective, not the character's. "upright" means the text runs horizontally left-to-right and reads normally to the viewer, rotated at most 15 degrees. "upside_down" means it is rotated about 180 degrees, for example written to face a character sitting across the desk. "sideways" means it runs vertically or is rotated about 90 degrees, for example on a hanging tag. If unsure between upright and another value, choose the other value.
characterFacing: direction is where the frog's face points from the viewer's perspective ("left" means toward the left edge of the image). Korean speech lettering is placed later in the empty upper-left corner with a tail to the frog's mouth. matchesUpperLeftBubble is true only if the frog faces left, faces the viewer, or looks at a prop on the left side, so that a tail from the upper-left reaches the face or mouth rather than the back of the head.`;

// Pure judgment of a parsed vision review; exported for tests.
export function evaluateVisionReview(review, spec, { expect } = {}) {
  const issues = [];
  const min = spec.vision.minScore;
  for (const key of ['character', 'flatFill', 'calmMood']) {
    const score = review?.[key]?.score;
    if (typeof score !== 'number' || score < min) {
      issues.push(issue(`VISION-${key.toUpperCase()}`, `${key} score ${score} < ${min}: ${review?.[key]?.notes ?? ''}`));
    }
  }
  for (const tok of review?.visibleText ?? []) {
    if (tok.misspelled) issues.push(issue('VISION-SPELL', `visible text ${JSON.stringify(tok.text)} looks misspelled (intended ${JSON.stringify(tok.intended)})`));
    else if (expect && !expect.includes(tok.text)) issues.push(issue('VISION-TEXT', `visible text ${JSON.stringify(tok.text)} is not in --expect`));
    if (tok.orientation === 'upside_down' || tok.orientation === 'sideways') {
      issues.push(issue('VISION-ORIENT', `visible text ${JSON.stringify(tok.text)} is ${tok.orientation}; prop text must read upright left-to-right for the viewer (±15°)`));
    }
  }
  const facing = review?.characterFacing;
  if (facing?.matchesUpperLeftBubble === false) {
    issues.push(issue('VISION-GAZE', `character faces ${facing.direction ?? 'unknown'}; an upper-left bubble tail may not reach the face: ${facing.notes ?? ''}`, null, 'warning'));
  }
  return issues;
}

export async function lintVision(imagePath, spec, { model, expect } = {}) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return {
      skipped: true,
      issues: [issue('VISION-KEY', 'GEMINI_API_KEY is not set; no request was sent. Export the key in this shell and rerun, or rely on the manifest and image checks.', null, 'warning')],
    };
  }
  const part = (p) => {
    const b = readFileSync(p);
    const fmt = sniffFormat(b);
    return { inline_data: { mime_type: `image/${fmt === 'unknown' ? 'jpeg' : fmt}`, data: b.toString('base64') } };
  };
  const refPath = join(spec.__dir, spec.reference.path);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: VISION_RUBRIC }, part(refPath), part(imagePath)] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0 },
    }),
  });
  if (!res.ok) return { issues: [issue('VISION-HTTP', `Gemini returned HTTP ${res.status}`)] };
  const body = await res.json();
  let review;
  try {
    review = JSON.parse(body?.candidates?.[0]?.content?.parts?.[0]?.text ?? '');
  } catch {
    return { issues: [issue('VISION-PARSE', 'model response was not the requested JSON')] };
  }
  return { issues: evaluateVisionReview(review, spec, { expect }), review };
}

// ---------- CLI ----------
function report(results, json) {
  const errors = results.reduce((n, r) => n + r.issues.filter((i) => i.level === 'error').length, 0);
  if (json) {
    process.stdout.write(`${JSON.stringify({ ok: errors === 0, errors, results }, null, 2)}\n`);
  } else {
    for (const r of results) {
      const errs = r.issues.filter((i) => i.level === 'error').length;
      console.log(`${r.skipped ? 'SKIP' : errs ? 'FAIL' : 'PASS'}  ${r.mode}  ${r.target}`);
      for (const i of r.issues) console.log(`  ${i.level === 'error' ? 'error' : 'warn '} ${i.rule}${i.where ? ` [${i.where}]` : ''}: ${i.message}`);
      if (r.metrics) console.log(`  metrics ${JSON.stringify(r.metrics)}`);
    }
  }
  return errors;
}

async function main(argv) {
  const json = argv.includes('--json');
  const opt = (name) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const positional = argv.filter((a, i) => !a.startsWith('--') && !['--spec', '--model', '--expect'].includes(argv[i - 1]));
  const spec = loadSpec(opt('--spec') ?? DEFAULT_SPEC);
  const [mode, target] = positional;
  const results = [];

  if (!mode) {
    results.push({ mode: 'manifest', target: DEFAULT_MANIFEST, issues: lintManifest(DEFAULT_MANIFEST, spec) });
    const refPath = join(spec.__dir, spec.reference.path);
    results.push({ mode: 'image', target: refPath, ...(await lintImage(refPath, spec)) });
  } else if (mode === 'manifest' && target) {
    results.push({ mode, target, issues: lintManifest(target, spec) });
  } else if (mode === 'image' && target) {
    for (const file of listImages(target)) results.push({ mode, target: file, ...(await lintImage(file, spec)) });
  } else if (mode === 'vision' && target) {
    const expect = opt('--expect')?.split('|').map((s) => s.trim()).filter(Boolean);
    const r = await lintVision(target, spec, { model: opt('--model') ?? spec.vision.defaultModel, expect });
    results.push({ mode, target, ...r });
    const errors = report(results, json);
    return r.skipped ? 2 : errors ? 1 : 0;
  } else {
    console.error('usage: lint-comic.mjs [manifest <file> | image <file-or-dir> | vision <image> [--model m] [--expect "a|b"]] [--json] [--spec file]');
    return 2;
  }
  return report(results, json) ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then(
    (code) => { process.exitCode = code; },
    (err) => { console.error(`lint-comic: ${err.message}`); process.exitCode = 2; },
  );
}
