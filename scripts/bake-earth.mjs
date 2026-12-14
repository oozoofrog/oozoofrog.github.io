#!/usr/bin/env node
/**
 * Bakes public-domain Natural Earth 110m land polygons into a 2048x1024 signed-distance-field
 * WebP texture (`public/streams/earth-sdf-2048.webp`) for crisp fwidth()-antialiased coastlines
 * and engraved bathymetry contours in WebGL2 with zero external CDN dependencies.
 *
 * Channels:
 *   R: Signed distance field (128 = coastline, >128 = inland, <128 = ocean)
 *   G: Ocean bathymetry bands (0 = deep ocean, 255 = shallow shelf / land)
 *   B: Crisp land mask (255 = land, 0 = ocean)
 */
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const WIDTH = 2048;
const HEIGHT = 1024;
const ROOT = path.resolve(import.meta.dirname, '..');
const INPUT = path.join(ROOT, 'scripts/data/ne_110m_land.geojson');
const OUTPUT = path.join(ROOT, 'public/streams/earth-sdf-2048.webp');

const geo = JSON.parse(fs.readFileSync(INPUT, 'utf8'));

// Convert (lon, lat) in degrees to equirectangular pixel coords:
// u = (lon + 180) / 360 (matches Three.js SphereGeometry with x=cos*cos, y=sin, z=-cos*sin)
function lonToX(lon) {
  return ((lon + 180) / 360) * WIDTH;
}
function latToY(lat) {
  return ((90 - lat) / 180) * HEIGHT;
}

// Rasterize all GeoJSON Polygon / MultiPolygon features via SVG + sharp (fast, exact winding!)
const paths = [];
function ringToD(ring) {
  let d = '';
  for (let i = 0; i < ring.length; i++) {
    const x = lonToX(ring[i][0]).toFixed(2);
    const y = latToY(ring[i][1]).toFixed(2);
    d += (i === 0 ? 'M' : 'L') + x + ' ' + y;
  }
  return d + 'Z';
}

for (const feature of geo.features) {
  const geom = feature.geometry;
  if (!geom) continue;
  if (geom.type === 'Polygon') {
    paths.push(geom.coordinates.map(ringToD).join(' '));
  } else if (geom.type === 'MultiPolygon') {
    for (const poly of geom.coordinates) {
      paths.push(poly.map(ringToD).join(' '));
    }
  }
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="#000"/>
  <path d="${paths.join(' ')}" fill="#fff" fill-rule="evenodd"/>
</svg>`;

const maskBuf = await sharp(Buffer.from(svg), { density: 72 })
  .resize(WIDTH, HEIGHT)
  .greyscale()
  .raw()
  .toBuffer();

// 1D squared Euclidean distance transform (Felzenszwalb & Huttenlocher, O(n))
const INF = 1e12;
function edt1d(f, n, d, v, z) {
  let k = 0;
  v[0] = 0;
  z[0] = -INF;
  z[1] = INF;
  for (let q = 1; q < n; q++) {
    let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = INF;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const dx = q - v[k];
    d[q] = dx * dx + f[v[k]];
  }
}

function edt2d(grid, w, h) {
  const maxDim = Math.max(w, h);
  const f = new Float64Array(maxDim);
  const d = new Float64Array(maxDim);
  const v = new Int32Array(maxDim);
  const z = new Float64Array(maxDim + 1);

  // Columns
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = grid[y * w + x];
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) grid[y * w + x] = d[y];
  }
  // Rows (wrap horizontally slightly by padding or direct; direct is clean at 180° Pacific)
  for (let y = 0; y < h; y++) {
    const off = y * w;
    for (let x = 0; x < w; x++) f[x] = grid[off + x];
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) grid[off + x] = Math.sqrt(d[x]);
  }
  return grid;
}

const total = WIDTH * HEIGHT;
const distOutside = new Float64Array(total);
const distInside = new Float64Array(total);

for (let i = 0; i < total; i++) {
  const isLand = maskBuf[i] >= 128;
  distOutside[i] = isLand ? 0 : INF;
  distInside[i] = isLand ? INF : 0;
}

edt2d(distOutside, WIDTH, HEIGHT);
edt2d(distInside, WIDTH, HEIGHT);

const rgb = Buffer.alloc(total * 3);
const SDF_RANGE = 24.0; // pixels for +/- 0.5 SDF range
const BATHY_RANGE = 68.0; // pixels for continental shelf bathymetry gradient

for (let i = 0; i < total; i++) {
  const isLand = maskBuf[i] >= 128;
  // Positive inside land, negative in ocean
  const signedDist = isLand ? distInside[i] : -distOutside[i];
  const r = Math.max(0, Math.min(255, Math.round(128 + (signedDist / SDF_RANGE) * 127)));

  // Ocean bathymetry: 255 right at coast/land, smooth falloff to 0 in deep ocean
  const shelf = isLand ? 1.0 : Math.exp(-distOutside[i] / BATHY_RANGE);
  const g = Math.max(0, Math.min(255, Math.round(shelf * 255)));

  // Inland relief hint (higher away from coast)
  const inland = isLand ? Math.min(1.0, distInside[i] / 52.0) : 0.0;
  const b = Math.max(0, Math.min(255, Math.round(inland * 255)));

  rgb[i * 3 + 0] = r;
  rgb[i * 3 + 1] = g;
  rgb[i * 3 + 2] = b;
}

await sharp(rgb, { raw: { width: WIDTH, height: HEIGHT, channels: 3 } })
  .webp({ quality: 92, effort: 5 })
  .toFile(OUTPUT);

const stat = fs.statSync(OUTPUT);
console.log(`Baked ${OUTPUT} (${(stat.size / 1024).toFixed(1)} KB)`);
