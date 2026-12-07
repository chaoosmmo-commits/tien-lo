import { BAYER, clamp, GROUND, H, lerp, LX, LY, LZ, ramp, RES_CONFIG, ResMode, Vec2, W } from './math';

/** Multi-resolution SDF pixel raster buffer: supports 128x90 (1.0x), 192x135 (1.5x ~70px hero), and 256x180 (2.0x ~92px hero). */
export class Px {
  rw = W;
  rh = H;
  scale = 1.0;
  img!: ImageData;
  u!: Uint32Array;
  ch!: Uint32Array;

  constructor(mode: ResMode = '192') {
    this.resize(mode);
  }

  resize(mode: ResMode): void {
    const cfg = RES_CONFIG[mode];
    this.rw = cfg.rw;
    this.rh = cfg.rh;
    this.scale = cfg.scale;
    this.img = new ImageData(this.rw, this.rh);
    this.u = new Uint32Array(this.img.data.buffer);
    this.ch = new Uint32Array(this.rw * this.rh);
  }
}

export function shadeIdx(lum: number, x: number, y: number, far: number, edge: boolean): number {
  let st = Math.floor(lum * 6.99 + BAYER[(y & 3) * 4 + (x & 3)] * 0.55);
  if (far) st -= 1;
  if (edge) st = Math.min(st, 0);
  return clamp(st, 0, 6);
}

/** Per-pixel SDF capsule with pseudo-3D normal, directional lighting, Bayer 4x4 dithering & resolution scaling. */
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
  const sc = px.scale;
  const rw = px.rw;
  const rh = px.rh;
  const ax = a[0] * sc;
  const ay = a[1] * sc;
  const bx = b[0] * sc;
  const by = b[1] * sc;
  const sra = Math.max(0.55, ra * sc);
  const srb = Math.max(0.55, rb * sc);
  const R = Math.max(sra, srb) + 1;
  const x0 = Math.floor(Math.min(ax, bx) - R);
  const x1 = Math.ceil(Math.max(ax, bx) + R);
  const y0 = Math.floor(Math.min(ay, by) - R);
  const y1 = Math.ceil(Math.max(ay, by) + R);
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy || 1e-6;
  const sox = ox * sc;
  const soy = Math.round(oy * sc);

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const qx = x + 0.5;
      const qy = y + 0.5;
      const t = clamp(((qx - ax) * dx + (qy - ay) * dy) / l2, 0, 1);
      const cx = ax + dx * t;
      const cy = ay + dy * t;
      const r = lerp(sra, srb, t);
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
      if (tex === 'armor') lum += Math.sin(t * 14) * 0.08 + (nz > 0.85 ? 0.16 : 0);
      const sx = fl ? Math.round(2 * sox - x - 1) : x;
      const X = sx;
      const Y = y + soy;
      if (X < 0 || X >= rw || Y < 0 || Y >= rh) continue;
      px.ch[Y * rw + X] = rp[shadeIdx(lum, X, Y, far, false)];
    }
  }
}

/** Per-pixel cloth/blade polygon rasterizer with vertical shading & sinusoidal fold modulation. */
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
  const sc = px.scale;
  const rw = px.rw;
  const rh = px.rh;
  const spts: Vec2[] = pts.map((p) => [p[0] * sc, p[1] * sc]);
  let x0 = 1e9;
  let x1 = -1e9;
  let y0 = 1e9;
  let y1 = -1e9;
  for (const p of spts) {
    x0 = Math.min(x0, p[0]);
    x1 = Math.max(x1, p[0]);
    y0 = Math.min(y0, p[1]);
    y1 = Math.max(y1, p[1]);
  }
  const sox = ox * sc;
  const soy = Math.round(oy * sc);

  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
    for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
      const qx = x + 0.5;
      const qy = y + 0.5;
      let inside = false;
      for (let i = 0, j = spts.length - 1; i < spts.length; j = i++) {
        const [xi, yi] = spts[i];
        const [xj, yj] = spts[j];
        if ((yi > qy) !== (yj > qy) && qx < ((xj - xi) * (qy - yi)) / (yj - yi) + xi) {
          inside = !inside;
        }
      }
      if (!inside) continue;
      const v = (qy - y0) / (y1 - y0 + 1e-6);
      const lx = qx / sc;
      const ly = qy / sc;
      const lum =
        0.66 -
        v * 0.22 +
        (fold ? Math.sin((lx * 1.0 + ly * 0.35) * fold) * 0.13 : 0) -
        ((qx - x0) / (x1 - x0 + 1e-6)) * 0.12;
      const sx = fl ? Math.round(2 * sox - x - 1) : x;
      const Y = y + soy;
      if (sx < 0 || sx >= rw || Y < 0 || Y >= rh) continue;
      px.ch[Y * rw + sx] = rp[shadeIdx(lum, sx, Y, far, false)];
    }
  }
}

