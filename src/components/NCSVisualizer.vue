<script setup lang="ts">
  import { ref, reactive, onMounted, onUnmounted, watchEffect } from 'vue';
  import { DEFAULTS, COLOR_MODES } from '../visualizer/config';
  import type { VisualizerConfig } from '../visualizer/config';
  import { GLSLAudioVisualizer } from '../lib/GLSLAudioVisualizer';

  // ─── Settings ─────────────────────────────────────────────────────────────────
  const cfgOpen = ref(false);
  const colorModes = COLOR_MODES;

  const cfg = reactive<VisualizerConfig>({
    color: { ...DEFAULTS.color, colors: [...DEFAULTS.color.colors] },
    sphere: { ...DEFAULTS.sphere },
    displacement: { ...DEFAULTS.displacement },
    particles: { ...DEFAULTS.particles },
    bloom: { ...DEFAULTS.bloom },
    audio: { ...DEFAULTS.audio },
  });

  function resetSettings() {
    cfg.color = { ...DEFAULTS.color, colors: [...DEFAULTS.color.colors] };
    cfg.sphere = { ...DEFAULTS.sphere };
    cfg.displacement = { ...DEFAULTS.displacement };
    cfg.particles = { ...DEFAULTS.particles };
    cfg.bloom = { ...DEFAULTS.bloom };
    cfg.audio = { ...DEFAULTS.audio };
  }

  // ─── DOM refs ─────────────────────────────────────────────────────────────────
  const mountRef = ref<HTMLDivElement>();
  const fileInput = ref<HTMLInputElement>();

  // ─── Audio reactive state (updated via visualizer callback) ──────────────────
  const audioReady = ref(false);
  const playing = ref(false);
  const trackName = ref('');
  const progress = ref(0);
  const currentTime = ref(0);
  const duration = ref(0);

  // ─── Visualizer ───────────────────────────────────────────────────────────────
  let viz: GLSLAudioVisualizer | null = null;

  // Sync reactive config to visualizer whenever any property changes.
  // Snapshot must be built before the optional call — viz?.method(arg) short-circuits
  // before evaluating arg when viz is null, so Vue would track zero dependencies.
  watchEffect(() => {
    const snapshot: VisualizerConfig = {
      color: { ...cfg.color, colors: [...cfg.color.colors] },
      sphere: { ...cfg.sphere },
      displacement: { ...cfg.displacement },
      particles: { ...cfg.particles },
      bloom: { ...cfg.bloom },
      audio: { ...cfg.audio },
    };
    viz?.setConfig(snapshot);
  });

  // ─── Event handlers ───────────────────────────────────────────────────────────
  function togglePlay() {
    viz?.togglePlay();
  }
  function eject() {
    viz?.eject();
  }
  function onFileChange(e: Event) {
    const f = (e.target as HTMLInputElement).files?.[0];
    if (f) viz?.loadAudio(f);
  }
  function onDrop(e: DragEvent) {
    const f = e.dataTransfer?.files?.[0];
    if (f) viz?.loadAudio(f);
  }
  function seek(e: MouseEvent) {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    viz?.seek((e.clientX - rect.left) / rect.width);
  }
  function formatTime(s: number) {
    return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  }

  // ─── Lifecycle ────────────────────────────────────────────────────────────────
  onMounted(() => {
    if (!mountRef.value) return;

    viz = new GLSLAudioVisualizer(mountRef.value, cfg);

    viz.onAudioStateChange = (state) => {
      audioReady.value = state.ready;
      playing.value = state.playing;
      trackName.value = state.trackName;
      progress.value = state.progress;
      currentTime.value = state.currentTime;
      duration.value = state.duration;
    };
  });

  onUnmounted(() => {
    viz?.dispose();
    viz = null;
  });
</script>

