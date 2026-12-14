/**
 * Single persistent YouTube IFrame Player controller for `/streams/`.
 * - Lazily loads `https://www.youtube.com/iframe_api` on first camera selection.
 * - Reuses ONE YT.Player via `loadVideoById()` across camera hops (zero iframe teardown leaks).
 * - Rejects stale async callbacks via monotonic session counter.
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

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'error';

export interface PlayerCallbacks {
  onStatus(status: PlayerStatus, message?: string): void;
}

let apiPromise: Promise<void> | null = null;

function ensureYouTubeAPI(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve();
  }
  if (apiPromise) return apiPromise;

  apiPromise = new Promise<void>((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prev === 'function') prev();
      resolve();
    };
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      apiPromise = null;
      reject(new Error('YouTube IFrame API failed to load'));
    };
    document.head.appendChild(script);
  });
  return apiPromise;
}

export class StreamsYouTubePlayer {
  private container: HTMLElement;
  private callbacks: PlayerCallbacks;
  private player: YTPlayerInstance | null = null;
  private isReady = false;
  private pendingVideoId: string | null = null;
  private sessionSeq = 0;

  constructor(container: HTMLElement, callbacks: PlayerCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
  }

  async play(stream: WildlifeStream): Promise<void> {
    const seq = ++this.sessionSeq;
    const videoID = stream.source.videoID;
    this.pendingVideoId = videoID;
    this.callbacks.onStatus('loading');

    try {
      await ensureYouTubeAPI();
    } catch {
      if (seq !== this.sessionSeq) return;
      this.callbacks.onStatus('error', '플레이어를 불러오지 못했습니다. YouTube에서 직접 시청할 수 있습니다.');
      return;
    }

    if (seq !== this.sessionSeq) return;

    if (this.player && this.isReady) {
      try {
        this.player.loadVideoById(videoID);
        return;
      } catch {
        this.destroy();
      }
    }

    if (this.player && !this.isReady) {
      // Waiting for onReady; pendingVideoId will load immediately once ready.
      return;
    }

    this.container.innerHTML = '';
    const host = document.createElement('div');
    host.className = 'yt-player-mount';
    this.container.appendChild(host);

    const origin = window.location.origin;
    this.player = new window.YT!.Player(host, {
      videoId: videoID,
      width: '100%',
      height: '100%',
      playerVars: {
        autoplay: 1,
        mute: 1,
        playsinline: 1,
        rel: 0,
        modestbranding: 1,
        enablejsapi: 1,
        origin,
      },
      events: {
        onReady: () => {
          this.isReady = true;
          if (!this.player) return;
          if (this.pendingVideoId && this.pendingVideoId !== videoID) {
            this.player.loadVideoById(this.pendingVideoId);
          } else {
            try {
              this.player.mute();
              this.player.playVideo();
            } catch {}
          }
          this.callbacks.onStatus('playing');
        },
        onStateChange: (ev: { data: number }) => {
          if (ev.data === 1) {
            this.callbacks.onStatus('playing');
          } else if (ev.data === 0) {
            this.callbacks.onStatus('error', '라이브가 일시 중단되었습니다.');
          }
        },
        onError: (ev: { data: number }) => {
          const code = ev?.data ?? 0;
          if (code === 101 || code === 150 || code === 152 || code === 153) {
            this.callbacks.onStatus('error', '플레이어에서 로그인하거나 YouTube에서 바로 볼 수 있습니다.');
          } else {
            this.callbacks.onStatus('error', '스트림 연결에 실패했습니다.');
          }
        },
      },
    });
  }

  stop(): void {
    this.sessionSeq += 1;
    this.pendingVideoId = null;
    if (this.player && this.isReady) {
      try {
        this.player.pauseVideo();
      } catch {}
    }
    this.callbacks.onStatus('idle');
  }

  destroy(): void {
    this.sessionSeq += 1;
    this.pendingVideoId = null;
    this.isReady = false;
    if (this.player) {
      try {
        this.player.destroy();
      } catch {}
      this.player = null;
    }
    this.container.innerHTML = '';
  }
}
