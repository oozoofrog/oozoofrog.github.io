import * as THREE from 'three';
import {
  CONTINENT_LABELS,
  HABITAT_GLYPHS,
  HABITAT_LABELS,
  type ContinentKey,
  type HabitatKey,
  type WildlifeStream,
  type StreamKind,
  streamCategoryLabel,
  streamKind,
} from '../../data/streams';
import { loadGlobeEngine, type GlobeEngine } from './engine';
import { StreamsYouTubePlayer } from './player';
import {
  ATMOSPHERE_FRAGMENT_SHADER,
  ATMOSPHERE_VERTEX_SHADER,
  EARTH_FRAGMENT_SHADER,
  EARTH_VERTEX_SHADER,
} from './shaders';

const FAVORITES_KEY = 'streams:favorites:v1';

interface FilterState {
  daylightOnly: boolean;
  favoritesOnly: boolean;
  continent: ContinentKey | null;
  habitat: HabitatKey | null;
  kind: StreamKind | null;
  query: string;
}

function loadFavorites(): Set<string> {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((v): v is string => typeof v === 'string'));
    }
  } catch {}
  return new Set();
}

function saveFavorites(favs: Set<string>): void {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favs]));
  } catch {}
}

function formatLocalTime(timeZone: string, now: Date): string {
  try {
    return new Intl.DateTimeFormat('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    }).format(now);
  } catch {
    return '--:--';
  }
}

function formatUTC(now: Date): string {
  const h = String(now.getUTCHours()).padStart(2, '0');
  const m = String(now.getUTCMinutes()).padStart(2, '0');
  return `${h}:${m} UTC`;
}

function formatCoord(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(1)}°${ns} ${Math.abs(lon).toFixed(1)}°${ew}`;
}

function phaseLabel(phase: number): string {
  switch (phase) {
    case 3:
      return '낮';
    case 2:
      return '황혼';
    case 1:
      return '박명';
    default:
      return '밤';
  }
}

function cameraDistForStream(stream: WildlifeStream): number {
  const r = 1.0 + stream.cameraDistanceMeters / 6_371_000;
  return Math.max(1.55, Math.min(2.35, r * 1.48));
}

export async function mountObservatory(): Promise<void> {
  const dataEl = document.getElementById('streams-data');
  const stageEl = document.getElementById('globe-stage');
  const canvasHost = document.getElementById('globe-canvas-host');
  const markerLayer = document.getElementById('globe-markers');
  const playerMount = document.getElementById('yt-player-mount');

  if (!dataEl || !stageEl || !canvasHost || !markerLayer || !playerMount) return;

  const streams: WildlifeStream[] = JSON.parse(dataEl.textContent || '[]');
  if (streams.length === 0) return;

  const indexById = new Map<string, number>();
  streams.forEach((s, idx) => indexById.set(s.id, idx));

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;
  let idlePaused = reducedMotion;

  const engine: GlobeEngine = await loadGlobeEngine('/streams/globe-engine.wasm?v=1');
  engine.setReducedMotion(reducedMotion);

  for (let i = 0; i < streams.length; i++) {
    engine.views.latDeg[i] = streams[i].coordinate.latitude;
    engine.views.lonDeg[i] = streams[i].coordinate.longitude;
  }
  engine.init(streams.length);
  engine.sun(Date.now());

  // Point initial globe at current subsolar longitude so sunlit habitats face the visitor!
  const initialSubsolar = engine.getSubsolar();
  engine.setCameraImmediate(14, initialSubsolar.lon, 3.75);

  const engineBadge = document.getElementById('engine-badge');
  if (engineBadge) {
    engineBadge.textContent = engine.backend === 'wasm' ? 'WebGL2 · WASM' : 'WebGL2';
  }

  // UI elements
  const hudClockEl = document.getElementById('hud-clock');
  const stageCountEl = document.getElementById('stage-count');
  const drawerBadgeEl = document.getElementById('drawer-badge');
  const daylightCountEl = document.getElementById('daylight-count');
  const favCountEl = document.getElementById('fav-count');
  const filterCountEl = document.getElementById('filter-count');
  const filterResetBtn = document.getElementById('btn-filter-reset') as HTMLButtonElement | null;
  const globeEmptyEl = document.getElementById('globe-empty');
  const globeEmptyTextEl = document.getElementById('globe-empty-text');
  const liveAnnouncerEl = document.getElementById('observatory-live');

  const quickWatchPill = document.getElementById('quick-watch-pill') as HTMLButtonElement | null;
  const quickWatchThumb = document.getElementById('quick-watch-thumb') as HTMLImageElement | null;
  const quickWatchTitle = document.getElementById('quick-watch-title');

  const watchCardEl = document.getElementById('watch-card');
  const closeCardBtn = document.getElementById('btn-close-card') as HTMLButtonElement | null;
  const expandCardBtn = document.getElementById('btn-expand-card') as HTMLButtonElement | null;
  const selectedPhaseBadge = document.getElementById('selected-phase-badge');
  const selectedPhaseText = document.getElementById('selected-phase-text');

  const drawerEl = document.getElementById('directory-drawer');
  const drawerBackdropEl = document.getElementById('drawer-backdrop');
  const drawerToggleBtn = document.getElementById('btn-drawer') as HTMLButtonElement | null;
  const closeDrawerBtn = document.getElementById('btn-close-drawer') as HTMLButtonElement | null;
  const fallbackDrawerBtn = document.getElementById('btn-fallback-drawer') as HTMLButtonElement | null;

  const playerPosterEl = document.getElementById('player-poster') as HTMLButtonElement | null;
  const playerPosterImg = document.getElementById('player-poster-img') as HTMLImageElement | null;
  const playerStatusEl = document.getElementById('player-status');
  const playerStatusTextEl = document.getElementById('player-status-text');
  const switchEmbedBtn = document.getElementById('btn-switch-embed') as HTMLButtonElement | null;
  const retryPlayerBtn = document.getElementById('btn-retry-player') as HTMLButtonElement | null;
  const playerFallbackLink = document.getElementById('player-fallback-link') as HTMLAnchorElement | null;
  const selectedTitleEl = document.getElementById('selected-title');
  const selectedMetaEl = document.getElementById('selected-meta');
  const selectedSpeciesEl = document.getElementById('selected-species');
  const selectedYouTubeEl = document.getElementById('selected-youtube') as HTMLAnchorElement | null;
  const favBtn = document.getElementById('btn-fav') as HTMLButtonElement | null;
  const prevBtn = document.getElementById('btn-prev') as HTMLButtonElement | null;
  const nextBtn = document.getElementById('btn-next') as HTMLButtonElement | null;
  const randomBtn = document.getElementById('btn-random') as HTMLButtonElement | null;
  const topRandomBtn = document.getElementById('btn-top-random') as HTMLButtonElement | null;
  const resetBtn = document.getElementById('btn-reset') as HTMLButtonElement | null;
  const pauseSpinBtn = document.getElementById('btn-spin') as HTMLButtonElement | null;
  const zoomInBtn = document.getElementById('btn-zoom-in') as HTMLButtonElement | null;
  const zoomOutBtn = document.getElementById('btn-zoom-out') as HTMLButtonElement | null;
  const searchInput = document.getElementById('station-search') as HTMLInputElement | null;
  const stationListEl = document.getElementById('station-list');
  const emptyListEl = document.getElementById('station-empty');

  function announce(msg: string) {
    if (liveAnnouncerEl) {
      liveAnnouncerEl.textContent = msg;
    }
  }

  const favorites = loadFavorites();
  const filter: FilterState = {
    daylightOnly: false,
    favoritesOnly: false,
    continent: null,
    habitat: null,
    kind: null,
    query: '',
  };

  let selectedIndex = -1;
  let recommendedIndex = 0;
  let filteredIndices: number[] = streams.map((_, i) => i);
  let filteredSet = new Set<number>(filteredIndices);
  let lastTriggerEl: HTMLElement | null = null;

  // YouTube persistent player with automatic Safari Error 153 fallback
  const ytPlayer = new StreamsYouTubePlayer(playerMount, {
    onStatus(status, message, mode) {
      if (!playerStatusEl) return;
      if (switchEmbedBtn && mode) {
        switchEmbedBtn.textContent = mode === 'nocookie' ? '기본 플레이어' : '대체 플레이어';
      }
      if (status === 'idle') {
        playerStatusEl.hidden = true;
        if (switchEmbedBtn) switchEmbedBtn.hidden = true;
        if (retryPlayerBtn) retryPlayerBtn.hidden = true;
        if (playerFallbackLink) playerFallbackLink.hidden = true;
        if (playerPosterEl) playerPosterEl.hidden = false;
      } else if (status === 'loading') {
        if (playerPosterEl) playerPosterEl.hidden = true;
        playerStatusEl.hidden = false;
        if (playerStatusTextEl) {
          playerStatusTextEl.textContent = message || '실시간 스트림을 연결하는 중입니다…';
        }
        if (switchEmbedBtn) switchEmbedBtn.hidden = true;
        if (retryPlayerBtn) retryPlayerBtn.hidden = true;
        if (playerFallbackLink) playerFallbackLink.hidden = true;
        playerStatusEl.dataset.state = 'loading';
      } else if (status === 'playing') {
        if (playerPosterEl) playerPosterEl.hidden = true;
        playerStatusEl.hidden = true;
        if (switchEmbedBtn) switchEmbedBtn.hidden = true;
        if (retryPlayerBtn) retryPlayerBtn.hidden = true;
        if (playerFallbackLink) playerFallbackLink.hidden = true;
        playerStatusEl.dataset.state = 'playing';
      } else if (status === 'fallback') {
        if (playerPosterEl) playerPosterEl.hidden = true;
        playerStatusEl.hidden = false;
        const text = message || '대체 플레이어(youtube-nocookie)로 전환했습니다.';
        if (playerStatusTextEl) {
          playerStatusTextEl.textContent = text;
        }
        if (switchEmbedBtn) switchEmbedBtn.hidden = false;
        if (retryPlayerBtn) retryPlayerBtn.hidden = true;
        if (playerFallbackLink) playerFallbackLink.hidden = false;
        playerStatusEl.dataset.state = 'fallback';
        announce(text);
      } else if (status === 'error') {
        playerStatusEl.hidden = false;
        const text = message || '스트림을 재생하지 못했습니다.';
        if (playerStatusTextEl) {
          playerStatusTextEl.textContent = text;
        }
        if (switchEmbedBtn) switchEmbedBtn.hidden = false;
        if (retryPlayerBtn) retryPlayerBtn.hidden = false;
        if (playerFallbackLink) playerFallbackLink.hidden = false;
        playerStatusEl.dataset.state = 'error';
        announce(text);
      }
    },
  });

  // Create focusable DOM markers once
  const markerButtons: HTMLButtonElement[] = streams.map((stream, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = streamKind(stream) === 'sky' ? 'globe-marker is-sky' : 'globe-marker';
    btn.dataset.index = String(idx);
    btn.setAttribute('aria-label', `${stream.title} (${stream.locationName})`);
    btn.innerHTML =
      `<span class="marker-dot" aria-hidden="true"></span>` +
      `<span class="marker-label">${stream.title}</span>` +
      `<span class="marker-cluster" hidden></span>`;
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      lastTriggerEl = btn;
      selectStation(idx, { startVideo: true, updateUrl: true });
    });
    markerLayer.appendChild(btn);
    return btn;
  });

  // Grab SSR station list items
  const rowButtons = new Map<string, HTMLButtonElement>();
  if (stationListEl) {
    stationListEl.querySelectorAll<HTMLButtonElement>('[data-stream-id]').forEach((btn) => {
      const id = btn.dataset.streamId;
      if (!id) return;
      rowButtons.set(id, btn);
      btn.addEventListener('click', () => {
        const idx = indexById.get(id);
        if (idx !== undefined) {
          lastTriggerEl = btn;
          selectStation(idx, { startVideo: true, updateUrl: true });
          if (window.innerWidth <= 960) {
            closeDrawer(false);
          }
        }
      });
    });
  }

  // WebGL2 Three.js scene
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let earthMaterial: THREE.ShaderMaterial | null = null;
  let atmoMaterial: THREE.ShaderMaterial | null = null;
  let webglFailed = false;
  let currentDprCap = Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.5 : 2);
  const frameTimes: number[] = [];

  try {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 unavailable');

    renderer = new THREE.WebGLRenderer({
      canvas: testCanvas,
      context: gl,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(currentDprCap);
    renderer.setClearColor(0x000000, 0);
    canvasHost.innerHTML = '';
    canvasHost.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(34, 1, 0.05, 25);

    // Load offline-baked Natural Earth SDF texture (zero external CDN!)
    const textureLoader = new THREE.TextureLoader();
    const earthTex = textureLoader.load('/streams/earth-sdf-2048.webp', () => {
      requestRender();
    });
    earthTex.wrapS = THREE.RepeatWrapping;
    earthTex.wrapT = THREE.ClampToEdgeWrapping;
    earthTex.minFilter = THREE.LinearMipmapLinearFilter;
    earthTex.magFilter = THREE.LinearFilter;
    earthTex.colorSpace = THREE.NoColorSpace;

    const sunVec = new THREE.Vector3(
      engine.views.sunDir[0],
      engine.views.sunDir[1],
      engine.views.sunDir[2],
    );

    earthMaterial = new THREE.ShaderMaterial({
      vertexShader: EARTH_VERTEX_SHADER,
      fragmentShader: EARTH_FRAGMENT_SHADER,
      uniforms: {
        uEarthMap: { value: earthTex },
        uSunDir: { value: sunVec },
        uCamDist: { value: engine.getCamera().dist },
      },
    });

    const earthGeo = new THREE.SphereGeometry(1, 128, 64);
    const earthMesh = new THREE.Mesh(earthGeo, earthMaterial);
    // Three.js SphereGeometry at rotation.y = 0 maps u=0.5 (lon=0) to +x, u=0.75 (+90E) to -z,
    // u=0.25 (-90W) to +z — matching engine.ts / Zig latLonToXYZ directly.
    scene.add(earthMesh);

    atmoMaterial = new THREE.ShaderMaterial({
      vertexShader: ATMOSPHERE_VERTEX_SHADER,
      fragmentShader: ATMOSPHERE_FRAGMENT_SHADER,
      uniforms: {
        uSunDir: { value: sunVec },
      },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const atmoMesh = new THREE.Mesh(new THREE.SphereGeometry(1.032, 64, 32), atmoMaterial);
    scene.add(atmoMesh);

    // Seeded starfield (1,200 crisp dim stars, no purple neon!)
    const starCount = 1200;
    const starPos = new Float32Array(starCount * 3);
    let seed = 20261215;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < starCount; i++) {
      const u = rand() * 2 - 1;
      const theta = rand() * Math.PI * 2;
      const r = 8.5 + rand() * 5.0;
      const s = Math.sqrt(1 - u * u);
      starPos[i * 3] = r * s * Math.cos(theta);
      starPos[i * 3 + 1] = r * u;
      starPos[i * 3 + 2] = r * s * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xe6dfd0,
      size: 0.032,
      transparent: true,
      opacity: 0.55,
      sizeAttenuation: true,
      depthWrite: false,
    });
    scene.add(new THREE.Points(starGeo, starMat));

    renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      stopLoop();
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      requestRender();
    });
  } catch (err) {
    webglFailed = true;
    console.warn('[Streams] WebGL2 unavailable, falling back to accessible ledger:', err);
    stageEl.classList.add('no-webgl');
  }

  // Sizing via ResizeObserver
  let stageWidth = stageEl.clientWidth || 800;
  let stageHeight = stageEl.clientHeight || 600;

  function syncViewportSize() {
    const rect = stageEl!.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    stageWidth = rect.width;
    stageHeight = rect.height;
    engine.setViewport(stageWidth, stageHeight, currentDprCap, 34);
    if (renderer && camera) {
      renderer.setSize(stageWidth, stageHeight, false);
      camera.aspect = stageWidth / stageHeight;
      camera.updateProjectionMatrix();
    }
    requestRender();
  }

  const ro = new ResizeObserver(syncViewportSize);
  ro.observe(stageEl);

  // Priorities & filtering
  function updatePriorities() {
    for (let i = 0; i < streams.length; i++) {
      if (!filteredSet.has(i)) {
        engine.views.priority[i] = 0;
        continue;
      }
      if (i === selectedIndex) {
        engine.views.priority[i] = 250;
      } else if (favorites.has(streams[i].id)) {
        engine.views.priority[i] = 160;
      } else if (engine.views.phase[i] >= 2) {
        engine.views.priority[i] = 100;
      } else {
        engine.views.priority[i] = 50;
      }
    }
  }

  function applyFilters() {
    const q = filter.query.trim().toLowerCase();
    filteredIndices = [];
    for (let i = 0; i < streams.length; i++) {
      const s = streams[i];
      if (filter.daylightOnly && engine.views.phase[i] < 2) continue;
      if (filter.favoritesOnly && !favorites.has(s.id)) continue;
      if (filter.continent && s.continent !== filter.continent) continue;
      if (filter.habitat && s.habitat !== filter.habitat) continue;
      if (filter.kind && streamKind(s) !== filter.kind) continue;
      if (q) {
        const hay = [
          s.title,
          s.subtitle,
          s.locationName,
          CONTINENT_LABELS[s.continent],
          HABITAT_LABELS[s.habitat],
          streamCategoryLabel(s),
          ...s.species,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) continue;
      }
      filteredIndices.push(i);
    }
    filteredSet = new Set(filteredIndices);

    const activeFilterCount =
      (filter.daylightOnly ? 1 : 0) +
      (filter.favoritesOnly ? 1 : 0) +
      (filter.continent ? 1 : 0) +
      (filter.habitat ? 1 : 0) +
      (filter.kind ? 1 : 0) +
      (q ? 1 : 0);

    if (filterCountEl) {
      filterCountEl.textContent = `${filteredIndices.length} / ${streams.length} 관측소`;
    }
    if (stageCountEl) {
      stageCountEl.textContent = `표시 ${filteredIndices.length}/${streams.length}`;
    }
    if (drawerBadgeEl) {
      drawerBadgeEl.textContent = String(filteredIndices.length);
    }
    if (favCountEl) {
      favCountEl.textContent = String(favorites.size);
    }
    if (filterResetBtn) {
      filterResetBtn.hidden = activeFilterCount === 0;
      filterResetBtn.textContent =
        activeFilterCount > 0 ? `필터 초기화 (${activeFilterCount})` : '필터 초기화';
    }

    for (let i = 0; i < streams.length; i++) {
      const btn = rowButtons.get(streams[i].id);
      if (btn) {
        const li = btn.closest('li');
        if (li) li.hidden = !filteredSet.has(i);
      }
    }
    if (emptyListEl) {
      emptyListEl.hidden = filteredIndices.length > 0;
    }
    if (globeEmptyEl) {
      globeEmptyEl.hidden = filteredIndices.length > 0;
      if (globeEmptyTextEl) {
        globeEmptyTextEl.textContent = `조건에 맞는 관측소가 없습니다 (0 / ${streams.length})`;
      }
    }

    updatePriorities();
    requestRender();
  }

  function openDrawer() {
    if (!drawerEl) return;
    drawerEl.hidden = false;
    if (drawerBackdropEl) drawerBackdropEl.hidden = false;
    drawerToggleBtn?.setAttribute('aria-expanded', 'true');
    searchInput?.focus();
  }

  function closeDrawer(restoreFocus = true) {
    if (!drawerEl || drawerEl.hidden) return;
    drawerEl.hidden = true;
    if (drawerBackdropEl) drawerBackdropEl.hidden = true;
    drawerToggleBtn?.setAttribute('aria-expanded', 'false');
    if (restoreFocus) {
      drawerToggleBtn?.focus();
    }
  }

  function closeWatchCard(restoreFocus = true) {
    ytPlayer.stop();
    selectedIndex = -1;
    if (watchCardEl) watchCardEl.hidden = true;
    if (quickWatchPill) quickWatchPill.hidden = false;
    const url = new URL(window.location.href);
    url.searchParams.delete('cam');
    window.history.replaceState({}, '', url.toString());
    rowButtons.forEach((b) => {
      b.classList.remove('is-active');
      b.setAttribute('aria-current', 'false');
    });
    const cam = engine.getCamera();
    if (cam.dist < 3.1) {
      engine.flyTo(cam.lat, cam.lon, 3.75);
      startLoop();
    }
    updatePriorities();
    requestRender();
    announce('플레이어를 닫고 지구본 탐색으로 돌아왔습니다.');
    if (restoreFocus) {
      if (lastTriggerEl && document.contains(lastTriggerEl) && !lastTriggerEl.hidden) {
        lastTriggerEl.focus();
      } else {
        quickWatchPill?.focus();
      }
    }
  }

  function updateClocksAndSolarHUD() {
    const now = new Date();
    engine.sun(now.getTime());
    const sub = engine.getSubsolar();

    if (hudClockEl) {
      hudClockEl.textContent = `${formatUTC(now)} · 태양 직하점 ${formatCoord(sub.lat, sub.lon)}`;
    }

    let daylightCount = 0;
    for (let i = 0; i < streams.length; i++) {
      const p = engine.views.phase[i];
      if (p >= 2) daylightCount++;
      const rowBtn = rowButtons.get(streams[i].id);
      if (rowBtn) {
        const timeEl = rowBtn.querySelector<HTMLElement>('[data-local-time]');
        const phaseEl = rowBtn.querySelector<HTMLElement>('[data-phase-dot]');
        if (timeEl) {
          timeEl.textContent = `${formatLocalTime(streams[i].timeZoneIdentifier, now)} · ${phaseLabel(p)}`;
        }
        if (phaseEl) {
          phaseEl.dataset.phase = String(p);
        }
      }
    }

    if (daylightCountEl) {
      daylightCountEl.textContent = String(daylightCount);
    }

    if (earthMaterial && atmoMaterial) {
      const v = earthMaterial.uniforms.uSunDir.value as THREE.Vector3;
      v.set(engine.views.sunDir[0], engine.views.sunDir[1], engine.views.sunDir[2]);
    }

    if (selectedIndex >= 0) {
      renderSelectedMeta(streams[selectedIndex], selectedIndex, now);
    }

    if (filter.daylightOnly) {
      applyFilters();
    } else {
      updatePriorities();
      requestRender();
    }
  }

  function renderSelectedMeta(stream: WildlifeStream, idx: number, now = new Date()) {
    const phase = engine.views.phase[idx];
    const localTime = formatLocalTime(stream.timeZoneIdentifier, now);
    if (selectedTitleEl) selectedTitleEl.textContent = stream.title;
    if (selectedPhaseBadge) {
      selectedPhaseBadge.dataset.phase = String(phase);
      const dot = selectedPhaseBadge.querySelector<HTMLElement>('.legend-dot');
      if (dot) dot.dataset.phase = String(phase);
    }
    if (selectedPhaseText) {
      selectedPhaseText.textContent = `${localTime} ${phaseLabel(phase)}`;
    }
    if (selectedMetaEl) {
      selectedMetaEl.textContent = `${stream.locationName} · ${formatCoord(
        stream.coordinate.latitude,
        stream.coordinate.longitude,
      )}`;
    }
    if (selectedSpeciesEl) {
      selectedSpeciesEl.textContent = `${streamCategoryLabel(stream)} · ${stream.species.join(' · ')} · ${stream.providerName}`;
    }
    if (selectedYouTubeEl) {
      selectedYouTubeEl.href = stream.source.watchURL;
      selectedYouTubeEl.hidden = false;
    }
    if (playerFallbackLink) {
      playerFallbackLink.href = stream.source.watchURL;
    }
    if (favBtn) {
      const isFav = favorites.has(stream.id);
      favBtn.setAttribute('aria-pressed', isFav ? 'true' : 'false');
      favBtn.textContent = isFav ? '★' : '☆';
      favBtn.setAttribute('aria-label', isFav ? '즐겨찾기 해제' : '즐겨찾기 추가');
    }
  }

  function selectStation(
    idx: number,
    options: { startVideo: boolean; updateUrl: boolean; instant?: boolean },
  ) {
    if (idx < 0 || idx >= streams.length) return;
    selectedIndex = idx;
    const stream = streams[idx];
    lastInteractionTime = performance.now();

    if (watchCardEl) watchCardEl.hidden = false;
    if (quickWatchPill) quickWatchPill.hidden = true;

    // Update active row highlight
    rowButtons.forEach((btn, id) => {
      btn.setAttribute('aria-current', id === stream.id ? 'true' : 'false');
      btn.classList.toggle('is-active', id === stream.id);
    });

    renderSelectedMeta(stream, idx);

    if (playerPosterImg) {
      playerPosterImg.src = `https://i.ytimg.com/vi/${stream.source.videoID}/hqdefault.jpg`;
      playerPosterImg.alt = `${stream.title} 실시간 미리보기`;
    }

    const dist = cameraDistForStream(stream);
    if (options.instant || reducedMotion) {
      engine.setCameraImmediate(stream.coordinate.latitude, stream.coordinate.longitude, dist);
    } else {
      engine.flyTo(stream.coordinate.latitude, stream.coordinate.longitude, dist);
    }

    if (options.updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set('cam', stream.id);
      window.history.replaceState({}, '', url.toString());
    }

    if (options.startVideo) {
      void ytPlayer.play(stream);
    }

    announce(`${stream.title} (${stream.locationName}) 선택됨`);
    updatePriorities();
    startLoop();
  }

  function stepSelection(delta: number) {
    const pool = filteredIndices.length > 0 ? filteredIndices : streams.map((_, i) => i);
    const pos = pool.indexOf(selectedIndex);
    const nextPos = pos === -1 ? 0 : (pos + delta + pool.length) % pool.length;
    selectStation(pool[nextPos], { startVideo: true, updateUrl: true });
  }

  function pickRandomStation() {
    const pool = filteredIndices.filter((i) => i !== selectedIndex);
    const candidates = pool.length > 0 ? pool : streams.map((_, i) => i);
    const choice = candidates[Math.floor(Math.random() * candidates.length)];
    selectStation(choice, { startVideo: true, updateUrl: true });
  }

  // Render loop (demand-driven + adaptive DPR + idle auto-spin after 8s)
  let rafId = 0;
  let lastFrameTs = 0;
  let lastInteractionTime = performance.now();
  let isStageVisible = true;
  let isDragging = false;

  function renderOnce() {
    const t0 = performance.now();
    engine.project();

    if (renderer && scene && camera && !webglFailed) {
      camera.position.set(engine.views.eye[0], engine.views.eye[1], engine.views.eye[2]);
      camera.lookAt(0, 0, 0);
      if (earthMaterial) {
        earthMaterial.uniforms.uCamDist.value = engine.getCamera().dist;
      }
      renderer.render(scene, camera);

      const elapsed = performance.now() - t0;
      frameTimes.push(elapsed);
      if (frameTimes.length >= 30) {
        frameTimes.sort((a, b) => a - b);
        const median = frameTimes[15];
        frameTimes.length = 0;
        if (median > 20 && currentDprCap > 1) {
          currentDprCap = currentDprCap > 1.5 ? 1.5 : 1;
          renderer.setPixelRatio(currentDprCap);
          renderer.setSize(stageWidth, stageHeight, false);
        }
      }
    }

    // Update DOM markers in a single pass from WASM linear memory
    const vis = engine.views.visibility;
    const sx = engine.views.sx;
    const sy = engine.views.sy;
    const phase = engine.views.phase;
    const cluster = engine.views.clusterInfo;

    for (let i = 0; i < streams.length; i++) {
      const btn = markerButtons[i];
      const v = filteredSet.has(i) ? vis[i] : 0;
      if (v === 1 || v === 2) {
        btn.hidden = false;
        btn.style.transform = `translate3d(${sx[i].toFixed(1)}px, ${sy[i].toFixed(1)}px, 0)`;
        btn.dataset.phase = String(phase[i]);
        btn.classList.toggle('is-selected', i === selectedIndex);
        btn.classList.toggle('show-label', v === 2 || i === selectedIndex);
        const badge = btn.querySelector<HTMLElement>('.marker-cluster');
        if (badge) {
          const extra = cluster[i];
          if (extra > 0) {
            badge.hidden = false;
            badge.textContent = `+${extra}`;
          } else {
            badge.hidden = true;
          }
        }
      } else {
        btn.hidden = true;
      }
    }
  }

  function tick(ts: number) {
    rafId = 0;
    if (document.hidden || !isStageVisible) return;

    const dt = lastFrameTs > 0 ? Math.min(0.05, (ts - lastFrameTs) / 1000) : 0.016;
    lastFrameTs = ts;

    let moving = engine.step(dt) === 1;

    // Gentle idle earth rotation after 8s idle when enabled and no station actively locked
    if (!moving && !isDragging && !idlePaused && !reducedMotion && ts - lastInteractionTime > 8000) {
      engine.orbit(0, 1.4 * dt, 0);
      moving = true;
    }

    renderOnce();

    if (moving || isDragging || (!idlePaused && !reducedMotion)) {
      rafId = requestAnimationFrame(tick);
    } else {
      lastFrameTs = 0;
    }
  }

  function startLoop() {
    if (rafId || document.hidden || !isStageVisible) return;
    lastFrameTs = 0;
    rafId = requestAnimationFrame(tick);
  }

  function requestRender() {
    renderOnce();
    if (!idlePaused && !reducedMotion) {
      startLoop();
    }
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastFrameTs = 0;
  }

  // Pointer orbit + pinch zoom on stage
  const pointers = new Map<number, { x: number; y: number }>();
  let prevPinchDist = 0;

  stageEl.addEventListener('pointerdown', (e) => {
    if ((e.target as HTMLElement).closest('button, a, input')) return;
    stageEl.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    isDragging = true;
    lastInteractionTime = performance.now();
    stageEl.classList.add('is-dragging');
    startLoop();
  });

  stageEl.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    const prev = pointers.get(e.pointerId)!;
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastInteractionTime = performance.now();

    if (pointers.size === 1) {
      const zoomScale = Math.max(0.28, (engine.getCamera().dist - 0.9) * 0.24);
      engine.orbit(dy * zoomScale, -dx * zoomScale, 0);
      renderOnce();
    } else if (pointers.size === 2) {
      const pts = [...pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (prevPinchDist > 0) {
        const delta = (prevPinchDist - dist) * 0.0055;
        engine.orbit(0, 0, delta);
        renderOnce();
      }
      prevPinchDist = dist;
    }
  });

  const endPointer = (e: PointerEvent) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) prevPinchDist = 0;
    if (pointers.size === 0) {
      isDragging = false;
      stageEl.classList.remove('is-dragging');
    }
  };
  stageEl.addEventListener('pointerup', endPointer);
  stageEl.addEventListener('pointercancel', endPointer);

  stageEl.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      lastInteractionTime = performance.now();
      engine.orbit(0, 0, e.deltaY * 0.0018);
      renderOnce();
    },
    { passive: false },
  );

  // Controls wiring
  playerPosterEl?.addEventListener('click', () => {
    const idx = selectedIndex >= 0 ? selectedIndex : recommendedIndex;
    selectStation(idx, { startVideo: true, updateUrl: true });
  });

  quickWatchPill?.addEventListener('click', () => {
    lastTriggerEl = quickWatchPill;
    selectStation(recommendedIndex, { startVideo: true, updateUrl: true });
  });

  retryPlayerBtn?.addEventListener('click', () => {
    if (selectedIndex >= 0) {
      void ytPlayer.play(streams[selectedIndex]);
      announce('실시간 스트림 재연결을 시도합니다.');
    }
  });

  switchEmbedBtn?.addEventListener('click', () => {
    if (selectedIndex >= 0) {
      void ytPlayer.toggleMode();
      announce('플레이어 모드를 전환합니다.');
    }
  });

  closeCardBtn?.addEventListener('click', () => closeWatchCard(true));

  expandCardBtn?.addEventListener('click', () => {
    if (!watchCardEl) return;
    const expanded = watchCardEl.classList.toggle('is-expanded');
    expandCardBtn.setAttribute('aria-pressed', String(expanded));
    expandCardBtn.textContent = expanded ? '⤡' : '⤢';
    expandCardBtn.title = expanded ? '기본 크기로 축소' : '크게 보기';
  });

  drawerToggleBtn?.addEventListener('click', () => {
    if (drawerEl?.hidden) {
      openDrawer();
    } else {
      closeDrawer(true);
    }
  });

  closeDrawerBtn?.addEventListener('click', () => closeDrawer(true));
  drawerBackdropEl?.addEventListener('click', () => closeDrawer(true));
  fallbackDrawerBtn?.addEventListener('click', () => openDrawer());

  prevBtn?.addEventListener('click', () => stepSelection(-1));
  nextBtn?.addEventListener('click', () => stepSelection(1));
  randomBtn?.addEventListener('click', () => pickRandomStation());
  topRandomBtn?.addEventListener('click', () => {
    lastTriggerEl = topRandomBtn;
    pickRandomStation();
  });

  resetBtn?.addEventListener('click', () => {
    lastInteractionTime = performance.now();
    const sub = engine.getSubsolar();
    engine.flyTo(14, sub.lon, 3.75);
    startLoop();
    announce('태양이 비추는 정면으로 지구본을 초기화했습니다.');
  });

  zoomInBtn?.addEventListener('click', () => {
    lastInteractionTime = performance.now();
    engine.orbit(0, 0, -0.5);
    renderOnce();
    announce('지구본을 확대했습니다.');
  });

  zoomOutBtn?.addEventListener('click', () => {
    lastInteractionTime = performance.now();
    engine.orbit(0, 0, 0.5);
    renderOnce();
    announce('지구본을 축소했습니다.');
  });

  pauseSpinBtn?.addEventListener('click', () => {
    idlePaused = !idlePaused;
    pauseSpinBtn.setAttribute('aria-pressed', idlePaused ? 'true' : 'false');
    pauseSpinBtn.textContent = idlePaused ? '자전 ▶' : '자전 ⏸';
    announce(idlePaused ? '지구본 자동 자전을 멈췄습니다.' : '지구본 자동 자전을 재개했습니다.');
    if (!idlePaused) startLoop();
  });

  favBtn?.addEventListener('click', () => {
    if (selectedIndex < 0) return;
    const id = streams[selectedIndex].id;
    const added = !favorites.has(id);
    if (added) {
      favorites.add(id);
    } else {
      favorites.delete(id);
    }
    saveFavorites(favorites);
    renderSelectedMeta(streams[selectedIndex], selectedIndex);
    applyFilters();
    announce(added ? '즐겨찾기에 추가했습니다.' : '즐겨찾기에서 해제했습니다.');
  });

  searchInput?.addEventListener('input', () => {
    filter.query = searchInput.value;
    applyFilters();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-filter-kind]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.filterKind;
      const value = btn.dataset.filterValue || '';
      if (kind === 'daylight') {
        filter.daylightOnly = !filter.daylightOnly;
        btn.setAttribute('aria-pressed', String(filter.daylightOnly));
      } else if (kind === 'favorites') {
        filter.favoritesOnly = !filter.favoritesOnly;
        btn.setAttribute('aria-pressed', String(filter.favoritesOnly));
      } else if (kind === 'continent') {
        const next = filter.continent === value ? null : (value as ContinentKey);
        filter.continent = next;
        document.querySelectorAll<HTMLButtonElement>('[data-filter-kind="continent"]').forEach((b) => {
          b.setAttribute('aria-pressed', String(b.dataset.filterValue === next));
        });
      } else if (kind === 'habitat') {
        const next = filter.habitat === value ? null : (value as HabitatKey);
        filter.habitat = next;
        document.querySelectorAll<HTMLButtonElement>('[data-filter-kind="habitat"]').forEach((b) => {
          b.setAttribute('aria-pressed', String(b.dataset.filterValue === next));
        });
      } else if (kind === 'kind') {
        const next = filter.kind === value ? null : (value as StreamKind);
        filter.kind = next;
        document.querySelectorAll<HTMLButtonElement>('[data-filter-kind="kind"]').forEach((b) => {
          b.setAttribute('aria-pressed', String(b.dataset.filterValue === next));
        });
      } else if (kind === 'reset') {
        filter.daylightOnly = false;
        filter.kind = null;
        filter.favoritesOnly = false;
        filter.continent = null;
        filter.habitat = null;
        filter.query = '';
        if (searchInput) searchInput.value = '';
        document.querySelectorAll<HTMLButtonElement>('[data-filter-kind]').forEach((b) => {
          if (b.dataset.filterKind !== 'reset') b.setAttribute('aria-pressed', 'false');
        });
      }
      applyFilters();
      announce(`표시 중인 관측소 ${filteredIndices.length}곳`);
    });
  });

  // Keyboard shortcuts (ignored while typing or inside player iframe)
  window.addEventListener('keydown', (e) => {
    const active = document.activeElement;
    if (
      active instanceof HTMLInputElement ||
      active instanceof HTMLTextAreaElement ||
      active instanceof HTMLIFrameElement
    ) {
      if (e.key === 'Escape' && active === searchInput) {
        closeDrawer(true);
      }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.key === '/') {
      e.preventDefault();
      openDrawer();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepSelection(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepSelection(-1);
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      pickRandomStation();
    } else if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      favBtn?.click();
    } else if (e.key === 'd' || e.key === 'D') {
      e.preventDefault();
      document.querySelector<HTMLButtonElement>('[data-filter-kind="daylight"]')?.click();
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      zoomInBtn?.click();
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      zoomOutBtn?.click();
    } else if (e.key === 'Escape') {
      if (drawerEl && !drawerEl.hidden) {
        closeDrawer(true);
      } else if (watchCardEl && !watchCardEl.hidden) {
        closeWatchCard(true);
      }
    }
  });

  // Visibility & intersection observers (save GPU/battery when off-screen or hidden)
  const io = new IntersectionObserver(
    (entries) => {
      isStageVisible = entries.some((e) => e.isIntersecting);
      if (isStageVisible && !document.hidden) {
        requestRender();
      } else {
        stopLoop();
      }
    },
    { threshold: 0.05 },
  );
  io.observe(stageEl);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop();
    } else if (isStageVisible) {
      updateClocksAndSolarHUD();
      requestRender();
    }
  });

  reducedMotionQuery.addEventListener('change', (ev) => {
    reducedMotion = ev.matches;
    engine.setReducedMotion(reducedMotion);
    if (reducedMotion) {
      idlePaused = true;
      if (pauseSpinBtn) {
        pauseSpinBtn.setAttribute('aria-pressed', 'true');
        pauseSpinBtn.textContent = '자전 ▶';
      }
      stopLoop();
    }
  });

  // Initial sync & deep-link `?cam=<id>`
  syncViewportSize();
  updateClocksAndSolarHUD();
  applyFilters();

  const firstDayIdx = streams.findIndex((_, i) => engine.views.phase[i] >= 2);
  recommendedIndex = firstDayIdx >= 0 ? firstDayIdx : 0;
  const recommendedStream = streams[recommendedIndex];
  if (quickWatchThumb) {
    quickWatchThumb.src = `https://i.ytimg.com/vi/${recommendedStream.source.videoID}/hqdefault.jpg`;
  }
  if (quickWatchTitle) {
    quickWatchTitle.textContent = recommendedStream.title;
  }

  const initialCam = new URLSearchParams(window.location.search).get('cam');
  if (initialCam && indexById.has(initialCam)) {
    selectStation(indexById.get(initialCam)!, { startVideo: true, updateUrl: false, instant: true });
  } else {
    // Globe-first landing: unobstructed Earth + compact quick-watch pill until user picks a pin
    selectedIndex = -1;
    if (watchCardEl) watchCardEl.hidden = true;
    if (quickWatchPill) quickWatchPill.hidden = false;
    updatePriorities();
    requestRender();
  }

  // Update solar terminator & local clocks every 30s
  window.setInterval(() => {
    if (!document.hidden) {
      updateClocksAndSolarHUD();
    }
  }, 30_000);

  // Silence unused import warnings while ensuring habitat glyphs remain typed
  void HABITAT_GLYPHS;
}
