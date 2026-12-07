import { E, EaseKey, lerp } from './math';

export type Bac5Weapon = 'unarmed' | 'bow' | 'sword' | 'spear';
export type Bac5Action = 'auto' | 'idle' | 'run' | 'combo';

export interface Bac5Pose {
  x: number;
  air: number;
  sp: number;
  ch: number;
  nk: number;
  hd: number;
  aN: [number, number, number];
  aF: [number, number, number];
  lN: [number, number, number];
  lF: [number, number, number];
  w: number;
  face: number;
  draw?: number; // 0..1 bowstring draw amount for Bow Class
  trail?: number;
}

export interface ComboKeyframe {
  t: number;
  p: Partial<Bac5Pose>;
  ease: EaseKey;
  hit?: number;
  tr?: number;
  big?: number;
  shoot?: number;
}

export interface Bac5CharDef {
  id: Bac5Weapon;
  name: string;
  sub: string;
  weapon: Bac5Weapon;
  fx: [number, number, number];
  mat: Record<string, string>;
  robe: number;
  sleeve: number;
  hair: 'pony' | 'mortal_pony' | 'high_pony' | 'warrior_pony';
  build: number;
}

/** 4 Tiên Lộ Tier-5 Cultivators: Barehanded Mortal + 3 Signature Starter Classes (Cung · Kiếm · Thương)! */
export const TIENLO_CHARS: Bac5CharDef[] = [
  {
    id: 'sword',
    name: 'Lăng Vân · Kiếm Tu',
    sub: 'Thanh Phong Kiếm · nhanh, chuẩn xác, vệt kiếm ngọc',
    weapon: 'sword',
    fx: [94, 242, 212],
    mat: {
      skin: '#efc6a2',
      hair: '#242a3e',
      robe: '#dfe6ec',
      robe2: '#b9c6d4',
      trim: '#2fb894',
      pants: '#34566a',
      boot: '#2a2f3e',
      steel: '#c9dde8',
      gold: '#efbf48',
      grip: '#3a2a30',
      ribbon: '#56e8c6',
    },
    robe: 15,
    sleeve: 1,
    hair: 'pony',
    build: 1.0,
  },
  {
    id: 'unarmed',
    name: 'Lâm Mộc · Phàm Nhân Tay Không',
    sub: 'Áo vải mộc · Quyền cước 3 nhịp · Khởi nguyên nhập đạo',
    weapon: 'unarmed',
    fx: [248, 224, 150],
    mat: {
      skin: '#ecc29c',
      hair: '#1f2636',
      robe: '#536278',
      robe2: '#3d495c',
      trim: '#9c6844',
      pants: '#2c3648',
      boot: '#282320',
      steel: '#d4dce6',
      gold: '#d8b464',
      grip: '#5a3c28',
      ribbon: '#d63e38',
      band: '#d8ccb8',
    },
    robe: 13,
    sleeve: 1,
    hair: 'mortal_pony',
    build: 1.0,
  },
  {
    id: 'bow',
    name: 'Tô Thanh Vũ · Cung Tu',
    sub: 'Trường Cung 2 tay IK · Kéo dây thật · Xuyên Vân Tiễn',
    weapon: 'bow',
    fx: [72, 238, 168],
    mat: {
      skin: '#f0c8a4',
      hair: '#202b36',
      robe: '#3f7d6c',
      robe2: '#2b594d',
      trim: '#b8f0d8',
      pants: '#283d46',
      boot: '#242a32',
      steel: '#d4eef0',
      gold: '#e8c45a',
      grip: '#7a4e2c',
      ribbon: '#48e8a8',
    },
    robe: 14,
    sleeve: 1,
    hair: 'high_pony',
    build: 0.98,
  },
  {
    id: 'spear',
    name: 'Lục Viêm · Thương Tu',
    sub: 'Hỏa Long Thương 2 tay IK · Tua đỏ Verlet · Đâm phá giáp',
    weapon: 'spear',
    fx: [255, 148, 68],
    mat: {
      skin: '#e6b892',
      hair: '#2a1c22',
      robe: '#983d30',
      robe2: '#6e2a24',
      trim: '#e8b648',
      pants: '#322b36',
      boot: '#261e20',
      steel: '#d2dce6',
      gold: '#f0bc48',
      grip: '#563624',
      ribbon: '#ef4444',
    },
    robe: 14,
    sleeve: 1,
    hair: 'warrior_pony',
    build: 1.04,
  },
];

