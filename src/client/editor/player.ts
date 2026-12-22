/**
 * Playback clock and media controls. With a local video/audio file the clock is the <video> element
 * (frame-accurate via requestVideoFrameCallback when available); without media a virtual clock lets the
 * editor play through cues on a neutral stage. Media files are only referenced by object URLs — never read,
 * uploaded or stored — and URLs are revoked when replaced or when the page is unloaded.
 */
import { byId } from '../lib/dom';
import { t, ui } from '../lib/i18n';
import { formatTime } from './time';

type TickListener = (time: number) => void;
type VideoWithVfc = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number;
  cancelVideoFrameCallback?: (handle: number) => void;
  webkitEnterFullscreen?: () => void;
};

export interface PlayerEvents {
  onTick: TickListener;
  onState: () => void;
  onMessage: (kind: 'error' | 'warning' | 'success', text: string) => void;
}

export const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

export class Player {
  readonly video: VideoWithVfc;
  private url: string | null = null;
  fileName = '';
  file: File | null = null;
  hasMedia = false;
  /** Virtual clock (no media). */
  private vBase = 0;
  private vStartedAt = 0;
  private vPlaying = false;
  private rate = 1;
  private raf = 0;
  private vfc = 0;
  private mediaTime = -1;
  private loop: { start: number; end: number } | null = null;
  /** Duration used without media (set by the editor from the last cue end). */
  virtualDuration = 60_000;
  private tickListeners = new Set<TickListener>();

  constructor(private events: PlayerEvents) {
    this.video = byId<HTMLVideoElement>('ed-video') as VideoWithVfc;
    const v = this.video;
    v.addEventListener('play', () => { this.startLoop(); this.events.onState(); });
    v.addEventListener('pause', () => { this.stopLoop(); this.tick(); this.events.onState(); });
    v.addEventListener('ended', () => { this.stopLoop(); this.events.onState(); });
    v.addEventListener('seeked', () => this.tick());
    v.addEventListener('timeupdate', () => { if (v.paused) this.tick(); });
    v.addEventListener('durationchange', () => this.events.onState());
    v.addEventListener('ratechange', () => this.events.onState());
    v.addEventListener('volumechange', () => this.events.onState());
    v.addEventListener('loadedmetadata', () => {
      this.events.onState();
      this.tick();
      if (this.file?.type.startsWith('video/') && v.videoWidth === 0) this.events.onMessage('warning', ui('videoNoPicture', { name: this.fileName }));
      else this.events.onMessage('success', ui('videoLoaded', { name: this.fileName }));
    });
    v.addEventListener('error', () => {
      if (!this.hasMedia) return;
      const code = v.error?.code;
      const message = code === 4 ? ui('videoUnsupported', { name: this.fileName })
        : code === 3 ? ui('videoDecode', { name: this.fileName })
          : ui('videoError', { name: this.fileName });
      this.unload(false);
      this.events.onMessage('error', message);
    });
  }

  onTick(fn: TickListener): void { this.tickListeners.add(fn); }

  /** Load a local file by object URL. */
  load(file: File): void {
    this.unload(false);
    this.file = file;
    this.fileName = file.name;
    if (file.type && this.video.canPlayType(file.type) === '') this.events.onMessage('warning', ui('videoMaybeUnsupported', { name: file.name, type: file.type }));
    this.url = URL.createObjectURL(file);
    this.hasMedia = true;
    this.vPlaying = false;
    this.video.src = this.url;
    this.video.playbackRate = this.rate;
    this.video.load();
    this.events.onState();
  }

  /** Detach media and revoke its object URL. */
  unload(notify = true): void {
    this.stopLoop();
    const had = this.hasMedia;
    this.hasMedia = false;
    if (this.url) { URL.revokeObjectURL(this.url); this.url = null; }
    this.video.removeAttribute('src');
    try { this.video.load(); } catch { }
    this.file = null;
    if (had) this.fileName = '';
    if (notify) this.events.onState();
  }

