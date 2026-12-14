/**
 * Resilient YouTube Live Player controller for `/streams/`.
 *
 * Safari / Error 153 hardening:
 * 1. Constructs the `<iframe>` explicitly with `referrerpolicy="strict-origin-when-cross-origin"`
 *    BEFORE setting `src` (required by YouTube's Error 153 Referer policy on Safari/WebKit).
 * 2. Reuses ONE persistent `YT.Player` via `loadVideoById()` in standard mode for smooth hopping.
 * 3. Times out `iframe_api` loading after 3.5s (protects against Safari Content Blockers).
 * 4. Automatically escalates on Error 153 / 150 / 152 or API load failure to a direct,
 *    zero-JS-API `https://www.youtube-nocookie.com/embed/{videoID}` iframe with explicit
 *    `referrerpolicy="strict-origin-when-cross-origin"`.
 */
import type { WildlifeStream } from '../../data/streams';

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: Record<string, unknown>,
      ) => YTPlayerInstance;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayerInstance {
  loadVideoById(videoId: string): void;
  mute(): void;
  unMute(): void;
  playVideo(): void;
  pauseVideo(): void;
  destroy(): void;
}

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'fallback' | 'error';
export type EmbedMode = 'standard' | 'nocookie';

export interface PlayerCallbacks {
  onStatus(status: PlayerStatus, message?: string, mode?: EmbedMode): void;
}

let apiPromise: Promise<void> | null = null;

function ensureYouTubeAPI(timeoutMs = 3500): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve();
  }
  if (apiPromise) return apiPromise;

  apiPromise = new Promise<void>((resolve, reject) => {
    let settled = false;
    const finish = (err?: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (err) {
        apiPromise = null;
        reject(err);
      } else {
        resolve();
      }
    };

    const timer = window.setTimeout(() => {
      finish(new Error('YouTube IFrame API timed out'));
    }, timeoutMs);

    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prev === 'function') prev();
      finish();
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]',
    );
    if (existing) {
      if (window.YT && typeof window.YT.Player === 'function') {
        finish();
      }
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.referrerPolicy = 'strict-origin-when-cross-origin';
    script.onerror = () => finish(new Error('YouTube IFrame API failed to load'));
    document.head.appendChild(script);
  });

  return apiPromise;
}

function buildEmbedUrl(videoID: string, mode: EmbedMode): string {
  const params = new URLSearchParams({
    autoplay: '1',
    mute: '1',
    playsinline: '1',
    rel: '0',
  });
  if (mode === 'standard') {
    params.set('enablejsapi', '1');
    if (typeof window !== 'undefined' && window.location.origin.startsWith('http')) {
      params.set('origin', window.location.origin);
    }
    return `https://www.youtube.com/embed/${videoID}?${params.toString()}`;
  }
  // Privacy-enhanced direct embed without JS API handshake (Safari/Error 153 fallback)
  return `https://www.youtube-nocookie.com/embed/${videoID}?${params.toString()}`;
}

function createHardenedIframe(videoID: string, title: string, mode: EmbedMode): HTMLIFrameElement {
  const iframe = document.createElement('iframe');
  iframe.className = 'yt-player-mount';
  iframe.id = mode === 'standard' ? 'streams-yt-iframe' : 'streams-yt-nocookie-iframe';
  iframe.title = `${title} 실시간 야생 라이브`;
  iframe.width = '100%';
  iframe.height = '100%';
  iframe.setAttribute('frameborder', '0');
  iframe.setAttribute(
    'allow',
    'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share',
  );
  iframe.allowFullscreen = true;
  // Critical for Safari Error 153: assign referrerpolicy BEFORE setting src!
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
  iframe.src = buildEmbedUrl(videoID, mode);
  return iframe;
}

export class StreamsYouTubePlayer {
  private container: HTMLElement;
  private callbacks: PlayerCallbacks;
  private player: YTPlayerInstance | null = null;
  private isReady = false;
  private mode: EmbedMode = 'standard';
  private currentStream: WildlifeStream | null = null;
  private pendingVideoId: string | null = null;
  private sessionSeq = 0;
  private readyTimer = 0;
  private escalatedForSession = false;

  constructor(container: HTMLElement, callbacks: PlayerCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
  }

  getMode(): EmbedMode {
    return this.mode;
  }

