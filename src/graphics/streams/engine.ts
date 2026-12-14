/**
 * Zero-GC typed-array bridge to `public/streams/globe-engine.wasm` (Zig 0.17.0 wasm32-freestanding)
 * with a bit-compatible pure TypeScript reference fallback (`createReferenceEngine`).
 */

export const MAX_SITES = 64;
const STATE_BYTES = 2816;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export interface GlobeEngineViews {
  u32: Uint32Array;
  f64: Float64Array;
  f32: Float32Array;
  u8: Uint8Array;
  // Slice views into the fixed 2,816-byte shared struct
  latDeg: Float32Array;
  lonDeg: Float32Array;
  siteXYZ: Float32Array;
  sx: Float32Array;
  sy: Float32Array;
  depth: Float32Array;
  sunElevDeg: Float32Array;
  phase: Uint8Array;
  visibility: Uint8Array;
  clusterInfo: Uint8Array;
  priority: Uint8Array;
  viewProj: Float32Array;
  eye: Float32Array;
  sunDir: Float32Array;
}

export interface GlobeEngine {
  readonly backend: 'wasm' | 'js-fallback';
  readonly views: GlobeEngineViews;
  init(count: number): number;
  sun(unixMs: number): void;
  flyTo(lat: number, lon: number, dist: number): void;
  orbit(dlat: number, dlon: number, dzoom: number): void;
  step(dt: number): number;
  project(): number;
  pick(x: number, y: number): number;
  setViewport(vw: number, vh: number, dpr: number, fovYDeg?: number): void;
  setReducedMotion(enabled: boolean): void;
  getSubsolar(): { lat: number; lon: number };
  getCamera(): { lat: number; lon: number; dist: number };
  setCameraImmediate(lat: number, lon: number, dist: number): void;
}

function buildViews(buffer: ArrayBuffer, baseOffset: number): GlobeEngineViews {
  return {
    u32: new Uint32Array(buffer, baseOffset, STATE_BYTES / 4),
    f64: new Float64Array(buffer, baseOffset, STATE_BYTES / 8),
    f32: new Float32Array(buffer, baseOffset, STATE_BYTES / 4),
    u8: new Uint8Array(buffer, baseOffset, STATE_BYTES),
    sunDir: new Float32Array(buffer, baseOffset + 48, 3),
    eye: new Float32Array(buffer, baseOffset + 104, 3),
    viewProj: new Float32Array(buffer, baseOffset + 128, 16),
    latDeg: new Float32Array(buffer, baseOffset + 256, MAX_SITES),
    lonDeg: new Float32Array(buffer, baseOffset + 512, MAX_SITES),
    siteXYZ: new Float32Array(buffer, baseOffset + 768, MAX_SITES * 3),
    sx: new Float32Array(buffer, baseOffset + 1536, MAX_SITES),
    sy: new Float32Array(buffer, baseOffset + 1792, MAX_SITES),
    depth: new Float32Array(buffer, baseOffset + 2048, MAX_SITES),
    sunElevDeg: new Float32Array(buffer, baseOffset + 2304, MAX_SITES),
    phase: new Uint8Array(buffer, baseOffset + 2560, MAX_SITES),
    visibility: new Uint8Array(buffer, baseOffset + 2624, MAX_SITES),
    clusterInfo: new Uint8Array(buffer, baseOffset + 2688, MAX_SITES),
    priority: new Uint8Array(buffer, baseOffset + 2752, MAX_SITES),
  };
}