export const BASE: Bac5Pose = {
  x: 0,
  air: 0,
  sp: 6,
  ch: 4,
  nk: -4,
  hd: -2,
  aN: [160, -60, 0],
  aF: [195, -30, 0],
  lN: [-14, 18, 0],
  lF: [18, 22, 0],
  w: -40,
  face: 1,
  draw: 0,
};

function P(o: Partial<Bac5Pose>): Bac5Pose {
  const p = JSON.parse(JSON.stringify(BASE)) as Bac5Pose;
  for (const k of Object.keys(o) as (keyof Bac5Pose)[]) {
    const v = o[k];
    if (v !== undefined) {
      (p as unknown as Record<string, unknown>)[k] = Array.isArray(v) ? [...v] : v;
    }
  }
  return p;
}

export const READY: Record<Bac5Weapon, Bac5Pose> = {
  sword: P({ sp: 10, aN: [150, -70, 10], aF: [200, -50, 0], w: -35, lN: [-20, 22, 0], lF: [24, 26, 0] }),
  unarmed: P({ sp: 12, ch: 5, aN: [148, -96, 8], aF: [116, -86, 0], w: 0, lN: [-24, 26, 0], lF: [24, 28, 0] }),
  bow: P({ sp: 8, ch: 3, aN: [82, -8, 0], aF: [155, -85, 0], w: -4, draw: 0.3, lN: [-22, 20, 0], lF: [24, 24, 0] }),
  spear: P({ sp: 10, ch: 4, aN: [122, -52, 0], aF: [180, -40, 0], w: -14, lN: [-24, 24, 0], lF: [26, 26, 0] }),
};

function K(
  t: number,
  p: Partial<Bac5Pose>,
  ease: EaseKey = 'io',
  ex: Omit<ComboKeyframe, 't' | 'p' | 'ease'> = {},
): ComboKeyframe {
  return { t, p, ease, ...ex };
}

