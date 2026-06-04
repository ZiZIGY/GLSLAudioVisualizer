export type ColorMode = 'solid' | 'gradient' | 'audio' | 'hue';

export interface ColorConfig {
  mode: ColorMode;
  colors: string[];
  hueSpeed: number;
}

export interface SphereConfig {
  baseRadius: number;
  bassScale: number;
  feather: number;
}

export interface DisplacementConfig {
  amplitude: number;
  noiseScale: number;
  flowSpeed: number;
}

export interface ParticlesConfig {
  size: number;
  opacity: number;
  softness: number;
  sparkle: number;
  variance: number;
}

export interface BloomConfig {
  strength: number;
  radius: number;
  threshold: number;
}

export interface AudioConfig {
  attackSpeed: number;
  releaseSpeed: number;
  bassBoost: number;
  energyBoost: number;
}

export interface VisualizerConfig {
  color: ColorConfig;
  sphere: SphereConfig;
  displacement: DisplacementConfig;
  particles: ParticlesConfig;
  bloom: BloomConfig;
  audio: AudioConfig;
}

export const DEFAULTS: Readonly<VisualizerConfig> = {
  color: {
    mode: 'audio',
    colors: ['#fa0000', '#0066ff'],
    hueSpeed: 0.05,
  },
  sphere: {
    baseRadius: 1.4,
    bassScale: 0.5,
    feather: 0.45,
  },
  displacement: {
    amplitude: 0.35,
    noiseScale: 2.2,
    flowSpeed: 0.15,
  },
  particles: {
    size: 5.0,
    opacity: 0.4,
    softness: 0.12,
    sparkle: 1.5,
    variance: 0.25,
  },
  bloom: {
    strength: 0.15,
    radius: 0.85,
    threshold: 0.0,
  },
  audio: {
    attackSpeed: 0.3,
    releaseSpeed: 0.05,
    bassBoost: 0.5,
    energyBoost: 1.0,
  },
};

export const COLOR_MODES: ReadonlyArray<{ v: ColorMode; l: string }> = [
  { v: 'solid', l: 'Solid' },
  { v: 'gradient', l: 'Gradient' },
  { v: 'audio', l: 'Audio' },
  { v: 'hue', l: 'Hue' },
];
