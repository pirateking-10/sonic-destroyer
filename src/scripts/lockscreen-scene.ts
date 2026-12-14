/**
 * Custom lock screen: an iPhone and a Ledger Stax, modelled in code, playing the
 * flow in sync. Units are millimetres (real device sizes).
 *
 *  1. Choose a picture on the phone       4. Image loads on both, in sync
 *  2. Crop + pick contrast (phone)        5. Keep it on Stax
 *  3. Approve on Stax                     6. Toast on phone, new lock screen on Stax
 *
 * Screens are drawn into canvases every frame they change: the phone crossfades
 * like an app; the Stax behaves like e-ink (stepped partial refresh with ghosting,
 * full black/white refresh for big changes).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type SceneUrls = {
  phone: string[]; // 12 screens, 375×812
  stax: Record<'home' | 'load' | 'loading' | 'keep' | 'set' | 'lock', string>; // 372×503
};

type Caption = (text: string, step: number) => void;

const PHONE_PX = { w: 375, h: 812 };
const STAX_PX = { w: 372, h: 503, spine: 72 };

const wait = (ms: number, signal: { stop: boolean }) =>
  new Promise<void>((resolve, reject) => setTimeout(() => (signal.stop ? reject(new Error('stop')) : resolve()), ms));

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

/* ------------------------------------------------------------------ geometry */

function roundedRect(w: number, h: number, r: { tl: number; tr: number; br: number; bl: number }) {
  const x = -w / 2, y = -h / 2;
  const s = new THREE.Shape();
  s.moveTo(x + r.bl, y);
  s.lineTo(x + w - r.br, y);
  if (r.br) s.quadraticCurveTo(x + w, y, x + w, y + r.br);
  s.lineTo(x + w, y + h - r.tr);
  if (r.tr) s.quadraticCurveTo(x + w, y + h, x + w - r.tr, y + h);
  s.lineTo(x + r.tl, y + h);
  if (r.tl) s.quadraticCurveTo(x, y + h, x, y + h - r.tl);
  s.lineTo(x, y + r.bl);
  if (r.bl) s.quadraticCurveTo(x, y, x + r.bl, y);
  return s;
}
const all = (n: number) => ({ tl: n, tr: n, br: n, bl: n });

/** Flat shape with UVs stretched over its bounds (optionally into a sub-range). */
function screenGeometry(shape: THREE.Shape, u0 = 0, u1 = 1) {
  const g = new THREE.ShapeGeometry(shape, 24);
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) - b.min.x) / (b.max.x - b.min.x);
    const v = (pos.getY(i) - b.min.y) / (b.max.y - b.min.y);
    uv.setXY(i, u0 + u * (u1 - u0), v);
  }
  uv.needsUpdate = true;
  return g;
}

function buildPhone(env: { titanium: THREE.Material; glass: THREE.Material }, screenTex: THREE.Texture) {
  const W = 70.6, H = 146.6, D = 8.25, R = 11, B = 0.9;
  const group = new THREE.Group();

  const body = new THREE.ExtrudeGeometry(roundedRect(W - 2 * B, H - 2 * B, all(R - B)), {
    depth: D - 2 * B, bevelEnabled: true, bevelThickness: B, bevelSize: B, bevelSegments: 6, curveSegments: 32,
  });
  body.translate(0, 0, -(D - 2 * B) / 2);
  group.add(new THREE.Mesh(body, env.titanium));

  const front = D / 2;
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(roundedRect(W - 1.1, H - 1.1, all(R - 0.55)), 32), env.glass);
  glass.position.z = front + 0.01;
  group.add(glass);

  const screen = new THREE.Mesh(
    screenGeometry(roundedRect(66.4, 143.8, all(9.6))),
    new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }),
  );
  screen.position.z = front + 0.03;
  group.add(screen);

  const island = new THREE.Mesh(
    new THREE.ShapeGeometry(roundedRect(19, 5.6, all(2.8)), 16),
    new THREE.MeshBasicMaterial({ color: 0x000000 }),
  );
  island.position.set(0, 143.8 / 2 - 2.3 - 2.8, front + 0.05);
  group.add(island);

  // Side buttons.
  const button = (len: number, x: number, y: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, len, 2.6), env.titanium);
    m.position.set(x, y, 0);
    group.add(m);
  };
  button(6, -W / 2 - 0.35, 44);
  button(11, -W / 2 - 0.35, 30);
  button(11, -W / 2 - 0.35, 16);
  button(17, W / 2 + 0.35, 26);

  return group;
}