  /* ---------- clock ---------- */
  time(): number {
    if (this.hasMedia) {
      // Prefer the presented frame time from requestVideoFrameCallback while playing.
      if (!this.video.paused && this.mediaTime >= 0) return this.mediaTime;
      return Math.round(this.video.currentTime * 1000);
    }
    if (!this.vPlaying) return this.vBase;
    return Math.min(this.duration(), Math.round(this.vBase + (performance.now() - this.vStartedAt) * this.rate));
  }

  duration(): number {
    if (this.hasMedia && Number.isFinite(this.video.duration) && this.video.duration > 0) return Math.round(this.video.duration * 1000);
    return this.virtualDuration;
  }

  get playing(): boolean { return this.hasMedia ? !this.video.paused && !this.video.ended : this.vPlaying; }

  play(): void {
    if (this.hasMedia) {
      this.video.play().catch(() => this.events.onMessage('error', ui('videoPlayBlocked')));
      return;
    }
    if (this.vPlaying) return;
    if (this.vBase >= this.duration()) this.vBase = 0;
    this.vPlaying = true;
    this.vStartedAt = performance.now();
    this.startLoop();
    this.events.onState();
  }

  pause(): void {
    if (this.hasMedia) { this.video.pause(); return; }
    if (!this.vPlaying) return;
    this.vBase = this.time();
    this.vPlaying = false;
    this.stopLoop();
    this.tick();
    this.events.onState();
  }

  toggle(): void { if (this.playing) this.pause(); else this.play(); }

  seek(ms: number): void {
    const target = Math.max(0, Math.min(Math.round(ms), this.duration()));
    this.mediaTime = -1;
    if (this.hasMedia) {
      this.video.currentTime = target / 1000;
    } else {
      this.vBase = target;
      this.vStartedAt = performance.now();
    }
    this.tick(target);
  }

  setRate(rate: number): void {
    if (!this.hasMedia && this.vPlaying) { this.vBase = this.time(); this.vStartedAt = performance.now(); }
    this.rate = rate;
    this.video.playbackRate = rate;
    this.events.onState();
  }
  getRate(): number { return this.rate; }

  setLoop(range: { start: number; end: number } | null): void { this.loop = range; this.events.onState(); }
  get looping(): boolean { return this.loop !== null; }

  /* ---------- frame loop ---------- */
  private tick(time = this.time()): void {
    if (this.loop && this.playing && (time >= this.loop.end || time < this.loop.start - 250)) {
      this.seek(this.loop.start);
      return;
    }
    if (!this.hasMedia && this.vPlaying && time >= this.duration()) { this.pause(); return; }
    for (const fn of this.tickListeners) fn(time);
  }

  private startLoop(): void {
    this.stopLoop();
    const v = this.video;
    if (this.hasMedia && typeof v.requestVideoFrameCallback === 'function' && v.videoWidth > 0) {
      const step = (_now: number, meta: { mediaTime: number }) => {
        this.mediaTime = Math.round(meta.mediaTime * 1000);
        this.tick();
        if (!v.paused) this.vfc = v.requestVideoFrameCallback!(step);
      };
      this.vfc = v.requestVideoFrameCallback(step);
      return;
    }
    const step = () => {
      if (!this.playing) return;
      this.tick();
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.raf);
    if (this.vfc && typeof this.video.cancelVideoFrameCallback === 'function') this.video.cancelVideoFrameCallback(this.vfc);
    this.vfc = 0;
    this.mediaTime = -1;
  }
}

