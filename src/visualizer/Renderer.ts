import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { type VisualizerConfig } from './config';
import { VERT, FRAG } from './shaders';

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

  constructor(canvas: HTMLCanvasElement, cfg: VisualizerConfig) {
    this.startTime = performance.now();

    // ── Renderer ──────────────────────────────────────────────────────────────
    this.threeRenderer = new THREE.WebGLRenderer({ canvas, antialias: false });
    this.threeRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.threeRenderer.setSize(window.innerWidth, window.innerHeight);
    this.threeRenderer.setClearColor(0x000000, 1);

    // ── Scene + camera ────────────────────────────────────────────────────────
    this.scene = new THREE.Scene();
    const cs = this.camScale(cfg);
    const aspect = window.innerWidth / window.innerHeight;
    this.camera = new THREE.OrthographicCamera(
      -aspect * cs,
      aspect * cs,
      cs,
      -cs,
      -100,
      100
    );
    this.camera.position.z = 5;

    // ── 2D particle grid (like gl_FragCoord in the original GLAVA shader) ─────
    const geo = new THREE.BufferGeometry();
    const grid = new Float32Array(N * 2);
    const dummy = new Float32Array(N * 3);
    for (let i = 0; i < GRID; i++) {
      for (let j = 0; j < GRID; j++) {
        const k = (i * GRID + j) * 2;
        grid[k] = (j / (GRID - 1) - 0.5) * 2.0;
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
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uBass: { value: 0 },
        uNoiseScale: { value: cfg.noiseScale },
        uFlowSpeed: { value: cfg.flowSpeed },
        uDisplacement: { value: cfg.displacement },
        uBaseRadius: { value: cfg.baseRadius },
        uBassScale: { value: cfg.bassScale },
        uPointSize: { value: cfg.pointSize },
        uSparkle: { value: cfg.sparkle },
        uFeather: { value: cfg.feather },
        uOpacity: { value: cfg.opacity },
        uColorVariance: { value: cfg.colorVariance },
        uSoftness: { value: cfg.softness },
        uColorMode: { value: 0 },
        uColorA: { value: new THREE.Color(cfg.color1) },
        uColorB: { value: new THREE.Color(cfg.color2) },
        uHueSpeed: { value: cfg.hueSpeed },
      },
    });

    this.pts = new THREE.Points(geo, mat);
    this.scene.add(this.pts);

    // ── Bloom post-processing ─────────────────────────────────────────────────
    this.composer = new EffectComposer(this.threeRenderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      cfg.bloomStrength,
      cfg.bloomRadius,
      cfg.bloomThreshold
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // ── Resize ────────────────────────────────────────────────────────────────
    this.onResizeBound = () => this.resize(cfg);
    window.addEventListener('resize', this.onResizeBound);
  }

  // ─── Per-frame update ──────────────────────────────────────────────────────
  update(
    t: number,
    rawBass: number,
    rawEnergy: number,
    cfg: VisualizerConfig
  ): void {
    // Asymmetric envelope: fast attack on beat, slow release after
    this.sBass +=
      rawBass > this.sBass
        ? (rawBass - this.sBass) * cfg.attackSpeed
        : (rawBass - this.sBass) * cfg.releaseSpeed;
    this.sEnergy +=
      rawEnergy > this.sEnergy
        ? (rawEnergy - this.sEnergy) * cfg.attackSpeed
        : (rawEnergy - this.sEnergy) * cfg.releaseSpeed;

    const u = (this.pts.material as THREE.ShaderMaterial).uniforms;

    u.uTime.value = t;
    u.uBass.value = this.sBass;
    u.uEnergy.value = this.sEnergy;
    u.uNoiseScale.value = cfg.noiseScale;
    u.uFlowSpeed.value = cfg.flowSpeed;
    u.uDisplacement.value = cfg.displacement;
    u.uBaseRadius.value = cfg.baseRadius;
    u.uBassScale.value = cfg.bassScale;
    u.uPointSize.value = cfg.pointSize;
    u.uSparkle.value = cfg.sparkle;
    u.uFeather.value = cfg.feather;
    u.uOpacity.value = cfg.opacity;
    u.uColorVariance.value = cfg.colorVariance;
    u.uSoftness.value = cfg.softness;
    u.uHueSpeed.value = cfg.hueSpeed;
    u.uColorMode.value = COLOR_MODES.indexOf(cfg.colorMode);
    (u.uColorA.value as THREE.Color).set(cfg.color1);
    (u.uColorB.value as THREE.Color).set(cfg.color2);

    this.bloomPass.strength = cfg.bloomStrength;
    this.bloomPass.radius = cfg.bloomRadius;
    this.bloomPass.threshold = cfg.bloomThreshold;

    this.threeRenderer.setClearColor(new THREE.Color(cfg.bgColor), 1);

    // Auto-fit camera: sphere + max bass expansion + 20% margin
    const cs = this.camScale(cfg);
    const aspect = window.innerWidth / window.innerHeight;
    this.camera.left = -aspect * cs;
    this.camera.right = aspect * cs;
    this.camera.top = cs;
    this.camera.bottom = -cs;
    this.camera.updateProjectionMatrix();

    this.composer.render();
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────
  private camScale(cfg: VisualizerConfig): number {
    return (cfg.baseRadius + cfg.bassScale) * 1.2;
  }

  resize(cfg: VisualizerConfig): void {
    const w = window.innerWidth,
      h = window.innerHeight;
    const cs = this.camScale(cfg);
    const a = w / h;
    this.camera.left = -a * cs;
    this.camera.right = a * cs;
    this.camera.top = cs;
    this.camera.bottom = -cs;
    this.camera.updateProjectionMatrix();
    this.threeRenderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  dispose(): void {
    window.removeEventListener('resize', this.onResizeBound);
    this.threeRenderer.dispose();
  }
}