  async play(stream: WildlifeStream, preferredMode?: EmbedMode): Promise<void> {
    const seq = ++this.sessionSeq;
    window.clearTimeout(this.readyTimer);

    if (preferredMode && preferredMode !== this.mode) {
      this.destroyInternal();
      this.mode = preferredMode;
    }

    this.currentStream = stream;
    this.pendingVideoId = stream.source.videoID;
    this.escalatedForSession = false;

    if (this.mode === 'nocookie') {
      this.mountDirectNoCookie(stream, seq, false);
      return;
    }

    this.callbacks.onStatus('loading', '실시간 스트림을 연결하는 중입니다…', 'standard');

    try {
      await ensureYouTubeAPI();
    } catch {
      if (seq !== this.sessionSeq) return;
      // Safari Content Blocker / network blocked iframe_api -> immediately use direct nocookie iframe
      this.mode = 'nocookie';
      this.mountDirectNoCookie(stream, seq, true);
      return;
    }

    if (seq !== this.sessionSeq) return;

    if (this.player && this.isReady) {
      try {
        this.player.loadVideoById(stream.source.videoID);
        return;
      } catch {
        this.destroyInternal();
      }
    }

    if (this.player && !this.isReady) {
      return;
    }

    this.container.innerHTML = '';
    const iframe = createHardenedIframe(stream.source.videoID, stream.title, 'standard');
    this.container.appendChild(iframe);

    // Guard against YT.Player onReady never firing (e.g., Safari Error 153 / blocker / GTM interference)
    this.readyTimer = window.setTimeout(() => {
      if (seq === this.sessionSeq && !this.isReady && !this.escalatedForSession && this.currentStream) {
        this.escalatedForSession = true;
        this.destroyInternal();
        this.mode = 'nocookie';
        this.mountDirectNoCookie(this.currentStream, seq, true);
      }
    }, 4500);

    try {
      this.player = new window.YT!.Player(iframe, {
        events: {
          onReady: () => {
            window.clearTimeout(this.readyTimer);
            this.isReady = true;
            if (!this.player) return;
            if (this.pendingVideoId && this.pendingVideoId !== stream.source.videoID) {
              this.player.loadVideoById(this.pendingVideoId);
            } else {
              try {
                this.player.mute();
                this.player.playVideo();
              } catch {}
            }
            this.callbacks.onStatus('playing', undefined, 'standard');
          },
          onStateChange: (ev: { data: number }) => {
            if (ev.data === 1) {
              this.callbacks.onStatus('playing', undefined, 'standard');
            } else if (ev.data === 0) {
              this.callbacks.onStatus('error', '라이브가 일시 중단되었습니다.', 'standard');
            }
          },
          onError: (ev: { data: number }) => {
            window.clearTimeout(this.readyTimer);
            const code = ev?.data ?? 0;
            // Auto-escalate once to privacy-enhanced direct embed on Safari Error 153 / 150 / 152 / 5
            if (
              !this.escalatedForSession &&
              this.currentStream &&
              (code === 153 || code === 150 || code === 152 || code === 5)
            ) {
              this.escalatedForSession = true;
              this.destroyInternal();
              this.mode = 'nocookie';
              this.mountDirectNoCookie(this.currentStream, this.sessionSeq, true, code);
              return;
            }
            this.callbacks.onStatus(
              'error',
              code === 153
                ? '브라우저 추적 방지(Referer 차단)로 재생이 제한되었습니다. YouTube에서 바로 볼 수 있습니다.'
                : '플레이어에서 로그인하거나 YouTube에서 바로 볼 수 있습니다.',
              this.mode,
            );
          },
        },
      });
    } catch {
      window.clearTimeout(this.readyTimer);
      this.mode = 'nocookie';
      this.mountDirectNoCookie(stream, seq, true);
    }
  }

  private mountDirectNoCookie(
    stream: WildlifeStream,
    seq: number,
    autoSwitched: boolean,
    errorCode?: number,
  ): void {
    if (seq !== this.sessionSeq) return;
    this.container.innerHTML = '';
    const iframe = createHardenedIframe(stream.source.videoID, stream.title, 'nocookie');
    this.container.appendChild(iframe);
    if (autoSwitched) {
      const reason =
        errorCode === 153
          ? '오류 153 감지로 개인정보 보호 플레이어로 자동 전환했습니다.'
          : '대체 플레이어(youtube-nocookie)로 전환했습니다.';
      this.callbacks.onStatus('fallback', reason, 'nocookie');
    } else {
      this.callbacks.onStatus('playing', undefined, 'nocookie');
    }
  }

  async toggleMode(): Promise<void> {
    if (!this.currentStream) return;
    const next: EmbedMode = this.mode === 'standard' ? 'nocookie' : 'standard';
    await this.play(this.currentStream, next);
  }

  stop(): void {
    this.sessionSeq += 1;
    window.clearTimeout(this.readyTimer);
    this.pendingVideoId = null;
    if (this.mode === 'nocookie') {
      this.container.innerHTML = '';
    } else if (this.player && this.isReady) {
      try {
        this.player.pauseVideo();
      } catch {}
    }
    this.callbacks.onStatus('idle', undefined, this.mode);
  }

  private destroyInternal(): void {
    window.clearTimeout(this.readyTimer);
    this.isReady = false;
    if (this.player) {
      try {
        this.player.destroy();
      } catch {}
      this.player = null;
    }
    this.container.innerHTML = '';
  }

  destroy(): void {
    this.sessionSeq += 1;
    this.pendingVideoId = null;
    this.currentStream = null;
    this.destroyInternal();
  }
}