/** Bind the playback controls markup to a Player. */
export function bindPlayerControls(player: Player): { sync(): void; syncTime(time: number): void } {
  const play = byId<HTMLButtonElement>('ed-play');
  const seek = byId<HTMLInputElement>('ed-seek');
  const timeEl = byId('ed-time');
  const durEl = byId('ed-duration');
  const rate = byId<HTMLSelectElement>('ed-rate');
  const mute = byId<HTMLButtonElement>('ed-mute');
  const volume = byId<HTMLInputElement>('ed-volume');
  const loop = byId<HTMLButtonElement>('ed-loop');
  const fullscreen = byId<HTMLButtonElement>('ed-fullscreen');
  const stage = byId('ed-stage');
  const video = player.video;
  let seeking = false;
  let lastShown = -1;

  seek.addEventListener('input', () => { seeking = true; player.seek(Number(seek.value)); });
  seek.addEventListener('change', () => { seeking = false; });
  rate.addEventListener('change', () => player.setRate(Number(rate.value)));
  volume.addEventListener('input', () => { video.volume = Number(volume.value) / 100; if (video.muted && video.volume > 0) video.muted = false; });
  mute.addEventListener('click', () => { video.muted = !video.muted; });

  const fsElement = () => document.fullscreenElement ?? (document as Document & { webkitFullscreenElement?: Element }).webkitFullscreenElement ?? null;
  const canFullscreen = Boolean(stage.requestFullscreen || (stage as HTMLElement & { webkitRequestFullscreen?: unknown }).webkitRequestFullscreen || (video as VideoWithVfc).webkitEnterFullscreen);
  fullscreen.disabled = !canFullscreen;
  fullscreen.addEventListener('click', () => {
    if (fsElement()) { void (document.exitFullscreen?.() ?? Promise.resolve()); return; }
    const s = stage as HTMLElement & { webkitRequestFullscreen?: () => void };
    if (s.requestFullscreen) void s.requestFullscreen().catch(() => undefined);
    else if (s.webkitRequestFullscreen) s.webkitRequestFullscreen();
    else if (player.hasMedia) (video as VideoWithVfc).webkitEnterFullscreen?.(); // iPhone: native player, overlay not shown
  });
  const onFs = () => {
    const on = fsElement() === stage;
    fullscreen.setAttribute('aria-pressed', String(on));
    fullscreen.setAttribute('aria-label', on ? ui('exitFullscreen') : ui('fullscreen'));
    fullscreen.title = fullscreen.getAttribute('aria-label')!;
  };
  document.addEventListener('fullscreenchange', onFs);
  document.addEventListener('webkitfullscreenchange', onFs);

  function syncTime(time: number) {
    // Update text at most every 10 ms of media time to avoid needless layout work.
    if (Math.abs(time - lastShown) < 10) return;
    lastShown = time;
    timeEl.textContent = formatTime(time);
    if (!seeking) seek.value = String(time);
    seek.setAttribute('aria-valuetext', ui('timeOf', { time: formatTime(time), duration: formatTime(player.duration()) }));
  }

  function sync() {
    const playing = player.playing;
    play.dataset.state = playing ? 'playing' : 'paused';
    play.setAttribute('aria-label', playing ? ui('pause') : ui('play'));
    play.title = `${playing ? ui('pause') : ui('play')} (K)`;
    const duration = player.duration();
    seek.max = String(duration);
    durEl.textContent = formatTime(duration);
    rate.value = String(player.getRate());
    const muted = video.muted || video.volume === 0;
    mute.setAttribute('aria-pressed', String(muted));
    mute.dataset.state = muted ? 'muted' : 'on';
    mute.setAttribute('aria-label', muted ? ui('unmute') : ui('mute'));
    mute.title = mute.getAttribute('aria-label')!;
    volume.value = String(Math.round(video.volume * 100));
    mute.disabled = volume.disabled = !player.hasMedia;
    loop.setAttribute('aria-pressed', String(player.looping));
    stage.dataset.media = player.hasMedia ? 'true' : 'false';
    byId('ed-video-name').textContent = player.hasMedia ? player.fileName : t('ui.noVideo');
    lastShown = -1;
    syncTime(player.time());
  }

  return { sync, syncTime };
}