export const COMBO: Record<Bac5Weapon, ComboKeyframe[]> = {
  // Exact Tier-5 reference Sword 3-hit combo (Dash Thrust -> Sweeping Slash -> Aerial Rising Cleave!)
  sword: [
    K(0, {}),
    K(0.20, { sp: -4, ch: -4, aN: [220, -95, 0], w: -70, lN: [-10, 20, 0], lF: [26, 26, 0] }, 'io', { tr: 0 }),
    K(0.30, { x: 7, sp: 24, ch: 8, nk: -12, aN: [92, -4, 0], w: 0, lN: [-46, 14, 0], lF: [38, 20, 0] }, 'snap', { hit: 1, tr: 1 }),
    K(0.48, { x: 6, sp: 18, aN: [110, -20, 0], w: -10, lN: [-42, 18, 0], lF: [36, 22, 0] }, 'out', { tr: 0 }),
    K(0.66, { x: 5, sp: -8, ch: -6, aN: [12, -28, 0], w: -30, lN: [-30, 20, 0], lF: [30, 24, 0] }, 'io'),
    K(0.78, { x: 9, sp: 26, ch: 10, nk: -14, aN: [150, -14, 0], w: 40, lN: [-50, 20, 0], lF: [40, 26, 0] }, 'snap', { hit: 1, tr: 1 }),
    K(0.98, { x: 8, sp: 22, aN: [160, -20, 0], w: 35, lN: [-48, 24, 0], lF: [38, 28, 0] }, 'out', { tr: 0 }),
    K(1.14, { x: 6, sp: 24, ch: 6, aN: [176, -6, 0], w: 70, lN: [-34, 64, 0], lF: [30, 74, 0] }, 'io'),
    K(1.28, { x: 12, air: 13, sp: -12, ch: -8, nk: 6, aN: [18, -6, 0], w: -25, lN: [-30, 40, 0], lF: [10, 70, 0] }, 'snap', { hit: 1, tr: 1, big: 1 }),
    K(1.48, { x: 12, air: 6, sp: 4, aN: [60, -30, 0], w: -40, lN: [-40, 50, 0], lF: [20, 60, 0] }, 'out', { tr: 0 }),
    K(1.62, { x: 10, sp: 20, aN: [140, -60, 0], w: -30, lN: [-30, 50, 0], lF: [30, 56, 0] }, 'out'),
    K(2.05, {}),
  ],

  // Barehanded Mortal 3-hit Martial Arts with real advancing footwork connecting right onto Dummy!
  unarmed: [
    K(0, {}),
    K(0.16, { x: 12, sp: -4, ch: -6, aN: [215, -110, 0], aF: [115, -80, 0], lN: [-16, 26, 0], lF: [24, 28, 0] }, 'io', { tr: 0 }),
    K(0.26, { x: 34, sp: 24, ch: 10, nk: -12, aN: [62, -4, 0], aF: [195, -95, 0], lN: [-46, 18, 0], lF: [42, 22, 0] }, 'snap', { hit: 1, tr: 1 }),
    K(0.44, { x: 32, sp: 14, aN: [110, -52, 0], aF: [185, -85, 0], lN: [-38, 22, 0], lF: [34, 24, 0] }, 'out', { tr: 0 }),
    K(0.58, { x: 30, sp: 20, ch: -4, aN: [175, -95, 0], aF: [220, -105, 0], lN: [-30, 44, 0], lF: [34, 48, 0] }, 'io'),
    K(0.68, { x: 38, sp: -6, ch: 12, nk: -10, aN: [205, -80, 0], aF: [64, -6, -10], lN: [-50, 20, 0], lF: [44, 24, 0] }, 'snap', { hit: 1, tr: 1 }),
    K(0.86, { x: 35, sp: 10, aN: [160, -85, 0], aF: [105, -45, 0], lN: [-38, 26, 0], lF: [34, 30, 0] }, 'out', { tr: 0 }),
    K(1.04, { x: 26, sp: 26, ch: 8, aN: [185, -85, 0], aF: [130, -80, 0], lN: [-32, 70, 0], lF: [28, 76, 0] }, 'io'),
    K(1.18, { x: 40, air: 12, sp: -16, ch: -8, nk: 8, aN: [195, -75, 0], aF: [42, -55, 0], lN: [-92, 6, 16], lF: [22, 84, 0] }, 'snap', { hit: 1, tr: 1, big: 1 }),
    K(1.40, { x: 34, air: 5, sp: 4, aN: [155, -80, 0], aF: [110, -70, 0], lN: [-52, 42, 0], lF: [24, 62, 0] }, 'out', { tr: 0 }),
    K(1.58, { x: 20, sp: 18, aN: [150, -90, 0], aF: [120, -82, 0], lN: [-28, 46, 0], lF: [30, 50, 0] }, 'out'),
    K(2.00, { x: 0 }, 'io'),
  ],

  // Bow Class 3-shot Spirit Archery (Quick Shot -> Low Kneel Power Draw -> Backflip Aerial 3-Arrow Fan Volley!)
  bow: [
    K(0, { draw: 0.25 }),
    K(0.18, { x: -2, sp: 6, ch: 4, aN: [82, -4, 0], w: -2, draw: 0.98, lN: [-26, 22, 0], lF: [28, 24, 0] }, 'io', { tr: 0 }),
    K(0.24, { x: -2, sp: 6, ch: 4, aN: [82, -4, 0], w: -2, draw: 1.0, lN: [-26, 22, 0], lF: [28, 24, 0] }, 'lin', { tr: 0 }),
    K(0.30, { x: -5, sp: 0, ch: -2, aN: [78, -4, 0], w: -7, draw: 0.04, lN: [-24, 24, 0], lF: [30, 26, 0] }, 'snap', { shoot: 1, tr: 1 }),
    K(0.46, { x: -2, sp: 8, aN: [84, -8, 0], w: -2, draw: 0.25 }, 'out', { tr: 0 }),
    K(0.66, { x: 2, sp: 20, ch: 8, nk: -12, aN: [68, -4, 0], w: 0, draw: 0.98, lN: [-38, 48, 0], lF: [42, 54, 0] }, 'io'),
    K(0.73, { x: 2, sp: 20, ch: 8, nk: -12, aN: [68, -4, 0], w: 0, draw: 1.0, lN: [-38, 48, 0], lF: [42, 54, 0] }, 'lin'),
    K(0.79, { x: -3, sp: 12, ch: 2, aN: [64, -4, 0], w: -6, draw: 0.04, lN: [-34, 42, 0], lF: [38, 48, 0] }, 'snap', { shoot: 1, tr: 1 }),
    K(0.96, { x: -1, sp: 12, aN: [82, -10, 0], draw: 0.22 }, 'out', { tr: 0 }),
    K(1.10, { x: -4, sp: 18, aN: [88, -10, 0], w: 6, draw: 0.65, lN: [-34, 62, 0], lF: [32, 70, 0] }, 'io'),
    K(1.20, { x: -7, air: 13, sp: -6, ch: -4, nk: 4, aN: [96, -4, 0], w: 12, draw: 1.0, lN: [-38, 56, 0], lF: [18, 66, 0] }, 'out'),
    K(1.27, { x: -8, air: 13, sp: -7, ch: -4, nk: 4, aN: [95, -4, 0], w: 11, draw: 1.0, lN: [-38, 56, 0], lF: [18, 66, 0] }, 'lin'),
    K(1.33, { x: -11, air: 11, sp: -14, ch: -8, aN: [90, -4, 0], w: 4, draw: 0.02, lN: [-30, 44, 0], lF: [24, 58, 0] }, 'snap', { shoot: 1, big: 1, tr: 1 }),
    K(1.62, { x: -7, air: 2, sp: 16, aN: [84, -10, 0], draw: 0.18, lN: [-30, 46, 0], lF: [30, 50, 0] }, 'out', { tr: 0 }),
    K(2.05, { draw: 0.25 }),
  ],

  // Spear Class 3-hit Dragon Piercing Combo — RAZOR HORIZONTAL Chest Thrust 1 -> 360 Spin Sweep 2 -> Aerial Diving Dragon Thrust 3!
  spear: [
    K(0, {}),
    K(0.18, { x: 2, sp: -4, ch: -4, aN: [188, -88, 0], w: -18, lN: [-18, 24, 0], lF: [30, 26, 0] }, 'io', { tr: 0 }),
    K(0.28, { x: 16, sp: 22, ch: 8, nk: -12, aN: [72, -4, 0], w: -4, lN: [-48, 16, 0], lF: [42, 22, 0] }, 'snap', { hit: 1, tr: 1 }),
    K(0.46, { x: 14, sp: 16, aN: [86, -20, 0], w: -10, lN: [-44, 20, 0], lF: [38, 24, 0] }, 'out', { tr: 0 }),
    K(0.60, { x: 10, sp: 4, aN: [48, -36, 0], w: -165, lN: [-28, 24, 0], lF: [32, 28, 0] }, 'io', { tr: 1 }),
    K(0.78, { x: 10, sp: 10, aN: [66, -30, 0], w: -510 }, 'lin', { tr: 1 }),
    K(0.90, { x: 18, sp: 24, ch: 10, nk: -12, aN: [76, -8, 0], w: -726, lN: [-50, 22, 0], lF: [44, 28, 0] }, 'snap', { hit: 1, tr: 1 }),
    K(1.08, { x: 15, sp: 18, aN: [92, -20, 0], w: -734 }, 'out', { tr: 0 }),
    K(1.20, { x: 8, sp: 24, ch: 10, aN: [176, -68, 0], w: -746, lN: [-36, 70, 0], lF: [36, 78, 0] }, 'io'),
    K(1.34, { x: 19, air: 14, sp: 30, ch: 12, nk: -14, aN: [80, -4, 0], w: -712, lN: [-56, 36, 0], lF: [48, 66, 0] }, 'snap', { hit: 1, tr: 1, big: 1 }),
    K(1.60, { x: 15, air: 0, sp: 18, aN: [96, -28, 0], w: -732, lN: [-42, 34, 0], lF: [40, 38, 0] }, 'out', { tr: 0 }),
    K(2.10, { x: 0, w: -734 }, 'io'),
  ],
};