<template>
  <div class="visualizer-container">
    <div
      ref="mountRef"
      class="viz-mount"
    />

    <!-- Upload overlay -->
    <div
      v-if="!audioReady"
      class="upload-overlay"
    >
      <div
        class="upload-box"
        @dragover.prevent
        @drop.prevent="onDrop"
        @click="fileInput?.click()"
      >
        <svg
          width="56"
          height="56"
          viewBox="0 0 64 64"
          fill="none"
        >
          <circle
            cx="32"
            cy="32"
            r="30"
            stroke="#00ff41"
            stroke-width="1.5"
            stroke-dasharray="4 3"
          />
          <path
            d="M32 20v18M24 28l8-8 8 8"
            stroke="#00ff41"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            d="M20 42h24"
            stroke="#00ff41"
            stroke-width="2"
            stroke-linecap="round"
          />
        </svg>
        <p class="upload-title">Drop audio file here</p>
        <p class="upload-sub">or click to browse · MP3, WAV, OGG, FLAC</p>
      </div>
      <input
        ref="fileInput"
        type="file"
        accept="audio/*"
        style="display: none"
        @change="onFileChange"
      />
    </div>

    <!-- Player controls -->
    <div
      v-if="audioReady"
      class="controls"
    >
      <button
        class="btn-play"
        @click="togglePlay"
      >
        <svg
          v-if="!playing"
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="#00ff41"
        >
          <path d="M5 3l14 7-14 7V3z" />
        </svg>
        <svg
          v-else
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="#00ff41"
        >
          <rect
            x="4"
            y="3"
            width="4"
            height="14"
            rx="1"
          />
          <rect
            x="12"
            y="3"
            width="4"
            height="14"
            rx="1"
          />
        </svg>
      </button>
      <div class="track-info">
        <span class="track-name">{{ trackName }}</span>
        <div
          class="progress-bar"
          @click="seek"
        >
          <div
            class="progress-fill"
            :style="{ width: progress + '%' }"
          />
        </div>
        <div class="time-row">
          <span>{{ formatTime(currentTime) }}</span>
          <span>{{ formatTime(duration) }}</span>
        </div>
      </div>
      <button
        class="btn-eject"
        @click="eject"
        title="Load new file"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 18 18"
          fill="#00ff41"
        >
          <path d="M3 13h12M9 3L3 10h12L9 3z" />
        </svg>
      </button>
    </div>

    <!-- Settings toggle -->
    <button
      class="cfg-toggle"
      :class="{ active: cfgOpen }"
      :style="{ right: cfgOpen ? '298px' : '12px' }"
      @click="cfgOpen = !cfgOpen"
      title="Settings"
    >
      <svg
        v-if="!cfgOpen"
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#00ff41"
        stroke-width="1.8"
      >
        <circle
          cx="12"
          cy="12"
          r="3"
        />
        <path
          d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
        />
      </svg>
      <svg
        v-else
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#00ff41"
        stroke-width="2"
      >
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>

    <!-- Settings panel -->
    <div
      class="cfg-panel"
      :class="{ open: cfgOpen }"
    >
      <div class="cfg-header">
        <span>Visual Settings</span>
        <button
          class="cfg-reset"
          @click="resetSettings"
          title="Reset all"
          >↺ Reset</button
        >
      </div>

      <!-- COLOR -->
      <div class="cfg-section">
        <div class="cfg-section-title">Color</div>
        <div class="cfg-row">
          <span class="cfg-label">Mode</span>
          <div class="cfg-radio-group">
            <label
              v-for="m in colorModes"
              :key="m.v"
              class="cfg-radio"
            >
              <input
                type="radio"
                v-model="cfg.color.mode"
                :value="m.v"
              />
              <span>{{ m.l }}</span>
            </label>
          </div>
        </div>
        <div
          v-for="(color, i) in cfg.color.colors"
          :key="i"
          class="cfg-row"
        >
          <span class="cfg-label">Color {{ i + 1 }}</span>
          <input
            type="color"
            class="cfg-color"
            :value="color"
            @input="
              cfg.color.colors[i] = ($event.target as HTMLInputElement).value
            "
          />
          <span class="cfg-val">{{ color }}</span>
          <button
            v-if="cfg.color.colors.length > 1"
            class="cfg-color-remove"
            @click="cfg.color.colors.splice(i, 1)"
            >×</button
          >
        </div>
        <div
          class="cfg-row"
          v-if="cfg.color.colors.length < 16"
        >
          <button
            class="cfg-color-add"
            @click="cfg.color.colors.push('#ffffff')"
            >+ color</button
          >
        </div>
        <div
          class="cfg-row"
          v-if="cfg.color.mode === 'hue'"
        >
          <span class="cfg-label">Hue speed</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.color.hueSpeed"
            min="0"
            max="0.5"
            step="0.005"
          />
          <span class="cfg-val">{{ cfg.color.hueSpeed.toFixed(3) }}</span>
        </div>
      </div>

      <!-- SPHERE -->
      <div class="cfg-section">
        <div class="cfg-section-title">Sphere</div>
        <div class="cfg-row">
          <span class="cfg-label">Base size</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.sphere.baseRadius"
            min="0.3"
            max="2.0"
            step="0.01"
          />
          <span class="cfg-val">{{ cfg.sphere.baseRadius.toFixed(2) }}</span>
        </div>
        <div class="cfg-row">
          <span class="cfg-label">Bass scale</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.sphere.bassScale"
            min="0"
            max="0.8"
            step="0.01"
          />
          <span class="cfg-val">{{ cfg.sphere.bassScale.toFixed(2) }}</span>
        </div>
      </div>

      <!-- DISPLACEMENT -->
      <div class="cfg-section">
        <div class="cfg-section-title">Displacement</div>
        <div class="cfg-row">
          <span class="cfg-label">Amplitude</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.displacement.amplitude"
            min="0"
            max="1.2"
            step="0.01"
          />
          <span class="cfg-val">{{
            cfg.displacement.amplitude.toFixed(2)
          }}</span>
        </div>
        <div class="cfg-row">
          <span class="cfg-label">Noise scale</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.displacement.noiseScale"
            min="0.5"
            max="6.0"
            step="0.1"
          />
          <span class="cfg-val">{{
            cfg.displacement.noiseScale.toFixed(1)
          }}</span>
        </div>
        <div class="cfg-row">
          <span class="cfg-label">Flow speed</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.displacement.flowSpeed"
            min="0"
            max="0.15"
            step="0.001"
          />
          <span class="cfg-val">{{
            cfg.displacement.flowSpeed.toFixed(3)
          }}</span>
        </div>
        <div class="cfg-row">
          <span class="cfg-label">Feather</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.sphere.feather"
            min="0.05"
            max="1.0"
            step="0.01"
          />
          <span class="cfg-val">{{ cfg.sphere.feather.toFixed(2) }}</span>
        </div>
      </div>

      <!-- PARTICLES -->
      <div class="cfg-section">
        <div class="cfg-section-title">Particles</div>
        <div class="cfg-row">
          <span class="cfg-label">Size</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.particles.size"
            min="0.5"
            max="5.0"
            step="0.1"
          />
          <span class="cfg-val">{{ cfg.particles.size.toFixed(1) }}</span>
        </div>
        <div class="cfg-row">
          <span class="cfg-label">Opacity</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.particles.opacity"
            min="0.005"
            max="0.4"
            step="0.005"
          />
          <span class="cfg-val">{{ cfg.particles.opacity.toFixed(3) }}</span>
        </div>
        <div class="cfg-row">
          <span class="cfg-label">Softness</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.particles.softness"
            min="0.0"
            max="0.49"
            step="0.01"
          />
          <span class="cfg-val">{{ cfg.particles.softness.toFixed(2) }}</span>
        </div>
        <div class="cfg-row">
          <span class="cfg-label">Sparkle</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.particles.sparkle"
            min="0"
            max="4.0"
            step="0.1"
          />
          <span class="cfg-val">{{ cfg.particles.sparkle.toFixed(1) }}</span>
        </div>
        <div class="cfg-row">
          <span class="cfg-label">Variance</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.particles.variance"
            min="0"
            max="1.5"
            step="0.05"
          />
          <span class="cfg-val">{{ cfg.particles.variance.toFixed(2) }}</span>
        </div>
      </div>

      <!-- BLOOM -->
      <div class="cfg-section">
        <div class="cfg-section-title">Bloom / Glow</div>
        <div class="cfg-row">
          <span class="cfg-label">Strength</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.bloom.strength"
            min="0"
            max="4.0"
            step="0.05"
          />
          <span class="cfg-val">{{ cfg.bloom.strength.toFixed(2) }}</span>
        </div>
        <div class="cfg-row">
          <span class="cfg-label">Radius</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.bloom.radius"
            min="0"
            max="2.0"
            step="0.05"
          />
          <span class="cfg-val">{{ cfg.bloom.radius.toFixed(2) }}</span>
        </div>
        <div class="cfg-row">
          <span class="cfg-label">Threshold</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.bloom.threshold"
            min="0"
            max="1.0"
            step="0.01"
          />
          <span class="cfg-val">{{ cfg.bloom.threshold.toFixed(2) }}</span>
        </div>
      </div>

      <!-- AUDIO -->
      <div class="cfg-section">
        <div class="cfg-section-title">Audio Response</div>
        <div class="cfg-row">
          <span class="cfg-label">Attack</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.audio.attackSpeed"
            min="0.02"
            max="0.8"
            step="0.01"
          />
          <span class="cfg-val">{{ cfg.audio.attackSpeed.toFixed(2) }}</span>
        </div>
        <div class="cfg-row">
          <span class="cfg-label">Release</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.audio.releaseSpeed"
            min="0.01"
            max="0.4"
            step="0.005"
          />
          <span class="cfg-val">{{ cfg.audio.releaseSpeed.toFixed(3) }}</span>
        </div>
        <div class="cfg-row">
          <span class="cfg-label">Bass boost</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.audio.bassBoost"
            min="0.5"
            max="3.0"
            step="0.05"
          />
          <span class="cfg-val">{{ cfg.audio.bassBoost.toFixed(2) }}</span>
        </div>
        <div class="cfg-row">
          <span class="cfg-label">Energy boost</span>
          <input
            type="range"
            class="cfg-slider"
            v-model.number="cfg.audio.energyBoost"
            min="0.5"
            max="3.0"
            step="0.05"
          />
          <span class="cfg-val">{{ cfg.audio.energyBoost.toFixed(2) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
  .visualizer-container {
    position: fixed;
    inset: 0;
    overflow: hidden;
  }
  .viz-mount {
    position: absolute;
    inset: 0;
  }

  /* ── Upload ─────────────────────────────────────────── */
  .upload-overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10;
  }
  .upload-box {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 14px;
    padding: 48px 56px;
    border: 1.5px dashed rgba(0, 255, 65, 0.4);
    border-radius: 20px;
    background: rgba(0, 255, 65, 0.03);
    cursor: pointer;
    transition:
      border-color 0.2s,
      background 0.2s;
    backdrop-filter: blur(8px);
  }
  .upload-box:hover {
    border-color: rgba(0, 255, 65, 0.8);
    background: rgba(0, 255, 65, 0.06);
  }
  .upload-title {
    margin: 0;
    color: #00ff41;
    font-family: 'Segoe UI', sans-serif;
    font-size: 1.1rem;
    font-weight: 600;
    letter-spacing: 0.04em;
  }
  .upload-sub {
    margin: 0;
    color: rgba(0, 255, 65, 0.5);
    font-family: 'Segoe UI', sans-serif;
    font-size: 0.8rem;
    letter-spacing: 0.06em;
  }

  /* ── Player ─────────────────────────────────────────── */
  .controls {
    position: absolute;
    bottom: 32px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 16px;
    z-index: 10;
    background: rgba(0, 0, 0, 0.6);
    border: 1px solid rgba(0, 255, 65, 0.2);
    border-radius: 50px;
    padding: 12px 24px;
    backdrop-filter: blur(16px);
    min-width: 360px;
    max-width: 560px;
    width: 50vw;
  }
  .btn-play,
  .btn-eject {
    background: none;
    border: 1.5px solid rgba(0, 255, 65, 0.35);
    border-radius: 50%;
    width: 40px;
    height: 40px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition:
      border-color 0.2s,
      background 0.2s;
  }
  .btn-play:hover,
  .btn-eject:hover {
    border-color: #00ff41;
    background: rgba(0, 255, 65, 0.08);
  }
  .track-info {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .track-name {
    color: #00ff41;
    font-family: 'Segoe UI', sans-serif;
    font-size: 0.78rem;
    font-weight: 600;
    letter-spacing: 0.06em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    text-transform: uppercase;
  }
  .progress-bar {
    height: 3px;
    background: rgba(0, 255, 65, 0.15);
    border-radius: 2px;
    cursor: pointer;
  }
  .progress-fill {
    height: 100%;
    background: #00ff41;
    border-radius: 2px;
    box-shadow: 0 0 6px #00ff41;
    transition: width 0.1s linear;
  }
  .time-row {
    display: flex;
    justify-content: space-between;
    color: rgba(0, 255, 65, 0.45);
    font-family: 'Segoe UI Mono', monospace;
    font-size: 0.68rem;
  }

  /* ── Settings toggle ────────────────────────────────── */
  .cfg-toggle {
    position: fixed;
    top: 50%;
    transform: translateY(-50%);
    background: rgba(0, 12, 4, 0.75);
    border: 1px solid rgba(0, 255, 65, 0.25);
    border-radius: 10px;
    width: 40px;
    height: 44px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    z-index: 200;
    transition:
      right 0.3s ease,
      background 0.2s;
  }
  .cfg-toggle:hover,
  .cfg-toggle.active {
    background: rgba(0, 255, 65, 0.1);
    border-color: rgba(0, 255, 65, 0.6);
  }

  /* ── Settings panel ─────────────────────────────────── */
  .cfg-panel {
    position: fixed;
    top: 0;
    right: -290px;
    width: 280px;
    height: 100%;
    background: rgba(0, 8, 2, 0.95);
    border-left: 1px solid rgba(0, 255, 65, 0.12);
    backdrop-filter: blur(20px);
    z-index: 150;
    overflow-y: auto;
    transition: right 0.3s ease;
    scrollbar-width: thin;
    scrollbar-color: rgba(0, 255, 65, 0.2) transparent;
    padding-bottom: 32px;
  }
  .cfg-panel.open {
    right: 0;
  }

  .cfg-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 16px 12px;
    border-bottom: 1px solid rgba(0, 255, 65, 0.1);
    color: #00ff41;
    font-family: 'Segoe UI', sans-serif;
    font-size: 0.85rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .cfg-reset {
    background: none;
    border: 1px solid rgba(0, 255, 65, 0.2);
    border-radius: 6px;
    color: rgba(0, 255, 65, 0.5);
    font-size: 0.7rem;
    padding: 3px 8px;
    cursor: pointer;
    transition: all 0.2s;
  }
  .cfg-reset:hover {
    border-color: rgba(0, 255, 65, 0.6);
    color: #00ff41;
  }

  .cfg-section {
    padding: 12px 16px;
    border-bottom: 1px solid rgba(0, 255, 65, 0.06);
  }
  .cfg-section-title {
    color: rgba(0, 255, 65, 0.5);
    font-family: 'Segoe UI', sans-serif;
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    margin-bottom: 10px;
  }
  .cfg-row {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 8px;
  }
  .cfg-label {
    color: rgba(0, 255, 65, 0.75);
    font-family: 'Segoe UI', sans-serif;
    font-size: 0.72rem;
    min-width: 76px;
    flex-shrink: 0;
  }
  .cfg-val {
    color: rgba(0, 255, 65, 0.5);
    font-family: 'Segoe UI Mono', monospace;
    font-size: 0.68rem;
    min-width: 38px;
    text-align: right;
    flex-shrink: 0;
  }
  .cfg-slider {
    flex: 1;
    height: 3px;
    cursor: pointer;
    accent-color: #00ff41;
    background: rgba(0, 255, 65, 0.15);
    border-radius: 2px;
    appearance: none;
    -webkit-appearance: none;
    outline: none;
  }
  .cfg-slider::-webkit-slider-thumb {
    appearance: none;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #00ff41;
    cursor: pointer;
    box-shadow: 0 0 6px rgba(0, 255, 65, 0.6);
  }
  .cfg-slider::-webkit-slider-runnable-track {
    height: 3px;
    background: rgba(0, 255, 65, 0.15);
    border-radius: 2px;
  }

  .cfg-color-remove {
    background: none;
    border: 1px solid rgba(255, 80, 80, 0.3);
    border-radius: 4px;
    color: rgba(255, 80, 80, 0.6);
    font-size: 0.85rem;
    width: 22px;
    height: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: all 0.2s;
  }
  .cfg-color-remove:hover {
    border-color: rgba(255, 80, 80, 0.9);
    color: #ff5050;
  }
  .cfg-color-add {
    background: none;
    border: 1px dashed rgba(0, 255, 65, 0.25);
    border-radius: 6px;
    color: rgba(0, 255, 65, 0.5);
    font-family: 'Segoe UI', sans-serif;
    font-size: 0.7rem;
    padding: 4px 0;
    cursor: pointer;
    transition: all 0.2s;
    width: 100%;
  }
  .cfg-color-add:hover {
    border-color: rgba(0, 255, 65, 0.6);
    color: #00ff41;
  }

  .cfg-color {
    width: 32px;
    height: 22px;
    padding: 0;
    border: 1px solid rgba(0, 255, 65, 0.3);
    border-radius: 4px;
    background: none;
    cursor: pointer;
    flex-shrink: 0;
  }
  .cfg-color::-webkit-color-swatch-wrapper {
    padding: 2px;
  }
  .cfg-color::-webkit-color-swatch {
    border: none;
    border-radius: 3px;
  }

  .cfg-radio-group {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    flex: 1;
  }
  .cfg-radio {
    display: flex;
    align-items: center;
    gap: 4px;
    cursor: pointer;
  }
  .cfg-radio input {
    accent-color: #00ff41;
    cursor: pointer;
    margin: 0;
  }
  .cfg-radio span {
    color: rgba(0, 255, 65, 0.75);
    font-family: 'Segoe UI', sans-serif;
    font-size: 0.7rem;
  }
</style>
