export const W = 128;
export const H = 90;
export const GROUND = 79;

export type ResMode = '128' | '192' | '256';
export const RES_CONFIG: Record<ResMode, { rw: number; rh: number; scale: number; label: string }> = {
  '128': { rw: 128, rh: 90, scale: 1.0, label: '128×90 (Gốc ~45px)' },
  '192': { rw: 192, rh: 135, scale: 1.5, label: '192×135 (HD ~70px)' },
  '256': { rw: 256, rh: 180, scale: 2.0, label: '256×180 (Ultra ~92px)' },
};

export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.5);
export const LX = -0.55;
export const LY = -0.66;
export const LZ = 0.51;
export const D2R = Math.PI / 180;

export type Vec2 = [number, number];
export type EaseKey = 'lin' | 'out' | 'in' | 'io' | 'snap' | 'back';

export function dir(deg: number): Vec2 {
  return [Math.cos(deg * D2R), Math.sin(deg * D2R)];
}

export function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

export function clamp(x: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, x));
}

export const E: Record<EaseKey, (k: number) => number> = {
  lin: (k) => k,
  out: (k) => 1 - Math.pow(1 - k, 3),
  in: (k) => k * k * k,
  io: (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2),
  snap: (k) => 1 - Math.pow(1 - k, 5),
  back: (k) => {
    const c = 1.6;
    return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
  },
};

export function hex(h: string): [number, number, number] {
  const s = h.replace('#', '');
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

/** 7-step hue-shifted pixel ramp: shadows shift indigo-violet [22,16,44], highlights shift warm cream [255,246,214]. */
export function ramp(base: string): number[] {
  const b = hex(base);
  const dk = [22, 16, 44];
  const lt = [255, 246, 214];
  const out: number[] = [];
  for (let i = 0; i < 7; i++) {
    const k = i / 6;
    let c: number[];
    if (k < 0.55) {
      const q = k / 0.55;
      c = b.map((v, j) => lerp(dk[j] * 0.9 + v * 0.18, v, Math.pow(q, 0.85)));
    } else {
      const q = (k - 0.55) / 0.45;
      c = b.map((v, j) => lerp(v, lt[j], q * 0.55));
    }
    out.push(((255 << 24) | ((c[2] | 0) << 16) | ((c[1] | 0) << 8) | (c[0] | 0)) >>> 0);
  }
  return out;
}

/** Exact 2-Bone IK solver for off-hand gripping 2-handed weapons (Bow string/riser, Spear rear shaft). */
export function ik(S: Vec2, T: Vec2, L1: number, L2: number, sg: 1 | -1): [Vec2, Vec2] {
  const dx = T[0] - S[0];
  const dy = T[1] - S[1];
  const d = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 0.01, L1 + L2 - 0.01);
  const a = Math.atan2(dy, dx);
  const c = Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const e: Vec2 = [S[0] + Math.cos(a + sg * c) * L1, S[1] + Math.sin(a + sg * c) * L1];
  const w: Vec2 = [S[0] + Math.cos(a) * d, S[1] + Math.sin(a) * d];
  return [e, w];
}

/** Verlet physics chain for ponytail, 3 hair locks, ribbon, sash, jade pendant, 3x7 robe cloth, 2x5 sleeves & spear tassel. */
export class Chain {
  p: Vec2[] = [];
  o: Vec2[] = [];
  len: number;
  g: number;
  init = false;

  constructor(n: number, len: number, grav: number) {
    for (let i = 0; i < n; i++) {
      this.p.push([0, i * len]);
      this.o.push([0, i * len]);
    }
    this.len = len;
    this.g = grav;
  }

  step(anchor: Vec2, dt: number, wind: number): void {
    if (!this.init) {
      for (let i = 0; i < this.p.length; i++) {
        this.p[i] = [anchor[0] - i * this.len, anchor[1] + i * 0.3];
        this.o[i] = [this.p[i][0], this.p[i][1]];
      }
      this.init = true;
    }
    this.p[0] = [anchor[0], anchor[1]];
    this.o[0] = [anchor[0], anchor[1]];
    for (let i = 1; i < this.p.length; i++) {
      const p = this.p[i];
      const o = this.o[i];
      const vx = (p[0] - o[0]) * 0.9;
      const vy = (p[1] - o[1]) * 0.9;
      o[0] = p[0];
      o[1] = p[1];
      p[0] += vx + wind * 8 * dt * dt * (0.4 + i / this.p.length);
      p[1] += vy + this.g * dt * dt;
    }
    for (let it = 0; it < 4; it++) {
      for (let i = 1; i < this.p.length; i++) {
        const a = this.p[i - 1];
        const b = this.p[i];
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const d = Math.hypot(dx, dy) || 1e-6;
        const k = (d - this.len) / d;
        b[0] -= dx * k;
        b[1] -= dy * k;
      }
    }
  }
}
