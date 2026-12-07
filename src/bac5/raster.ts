import { BAYER, clamp, GROUND, H, lerp, LX, LY, LZ, ramp, Vec2, W } from './math';

export class Px {
  img: ImageData;
  u: Uint32Array;
  ch: Uint32Array;

  constructor() {
    this.img = new ImageData(W, H);
    this.u = new Uint32Array(this.img.data.buffer);
    this.ch = new Uint32Array(W * H);
  }
}

export function shadeIdx(lum: number, x: number, y: number, far: number, edge: boolean): number {
  let st = Math.floor(lum * 6.99 + BAYER[(y & 3) * 4 + (x & 3)] * 0.55);
  if (far) st -= 1;
  if (edge) st = Math.min(st, 0);
  return clamp(st, 0, 6);
}

/** Exact per-pixel SDF capsule with pseudo-3D normal, directional lighting, Bayer 4x4 dithering & far shading. */
export function capsule(
  px: Px,
  ox: number,
  oy: number,
  fl: number,
  a: Vec2,
  b: Vec2,
  ra: number,
  rb: number,
  rp: number[],
  far: number,
  tex = '',
): void {
  const ax = a[0];
  const ay = a[1];
  const bx = b[0];
  const by = b[1];
  const R = Math.max(ra, rb) + 1;
  const x0 = Math.floor(Math.min(ax, bx) - R);
  const x1 = Math.ceil(Math.max(ax, bx) + R);
  const y0 = Math.floor(Math.min(ay, by) - R);
  const y1 = Math.ceil(Math.max(ay, by) + R);
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy || 1e-6;

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const qx = x + 0.5;
      const qy = y + 0.5;
      const t = clamp(((qx - ax) * dx + (qy - ay) * dy) / l2, 0, 1);
      const cx = ax + dx * t;
      const cy = ay + dy * t;
      const r = lerp(ra, rb, t);
      const vx = qx - cx;
      const vy = qy - cy;
      const d = Math.hypot(vx, vy);
      if (d > r) continue;
      const nx = vx / r;
      const ny = vy / r;
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      let lum = (nx * (fl ? -LX : LX) + ny * LY + nz * LZ) * 0.5 + 0.52;
      if (tex === 'band' && Math.floor(t * 7) % 2) lum -= 0.18;
      if (tex === 'steel') lum += nx * (fl ? -1 : 1) < -0.1 ? 0.25 : -0.05;
      const sx = fl ? Math.round(2 * ox - x - 1) : x;
      const X = sx;
      const Y = y + oy;
      if (X < 0 || X >= W || Y < 0 || Y >= H) continue;
      px.ch[Y * W + X] = rp[shadeIdx(lum, X, Y, far, false)];
    }
  }
}

/** Exact per-pixel cloth/blade polygon rasterizer with vertical shading & sinusoidal fold modulation. */
export function poly(
  px: Px,
  ox: number,
  oy: number,
  fl: number,
  pts: Vec2[],
  rp: number[],
  far: number,
  fold: number,
): void {
  let x0 = 1e9;
  let x1 = -1e9;
  let y0 = 1e9;
  let y1 = -1e9;
  for (const p of pts) {
    x0 = Math.min(x0, p[0]);
    x1 = Math.max(x1, p[0]);
    y0 = Math.min(y0, p[1]);
    y1 = Math.max(y1, p[1]);
  }
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
      const qx = x + 0.5;
      const qy = y + 0.5;
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if ((yi > qy) !== (yj > qy) && qx < ((xj - xi) * (qy - yi)) / (yj - yi) + xi) {
          inside = !inside;
        }
      }
      if (!inside) continue;
      const v = (qy - y0) / (y1 - y0 + 1e-6);
      const lum =
        0.66 -
        v * 0.22 +
        (fold ? Math.sin((qx * 1.0 + qy * 0.35) * fold) * 0.13 : 0) -
        ((qx - x0) / (x1 - x0 + 1e-6)) * 0.12;
      const sx = fl ? Math.round(2 * ox - x - 1) : x;
      const Y = y + oy;
      if (sx < 0 || sx >= W || Y < 0 || Y >= H) continue;
      px.ch[Y * W + sx] = rp[shadeIdx(lum, sx, Y, far, false)];
    }
  }
}

