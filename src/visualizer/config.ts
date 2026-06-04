export type ColorMode = 'solid' | 'gradient' | 'audio' | 'hue';

export interface VisualizerConfig {
  // Color
  colorMode: ColorMode;
  color1: string;
  color2: string;
  hueSpeed: number;
  // Sphere
  baseRadius: number;
  bassScale: number;
  feather: number;
  // Displacement
  displacement: number;
  noiseScale: number;
  flowSpeed: number;
  // Particles
  pointSize: number;
  opacity: number;
  sparkle: number;
  softness: number;
  colorVariance: number;
  // Background
  bgColor: string;
  // Bloom
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
  // Audio
  attackSpeed: number;
  releaseSpeed: number;
  bassBoost: number;
  energyBoost: number;
}

export const DEFAULTS: Readonly<VisualizerConfig> = {
  colorMode: 'audio',
  color1: '#fa0000',
  color2: '#0066ff',
  hueSpeed: 0.05,
  baseRadius: 1.4,
  bassScale: 0.5,
  feather: 0.45,
  displacement: 0.35,
  noiseScale: 2.2,
  flowSpeed: 0.15,
  pointSize: 5.0,
  opacity: 0.4,
  sparkle: 1.5,
  softness: 0.12,
  colorVariance: 0.25,
  bgColor: '#000000',
  bloomStrength: 0.15,
  bloomRadius: 0.85,
  bloomThreshold: 0.0,
  attackSpeed: 0.3,
  releaseSpeed: 0.05,
  bassBoost: 0.5,
  energyBoost: 1.0,
};

export const COLOR_MODES: ReadonlyArray<{ v: ColorMode; l: string }> = [
  { v: 'solid', l: 'Solid' },
  { v: 'gradient', l: 'Gradient' },
  { v: 'audio', l: 'Audio' },
  { v: 'hue', l: 'Hue' },
];