function wrapHelpers(
  backend: 'wasm' | 'js-fallback',
  views: GlobeEngineViews,
  core: {
    init(n: number): number;
    sun(ms: number): void;
    flyTo(lat: number, lon: number, dist: number): void;
    orbit(dlat: number, dlon: number, dzoom: number): void;
    step(dt: number): number;
    project(): number;
    pick(x: number, y: number): number;
  },
): GlobeEngine {
  return {
    backend,
    views,
    init: core.init,
    sun: core.sun,
    flyTo: core.flyTo,
    orbit: core.orbit,
    step: core.step,
    project: core.project,
    pick: core.pick,
    setViewport(vw, vh, dpr, fovYDeg = 34) {
      views.f32[6] = vw;
      views.f32[7] = vh;
      views.f32[8] = dpr;
      views.f32[9] = fovYDeg;
    },
    setReducedMotion(enabled) {
      if (enabled) {
        views.u32[3] |= 1;
      } else {
        views.u32[3] &= ~1;
      }
    },
    getSubsolar() {
      return { lat: views.f32[10], lon: views.f32[11] };
    },
    getCamera() {
      return { lat: views.f32[16], lon: views.f32[17], dist: views.f32[18] };
    },
    setCameraImmediate(lat, lon, dist) {
      views.f32[16] = lat;
      views.f32[17] = lon;
      views.f32[18] = dist;
      views.f32[19] = 0;
      views.f32[20] = 0;
      views.f32[21] = 0;
      views.f32[22] = lat;
      views.f32[23] = lon;
      views.f32[24] = dist;
      views.u32[50] = 0;
    },
  };
}

interface RawWasmExports {
  memory: WebAssembly.Memory;
  ge_mem(): number;
  ge_init(n: number): number;
  ge_sun(unixMs: number): void;
  ge_fly_to(lat: number, lon: number, dist: number): void;
  ge_orbit(dlat: number, dlon: number, dzoom: number): void;
  ge_step(dt: number): number;
  ge_project(): number;
  ge_pick(x: number, y: number): number;
}

export async function loadGlobeEngine(wasmUrl = '/streams/globe-engine.wasm?v=1'): Promise<GlobeEngine> {
  try {
    const response = await fetch(wasmUrl);
    if (!response.ok) {
      throw new Error(`WASM HTTP ${response.status}`);
    }
    const mime = response.headers.get('content-type')?.split(';')[0].trim();
    let result: WebAssembly.WebAssemblyInstantiatedSource;
    if (typeof WebAssembly.instantiateStreaming === 'function' && mime === 'application/wasm') {
      result = await WebAssembly.instantiateStreaming(response, {});
    } else {
      result = await WebAssembly.instantiate(await response.arrayBuffer(), {});
    }
    const exports = result.instance.exports as unknown as RawWasmExports;
    const basePtr = exports.ge_mem() >>> 0;
    const views = buildViews(exports.memory.buffer, basePtr);
    if (views.u32[0] !== 0x314f4547 || views.u32[1] !== 1) {
      throw new Error('Unexpected globe-engine.wasm ABI magic');
    }
    return wrapHelpers('wasm', views, {
      init: (n) => exports.ge_init(n) >>> 0,
      sun: (ms) => exports.ge_sun(ms),
      flyTo: (lat, lon, dist) => exports.ge_fly_to(lat, lon, dist),
      orbit: (dlat, dlon, dzoom) => exports.ge_orbit(dlat, dlon, dzoom),
      step: (dt) => exports.ge_step(dt) >>> 0,
      project: () => exports.ge_project() >>> 0,
      pick: (x, y) => exports.ge_pick(x, y),
    });
  } catch (err) {
    console.warn('[Streams] Falling back to JS reference globe engine:', err);
    return createReferenceEngine();
  }
}

