import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { type VisualizerConfig } from './config';
import VERT from './shaders/particle.vert?raw';
import FRAG from './shaders/particle.frag?raw';

const GRID = 512; // grid resolution — 512×512 = 262 144 particles
const N = GRID * GRID;
const COLOR_MODES = ['solid', 'gradient', 'audio', 'hue'] as const;

export class Renderer {
  readonly startTime: number;

  private threeRenderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private pts: THREE.Points;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private onResizeBound: () => void;

  private sBass = 0;
  private sEnergy = 0;

  private get w(): number { return this.threeRenderer.domElement.clientWidth || window.innerWidth; }
  private get h(): number { return this.threeRenderer.domElement.clientHeight || window.innerHeight; }

  constructor(canvas: HTMLCanvasElement, cfg: VisualizerConfig) {
    this.startTime = performance.now();

    // ── Renderer ──────────────────────────────────────────────────────────────
    this.threeRenderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
    this.threeRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.threeRenderer.setSize(this.w, this.h, false);
    this.threeRenderer.setClearColor(0x000000, 0);

    // ── Scene + camera ────────────────────────────────────────────────────────
    this.scene = new THREE.Scene();
    const cs = this.camScale(cfg);
    const aspect = this.w / this.h;
    this.camera = new THREE.OrthographicCamera(
      -aspect * cs, aspect * cs, cs, -cs, -100, 100
    );
    this.camera.position.z = 5;

    // ── 2D particle grid ──────────────────────────────────────────────────────
    const geo = new THREE.BufferGeometry();
    const grid = new Float32Array(N * 2);
    const dummy = new Float32Array(N * 3);
    for (let i = 0; i < GRID; i++) {
      for (let j = 0; j < GRID; j++) {
        const k = (i * GRID + j) * 2;
        grid[k]     = (j / (GRID - 1) - 0.5) * 2.0;
        grid[k + 1] = (i / (GRID - 1) - 0.5) * 2.0;
      }
    }
    geo.setAttribute('aGrid', new THREE.BufferAttribute(grid, 2));
    geo.setAttribute('position', new THREE.BufferAttribute(dummy, 3));

    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime:          { value: 0 },
        uEnergy:        { value: 0 },
        uBass:          { value: 0 },
        uNoiseScale:    { value: cfg.displacement.noiseScale },
        uFlowSpeed:     { value: cfg.displacement.flowSpeed },
        uDisplacement:  { value: cfg.displacement.amplitude },
        uBaseRadius:    { value: cfg.sphere.baseRadius },
        uBassScale:     { value: cfg.sphere.bassScale },
        uPointSize:     { value: cfg.particles.size },
        uSparkle:       { value: cfg.particles.sparkle },
        uFeather:       { value: cfg.sphere.feather },
        uOpacity:       { value: cfg.particles.opacity },
        uColorVariance: { value: cfg.particles.variance },
        uSoftness:      { value: cfg.particles.softness },
        uColorMode:     { value: 0 },
        uColors: { value: Array.from({ length: 16 }, (_, i) =>
          i < cfg.color.colors.length ? new THREE.Color(cfg.color.colors[i]) : new THREE.Color()
        )},
        uColorCount:    { value: cfg.color.colors.length },
        uHueSpeed:      { value: cfg.color.hueSpeed },
      },
    });

    this.pts = new THREE.Points(geo, mat);
    this.scene.add(this.pts);

    // ── Bloom post-processing ─────────────────────────────────────────────────
    this.composer = new EffectComposer(this.threeRenderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(this.w, this.h),
      cfg.bloom.strength,
      cfg.bloom.radius,
      cfg.bloom.threshold
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // ── Resize ────────────────────────────────────────────────────────────────
    this.onResizeBound = () => this.resize(cfg);
    window.addEventListener('resize', this.onResizeBound);
  }

  // ─── Per-frame update ──────────────────────────────────────────────────────
  update(t: number, rawBass: number, rawEnergy: number, cfg: VisualizerConfig): void {
    this.sBass +=
      rawBass > this.sBass
        ? (rawBass - this.sBass) * cfg.audio.attackSpeed
        : (rawBass - this.sBass) * cfg.audio.releaseSpeed;
    this.sEnergy +=
      rawEnergy > this.sEnergy
        ? (rawEnergy - this.sEnergy) * cfg.audio.attackSpeed
        : (rawEnergy - this.sEnergy) * cfg.audio.releaseSpeed;

    const u = (this.pts.material as THREE.ShaderMaterial).uniforms;

    u.uTime.value          = t;
    // Quadratic curve: weak bass barely registers, strong beats punch hard
    u.uBass.value          = this.sBass * this.sBass;
    u.uEnergy.value        = this.sEnergy;
    u.uNoiseScale.value    = cfg.displacement.noiseScale;
    u.uFlowSpeed.value     = cfg.displacement.flowSpeed;
    u.uDisplacement.value  = cfg.displacement.amplitude;
    u.uBaseRadius.value    = cfg.sphere.baseRadius;
    u.uBassScale.value     = cfg.sphere.bassScale;
    u.uPointSize.value     = cfg.particles.size;
    u.uSparkle.value       = cfg.particles.sparkle;
    u.uFeather.value       = cfg.sphere.feather;
    u.uOpacity.value       = cfg.particles.opacity;
    u.uColorVariance.value = cfg.particles.variance;
    u.uSoftness.value      = cfg.particles.softness;
    u.uHueSpeed.value      = cfg.color.hueSpeed;
    u.uColorMode.value     = COLOR_MODES.indexOf(cfg.color.mode);

    const cols  = u.uColors.value as THREE.Color[];
    const count = Math.min(cfg.color.colors.length, 16);
    for (let i = 0; i < count; i++) cols[i].set(cfg.color.colors[i]);
    u.uColorCount.value = count;

    this.bloomPass.strength  = cfg.bloom.strength;
    this.bloomPass.radius    = cfg.bloom.radius;
    this.bloomPass.threshold = cfg.bloom.threshold;

    // Auto-fit camera: sphere + max bass expansion + 20% margin
    const cs     = this.camScale(cfg);
    const aspect = this.w / this.h;
    this.camera.left   = -aspect * cs;
    this.camera.right  =  aspect * cs;
    this.camera.top    =  cs;
    this.camera.bottom = -cs;
    this.camera.updateProjectionMatrix();

    this.composer.render();
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────
  private camScale(cfg: VisualizerConfig): number {
    return (cfg.sphere.baseRadius + cfg.sphere.bassScale) * 1.2;
  }

  resize(cfg: VisualizerConfig): void {
    const w = this.w, h = this.h;
    const cs = this.camScale(cfg);
    const a  = w / h;
    this.camera.left   = -a * cs;
    this.camera.right  =  a * cs;
    this.camera.top    =  cs;
    this.camera.bottom = -cs;
    this.camera.updateProjectionMatrix();
    this.threeRenderer.setSize(w, h, false);
    this.composer.setSize(w, h);
  }

  dispose(): void {
    window.removeEventListener('resize', this.onResizeBound);
    this.threeRenderer.dispose();
  }
}