function buildStax(bodyMat: THREE.Material, screenTex: THREE.Texture) {
  const W = 54, H = 85, D = 6, BS = 1.4, BT = 2.9;
  const group = new THREE.Group();

  const body = new THREE.ExtrudeGeometry(
    roundedRect(W - 2 * BS, H - 2 * BS, { tl: 0.6, tr: 3, br: 3, bl: 0.6 }),
    { depth: D - 2 * BT, bevelEnabled: true, bevelThickness: BT, bevelSize: BS, bevelSegments: 14, curveSegments: 24 },
  );
  body.translate(0, 0, -(D - 2 * BT) / 2);
  group.add(new THREE.Mesh(body, bodyMat));

  // e-ink: matte, reflective (lit by the room) but bright like paper.
  const eink = new THREE.MeshStandardMaterial({
    map: screenTex, emissive: 0xffffff, emissiveMap: screenTex, emissiveIntensity: 0.55, roughness: 0.92, metalness: 0,
  });

  // Front screen: from the start of the curved spine to a thin right bezel.
  const xL = -(W / 2 - BS), xR = W / 2 - 1.1, yT = H / 2 - 1.1;
  const front = new THREE.Mesh(
    screenGeometry(roundedRect(xR - xL, 2 * yT, { tl: 0, tr: 2.6, br: 2.6, bl: 0 }), STAX_PX.spine / STAX_PX.w, 1),
    eink,
  );
  front.position.set((xL + xR) / 2, 0, D / 2 + 0.02);
  group.add(front);

  // Spine screen: wraps around the curved left edge, following the body's bevel.
  const segs = 18, maxT = Math.PI * 0.72, half = (D - 2 * BT) / 2;
  const positions: number[] = [], uvs: number[] = [], index: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = (i / segs) * maxT;
    const x = xL - BS * Math.sin(Math.min(t, Math.PI / 2)) - 0.03;
    const z = (t <= Math.PI / 2 ? half : -half) + (BT + 0.03) * Math.cos(t);
    const u = (STAX_PX.spine / STAX_PX.w) * (1 - t / maxT);
    for (const [y, v] of [[-yT, 0], [yT, 1]] as const) {
      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    index.push(a, b, c, b, d, c);
  }
  const spine = new THREE.BufferGeometry();
  spine.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  spine.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  spine.setIndex(index);
  spine.computeVertexNormals();
  group.add(new THREE.Mesh(spine, eink));

  return group;
}

/* ------------------------------------------------------------------ screens */

class PhoneScreen {
  canvas = document.createElement('canvas');
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  private from: HTMLImageElement | null = null;
  private to: HTMLImageElement;
  get current() { return this.to; }
  private start = 0;
  private dur = 1;
  private ripple: { x: number; y: number; t: number } | null = null;
  dirty = true;

  constructor(first: HTMLImageElement, maxAniso: number) {
    this.canvas.width = PHONE_PX.w * 2;
    this.canvas.height = PHONE_PX.h * 2;
    this.ctx = this.canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = maxAniso;
    this.to = first;
  }
  show(img: HTMLImageElement, now: number, dur = 320) {
    this.from = this.to;
    this.to = img;
    this.start = now;
    this.dur = dur;
    this.dirty = true;
  }
  tap(x: number, y: number, now: number) {
    this.ripple = { x, y, t: now };
  }
  draw(now: number) {
    const p = Math.min(1, (now - this.start) / this.dur);
    const rippleOn = this.ripple && now - this.ripple.t < 520;
    if (!this.dirty && !rippleOn && p >= 1) return;
    const { ctx, canvas } = this;
    ctx.globalAlpha = 1;
    if (this.from && p < 1) ctx.drawImage(this.from, 0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = p < 1 ? p * p * (3 - 2 * p) : 1;
    ctx.drawImage(this.to, 0, 0, canvas.width, canvas.height);
    ctx.globalAlpha = 1;
    if (rippleOn) drawRipple(ctx, this.ripple!, now, 2, 'rgba(255,255,255,');
    this.tex.needsUpdate = true;
    this.dirty = p < 1 || !!rippleOn;
  }
}

class StaxScreen {
  canvas = document.createElement('canvas');
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
  private cur: HTMLImageElement;
  private ghost: HTMLImageElement | null = null;
  private mode: 'idle' | 'partial' | 'full' = 'idle';
  private start = 0;
  private ripple: { x: number; y: number; t: number } | null = null;
  progress = -1; // ≥0 draws the loading bar fill
  dirty = true;

