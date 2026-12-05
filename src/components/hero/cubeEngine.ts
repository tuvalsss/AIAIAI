import {
  BoxGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PerspectiveCamera,
  Quaternion,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
  DynamicDrawUsage,
} from "three";
import { fitVoxels, loadLogoMask, textMask, type LogoMask, type LogoVoxels } from "./logoVoxels";

export interface CubeTier {
  /** Hard cap on instances. */
  maxCubes: number;
  /** Desired number of columns across the screen at the focal row. */
  targetCols: number;
  /** devicePixelRatio cap. */
  dpr: number;
  antialias: boolean;
  /** Frame-rate cap (phones: 30, so taps and scrolling stay smooth). 0 = display rate. */
  maxFps?: number;
  /** Touch-first device: no mouse parallax, slightly dimmer logo. */
  touch: boolean;
}

// ─── Palette (display-space RGB) ──────────────────────────────────────────
type RGB = [number, number, number];
const hex = (h: number): RGB => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const CYAN = hex(0x06b6d4);
const NEON = hex(0x00f5ff);
const VIOLET = hex(0x7c3aed);
const PURPLE = hex(0x6d28d9);
const WAVE_COLORS: RGB[] = [NEON, VIOLET, CYAN, PURPLE];

// ─── Choreography timings (seconds) ───────────────────────────────────────
const INTRO_STAGGER = 1.2;
const INTRO_DUR = 1.6;
const FIRST_LOGO_AT = 9;
const LOGO_PERIOD = 13;
const LOGO_RISE = 1.7;
const LOGO_STAGGER = 0.7;
const LOGO_HOLD = 2.2;
const LOGO_BREAK_STAGGER = 0.35;
const LOGO_BREAK = 1.5;
const LOGO_TOTAL = LOGO_RISE + LOGO_STAGGER + LOGO_HOLD + LOGO_BREAK_STAGGER + LOGO_BREAK;
const WAVE_INTERVAL = 1.3;

