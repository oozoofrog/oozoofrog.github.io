/**
 * Engraved Atlas WebGL2 GLSL shaders for the 3D Wildlife Observatory Earth.
 * Palette harmonizes directly with oozoofrog.dev paper/ink tokens:
 *   - Day ocean: #24486a -> deep #1a3550 with subtle bathymetry contours
 *   - Day land: warm parchment #e9dfc9 with inland relief
 *   - Night land/ocean: muted graphite #3b3a33 / #111d29
 *   - Solar terminator: narrow gold/amber #976821 / #b87c32 band
 *   - Atmosphere rim: muted sage-sky #b8ceb2 Fresnel glow (no harsh neon)
 */

export const EARTH_VERTEX_SHADER = /* glsl */ `
varying vec3 vNormalWorld;
varying vec3 vPosWorld;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vPosWorld = worldPos.xyz;
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

export const EARTH_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform sampler2D uEarthMap;
uniform vec3 uSunDir;
uniform float uCamDist;

varying vec3 vNormalWorld;
varying vec3 vPosWorld;
varying vec2 vUv;

void main() {
  vec3 N = normalize(vNormalWorld);
  vec3 V = normalize(cameraPosition - vPosWorld);
  vec3 L = normalize(uSunDir);

  // Sample baked SDF texture (R=SDF 0.5=coast, G=bathymetry shelf, B=inland relief)
  vec3 earth = texture2D(uEarthMap, vUv).rgb;
  float sdf = earth.r;
  float shelf = earth.g;
  float inland = earth.b;

  // Razor-sharp fwidth()-antialiased land/ocean mask and engraved ink coastline
  float aa = max(fwidth(sdf), 0.004);
  float landMask = smoothstep(0.5 - aa, 0.5 + aa, sdf);
  float coastLine = 1.0 - smoothstep(aa * 0.5, aa * 2.4, abs(sdf - 0.5));

  // Ocean bathymetry with subtle engraved contour lines near continental shelves
  vec3 oceanDeep = vec3(0.095, 0.195, 0.305);   // #18324e
  vec3 oceanShelf = vec3(0.165, 0.315, 0.445);  // #2a5071
  vec3 oceanDay = mix(oceanDeep, oceanShelf, smoothstep(0.05, 0.95, shelf));

  float bathyWave = abs(fract(shelf * 5.0) - 0.5);
  float bathyLine = (1.0 - smoothstep(0.0, max(fwidth(shelf * 5.0) * 1.3, 0.02), bathyWave))
    * (1.0 - landMask) * smoothstep(0.12, 0.85, shelf) * 0.12;
  oceanDay += vec3(0.08, 0.14, 0.18) * bathyLine;

  // Warm parchment day continents with gentle topographic relief
  vec3 landCoast = vec3(0.914, 0.875, 0.788);   // #e9dfc9
  vec3 landInland = vec3(0.840, 0.790, 0.680);  // #d6c9ad
  vec3 landDay = mix(landCoast, landInland, smoothstep(0.0, 0.9, inland));

  vec3 baseDay = mix(oceanDay, landDay, landMask);

  // Thin engraved ink coastline on day side, faint chalk outline on night side
  float ndotl = dot(N, L);
  float dayFactor = smoothstep(-0.11, 0.07, ndotl);
  float lambert = 0.58 + 0.42 * smoothstep(-0.1, 0.95, ndotl);

  vec3 dayColor = baseDay * lambert;
  dayColor = mix(dayColor, vec3(0.16, 0.20, 0.21), coastLine * 0.58);

  // Subtle daylight specular glint on water
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 42.0) * (1.0 - landMask) * dayFactor * 0.16;
  dayColor += vec3(0.95, 0.90, 0.78) * spec;

  // Night side: muted graphite land + deep ink ocean + subtle warm coastline
  vec3 nightOcean = vec3(0.058, 0.095, 0.135);
  vec3 nightLand = vec3(0.205, 0.205, 0.185);
  vec3 nightColor = mix(nightOcean, nightLand, landMask);
  nightColor = mix(nightColor, vec3(0.36, 0.34, 0.29), coastLine * 0.35);

  vec3 color = mix(nightColor, dayColor, dayFactor);

  // Narrow warm gold twilight terminator band
  float twilight = exp(-pow((ndotl + 0.02) / 0.065, 2.0));
  vec3 goldBand = mix(vec3(0.592, 0.325, 0.153), vec3(0.720, 0.495, 0.185), landMask);
  color += goldBand * twilight * 0.34;

  // Subtle 15-degree engraved graticule (lon 24 divisions, lat 12 divisions)
  vec2 gridCoord = vec2(vUv.x * 24.0, vUv.y * 12.0);
  vec2 gridFrac = abs(fract(gridCoord - 0.5) - 0.5) / max(fwidth(gridCoord), vec2(0.002));
  float gridLine = 1.0 - min(min(gridFrac.x, gridFrac.y), 1.0);
  // Suppress dense pole pinch
  float poleFade = smoothstep(0.04, 0.14, vUv.y) * smoothstep(0.04, 0.14, 1.0 - vUv.y);
  float zoomFade = smoothstep(1.3, 2.6, uCamDist);
  vec3 gratColor = mix(vec3(0.45, 0.54, 0.58), vec3(0.24, 0.30, 0.33), dayFactor * landMask);
  color = mix(color, gratColor, gridLine * poleFade * (0.09 + 0.07 * zoomFade));

  // Subtle limb darkening / atmospheric tint near horizon
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.8);
  vec3 rimTint = mix(vec3(0.18, 0.28, 0.32), vec3(0.72, 0.81, 0.70), dayFactor);
  color = mix(color, rimTint, rim * 0.24);

  gl_FragColor = vec4(color, 1.0);
}
`;

export const ATMOSPHERE_VERTEX_SHADER = /* glsl */ `
varying vec3 vNormalWorld;
varying vec3 vPosWorld;

void main() {
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vPosWorld = worldPos.xyz;
  vNormalWorld = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

export const ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform vec3 uSunDir;

varying vec3 vNormalWorld;
varying vec3 vPosWorld;

void main() {
  vec3 N = normalize(vNormalWorld);
  vec3 V = normalize(cameraPosition - vPosWorld);
  vec3 L = normalize(uSunDir);

  // Back-side sphere shell Fresnel halo
  float fresnel = pow(clamp(1.0 + dot(N, V), 0.0, 1.0), 3.4);
  float sunWeight = 0.28 + 0.72 * clamp(dot(N, L) * 0.7 + 0.45, 0.0, 1.0);
  vec3 sageSky = vec3(0.68, 0.79, 0.71);
  vec3 warmTwilight = vec3(0.76, 0.56, 0.32);
  float terminator = exp(-pow(dot(N, L) / 0.22, 2.0));
  vec3 halo = mix(sageSky, warmTwilight, terminator * 0.38);

  gl_FragColor = vec4(halo * fresnel * sunWeight * 0.65, fresnel * sunWeight * 0.65);
}
`;