  constructor(first: HTMLImageElement, maxAniso: number) {
    this.canvas.width = STAX_PX.w * 2;
    this.canvas.height = STAX_PX.h * 2;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.imageSmoothingQuality = 'high';
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = maxAniso;
    this.cur = first;
  }
  /** Partial refresh: new page inks in over a few grey levels; old one ghosts. */
  turn(img: HTMLImageElement, now: number) {
    this.ghost = this.cur;
    this.cur = img;
    this.mode = 'partial';
    this.start = now;
    this.dirty = true;
  }
  /** Full refresh: inverted flash, black, white, black, then the clean image. */
  full(img: HTMLImageElement, now: number) {
    this.ghost = this.cur;
    this.cur = img;
    this.mode = 'full';
    this.start = now;
    this.dirty = true;
  }
  tap(x: number, y: number, now: number) {
    this.ripple = { x, y, t: now };
  }
  draw(now: number) {
    const t = now - this.start;
    const rippleOn = this.ripple && now - this.ripple.t < 520;
    const busy = (this.mode === 'partial' && t < 1000) || (this.mode === 'full' && t < 760);
    if (!this.dirty && !busy && !rippleOn) return;
    const { ctx, canvas } = this;
    const W = canvas.width, H = canvas.height;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, W, H);

    if (this.mode === 'full' && t < 760) {
      const k = t / 760;
      if (k < 0.08 && this.ghost) {
        ctx.drawImage(this.ghost, 0, 0, W, H);
        ctx.globalCompositeOperation = 'difference';
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'source-over';
      } else if (k < 0.24) { ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H); }
      else if (k < 0.4) { ctx.fillStyle = '#f6f6f6'; ctx.fillRect(0, 0, W, H); }
      else if (k < 0.54) { ctx.fillStyle = '#111'; ctx.fillRect(0, 0, W, H); }
      else {
        ctx.drawImage(this.cur, 0, 0, W, H);
        const fade = 1 - (k - 0.54) / 0.46; // white settling off
        ctx.globalAlpha = Math.max(0, fade) * 0.9;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, W, H);
        ctx.globalAlpha = 1;
      }
    } else if (this.mode === 'partial' && t < 1000) {
      const step = (v: number, levels: number[], times: number[]) => {
        let out = levels[0];
        times.forEach((tt, i) => { if (v >= tt) out = levels[i]; });
        return out;
      };
      const ghostA = step(t, [1, 0.45, 0.16, 0.07, 0.03, 0], [0, 110, 220, 520, 820, 990]);
      const newA = step(t, [0, 0.4, 0.75, 1], [0, 70, 150, 230]);
      if (this.ghost && ghostA > 0) { ctx.globalAlpha = ghostA; ctx.drawImage(this.ghost, 0, 0, W, H); }
      ctx.globalAlpha = newA;
      ctx.drawImage(this.cur, 0, 0, W, H);
      ctx.globalAlpha = 1;
    } else {
      ctx.drawImage(this.cur, 0, 0, W, H);
    }

    // Loading bar fill (Figma: outline 179–266 × 227–234 at 1×).
    if (this.progress >= 0 && (this.mode !== 'full' || t >= 760)) {
      const x0 = 181 * 2, x1 = 265 * 2, y0 = 228.5 * 2, y1 = 234 * 2;
      // Fill in e-ink steps rather than smoothly.
      const p = Math.round(this.progress * 12) / 12;
      ctx.fillStyle = '#000';
      ctx.fillRect(x0, y0, (x1 - x0) * p, y1 - y0);
    }
    if (rippleOn) drawRipple(ctx, this.ripple!, now, 2, 'rgba(0,0,0,');
    this.tex.needsUpdate = true;
    this.dirty = busy || !!rippleOn;
  }
}

