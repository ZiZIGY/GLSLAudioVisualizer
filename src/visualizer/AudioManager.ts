export interface AudioLevels {
  bass: number;
  energy: number;
}

export interface AudioState {
  ready: boolean;
  playing: boolean;
  trackName: string;
  progress: number;
  currentTime: number;
  duration: number;
}

export class AudioManager {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: AudioBufferSourceNode | null = null;
  private audioBuffer: AudioBuffer | null = null;
  private freqData!: Uint8Array<ArrayBuffer>;
  private startedAt = 0;
  private pausedAt = 0;

  readonly state: AudioState = {
    ready: false,
    playing: false,
    trackName: '',
    progress: 0,
    currentTime: 0,
    duration: 0,
  };

  onStateChange?: (state: Readonly<AudioState>) => void;

  // ─── Init ──────────────────────────────────────────────────────────────────
  private init() {
    this.audioCtx = new AudioContext();
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.7;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.connect(this.audioCtx.destination);
  }

  private notify() {
    this.onStateChange?.({ ...this.state });
  }

  // ─── File loading ──────────────────────────────────────────────────────────
  async loadFile(file: File): Promise<void> {
    if (!this.audioCtx) this.init();
    this.state.trackName = file.name.replace(/\.[^.]+$/, '');
    this.audioBuffer = await this.audioCtx!.decodeAudioData(
      await file.arrayBuffer()
    );
    this.state.duration = this.audioBuffer.duration;
    this.state.ready = true;
    this.pausedAt = 0;
    this.notify();
    this.play();
  }

  // ─── Playback ──────────────────────────────────────────────────────────────
  play(): void {
    if (!this.audioCtx || !this.audioBuffer || !this.analyser) return;
    this.source = this.audioCtx.createBufferSource();
    this.source.buffer = this.audioBuffer;
    this.source.connect(this.analyser);
    this.source.start(0, this.pausedAt);
    this.startedAt = this.audioCtx.currentTime - this.pausedAt;
    this.state.playing = true;
    this.notify();
    this.source.onended = () => {
      if (this.state.playing) {
        this.state.playing = false;
        this.state.progress = 0;
        this.state.currentTime = 0;
        this.pausedAt = 0;
        this.notify();
      }
    };
  }

  pause(): void {
    if (!this.audioCtx || !this.source) return;
    this.source.onended = null;
    this.source.stop();
    this.pausedAt = this.audioCtx.currentTime - this.startedAt;
    this.state.playing = false;
    this.notify();
  }

  togglePlay(): void {
    this.state.playing ? this.pause() : this.play();
  }

  eject(): void {
    this.pause();
    this.audioBuffer = null;
    this.pausedAt = 0;
    this.state.ready = false;
    this.state.trackName = '';
    this.notify();
  }

  seek(ratio: number): void {
    if (!this.audioBuffer) return;
    const t = ratio * this.audioBuffer.duration;
    if (this.state.playing) {
      this.pause();
      this.pausedAt = t;
      this.play();
    } else {
      this.pausedAt = t;
    }
  }

  // Called each animation frame to push progress updates
  tickProgress(): void {
    if (!this.state.playing || !this.audioCtx || !this.audioBuffer) return;
    const ct = this.audioCtx.currentTime - this.startedAt;
    this.state.currentTime = ct;
    this.state.progress = (ct / this.audioBuffer.duration) * 100;
    this.notify();
  }

  // ─── Analysis ──────────────────────────────────────────────────────────────
  getLevels(bassBoost: number, energyBoost: number): AudioLevels {
    if (!this.analyser || !this.freqData) return { bass: 0, energy: 0 };
    this.analyser.getByteFrequencyData(this.freqData);
    const len = this.freqData.length;
    const bassEnd = Math.floor(len * 0.05); // ~0–200 Hz sub-bass only

    let bassSum = 0,
      energySum = 0;
    for (let i = 0; i < len; i++) {
      const v2 = (this.freqData[i] / 255) ** 2;
      if (i < bassEnd) bassSum += v2;
      energySum += v2;
    }

    return {
      bass: Math.min(Math.sqrt(bassSum / bassEnd) * bassBoost * 1.8, 1),
      energy: Math.min(Math.sqrt(energySum / len) * energyBoost * 1.6, 1),
    };
  }

  // ─── External audio source ────────────────────────────────────────────────
  connectExternalNode(node: AudioNode): void {
    if (!this.audioCtx) this.init();
    node.connect(this.analyser!);
  }

  getAudioContext(): AudioContext {
    if (!this.audioCtx) this.init();
    return this.audioCtx!;
  }

  // ─── Cleanup ───────────────────────────────────────────────────────────────
  dispose(): void {
    this.audioCtx?.close();
  }
}