/** Direct single pixel write in logical space (for crisp eyes, glints & brows at any resolution!). */
export function setPixelScaled(px: Px, x: number, y: number, col: number): void {
  if (x >= 0 && x < px.rw && y >= 0 && y < px.rh) {
    px.ch[y * px.rw + x] = col;
  }
}

/** 1px crisp dark silhouette outline around character buffer + Bayer ground contact shadow. */
export function compositeSilhouetteAndShadow(px: Px, rx: number, air: number): void {
  const u = px.u;
  const ch = px.ch;
  const rw = px.rw;
  const rh = px.rh;
  for (let y = 0; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const i = y * rw + x;
      if (ch[i]) {
        u[i] = ch[i];
        continue;
      }
      if (
        (x > 0 && ch[i - 1]) ||
        (x < rw - 1 && ch[i + 1]) ||
        (y > 0 && ch[i - rw]) ||
        (y < rh - 1 && ch[i + rw])
      ) {
        u[i] = 0xff1c0e0c;
      }
    }
  }
  const sc = px.scale;
  const gy = Math.round(GROUND * sc);
  const rad = Math.round((9 - air * 0.4) * sc);
  const cx = Math.round(rx * sc);
  for (let dy = 1; dy <= Math.max(1, Math.round(sc)); dy++) {
    const sy = gy + dy;
    if (sy >= rh) continue;
    for (let dx = -rad; dx <= rad; dx++) {
      const X = cx + dx;
      if (X < 0 || X >= rw) continue;
      if (((X + sy) & 1) === 0 && Math.abs(dx) < rad - (dy - 1) * 2) {
        const i = sy * rw + X;
        u[i] = ((u[i] & 0xff000000) | ((u[i] & 0xfefefe) >> 1)) >>> 0;
      }
    }
  }
}

export function drawBg(px: Px, scroll: number): void {
  const u = px.u;
  const rw = px.rw;
  const rh = px.rh;
  const sc = px.scale;
  const gy = Math.round(GROUND * sc);

  for (let y = 0; y < rh; y++) {
    const k = y / rh;
    const r = (8 + k * 10) | 0;
    const g = (14 + k * 16) | 0;
    const b = (24 + k * 22) | 0;
    const c = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
    for (let x = 0; x < rw; x++) u[y * rw + x] = c;
  }
  for (let x = 0; x < rw; x++) {
    const lx = x / sc;
    const h = (60 + Math.sin((lx + scroll * 0.15) * 0.05) * 8 + Math.sin((lx + scroll * 0.15) * 0.13) * 3) * sc;
    for (let y = Math.floor(h); y < gy; y++) {
      const d = (y - h) / Math.max(1, gy - h);
      u[y * rw + x] =
        ((255 << 24) | (((40 + d * 10) | 0) << 16) | (((28 + d * 8) | 0) << 8) | ((20 + d * 6) | 0)) >>> 0;
    }
  }
  const tileW = Math.round(16 * sc);
  const tileH = Math.round(5 * sc);
  const sScroll = Math.floor(scroll * sc);
  for (let y = gy; y < rh; y++) {
    for (let x = 0; x < rw; x++) {
      const sx = x + sScroll;
      const tile = (Math.floor(sx / tileW) + Math.floor((y - gy) / tileH)) & 1;
      let r = 34;
      let g = 40;
      let b = 44;
      if (tile) {
        r = 30;
        g = 36;
        b = 40;
      }
      if (sx % tileW === 0 || (y - gy) % tileH === 0) {
        r = 20;
        g = 24;
        b = 30;
      }
      if (y === gy) {
        r = 76;
        g = 94;
        b = 106;
      } else if (sc >= 1.5 && y === gy + 1) {
        r = 46;
        g = 56;
        b = 64;
      }
      u[y * rw + x] = ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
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