function drawRipple(
  ctx: CanvasRenderingContext2D,
  r: { x: number; y: number; t: number },
  now: number,
  scale: number,
  rgba: string,
) {
  const k = (now - r.t) / 520;
  const radius = (14 + 26 * k) * scale;
  ctx.beginPath();
  ctx.arc(r.x * scale, r.y * scale, radius, 0, Math.PI * 2);
  ctx.fillStyle = `${rgba}${(0.28 * (1 - k)).toFixed(3)})`;
  ctx.fill();
}

/* ------------------------------------------------------------------ scene */

export async function mountLockscreen(root: HTMLElement, urls: SceneUrls, caption: Caption) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [phoneImgs, staxEntries] = await Promise.all([
    Promise.all(urls.phone.map(loadImage)),
    Promise.all(Object.entries(urls.stax).map(async ([k, v]) => [k, await loadImage(v)] as const)),
  ]);
  const S = Object.fromEntries(staxEntries) as Record<keyof SceneUrls['stax'], HTMLImageElement>;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  root.appendChild(renderer.domElement);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(-180, 260, 320);
  scene.add(key);

  const titanium = new THREE.MeshPhysicalMaterial({ color: 0x8b8a86, metalness: 1, roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x050505, metalness: 0, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 });
  const staxBody = new THREE.MeshPhysicalMaterial({ color: 0x1c1c1f, metalness: 0.55, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4 });

  const phoneScreen = new PhoneScreen(phoneImgs[0], maxAniso);
  const staxScreen = new StaxScreen(S.home, maxAniso);

  const phone = buildPhone({ titanium, glass }, phoneScreen.tex);
  const stax = buildStax(staxBody, staxScreen.tex);
  // Stax on the left, turned so its curved spine screen faces the camera; phone on the right.
  const STAX_Z = 26, PHONE_Z = 0;
  stax.position.set(-46, -6, STAX_Z);
  stax.rotation.y = 0.62;
  phone.position.set(48, 0, PHONE_Z);
  phone.rotation.y = -0.18;
  const rig = new THREE.Group();
  rig.add(phone, stax);
  scene.add(rig);

  const camera = new THREE.PerspectiveCamera(26, 1, 10, 3000);
  const resize = () => {
    const w = root.clientWidth, h = root.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Fit ~190mm wide × ~175mm tall, whichever is tighter.
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const distH = 88 / Math.tan(vFov / 2);
    const distW = 102 / (Math.tan(vFov / 2) * camera.aspect);
    camera.position.set(0, 6, Math.max(distH, distW));
    camera.lookAt(0, -2, 0);
    camera.updateProjectionMatrix();
  };
  resize();
  new ResizeObserver(resize).observe(root);

  // Gentle idle drift + a slight turn toward whichever device is being used.
  let focus = 0; // -1 phone, 0 both, 1 stax (turns the rig slightly toward it)
  let focusSmooth = 0;
  const press = { phone: 0, stax: 0 };
  const tapDevice = (which: 'phone' | 'stax', x: number, y: number) => {
    const now = performance.now();
    if (which === 'phone') phoneScreen.tap(x, y, now); else staxScreen.tap(x, y, now);
    press[which] = 1;
  };

  let running = false;
  let raf = 0;
  const clock = { start: performance.now() };
  const frame = () => {
    const now = performance.now();
    const t = (now - clock.start) / 1000;
    focusSmooth += (focus - focusSmooth) * 0.04;
    const drift = reduce ? 0 : 1;
    rig.rotation.y = drift * (Math.sin(t * 0.35) * 0.05) + focusSmooth * 0.08;
    rig.rotation.x = drift * (Math.sin(t * 0.27) * 0.025) - 0.04;
    rig.position.y = drift * Math.sin(t * 0.5) * 1.2;
    for (const k of ['phone', 'stax'] as const) {
      press[k] *= 0.88;
      const obj = k === 'phone' ? phone : stax;
      obj.position.z = (k === 'phone' ? PHONE_Z : STAX_Z) - press[k] * 1.6;
    }
    phoneScreen.draw(now);
    staxScreen.draw(now);
    renderer.render(scene, camera);
    if (running) raf = requestAnimationFrame(frame);
  };
  const play = () => { if (!running) { running = true; raf = requestAnimationFrame(frame); } };
  const pause = () => { running = false; cancelAnimationFrame(raf); };

  /* ---------------- the flow ---------------- */
  // Each run has its own stop signal, so a replay can never overlap an old run.
  let signal = { stop: false };
  const P = (i: number, dur?: number) => phoneScreen.show(phoneImgs[i], performance.now(), dur);
  const Sx = (img: HTMLImageElement, full = false) =>
    full ? staxScreen.full(img, performance.now()) : staxScreen.turn(img, performance.now());

  const tween = async (signal: { stop: boolean }, ms: number, fn: (p: number) => void) => {
    const t0 = performance.now();
    while (true) {
      if (signal.stop) throw new Error('stop');
      const p = Math.min(1, (performance.now() - t0) / ms);
      fn(p);
      if (p >= 1) return;
      await new Promise((r) => setTimeout(r, 40));
    }
  };

  async function sequence(signal: { stop: boolean }) {
    const w = (ms: number) => wait(ms, signal);
    caption('Choose a picture on the phone', 1);
    focus = -1;
    await w(1300);
    tapDevice('phone', 187, 726); await w(220); P(1);
    await w(1400);
    tapDevice('phone', 150, 578); await w(220); P(2);
    caption('Crop it and pick a contrast', 2);
    await w(1700);
    tapDevice('phone', 187, 726); await w(220); P(3);
    await w(1300);
    tapDevice('phone', 237, 628); await w(200); P(4, 200);
    await w(1300);
    tapDevice('phone', 187, 726); await w(220); P(5);
    await w(1600);
    tapDevice('phone', 187, 678); await w(220); P(6);
    caption('Approve it on Ledger Stax', 3);
    focus = 1;
    await w(250); Sx(S.load, true);
    await w(2000);
    tapDevice('stax', 259, 407); await w(200);
    Sx(S.loading);
    staxScreen.progress = 0;
    caption('The picture loads on both, in sync', 4);
    focus = 0;
    P(7);
    await tween(signal, 3200, (p) => {
      staxScreen.progress = p;
      staxScreen.dirty = true;
      if (p > 0.34 && phoneScreen.current === phoneImgs[7]) P(8);
      if (p > 0.8 && phoneScreen.current === phoneImgs[8]) P(9);
    });
    await w(400);
    staxScreen.progress = -1;
    Sx(S.keep, true);
    P(10);
    caption('Keep it on Stax', 5);
    focus = 1;
    await w(1900);
    tapDevice('stax', 296, 472); await w(200);
    Sx(S.set);
    await w(500);
    P(11, 420);
    caption('Done — a new lock screen, confirmed on the phone', 6);
    focus = 0;
    await w(2200);
    tapDevice('stax', 222, 470); await w(200);
    Sx(S.lock, true);
    await w(4200);
  }

  async function loop(signal: { stop: boolean }) {
    while (!signal.stop) {
      try {
        await sequence(signal);
        // Reset quietly for the next run.
        Sx(S.home, true);
        P(0, 600);
        caption('Choose a picture on the phone', 1);
        await wait(1600, signal);
      } catch {
        return;
      }
    }
  }

  // Reduced motion: show the finished state, no animation.
  if (reduce) {
    phoneScreen.show(phoneImgs[11], 0, 1);
    staxScreen.full(S.lock, -10000);
    caption('Done — a new lock screen, confirmed on the phone', 6);
    frame();
    return { replay: () => {}, setVisible: (v: boolean) => (v ? frame() : null) };
  }

  let started = false;
  return {
    replay: () => {
      signal.stop = true;
      signal = { stop: false };
      phoneScreen.show(phoneImgs[0], performance.now(), 300);
      staxScreen.full(S.home, performance.now());
      staxScreen.progress = -1;
      focus = 0;
      const run = signal;
      setTimeout(() => loop(run), 900);
    },
    setVisible: (v: boolean) => {
      if (v) {
        play();
        if (!started) { started = true; loop(signal); }
      } else pause();
    },
  };
}
