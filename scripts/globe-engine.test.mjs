import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = path.resolve(import.meta.dirname, '..');
const WASM_PATH = path.join(ROOT, 'public/streams/globe-engine.wasm');
const STREAMS_PATH = path.join(ROOT, 'src/data/streams.json');
const EARTH_TEX_PATH = path.join(ROOT, 'public/streams/earth-sdf-2048.webp');

test('globe-engine.wasm exists, stays lightweight (<25KB), and exposes expected ABI', async () => {
  const bytes = fs.readFileSync(WASM_PATH);
  assert.ok(bytes.byteLength > 1000 && bytes.byteLength < 25_000, `Unexpected wasm size: ${bytes.byteLength}`);
  assert.ok(fs.existsSync(EARTH_TEX_PATH), 'Offline-baked earth-sdf-2048.webp must exist');

  const { instance } = await WebAssembly.instantiate(bytes, {});
  const ex = instance.exports;
  const base = ex.ge_mem() >>> 0;
  const u32 = new Uint32Array(ex.memory.buffer, base, 704);
  const f32 = new Float32Array(ex.memory.buffer, base, 704);
  const u8 = new Uint8Array(ex.memory.buffer, base, 2816);

  // Magic 'GEO1' & ABI 1
  assert.equal(u32[0], 0x314f4547);
  assert.equal(u32[1], 1);

  const streams = JSON.parse(fs.readFileSync(STREAMS_PATH, 'utf8'));
  assert.equal(streams.length, 25);

  const latView = new Float32Array(ex.memory.buffer, base + 256, 64);
  const lonView = new Float32Array(ex.memory.buffer, base + 512, 64);
  for (let i = 0; i < streams.length; i++) {
    latView[i] = streams[i].coordinate.latitude;
    lonView[i] = streams[i].coordinate.longitude;
  }
  assert.equal(ex.ge_init(streams.length) >>> 0, 25);

  // June solstice 2026-06-21T08:24:00Z -> subsolar latitude ~ +23.44 deg
  const solsticeMs = Date.UTC(2026, 5, 21, 8, 24, 0);
  ex.ge_sun(solsticeMs);
  const subLat = f32[10];
  assert.ok(Math.abs(subLat - 23.44) < 0.2, `Expected ~+23.44° at June solstice, got ${subLat}`);

  // December solstice 2026-12-21T20:50:00Z -> subsolar latitude ~ -23.44 deg
  const decSolsticeMs = Date.UTC(2026, 11, 21, 20, 50, 0);
  ex.ge_sun(decSolsticeMs);
  const decSubLat = f32[10];
  assert.ok(Math.abs(decSubLat + 23.44) < 0.2, `Expected ~-23.44° at Dec solstice, got ${decSubLat}`);

  // Critically-damped spring converges smoothly to Namib Desert without NaN
  const namib = streams[0];
  ex.ge_fly_to(namib.coordinate.latitude, namib.coordinate.longitude, 1.9);
  for (let step = 0; step < 240; step++) {
    if (ex.ge_step(1 / 60) === 0) break;
  }
  assert.ok(Math.abs(f32[16] - namib.coordinate.latitude) < 0.1, `lat did not settle: ${f32[16]}`);
  assert.ok(Math.abs(f32[18] - 1.9) < 0.05, `dist did not settle: ${f32[18]}`);

  // Projection culls back hemisphere and renders front sites
  f32[6] = 1000;
  f32[7] = 700;
  f32[8] = 2;
  f32[9] = 34;
  u8.fill(100, 2752, 2752 + 25);
  const visible = ex.ge_project() >>> 0;
  assert.ok(visible >= 1 && visible <= 25, `Expected 1..25 visible markers, got ${visible}`);
});