/** Pure TypeScript mirror of `wasm/globe-engine/src/main.zig` for graceful fallback and parity tests. */
export function createReferenceEngine(): GlobeEngine {
  const buffer = new ArrayBuffer(STATE_BYTES);
  const views = buildViews(buffer, 0);
  views.u32[0] = 0x314f4547;
  views.u32[1] = 1;
  views.f32[6] = 800;
  views.f32[7] = 600;
  views.f32[8] = 1;
  views.f32[9] = 34;
  views.f32[16] = 18;
  views.f32[17] = 0;
  views.f32[18] = 3.05;
  views.f32[22] = 18;
  views.f32[23] = 0;
  views.f32[24] = 3.05;
  views.f32[25] = 4.6;

  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
  const wrapLon = (lon: number) => {
    let x = lon;
    while (x > 180) x -= 360;
    while (x < -180) x += 360;
    return x;
  };
  const latLonToXYZ = (lat: number, lon: number): [number, number, number] => {
    const phi = lat * DEG2RAD;
    const lam = lon * DEG2RAD;
    const cp = Math.cos(phi);
    return [cp * Math.cos(lam), Math.sin(phi), -cp * Math.sin(lam)];
  };

  return wrapHelpers('js-fallback', views, {
    init(n) {
      const count = Math.min(n >>> 0, MAX_SITES);
      views.u32[2] = count;
      for (let i = 0; i < count; i++) {
        const [x, y, z] = latLonToXYZ(views.latDeg[i], views.lonDeg[i]);
        views.siteXYZ[i * 3] = x;
        views.siteXYZ[i * 3 + 1] = y;
        views.siteXYZ[i * 3 + 2] = z;
      }
      return count;
    },
    sun(unixMs) {
      views.f64[2] = unixMs;
      const jd = unixMs / 86_400_000 + 2_440_587.5;
      const d = jd - 2_451_545.0;
      const gDeg = (((357.529 + 0.98560028 * d) % 360) + 360) % 360;
      const qDeg = (((280.459 + 0.98564736 * d) % 360) + 360) % 360;
      const g = gDeg * DEG2RAD;
      const lDeg = (((qDeg + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) % 360) + 360) % 360;
      const l = lDeg * DEG2RAD;
      const eps = (23.439 - 0.00000036 * d) * DEG2RAD;
      const sinL = Math.sin(l);
      const cosL = Math.cos(l);
      const raRad = Math.atan2(Math.cos(eps) * sinL, cosL);
      const decRad = Math.asin(Math.sin(eps) * sinL);
      const gmstH = (((18.697374558 + 24.06570982441908 * d) % 24) + 24) % 24;
      const subLon = wrapLon(raRad * RAD2DEG - gmstH * 15);
      const subLat = decRad * RAD2DEG;
      views.f32[10] = subLat;
      views.f32[11] = subLon;
      const [sx, sy, sz] = latLonToXYZ(subLat, subLon);
      views.sunDir[0] = sx;
      views.sunDir[1] = sy;
      views.sunDir[2] = sz;
      const count = Math.min(views.u32[2], MAX_SITES);
      for (let i = 0; i < count; i++) {
        const dot = clamp(
          views.siteXYZ[i * 3] * sx + views.siteXYZ[i * 3 + 1] * sy + views.siteXYZ[i * 3 + 2] * sz,
          -1,
          1,
        );
        const elev = Math.asin(dot) * RAD2DEG;
        views.sunElevDeg[i] = elev;
        views.phase[i] = elev < -6 ? 0 : elev < -0.833 ? 1 : elev < 6 ? 2 : 3;
      }
    },
    flyTo(lat, lon, dist) {
      const targetLat = clamp(lat, -82, 82);
      const diff = wrapLon(lon - views.f32[17]);
      const targetLon = views.f32[17] + diff;
      const targetDist = clamp(dist, 1.25, 4.4);
      if ((views.u32[3] & 1) !== 0) {
        views.f32[16] = targetLat;
        views.f32[17] = wrapLon(targetLon);
        views.f32[18] = targetDist;
        views.f32[22] = targetLat;
        views.f32[23] = views.f32[17];
        views.f32[24] = targetDist;
        views.f32[19] = 0;
        views.f32[20] = 0;
        views.f32[21] = 0;
        views.u32[50] = 0;
        return;
      }
      views.f32[22] = targetLat;
      views.f32[23] = targetLon;
      views.f32[48] = targetDist;
      const dlat = targetLat - views.f32[16];
      const ang = Math.hypot(dlat, diff);
      if (ang > 55) {
        const lift = clamp(Math.max(targetDist, 1.55 + (ang / 180) * 1.45), 1.45, 3.6);
        views.f32[49] = lift;
        views.f32[24] = lift;
        views.u32[50] = 1;
      } else {
        views.f32[24] = targetDist;
        views.u32[50] = 0;
      }
    },
    orbit(dlat, dlon, dzoom) {
      views.f32[16] = clamp(views.f32[16] + dlat, -82, 82);
      views.f32[17] = wrapLon(views.f32[17] + dlon);
      views.f32[18] = clamp(views.f32[18] + dzoom, 1.25, 4.4);
      views.f32[22] = views.f32[16];
      views.f32[23] = views.f32[17];
      views.f32[24] = views.f32[18];
      views.f32[19] = 0;
      views.f32[20] = 0;
      views.f32[21] = 0;
      views.u32[50] = 0;
    },
    step(dtRaw) {
      const dt = clamp(dtRaw, 0, 0.1);
      if (dt <= 0) return 0;
      if (views.u32[50] !== 0) {
        const elat = views.f32[22] - views.f32[16];
        const elon = views.f32[23] - views.f32[17];
        if (Math.hypot(elat, elon) < 22) {
          views.f32[24] = views.f32[48];
          views.u32[50] = 0;
        }
      }
      const w = clamp(views.f32[25], 1, 18);
      const spring = (xi: number, vi: number, ti: number) => {
        const c1 = views.f32[xi] - views.f32[ti];
        const c2 = views.f32[vi] + w * c1;
        const e = Math.exp(-w * dt);
        views.f32[xi] = views.f32[ti] + (c1 + c2 * dt) * e;
        views.f32[vi] = (views.f32[vi] - w * c2 * dt) * e;
      };
      spring(16, 19, 22);
      spring(17, 20, 23);
      spring(18, 21, 24);
      const err =
        Math.abs(views.f32[16] - views.f32[22]) +
        Math.abs(views.f32[17] - views.f32[23]) +
        Math.abs(views.f32[18] - views.f32[24]) * 20;
      const spd = Math.abs(views.f32[19]) + Math.abs(views.f32[20]) + Math.abs(views.f32[21]) * 20;
      if (err < 0.015 && spd < 0.015 && views.u32[50] === 0) {
        views.f32[16] = views.f32[22];
        views.f32[17] = wrapLon(views.f32[23]);
        views.f32[23] = views.f32[17];
        views.f32[18] = views.f32[24];
        views.f32[19] = 0;
        views.f32[20] = 0;
        views.f32[21] = 0;
        return 0;
      }
      return 1;
    },
    project() {
      const [dx, dy, dz] = latLonToXYZ(views.f32[16], views.f32[17]);
      const dist = views.f32[18];
      const ex = dx * dist;
      const ey = dy * dist;
      const ez = dz * dist;
      views.eye[0] = ex;
      views.eye[1] = ey;
      views.eye[2] = ez;

      const norm = (x: number, y: number, z: number): [number, number, number] => {
        const l = Math.hypot(x, y, z) || 1;
        return [x / l, y / l, z / l];
      };
      const f = norm(-ex, -ey, -ez);
      const s = norm(f[1] * 0 - f[2] * 1, f[2] * 0 - f[0] * 0, f[0] * 1 - f[1] * 0);
      const u: [number, number, number] = [
        s[1] * f[2] - s[2] * f[1],
        s[2] * f[0] - s[0] * f[2],
        s[0] * f[1] - s[1] * f[0],
      ];
      const view = [
        s[0], u[0], -f[0], 0,
        s[1], u[1], -f[1], 0,
        s[2], u[2], -f[2], 0,
        -(s[0] * ex + s[1] * ey + s[2] * ez),
        -(u[0] * ex + u[1] * ey + u[2] * ez),
        f[0] * ex + f[1] * ey + f[2] * ez,
        1,
      ];
      const vw = Math.max(1, views.f32[6]);
      const vh = Math.max(1, views.f32[7]);
      const tanHalf = Math.tan(clamp(views.f32[9], 15, 90) * DEG2RAD * 0.5);
      const near = 0.05;
      const far = 25;
      const p00 = 1 / ((vw / vh) * tanHalf);
      const p11 = 1 / tanHalf;
      const p22 = -(far + near) / (far - near);
      const p32 = -(2 * far * near) / (far - near);
      for (let col = 0; col < 4; col++) {
        const vx = view[col * 4];
        const vy = view[col * 4 + 1];
        const vz = view[col * 4 + 2];
        const vwc = view[col * 4 + 3];
        views.viewProj[col * 4] = p00 * vx;
        views.viewProj[col * 4 + 1] = p11 * vy;
        views.viewProj[col * 4 + 2] = p22 * vz + p32 * vwc;
        views.viewProj[col * 4 + 3] = -vz;
      }

      const count = Math.min(views.u32[2], MAX_SITES);
      const order: number[] = [];
      for (let i = 0; i < count; i++) {
        order.push(i);
        views.visibility[i] = 0;
        views.clusterInfo[i] = 0;
        const px = views.siteXYZ[i * 3];
        const py = views.siteXYZ[i * 3 + 1];
        const pz = views.siteXYZ[i * 3 + 2];
        if (px * ex + py * ey + pz * ez <= 1.02) {
          views.sx[i] = -9999;
          views.sy[i] = -9999;
          views.depth[i] = 1;
          continue;
        }
        const vp = views.viewProj;
        const cx = vp[0] * px + vp[4] * py + vp[8] * pz + vp[12];
        const cy = vp[1] * px + vp[5] * py + vp[9] * pz + vp[13];
        const cz = vp[2] * px + vp[6] * py + vp[10] * pz + vp[14];
        const cw = vp[3] * px + vp[7] * py + vp[11] * pz + vp[15];
        if (cw <= 1e-5) continue;
        const screenX = ((cx / cw) * 0.5 + 0.5) * vw;
        const screenY = (0.5 - (cy / cw) * 0.5) * vh;
        views.sx[i] = screenX;
        views.sy[i] = screenY;
        views.depth[i] = cz / cw;
        if (screenX >= -24 && screenX <= vw + 24 && screenY >= -24 && screenY <= vh + 24) {
          views.visibility[i] = dist < 2.25 ? 2 : 1;
        }
      }
      order.sort((a, b) => views.priority[b] - views.priority[a]);
      const minSep = dist < 1.85 ? 14 : 26;
      const minSepSq = minSep * minSep;
      const kept: number[] = [];
      for (const idx of order) {
        if (views.visibility[idx] === 0) continue;
        let merged = false;
        if (views.priority[idx] < 200) {
          for (const leader of kept) {
            const ddx = views.sx[idx] - views.sx[leader];
            const ddy = views.sy[idx] - views.sy[leader];
            if (ddx * ddx + ddy * ddy < minSepSq) {
              views.visibility[idx] = 3;
              views.clusterInfo[idx] = leader;
              if (views.clusterInfo[leader] < 250) views.clusterInfo[leader] += 1;
              merged = true;
              break;
            }
          }
        }
        if (!merged) kept.push(idx);
      }
      views.u32[15] = kept.length;
      return kept.length;
    },
    pick(x, y) {
      const count = Math.min(views.u32[2], MAX_SITES);
      let best = -1;
      let bestD2 = 24 * 24;
      for (let i = 0; i < count; i++) {
        if (views.visibility[i] !== 1 && views.visibility[i] !== 2) continue;
        const d2 = (views.sx[i] - x) ** 2 + (views.sy[i] - y) ** 2;
        if (d2 < bestD2) {
          bestD2 = d2;
          best = i;
        }
      }
      return best;
    },
  });
}
