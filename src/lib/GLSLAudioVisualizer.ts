import { AudioManager, type AudioState } from '../visualizer/AudioManager';
import { Renderer } from '../visualizer/Renderer';
import { DEFAULTS, type VisualizerConfig } from '../visualizer/config';

export type { VisualizerConfig, ColorMode, ColorConfig, SphereConfig, DisplacementConfig, ParticlesConfig, BloomConfig, AudioConfig } from '../visualizer/config';
export type { AudioState } from '../visualizer/AudioManager';

export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends (infer _U)[]
    ? T[P]
    : T[P] extends object
    ? DeepPartial<T[P]>
    : T[P];
};

function deepMerge<T>(base: T, override: DeepPartial<T>): T {
  const result = { ...base } as T;
  for (const key of Object.keys(override) as (keyof T)[]) {
    const val = override[key];
    if (val === undefined) continue;
    if (Array.isArray(val)) {
      (result as any)[key] = val;
    } else if (typeof val === 'object' && val !== null) {
      (result as any)[key] = deepMerge((base as any)[key], val as any);
    } else {
      (result as any)[key] = val;
    }
  }
  return result;
}

export class GLSLAudioVisualizer {
  private readonly _renderer: Renderer;
  private readonly _audio: AudioManager;
  private readonly _canvas: HTMLCanvasElement;
  private readonly _ro: ResizeObserver;
  private _config: VisualizerConfig;
  private _rafId: number | null = null;

  /**
   * @param container - DOM element to render into. Must have explicit dimensions.
   * @param options   - Optional deep-partial config merged with defaults.
   */
  constructor(container: HTMLElement, options?: DeepPartial<VisualizerConfig>) {
    this._config = deepMerge(DEFAULTS as VisualizerConfig, options ?? {});

    this._canvas = document.createElement('canvas');
    this._canvas.style.cssText = 'display:block;width:100%;height:100%;';
    container.appendChild(this._canvas);

    this._audio = new AudioManager();
    this._renderer = new Renderer(this._canvas, this._config);

    this._ro = new ResizeObserver(() => this._renderer.resize(this._config));
    this._ro.observe(container);

    this._startLoop();
  }

  // ── Audio: file loading ────────────────────────────────────────────────────

  async loadAudio(file: File): Promise<void> {
    await this._audio.loadFile(file);
  }

  // ── Audio: playback controls ───────────────────────────────────────────────

  play(): void { this._audio.play(); }
  pause(): void { this._audio.pause(); }
  togglePlay(): void { this._audio.togglePlay(); }
  /** @param ratio - position from 0 to 1 */
  seek(ratio: number): void { this._audio.seek(ratio); }
  eject(): void { this._audio.eject(); }

  // ── Audio: external source ────────────────────────────────────────────────

  /** Connect any Web Audio API node (e.g. MediaElementSourceNode, OscillatorNode). */
  connectNode(node: AudioNode): void {
    this._audio.connectExternalNode(node);
  }

  /** Returns (and lazily creates) the internal AudioContext for building nodes. */
  getAudioContext(): AudioContext {
    return this._audio.getAudioContext();
  }

  // ── State ──────────────────────────────────────────────────────────────────

  set onAudioStateChange(cb: (state: Readonly<AudioState>) => void) {
    this._audio.onStateChange = cb;
  }

  get audioState(): Readonly<AudioState> {
    return { ...this._audio.state };
  }

  // ── Config ─────────────────────────────────────────────────────────────────

  setConfig(partial: DeepPartial<VisualizerConfig>): void {
    this._config = deepMerge(this._config, partial);
  }

  getConfig(): Readonly<VisualizerConfig> {
    return this._config;
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  private _startLoop(): void {
    const tick = () => {
      this._rafId = requestAnimationFrame(tick);
      const t = (performance.now() - this._renderer.startTime) / 1000;
      const { bass, energy } = this._audio.getLevels(
        this._config.audio.bassBoost,
        this._config.audio.energyBoost
      );
      this._renderer.update(t, bass, energy, this._config);
      this._audio.tickProgress();
    };
    this._rafId = requestAnimationFrame(tick);
  }

  dispose(): void {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    this._ro.disconnect();
    this._renderer.dispose();
    this._audio.dispose();
    this._canvas.remove();
  }
}