export function blendPose(a: Bac5Pose, b: Bac5Pose, k: number): Bac5Pose {
  const o: Record<string, unknown> = {};
  for (const key of Object.keys(a) as (keyof Bac5Pose)[]) {
    const va = a[key];
    const vb = b[key] !== undefined ? b[key] : va;
    if (Array.isArray(va) && Array.isArray(vb)) {
      o[key] = va.map((v, i) => lerp(v, vb[i], k));
    } else if (key === 'face') {
      o[key] = k < 0.5 ? va : vb;
    } else {
      o[key] = lerp(Number(va ?? 0), Number(vb ?? 0), k);
    }
  }
  return o as unknown as Bac5Pose;
}

export function fullPose(r: Bac5Pose, o: Partial<Bac5Pose>): Bac5Pose {
  const p = JSON.parse(JSON.stringify(r)) as Bac5Pose;
  for (const k of Object.keys(o) as (keyof Bac5Pose)[]) {
    const v = o[k];
    if (v !== undefined) {
      (p as unknown as Record<string, unknown>)[k] = Array.isArray(v) ? [...v] : v;
    }
  }
  return p;
}

export function comboPose(c: Bac5CharDef, tRaw: number): { p: Bac5Pose; t: number; T: number } {
  const ks = COMBO[c.weapon];
  const r = READY[c.weapon];
  const T = ks[ks.length - 1].t;
  const t = ((tRaw % T) + T) % T;
  let i = 0;
  while (i < ks.length - 2 && ks[i + 1].t <= t) i++;
  const a = ks[i];
  const b = ks[i + 1];
  const k = E[b.ease]((t - a.t) / Math.max(1e-5, b.t - a.t));
  const pa = fullPose(r, a.p);
  const pb = fullPose(r, b.p);
  if (c.weapon === 'spear' && b.t === T) pb.w = r.w - 720;
  const p = blendPose(pa, pb, k);
  p.trail = a.tr !== undefined ? a.tr : 0;
  if (b.tr === 1 && k > 0.05) p.trail = 1;
  return { p, t, T };
}