/** 1px dark silhouette outline around character buffer + Bayer ground contact shadow. */
export function compositeSilhouetteAndShadow(px: Px, rx: number, air: number): void {
  const u = px.u;
  const ch = px.ch;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (ch[i]) {
        u[i] = ch[i];
        continue;
      }
      if (
        (x > 0 && ch[i - 1]) ||
        (x < W - 1 && ch[i + 1]) ||
        (y > 0 && ch[i - W]) ||
        (y < H - 1 && ch[i + W])
      ) {
        u[i] = 0xff1c0e0c;
      }
    }
  }
  for (let x = -9; x <= 9; x++) {
    const X = Math.round(rx + x);
    if (X < 0 || X >= W) continue;
    if (((X + GROUND) & 1) === 0 && Math.abs(x) < 9 - air * 0.4) {
      const i = (GROUND + 1) * W + X;
      u[i] = ((u[i] & 0xff000000) | ((u[i] & 0xfefefe) >> 1)) >>> 0;
    }
  }
}

export function drawBg(px: Px, scroll: number): void {
  const u = px.u;
  for (let y = 0; y < H; y++) {
    const k = y / H;
    const r = (8 + k * 10) | 0;
    const g = (14 + k * 16) | 0;
    const b = (24 + k * 22) | 0;
    const c = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
    for (let x = 0; x < W; x++) u[y * W + x] = c;
  }
  for (let x = 0; x < W; x++) {
    const h = 60 + Math.sin((x + scroll * 0.15) * 0.05) * 8 + Math.sin((x + scroll * 0.15) * 0.13) * 3;
    for (let y = Math.floor(h); y < GROUND; y++) {
      const d = (y - h) / (GROUND - h);
      u[y * W + x] = (((255 << 24) | (((40 + d * 10) | 0) << 16) | (((28 + d * 8) | 0) << 8) | ((20 + d * 6) | 0))) >>> 0;
    }
  }
  for (let y = GROUND; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const sx = x + Math.floor(scroll);
      const tile = (Math.floor(sx / 16) + Math.floor((y - GROUND) / 5)) & 1;
      let r = 34;
      let g = 40;
      let b = 44;
      if (tile) {
        r = 30;
        g = 36;
        b = 40;
      }
      if (sx % 16 === 0 || (y - GROUND) % 5 === 0) {
        r = 20;
        g = 24;
        b = 30;
      }
      if (y === GROUND) {
        r = 70;
        g = 86;
        b = 96;
      }
      u[y * W + x] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
    }
  }
}

const DUMMY_WOOD = ramp('#8a5a32');
const DUMMY_STRAW = ramp('#d9b45a');
const DUMMY_CLOTH = ramp('#b0403a');
const DUMMY_FLASH = ramp('#ffffff');
const DUMMY_ROPE = ramp('#6a4a2a');

export function drawDummy(px: Px, a: number, flash: number): void {
  const base: Vec2 = [100, GROUND];
  const top: Vec2 = [base[0] + Math.sin(a) * 24, base[1] - Math.cos(a) * 24];
  const cloth = flash > 0 ? DUMMY_FLASH : DUMMY_CLOTH;
  const straw = flash > 0 ? DUMMY_FLASH : DUMMY_STRAW;
  capsule(px, 0, 0, 0, base, top, 1.6, 1.4, DUMMY_WOOD, 0);
  const mid: Vec2 = [lerp(base[0], top[0], 0.62), lerp(base[1], top[1], 0.62)];
  const sh: Vec2 = [lerp(base[0], top[0], 0.88), lerp(base[1], top[1], 0.88)];
  capsule(px, 0, 0, 0, [sh[0] - 7, sh[1]], [sh[0] + 7, sh[1]], 1.4, 1.4, DUMMY_WOOD, 0);
  capsule(px, 0, 0, 0, [mid[0], mid[1] + 5], sh, 5.5, 5, straw, 0);
  capsule(px, 0, 0, 0, [mid[0] - 5, mid[1] - 1], [mid[0] + 5, mid[1] - 1], 1, 1, DUMMY_ROPE, 0);
  capsule(px, 0, 0, 0, [top[0], top[1] - 3], [top[0], top[1] - 3], 4.2, 4.2, straw, 0);
  capsule(px, 0, 0, 0, [mid[0] - 4, mid[1] + 3], [mid[0] + 4, mid[1] + 3], 2.6, 2.6, cloth, 0);
}