const CAM_Z = 16;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOutBack = (x: number) => {
  const c1 = 1.25, c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const smooth = (x: number) => x * x * (3 - 2 * x);

interface Wave {
  radial: boolean;
  ox: number;
  oy: number;
  dx: number;
  dy: number;
  t0: number;
  speed: number;
  amp: number;
  len: number;
  maxD: number;
  color: RGB;
}

interface Ripple {
  u: number;
  v: number;
  t0: number;
  amp: number;
}

const VERT = /* glsl */ `
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vGlow;
varying float vFill;
attribute float aFill;
void main() {
  vLocal = position;
  vFill = aFill;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  vWorld = wp.xyz;
  #ifdef USE_INSTANCING_COLOR
    vGlow = instanceColor;
  #else
    vGlow = vec3(0.0);
  #endif
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const FRAG = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uLightDir;
uniform vec3 uRimA;
uniform vec3 uRimB;
uniform float uFogNear;
uniform float uFogFar;
uniform float uFade;
uniform float uSpanX;
uniform float uLight;
varying vec3 vLocal;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vGlow;
varying float vFill;
void main() {
  // Distance to the nearest cube edge: the second largest |coord| reaches 1 on an edge.
  vec3 a = abs(vLocal) * 2.0;
  float mx = max(a.x, max(a.y, a.z));
  float mn = min(a.x, min(a.y, a.z));
  float mid = a.x + a.y + a.z - mx - mn;
  float aa = fwidth(mid) * 1.2;
  float edge = smoothstep(0.90 - aa, 0.90 + aa, mid);           // thin bright rim
  float bevel = smoothstep(0.70, 0.90, mid) * (1.0 - edge);     // soft inner bevel band

  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vWorld);
  float ndl = max(dot(n, uLightDir), 0.0);
  float fres = pow(1.0 - max(dot(n, v), 0.0), 2.5);

  vec3 rim = mix(uRimA, uRimB, clamp(vWorld.x / uSpanX + 0.5, 0.0, 1.0));
  vec3 col = uBase * (0.35 + 0.65 * ndl);
  col += uBase * bevel * 0.9;                    // bevel catches light
  col += rim * fres * 0.22;
  col += (rim * 0.10 + vGlow) * edge;            // neon edges, pulse along waves
  col += vGlow * (0.16 + bevel * 0.25 + vFill);  // faces tint with the pulse / solid fill for the logo

  if (uLight > 0.5) {
    // Light page: pale slate cubes; the edges and pulses tint them instead of glowing.
    vec3 lc = uBase * (0.78 + 0.22 * ndl) - vec3(0.10) * bevel;
    float gm = max(vGlow.r, max(vGlow.g, vGlow.b));
    vec3 gc = gm > 0.001 ? vGlow / gm : rim;
    vec3 ink = mix(rim, gc, step(0.001, gm)) * 0.82;
    float k = clamp(edge * (0.34 + gm) + gm * (0.22 + bevel * 0.3 + vFill * 1.4) + fres * 0.12, 0.0, 0.92);
    col = mix(lc, ink, k);
  }

  float d = length(cameraPosition - vWorld);
  float vis = (1.0 - smoothstep(uFogNear, uFogFar, d)) * uFade;
  // Premultiplied alpha: distant cubes dissolve into the page background.
  gl_FragColor = vec4(col * vis, vis);
}
`;

function writeMatrix(
  arr: Float32Array, o: number,
  px: number, py: number, pz: number,
  qx: number, qy: number, qz: number, qw: number,
  s: number,
) {
  const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
  const xx = qx * x2, xy = qx * y2, xz = qx * z2;
  const yy = qy * y2, yz = qy * z2, zz = qz * z2;
  const wx = qw * x2, wy = qw * y2, wz = qw * z2;
  arr[o] = (1 - (yy + zz)) * s; arr[o + 1] = (xy + wz) * s; arr[o + 2] = (xz - wy) * s; arr[o + 3] = 0;
  arr[o + 4] = (xy - wz) * s; arr[o + 5] = (1 - (xx + zz)) * s; arr[o + 6] = (yz + wx) * s; arr[o + 7] = 0;
  arr[o + 8] = (xz + wy) * s; arr[o + 9] = (yz - wx) * s; arr[o + 10] = (1 - (xx + yy)) * s; arr[o + 11] = 0;
  arr[o + 12] = px; arr[o + 13] = py; arr[o + 14] = pz; arr[o + 15] = 1;
}

export class CubeEngine {
  private host: HTMLElement;
  private section: HTMLElement;
  private tier: CubeTier;
  private onFirstFrame?: () => void;

  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(34, 1, 0.1, 200);
  private geometry: BoxGeometry | null = null;
  private fill = new Float32Array(0);
  private material: ShaderMaterial;
  private mesh: InstancedMesh | null = null;

  // Layout
  private width = 0;
  private height = 0;
  private cell = 1;
  private count = 0;
  private U = new Vector3(1, 0, 0);
  private V = new Vector3();
  private N = new Vector3();
  private qFloor = new Quaternion();
  private uMin = 0; private uMax = 0; private vMin = 0; private vMax = 0;
  private gridCols = 0; private gridRows = 0;
  private cellLookup = new Int32Array(0);

  // Per-cube data
  private cu = new Float32Array(0);
  private cv = new Float32Array(0);
  private home = new Float32Array(0);
  private scatter = new Float32Array(0);
  private shatter = new Float32Array(0);
  private burst = new Float32Array(0);
  private axis = new Float32Array(0);
  private rnd = new Float32Array(0); // 4 per cube
  private lift = new Float32Array(0);
  private liftVel = new Float32Array(0);
  private logoSlot = new Int32Array(0);
  private logoDelay = new Float32Array(0);
  private breakDelay = new Float32Array(0);

  // Logo
  private logoMask: LogoMask | null = null;
  private voxels: LogoVoxels | null = null;
  private logoCenter = new Vector3();
  private logoWidth = 1;
  private logoScale = 1;
  private qLogo = new Quaternion();

  // Timeline
  private time = 0;
  private introStart = 0;
  private nextLogoAt = FIRST_LOGO_AT;
  private logoStart = -1;
  private waves: Wave[] = [];
  private nextWaveAt = INTRO_STAGGER + INTRO_DUR * 0.6;
  private waveIndex = 0;

  // Input
  private pointerX = 0;
  private pointerY = 0;
  private pointerDirty = false;
  private pointerPress = false;
  private lastMoveAt = -10;
  private pointerU = 0;
  private pointerV = 0;
  private hasPointer = false;
  private hover = 0;
  private ripples: Ripple[] = [];
  private lastRippleU = 1e9;
  private lastRippleV = 1e9;
  private lastRippleAt = -10;
  private parallaxX = 0;
  private parallaxY = 0;
  private ndcX = 0;
  private ndcY = 0;
  private scrollTarget = 0;
  private scrollP = 0;

  // Loop
  private raf = 0;
  private lastFrame = 0;
  private inView = true;
  private pageVisible = true;
  private running = false;
  private firstFrameDone = false;
  private disposed = false;
  private perfFrames = 0;
  private perfTime = 0;
  private perfChecks = 0;

  private io: IntersectionObserver;
  private ro: ResizeObserver;
  private resizeTimer: ReturnType<typeof setTimeout> | null = null;

  // Scratch
  private tmpQ = new Quaternion();
  private tmpQ2 = new Quaternion();
  private tmpV = new Vector3();
  private tmpV2 = new Vector3();
  private tmpM = new Matrix4();

  constructor(host: HTMLElement, tier: CubeTier, onFirstFrame?: () => void) {
    this.host = host;
    this.section = (host.closest("section") as HTMLElement | null) ?? host;
    this.tier = tier;
    this.onFirstFrame = onFirstFrame;

    this.renderer = new WebGLRenderer({
      antialias: tier.antialias,
      alpha: true,
      premultipliedAlpha: true,
      powerPreference: "default",
      stencil: false,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier.dpr));
    const canvas = this.renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    Object.assign(canvas.style, {
      position: "absolute",
      inset: "0",
      width: "100%",
      height: "100%",
      display: "block",
      pointerEvents: "none",
    });
    host.appendChild(canvas);

    this.material = new ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uBase: { value: new Vector3(0.05, 0.08, 0.15) },
        uLightDir: { value: new Vector3(-0.35, 0.85, 0.45).normalize() },
        uRimA: { value: new Vector3(...CYAN) },
        uRimB: { value: new Vector3(...VIOLET) },
        uFogNear: { value: CAM_Z * 1.0 },
        uFogFar: { value: CAM_Z * 2.4 },
        uFade: { value: 0 },
        uSpanX: { value: 20 },
        uLight: { value: 0 },
      },
    });

    this.logoMask = null;
    loadLogoMask("/logo.png").then((mask) => {
      if (this.disposed) return;
      this.logoMask = mask ?? textMask();
      this.layoutLogo();
    });

    this.pageVisible = !document.hidden;
    this.measure(true);

    this.io = new IntersectionObserver(
      (entries) => {
        this.inView = entries.some((e) => e.isIntersecting);
        this.updateRunning();
      },
      { rootMargin: "64px" },
    );
    this.io.observe(host);

    this.ro = new ResizeObserver(() => {
      if (this.resizeTimer) clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => this.measure(false), 120);
    });
    this.ro.observe(host);

    document.addEventListener("visibilitychange", this.onVisibility);
    window.addEventListener("pointermove", this.onPointerMove, { passive: true });
    window.addEventListener("pointerdown", this.onPointerDown, { passive: true });
    window.addEventListener("touchstart", this.onTouch, { passive: true });
    window.addEventListener("touchmove", this.onTouch, { passive: true });
    window.addEventListener("scroll", this.onScroll, { passive: true });
    this.onScroll();
    this.updateRunning();
  }

  // ─── Lifecycle ──────────────────────────────────────────────────────────
  /** Matches the cubes to the page theme. */
  setTheme(light: boolean) {
    this.material.uniforms.uLight.value = light ? 1 : 0;
    const base = this.material.uniforms.uBase.value as Vector3;
    if (light) base.set(0.84, 0.88, 0.95);
    else base.set(0.05, 0.08, 0.15);
    if (!this.running) this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.raf);
    if (this.resizeTimer) clearTimeout(this.resizeTimer);
    this.io.disconnect();
    this.ro.disconnect();
    document.removeEventListener("visibilitychange", this.onVisibility);
    window.removeEventListener("pointermove", this.onPointerMove);
    window.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("touchstart", this.onTouch);
    window.removeEventListener("touchmove", this.onTouch);
    window.removeEventListener("scroll", this.onScroll);
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.dispose();
      this.mesh = null;
    }
    this.geometry?.dispose();
    this.material.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private onVisibility = () => {
    this.pageVisible = !document.hidden;
    this.updateRunning();
  };

  private updateRunning() {
    const should = this.inView && this.pageVisible && !this.disposed && this.count > 0;
    if (should === this.running) return;
    this.running = should;
    if (should) {
      this.lastFrame = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    } else {
      cancelAnimationFrame(this.raf);
    }
  }

  // ─── Input ──────────────────────────────────────────────────────────────
  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    this.pointerX = e.clientX;
    this.pointerY = e.clientY;
    this.pointerDirty = true;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    this.pointerX = e.clientX;
    this.pointerY = e.clientY;
    this.pointerDirty = true;
    this.pointerPress = true;
  };

  private onTouch = (e: TouchEvent) => {
    const t = e.touches[0];
    if (!t) return;
    this.pointerX = t.clientX;
    this.pointerY = t.clientY;
    this.pointerDirty = true;
    if (e.type === "touchstart") this.pointerPress = true;
  };

  private onScroll = () => {
    const r = this.section.getBoundingClientRect();
    const span = Math.max(1, Math.min(r.height, window.innerHeight * 1.2) * 0.85);
    this.scrollTarget = clamp01(-r.top / span);
  };

  // ─── Layout ─────────────────────────────────────────────────────────────
  private measure(initial: boolean) {
    const w = this.host.clientWidth;
    const h = this.host.clientHeight;
    if (!w || !h) return;
    const widthChanged = Math.abs(w - this.width) > 2;
    const heightChanged = Math.abs(h - this.height) / Math.max(1, this.height) > 0.15;
    this.renderer.setSize(w, h, false);
    if (!initial && !widthChanged && !heightChanged) {
      // Small height jitter (mobile URL bar etc.): keep layout, just fix projection.
      this.height = h;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      return;
    }
    this.width = w;
    this.height = h;
    this.build();
  }

  private build(keepTimeline = false) {
    const w = this.width, h = this.height;
    const aspect = w / h;
    const portrait = aspect < 0.85;
    const cam = this.camera;
    cam.fov = portrait ? 44 : 36;
    cam.aspect = aspect;
    cam.position.set(0, 0, CAM_Z);
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    // Floor basis: plane through the origin, tilted back so it reads as a 3D floor.
    // A slight yaw keeps grid gaps from lining up with the view direction (no center seam).
    const tilt = portrait ? 0.82 : 0.95;
    const yaw = portrait ? 0.12 : 0.16;
    const flatV = this.tmpV2.set(0, Math.cos(tilt), -Math.sin(tilt));
    this.N.set(0, Math.sin(tilt), Math.cos(tilt));
    this.U.set(1, 0, 0).applyAxisAngle(this.N, yaw);
    this.V.copy(flatV).applyAxisAngle(this.N, yaw);
    this.tmpM.makeBasis(this.U, this.V, this.N);
    this.qFloor.setFromRotationMatrix(this.tmpM);

    const fovY = (cam.fov * Math.PI) / 180;
    const visibleW = 2 * CAM_Z * Math.tan(fovY / 2) * aspect;
    let cell = visibleW / this.tier.targetCols;
    const fogFar = CAM_Z * 2.4;
    this.material.uniforms.uFogFar.value = fogFar;
    this.material.uniforms.uFogNear.value = CAM_Z * (portrait ? 1.05 : 0.95);

    // Find the (u,v) extent of the floor visible through the viewport.
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1]];
    let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
    const origin = cam.position;
    for (const [x, y] of corners) {
      const dir = this.tmpV.set(x * 1.1, y * 1.1, 0.5).unproject(cam).sub(origin).normalize();
      const denom = dir.dot(this.N);
      let tHit = denom < -1e-4 ? -origin.dot(this.N) / denom : fogFar;
      tHit = Math.min(tHit, fogFar);
      const p = this.tmpV2.copy(origin).addScaledVector(dir, tHit);
      const u = p.dot(this.U), v = p.dot(this.V);
      uMin = Math.min(uMin, u); uMax = Math.max(uMax, u);
      vMin = Math.min(vMin, v); vMax = Math.max(vMax, v);
    }

    // Generate cells, coarsening until within the instance budget.
    let cells: number[] = [];
    for (let attempt = 0; attempt < 12; attempt++) {
      cells = [];
      const c0 = Math.floor(uMin / cell) - 1, c1 = Math.ceil(uMax / cell) + 1;
      const r0 = Math.floor(vMin / cell) - 1, r1 = Math.ceil(vMax / cell) + 1;
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const p = this.tmpV.copy(this.U).multiplyScalar(c * cell).addScaledVector(this.V, r * cell);
          if (p.distanceTo(origin) > fogFar) continue;
          p.project(cam);
          if (Math.abs(p.x) > 1.15 || Math.abs(p.y) > 1.15 || p.z > 1) continue;
          cells.push(c, r);
        }
      }
      if (cells.length / 2 <= this.tier.maxCubes) break;
      cell *= 1.07;
    }
    this.cell = cell;
    const n = cells.length / 2;
    this.count = n;

    // Lookup grid for logo assignment.
    let cMin = Infinity, cMax = -Infinity, rMin = Infinity, rMax = -Infinity;
    for (let i = 0; i < n; i++) {
      cMin = Math.min(cMin, cells[i * 2]); cMax = Math.max(cMax, cells[i * 2]);
      rMin = Math.min(rMin, cells[i * 2 + 1]); rMax = Math.max(rMax, cells[i * 2 + 1]);
    }
    this.uMin = cMin; this.uMax = cMax; this.vMin = rMin; this.vMax = rMax;
    this.gridCols = cMax - cMin + 1;
    this.gridRows = rMax - rMin + 1;
    this.cellLookup = new Int32Array(this.gridCols * this.gridRows).fill(-1);
    this.material.uniforms.uSpanX.value = Math.max(1, (cMax - cMin) * cell * 0.8);

    this.cu = new Float32Array(n);
    this.cv = new Float32Array(n);
    this.home = new Float32Array(n * 3);
    this.scatter = new Float32Array(n * 3);
    this.shatter = new Float32Array(n * 3);
    this.burst = new Float32Array(n * 3);
    this.axis = new Float32Array(n * 3);
    this.rnd = new Float32Array(n * 4);
    this.lift = new Float32Array(n);
    this.liftVel = new Float32Array(n);
    this.logoSlot = new Int32Array(n).fill(-1);
    this.logoDelay = new Float32Array(n);
    this.breakDelay = new Float32Array(n);

    const uSpan = Math.max(1, (cMax - cMin) / 2);
    const vSpan = Math.max(1, (rMax - rMin) / 2);
    const U = this.U, V = this.V, N = this.N;
    for (let i = 0; i < n; i++) {
      const c = cells[i * 2], r = cells[i * 2 + 1];
      this.cu[i] = c;
      this.cv[i] = r;
      this.cellLookup[(r - rMin) * this.gridCols + (c - cMin)] = i;
      const hx = U.x * c * cell + V.x * r * cell;
      const hy = U.y * c * cell + V.y * r * cell;
      const hz = U.z * c * cell + V.z * r * cell;
      this.home[i * 3] = hx; this.home[i * 3 + 1] = hy; this.home[i * 3 + 2] = hz;
      for (let k = 0; k < 4; k++) this.rnd[i * 4 + k] = Math.random();

      // Intro: start high above the floor, scattered, and fall in.
      const up = (5 + Math.random() * 9) * cell;
      const sx = (Math.random() - 0.5) * 8 * cell, sy = (Math.random() - 0.5) * 6 * cell;
      this.scatter[i * 3] = hx + N.x * up + U.x * sx + V.x * sy;
      this.scatter[i * 3 + 1] = hy + N.y * up + U.y * sx + V.y * sy;
      this.scatter[i * 3 + 2] = hz + N.z * up + U.z * sx + V.z * sy;

      // Scroll shatter: outward from the center and up toward the camera.
      const ou = c / uSpan, ov = r / vSpan;
      const d = this.tmpV
        .set(0, 0, 0)
        .addScaledVector(U, ou * 1.4 + (Math.random() - 0.5) * 0.8)
        .addScaledVector(V, ov * 0.6 + (Math.random() - 0.5) * 0.8)
        .addScaledVector(N, 0.9 + Math.random() * 1.4)
        .normalize();
      this.shatter[i * 3] = d.x; this.shatter[i * 3 + 1] = d.y; this.shatter[i * 3 + 2] = d.z;

      // Logo break: random burst direction biased toward the camera.
      const b = this.tmpV.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() * 0.8).normalize();
      this.burst[i * 3] = b.x; this.burst[i * 3 + 1] = b.y; this.burst[i * 3 + 2] = b.z;

      const ax = this.tmpV.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      this.axis[i * 3] = ax.x; this.axis[i * 3 + 1] = ax.y; this.axis[i * 3 + 2] = ax.z;
    }

    // (Re)create the instanced mesh at the exact size.
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.dispose();
    }
    this.geometry?.dispose();
    const geometry = new BoxGeometry(1, 1, 1);
    const fillAttr = new InstancedBufferAttribute(new Float32Array(Math.max(1, n)), 1);
    fillAttr.setUsage(DynamicDrawUsage);
    geometry.setAttribute("aFill", fillAttr);
    this.geometry = geometry;
    this.fill = fillAttr.array as Float32Array<ArrayBuffer>;
    const mesh = new InstancedMesh(geometry, this.material, Math.max(1, n));
    mesh.count = n;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(Math.max(1, n) * 3), 3);
    mesh.instanceColor.setUsage(DynamicDrawUsage);
    this.mesh = mesh;
    this.scene.add(mesh);

    this.waves = [];
    this.ripples = [];
    if (keepTimeline) {
      // Quality downgrade mid-show: no second intro, just postpone any logo in flight.
      this.introStart = Math.min(this.introStart, this.time - INTRO_STAGGER - INTRO_DUR - 2);
      if (this.logoStart >= 0) {
        this.logoStart = -1;
        this.nextLogoAt = this.time + 3;
      }
    } else {
      // Fresh layout: restart the choreography with an intro.
      this.introStart = this.time;
      this.nextLogoAt = this.time + FIRST_LOGO_AT;
      this.logoStart = -1;
      this.nextWaveAt = this.time + INTRO_STAGGER + INTRO_DUR * 0.6;
    }

    this.layoutLogo();
    this.updateRunning();
    if (this.running) this.renderNow();
  }

  /**
   * On the two-column desktop layout, the band between the navbar and the top of the
   * agent panel is empty: return it (host-local px, center + size) as the logo's home.
   */
  private freeRegion(): { x: number; y: number; w: number; h: number } | null {
    if (this.width < 1000 || this.width / this.height < 1.1) return null;
    const panel = this.section.querySelector<HTMLElement>(".glass");
    if (!panel) return null;
    const hr = this.host.getBoundingClientRect();
    const pr = panel.getBoundingClientRect();
    if (pr.width < 240 || pr.left - hr.left > this.width * 0.6) return null;
    const top = 92;
    const bottom = pr.top - hr.top + 18;
    const h = Math.min(bottom - top, 240);
    if (h < 110) return null;
    return { x: pr.left - hr.left + pr.width / 2, y: bottom - h / 2, w: pr.width, h };
  }

  /** Fit the logo voxel grid to the viewport and assign floor cubes to voxel slots. */
  private layoutLogo() {
    if (!this.count) return;
    this.logoSlot.fill(-1);
    this.voxels = null;
    const mask = this.logoMask;
    if (!mask) return;

    const cam = this.camera;
    const aspect = this.width / this.height;
    const portrait = aspect < 0.85;
    const dist = CAM_Z * 0.62;
    const fovY = (cam.fov * Math.PI) / 180;
    const visH = 2 * dist * Math.tan(fovY / 2);
    const visW = visH * aspect;
    const maskAspect = mask.width / mask.height;
    let logoW = Math.min(visW * (portrait ? 0.84 : 0.46), visH * (portrait ? 0.3 : 0.4) * maskAspect);
    let cx = 0;
    let cy = visH * (portrait ? 0.1 : 0.06);
    const region = this.freeRegion();
    if (region) {
      // Two-column desktop: float the logo in the empty band above the agent panel.
      const wPx = Math.min(region.w * 0.95, region.h * 0.86 * maskAspect);
      logoW = (wPx / this.width) * visW;
      cx = ((region.x / this.width) * 2 - 1) * (visW / 2);
      cy = (1 - (region.y / this.height) * 2) * (visH / 2);
    }
    const logoPx = (logoW / visW) * this.width;

    // Budget: at most ~45% of cubes, and no voxel smaller than ~9 CSS px.
    const maxCols = Math.max(14, Math.min(72, Math.floor(logoPx / 9)));
    const vox = fitVoxels(mask, Math.floor(this.count * 0.45), 14, maxCols);
    if (!vox) return;
    this.voxels = vox;
    this.logoWidth = logoW;
    this.logoScale = (logoW / vox.cols) * 0.86;
    this.logoCenter.set(cx, cy, CAM_Z - dist);

    // Map each voxel onto the floor cells directly "below" it (along the floor normal),
    // then take the nearest free cube, so the letters rise out of the floor.
    const span = Math.min(vox.cols, this.gridCols * 0.85);
    const uCenter = this.logoCenter.dot(this.U) / this.cell;
    const vCenter = Math.max(this.vMin + span * 0.3, this.logoCenter.dot(this.V) / this.cell);
    const order = Array.from({ length: vox.count }, (_, k) => k);
    order.sort((a, b) => {
      const da = vox.points[a * 2] ** 2 + vox.points[a * 2 + 1] ** 2;
      const db = vox.points[b * 2] ** 2 + vox.points[b * 2 + 1] ** 2;
      return da - db;
    });
    const taken = new Uint8Array(this.count);
    const maxR = Math.max(this.gridCols, this.gridRows);
    for (const k of order) {
      const tc = Math.round(uCenter + vox.points[k * 2] * span);
      const tr = Math.round(vCenter + vox.points[k * 2 + 1] * span);
      let found = -1;
      for (let rad = 0; rad <= maxR && found < 0; rad++) {
        let bestD = Infinity;
        for (let dr = -rad; dr <= rad; dr++) {
          for (let dc = -rad; dc <= rad; dc++) {
            if (Math.max(Math.abs(dr), Math.abs(dc)) !== rad) continue;
            const c = tc + dc - this.uMin, r = tr + dr - this.vMin;
            if (c < 0 || r < 0 || c >= this.gridCols || r >= this.gridRows) continue;
            const idx = this.cellLookup[r * this.gridCols + c];
            if (idx < 0 || taken[idx]) continue;
            const d = dr * dr + dc * dc;
            if (d < bestD) { bestD = d; found = idx; }
          }
        }
      }
      if (found < 0) break;
      taken[found] = 1;
      this.logoSlot[found] = k;
      const lx = vox.points[k * 2];
      this.logoDelay[found] = (lx + 0.5) * LOGO_STAGGER + Math.random() * 0.12;
      this.breakDelay[found] = Math.random() * LOGO_BREAK_STAGGER;
    }
  }

  // ─── Frame ──────────────────────────────────────────────────────────────
  private frame = (now: number) => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    // Skip frames above the cap; the small slack keeps 60Hz screens at an even 30.
    const cap = this.tier.maxFps;
    if (cap && this.firstFrameDone && now - this.lastFrame < 1000 / cap - 4) return;
    const rawDt = (now - this.lastFrame) / 1000;
    this.lastFrame = now;
    const dt = Math.min(Math.max(rawDt, 0), 1 / 20);
    this.time += dt;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.adapt(rawDt);
    if (!this.firstFrameDone) {
      this.firstFrameDone = true;
      this.onFirstFrame?.();
    }
  };

  private renderNow() {
    this.update(0);
    this.renderer.render(this.scene, this.camera);
  }

  /** Drop resolution, then instance count, if the device can't keep up. */
  private adapt(rawDt: number) {
    // Never re-layout mid-logo: only sample frame times while the floor is "just drumming".
    if (this.time - this.introStart < 2.5 || this.perfChecks >= 2 || this.logoStart >= 0) return;
    this.perfFrames++;
    this.perfTime += rawDt;
    if (this.perfFrames < 90) return;
    const fps = this.perfFrames / this.perfTime;
    this.perfFrames = 0;
    this.perfTime = 0;
    this.perfChecks++;
    if (fps >= 45) {
      this.perfChecks = 2; // healthy, stop checking
      return;
    }
    const dpr = this.renderer.getPixelRatio();
    if (dpr > 1) {
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(this.width, this.height, false);
    } else if (fps < 30 && this.tier.maxCubes > 400) {
      this.tier = { ...this.tier, maxCubes: Math.round(this.tier.maxCubes * 0.6), targetCols: this.tier.targetCols * 0.8 };
      this.build(true);
    }
  }

  private spawnWave() {
    const k = this.waveIndex++;
    const cu = (this.uMin + this.uMax) / 2, cv = (this.vMin + this.vMax) / 2;
    const halfDiag = Math.hypot(this.uMax - this.uMin, this.vMax - this.vMin) / 2;
    const color = WAVE_COLORS[k % WAVE_COLORS.length];
    const pattern = k % 4;
    if (pattern === 1 || pattern === 3) {
      const ang = (pattern === 1 ? Math.PI : 0) + (Math.random() - 0.5) * 1.2;
      const dx = Math.cos(ang), dy = Math.sin(ang);
      this.waves.push({
        radial: false, ox: cu - dx * halfDiag, oy: cv - dy * halfDiag, dx, dy,
        t0: this.time, speed: 13, amp: 0.55, len: 3.2, maxD: halfDiag * 2, color,
      });
    } else {
      const center = pattern === 0;
      const ox = center ? 0 : this.uMin + Math.random() * (this.uMax - this.uMin);
      const oy = center ? Math.round(cv * 0.3) : this.vMin + Math.random() * (this.vMax - this.vMin) * 0.7;
      this.waves.push({
        radial: true, ox, oy, dx: 0, dy: 0, t0: this.time,
        speed: center ? 11 : 9, amp: center ? 0.62 : 0.5, len: center ? 3.6 : 2.8,
        maxD: halfDiag * 2.2, color,
      });
    }
  }

  private update(dt: number) {
    const t = this.time;
    const n = this.count;
    const mesh = this.mesh;
    if (!mesh || !n) return;
    const cam = this.camera;
    const cell = this.cell;

    // Fade-in.
    const fade = clamp01((t - this.introStart) / 0.6);
    this.material.uniforms.uFade.value = Math.max(this.material.uniforms.uFade.value, fade);

    // Scroll smoothing.
    this.scrollP += (this.scrollTarget - this.scrollP) * (1 - Math.exp(-dt * 7));
    const scrollP = this.scrollP;

    // Camera: slow drift + mouse parallax.
    const k = 1 - Math.exp(-dt * 3);
    this.parallaxX += ((this.tier.touch ? 0 : this.ndcX) - this.parallaxX) * k;
    this.parallaxY += ((this.tier.touch ? 0 : this.ndcY) - this.parallaxY) * k;
    cam.position.set(
      Math.sin(t * 0.13) * 0.5 + this.parallaxX * 0.9,
      Math.cos(t * 0.11) * 0.3 + this.parallaxY * 0.5,
      CAM_Z,
    );
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();

    // Pointer → floor coordinates.
    if (this.pointerDirty) {
      this.pointerDirty = false;
      const rect = this.host.getBoundingClientRect();
      const inside =
        this.pointerX >= rect.left && this.pointerX <= rect.right &&
        this.pointerY >= rect.top && this.pointerY <= rect.bottom;
      if (inside) {
        this.ndcX = ((this.pointerX - rect.left) / rect.width) * 2 - 1;
        this.ndcY = -((this.pointerY - rect.top) / rect.height) * 2 + 1;
        const dir = this.tmpV.set(this.ndcX, this.ndcY, 0.5).unproject(cam).sub(cam.position).normalize();
        const denom = dir.dot(this.N);
        if (denom < -1e-4) {
          const tHit = -cam.position.dot(this.N) / denom;
          const p = this.tmpV2.copy(cam.position).addScaledVector(dir, tHit);
          this.pointerU = p.dot(this.U) / cell;
          this.pointerV = p.dot(this.V) / cell;
          this.hasPointer = true;
          this.lastMoveAt = t;
          const moved = Math.hypot(this.pointerU - this.lastRippleU, this.pointerV - this.lastRippleV);
          if (this.pointerPress || (moved > 1.6 && t - this.lastRippleAt > 0.09)) {
            this.ripples.push({ u: this.pointerU, v: this.pointerV, t0: t, amp: this.pointerPress ? 1.15 : 0.45 });
            if (this.ripples.length > 10) this.ripples.shift();
            this.lastRippleU = this.pointerU;
            this.lastRippleV = this.pointerV;
            this.lastRippleAt = t;
          }
        }
      } else {
        this.hasPointer = false;
      }
      this.pointerPress = false;
    }
    const hoverTarget = this.hasPointer && t - this.lastMoveAt < (this.tier.touch ? 0.8 : 2.5) ? 1 : 0;
    this.hover += (hoverTarget - this.hover) * (1 - Math.exp(-dt * 5));
    this.ripples = this.ripples.filter((r) => t - r.t0 < 1.8);

    // Intro / drum amplitude.
    const introT = t - this.introStart;
    const drumIn = smooth(clamp01((introT - INTRO_STAGGER - INTRO_DUR * 0.5) / 2));

    // Logo timeline.
    const vox = this.voxels;
    if (this.logoStart < 0 && t >= this.nextLogoAt) {
      if (vox && scrollP < 0.05) this.logoStart = t;
      else this.nextLogoAt = t + 3;
    }
    let logoT = -1;
    if (this.logoStart >= 0) {
      logoT = t - this.logoStart;
      if (logoT > LOGO_TOTAL) {
        this.logoStart = -1;
        this.nextLogoAt = t + LOGO_PERIOD - LOGO_TOTAL;
        logoT = -1;
      }
    }
    const breakAt = LOGO_RISE + LOGO_STAGGER + LOGO_HOLD;
    let focus = 0;
    if (logoT >= 0) {
      focus = logoT < breakAt ? smooth(clamp01(logoT / 1.2)) : 1 - smooth(clamp01((logoT - breakAt) / (LOGO_BREAK + 0.3)));
      const yaw = Math.sin((t - this.logoStart) * 0.9) * 0.22 * focus;
      this.qLogo.setFromAxisAngle(this.tmpV.set(0, 1, 0), yaw);
    }
    const yawSin = 2 * this.qLogo.y * this.qLogo.w; // sin(yaw)
    const yawCos = 1 - 2 * this.qLogo.y * this.qLogo.y; // cos(yaw)
    const sweep = logoT >= 0 ? -0.8 + ((logoT - LOGO_RISE - 0.2) / (LOGO_STAGGER + LOGO_HOLD)) * 1.6 : -9;

    // Drum waves: spawn on the beat, expire once past the grid.
    if (t >= this.nextWaveAt) {
      if (focus < 0.4 && introT > INTRO_STAGGER) this.spawnWave();
      this.nextWaveAt = t + WAVE_INTERVAL;
    }
    this.waves = this.waves.filter((w) => w.speed * (t - w.t0) < w.maxD + w.len * 3);
    const waves = this.waves;
    const ripples = this.ripples;
    const drumAmp = drumIn * (1 - 0.65 * focus);

    const mat = mesh.instanceMatrix.array as Float32Array;
    const col = mesh.instanceColor!.array as Float32Array;
    const N = this.N;
    const qF = this.qFloor;
    const q = this.tmpQ, qs = this.tmpQ2;
    const lc = this.logoCenter;
    const logoW = this.logoWidth;
    const uRange = Math.max(1, this.uMax - this.uMin);
    const hoverAmp = this.hover * 0.85;
    const sigma2 = 2 * 1.9 * 1.9;
    const springK = 140, springC = 9;
    const floorScale = cell * 0.84;
    const logoDim = this.tier.touch ? 0.75 : 1;

    for (let i = 0; i < n; i++) {
      const u = this.cu[i], v = this.cv[i];
      const i3 = i * 3, i4 = i * 4;
      const r0 = this.rnd[i4], r1 = this.rnd[i4 + 1], r2 = this.rnd[i4 + 2], r3 = this.rnd[i4 + 3];

      // Ambient glow: brand gradient across the floor with a slow shimmer.
      const gx = (u - this.uMin) / uRange;
      const shimmer = 0.05 + 0.035 * Math.sin(t * 0.9 + r0 * 6.283);
      let gr = (CYAN[0] + (VIOLET[0] - CYAN[0]) * gx) * shimmer;
      let gg = (CYAN[1] + (VIOLET[1] - CYAN[1]) * gx) * shimmer;
      let gb = (CYAN[2] + (VIOLET[2] - CYAN[2]) * gx) * shimmer;

      // Drum: damped "membrane" wave trailing each front.
      let h = 0;
      let fillAmt = 0;
      if (drumAmp > 0.001) {
        for (let w = 0; w < waves.length; w++) {
          const wv = waves[w];
          const d = wv.radial
            ? Math.hypot(u - wv.ox, v - wv.oy)
            : (u - wv.ox) * wv.dx + (v - wv.oy) * wv.dy;
          const x = wv.speed * (t - wv.t0) - d;
          if (x <= 0 || x > wv.len * 2.6) continue;
          const c = wv.amp * Math.exp(-x / (wv.len * 1.1)) * Math.sin((Math.PI * x) / wv.len);
          h += c;
          if (c > 0) {
            const g = c * 1.15 * drumAmp;
            fillAmt += c * 0.12 * drumAmp;
            gr += wv.color[0] * g; gg += wv.color[1] * g; gb += wv.color[2] * g;
          }
        }
        h *= drumAmp;
      }
      // Gentle idle undulation so the floor never looks frozen.
      h += 0.08 * drumIn * Math.sin(u * 0.45 + t * 1.1) * Math.cos(v * 0.5 - t * 0.8);

      // Pointer: hover lift + ripple rings, integrated through a spring.
      let target = 0;
      if (hoverAmp > 0.001) {
        const du = u - this.pointerU, dv = v - this.pointerV;
        target += hoverAmp * Math.exp(-(du * du + dv * dv) / sigma2);
      }
      for (let r = 0; r < ripples.length; r++) {
        const rp = ripples[r];
        const age = t - rp.t0;
        const x = age * 9 - Math.hypot(u - rp.u, v - rp.v);
        if (x < -2.5 || x > 2.5) continue;
        const life = 1 - age / 1.8;
        target += rp.amp * life * life * Math.exp(-x * x * 0.9);
      }
      if (dt > 0) {
        const acc = (target - this.lift[i]) * springK - this.liftVel[i] * springC;
        this.liftVel[i] += acc * dt;
        this.lift[i] += this.liftVel[i] * dt;
      }
      const lift = this.lift[i];
      if (lift > 0.02) {
        const g = Math.min(lift, 1.4) * 0.42;
        gr += NEON[0] * g; gg += NEON[1] * g; gb += NEON[2] * g;
      }

      const hh = (h + lift) * cell;
      let px = this.home[i3] + N.x * hh;
      let py = this.home[i3 + 1] + N.y * hh;
      let pz = this.home[i3 + 2] + N.z * hh;
      let spin = Math.max(-0.6, Math.min(0.6, lift * 0.35));

      // Intro: fall from the sky, overshoot slightly, settle; flash on landing.
      const ip = clamp01((introT - r1 * INTRO_STAGGER) / INTRO_DUR);
      if (ip < 1) {
        const e = easeOutBack(ip);
        px = this.scatter[i3] + (px - this.scatter[i3]) * e;
        py = this.scatter[i3 + 1] + (py - this.scatter[i3 + 1]) * e;
        pz = this.scatter[i3 + 2] + (pz - this.scatter[i3 + 2]) * e;
        spin += (1 - smooth(ip)) * (3 + r2 * 4);
        const flash = Math.exp(-((ip - 0.85) * (ip - 0.85)) / 0.006) * 0.9;
        gr += NEON[0] * flash; gg += NEON[1] * flash; gb += NEON[2] * flash;
      }

      // Logo: rise into the 3AI shape, hold, break apart back into the grid.
      let wLogo = 0;
      const slot = this.logoSlot[i];
      if (logoT >= 0 && slot >= 0 && vox) {
        let arc = 0, burstK = 0;
        if (logoT < breakAt) {
          wLogo = easeInOutCubic(clamp01((logoT - this.logoDelay[i]) / LOGO_RISE));
          arc = Math.sin(Math.PI * wLogo);
          spin += arc * (2.2 + r3 * 2);
        } else {
          const b = clamp01((logoT - breakAt - this.breakDelay[i]) / LOGO_BREAK);
          wLogo = 1 - easeInOutCubic(b);
          burstK = Math.sin(Math.PI * b);
          spin += burstK * (4 + r3 * 5);
        }
        if (wLogo > 0 || burstK > 0) {
          const lx = vox.points[slot * 2] * logoW;
          const ly = vox.points[slot * 2 + 1] * logoW;
          const nx = vox.points[slot * 2];
          const breathe = Math.sin(t * 3 - nx * 9) * 0.04 * logoW * (1 / vox.cols);
          const tx = lc.x + lx * yawCos;
          const ty = lc.y + ly;
          const tz = lc.z - lx * yawSin + breathe;
          px += (tx - px) * wLogo + N.x * arc * 2 * cell;
          py += (ty - py) * wLogo + N.y * arc * 2 * cell;
          pz += (tz - pz) * wLogo + N.z * arc * 2 * cell;
          const bd = burstK * (2.5 + r0 * 4) * cell;
          px += this.burst[i3] * bd; py += this.burst[i3 + 1] * bd; pz += this.burst[i3 + 2] * bd;
          // Brand gradient across the logo, plus a light sweep while holding.
          const lg = (0.55 + 0.5 * wLogo) * logoDim;
          const lt = nx + 0.5;
          const band = Math.exp(-((nx - sweep) * (nx - sweep)) / 0.006) * 0.8 * wLogo;
          gr = gr * (1 - wLogo) + ((NEON[0] + (VIOLET[0] - NEON[0]) * lt) * lg + band) * wLogo;
          gg = gg * (1 - wLogo) + ((NEON[1] + (VIOLET[1] - NEON[1]) * lt) * lg + band) * wLogo;
          gb = gb * (1 - wLogo) + ((NEON[2] + (VIOLET[2] - NEON[2]) * lt) * lg + band) * wLogo;
          fillAmt = fillAmt * (1 - wLogo) + 0.38 * wLogo * logoDim;
          const flare = burstK * 0.6;
          gr += NEON[0] * flare; gg += NEON[1] * flare; gb += NEON[2] * flare;
        }
      } else if (focus > 0) {
        const dim = 1 - 0.35 * focus;
        gr *= dim; gg *= dim; gb *= dim;
      }

      // Scroll: shatter proportional to progress (fully reversible).
      if (scrollP > 0.001) {
        const sp = clamp01(scrollP * 1.5 - r1 * 0.5);
        if (sp > 0) {
          const e = sp * sp * (3 - 2 * sp);
          const dist = e * (4 + r2 * 9) * cell;
          px += this.shatter[i3] * dist; py += this.shatter[i3 + 1] * dist; pz += this.shatter[i3 + 2] * dist;
          spin += e * (3 + r3 * 6);
          const g = e * 0.3;
          gr += VIOLET[0] * g * r0; gg += VIOLET[1] * g * r0; gb += VIOLET[2] * g * r0;
          gr += CYAN[0] * g * (1 - r0); gg += CYAN[1] * g * (1 - r0); gb += CYAN[2] * g * (1 - r0);
        }
      }

      // Orientation: floor tilt → logo plane, plus per-cube tumble.
      if (wLogo > 0) q.slerpQuaternions(qF, this.qLogo, wLogo);
      else q.copy(qF);
      if (spin > 0.001 || spin < -0.001) {
        qs.setFromAxisAngle(this.tmpV.set(this.axis[i3], this.axis[i3 + 1], this.axis[i3 + 2]), spin);
        q.multiply(qs);
      }
      const scale = floorScale + (this.logoScale - floorScale) * wLogo;
      writeMatrix(mat, i * 16, px, py, pz, q.x, q.y, q.z, q.w, scale);
      col[i3] = gr; col[i3 + 1] = gg; col[i3 + 2] = gb;
      this.fill[i] = fillAmt;
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    (mesh.geometry.getAttribute("aFill") as InstancedBufferAttribute).needsUpdate = true;
  }
}