export function procPose(c: Bac5CharDef, act: 'idle' | 'run', t: number): Bac5Pose {
  const r = READY[c.weapon];
  if (act === 'idle') {
    const b = Math.sin(t * 2.2);
    const b2 = Math.sin(t * 2.2 - 0.6);
    return fullPose(r, {
      sp: r.sp + b * 1.5,
      ch: r.ch + b2 * 1.5,
      nk: r.nk - b * 1.2,
      hd: r.hd + Math.sin(t * 0.9) * 3,
      aN: [r.aN[0] + b2 * 3, r.aN[1] + b * 3, r.aN[2]],
      aF: [r.aF[0] - b2 * 3, r.aF[1], 0],
      w: r.w + b2 * 3,
      draw: c.weapon === 'bow' ? 0.28 + b * 0.06 : 0,
      air: -0.6 - b * 0.6,
    });
  }
  const f = t * 11.5;
  const s = Math.sin(f);
  const s2 = Math.sin(f + Math.PI);
  const leg = (q: number): [number, number, number] => [
    -Math.sin(q) * 42,
    22 + Math.max(0, Math.sin(q + 1.6)) * 78,
    Math.max(0, -Math.sin(q)) * 10,
  ];
  const o: Partial<Bac5Pose> = {
    sp: r.sp + 14,
    ch: r.ch - 2,
    nk: r.nk - 6,
    lN: leg(f),
    lF: leg(f + Math.PI),
    air: Math.abs(Math.cos(f)) * 2.2,
    aF: [180 - s2 * 48, -40 - Math.max(0, s) * 40, 0],
  };
  if (c.weapon === 'sword') Object.assign(o, { aN: [230 + s * 10, -30, 0], w: -20 });
  if (c.weapon === 'unarmed') Object.assign(o, { aN: [180 + s * 46, -65 - Math.max(0, -s) * 30, 0], aF: [180 - s * 46, -65 - Math.max(0, s) * 30, 0] });
  if (c.weapon === 'bow') Object.assign(o, { aN: [152 + s * 10, -52, 0], aF: [204 - s * 22, -62, 0], w: -28, draw: 0.08 });
  if (c.weapon === 'spear') Object.assign(o, { aN: [144 + s * 8, -64, 0], w: -24 });
  return fullPose(r, o);
}
