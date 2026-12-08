// 100% pixelfx Chibi 3D-to-2D Z-Buffer Mortal Cultivator (Phàm Nhân Khởi Nguyên)
// Official locked character architecture for Tiên Lộ:
//   - Big expressive Chibi head + uncovered crisp eyes + sinusoidal hair ribbons
//   - Inverted-trapezoid broad-shoulder mortal linen tunic (NO arms/sleeves sticking out)
//   - Pure round circle peach-skin chibi hands (NO armor/bracer/forearm)
//   - Tiny chibi foot dots
//   - Front-Facing Idle (0° Front) <-> 3/4 Side-Profile Run & Combat (0° Side) + 360° Yaw

import { hex, rgb } from "../pixelfx/core/color.js";

export type MortalOutfitId = "vai_gai" | "vai_cham" | "son_cuoc";
export type MortalWeaponId = "unarmed" | "wood_sword" | "bamboo_bow" | "wood_spear";
export type MortalHatId = "none" | "headband" | "bamboo_hat";

export interface MortalPose {
  x?: number;
  y?: number;
  lean?: number;
  crouch?: number;
  yaw?: number;
  turn?: number;
  twist?: number;
  hx?: number;
  hy?: number;
  fx?: number;
  fy?: number;
  fz?: number;
  bx?: number;
  by?: number;
  bz?: number;
  ffx?: number;
  ffy?: number;
  fzz?: number;
  fbx?: number;
  fby?: number;
  bzz?: number;
  weapon?: MortalWeaponId;
  hat?: MortalHatId;
  sa?: number;
  wl?: number;
  wz?: number;
  two?: boolean;
  pull?: boolean;
  nocked?: boolean;
  face?: 1 | -1;
  sinT?: number;
  sinAmp?: number;
  qiGlow?: number;
  front?: boolean;
}

export interface MortalPixels {
  n: number;
  xs: Int16Array;
  ys: Int16Array;
  color: Uint32Array;
  glow: Uint32Array;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  z: number;
  weaponTip: [number, number];
}

export interface MortalOutfit {
  id: MortalOutfitId;
  name: string;
  ink: number;
  seam: number;
  tunic: [number, number, number, number];
  sash: [number, number, number, number];
  collar: [number, number, number, number];
  skin: [number, number, number, number];
  hair: [number, number, number, number];
  hat: [number, number, number, number];
  shoe: [number, number, number, number];
  eye: number;
  eyeHi: number;
  blush: number;
  fxPalette: string[];
}

const u32 = (h: string) => hex(h) >>> 0;

export const MORTAL_OUTFITS: Record<MortalOutfitId, MortalOutfit> = {
  vai_gai: {
    id: "vai_gai",
    name: "Áo Vải Gai Thôn Quê",
    ink: u32("#1c1512"),
    seam: u32("#45352c"),
    tunic: [u32("#ebe0cc"), u32("#d1be9f"), u32("#a89172"), u32("#78634a")],
    sash: [u32("#7ca3c7"), u32("#4e7396"), u32("#334e69"), u32("#203245")],
    collar: [u32("#f7f1e6"), u32("#dbd0bc"), u32("#b0a28b"), u32("#80735f")],
    skin: [u32("#ffebd6"), u32("#f5c8a4"), u32("#d19873"), u32("#9e694b")],
    hair: [u32("#54433d"), u32("#362925"), u32("#211816"), u32("#140e0d")],
    hat: [u32("#f0d799"), u32("#cfb069"), u32("#9e8042"), u32("#6e5528")],
    shoe: [u32("#6e5749"), u32("#4d3b31"), u32("#33261f"), u32("#1f1612")],
    eye: u32("#241816"),
    eyeHi: u32("#ffffff"),
    blush: u32("#f29d8d"),
    fxPalette: ["#594a36", "#a89268", "#e8d8ad", "#fff7db", "#ffffff"],
  },
  vai_cham: {
    id: "vai_cham",
    name: "Áo Vải Chàm Thanh Khê",
    ink: u32("#121721"),
    seam: u32("#2b384d"),
    tunic: [u32("#9bb8d4"), u32("#6e8fb0"), u32("#4a6887"), u32("#30465e")],
    sash: [u32("#e8d4ad"), u32("#c4a878"), u32("#8f754c"), u32("#5e4b2e")],
    collar: [u32("#edf4fa"), u32("#c9d9e8"), u32("#95adc4"), u32("#637b91")],
    skin: [u32("#ffebd6"), u32("#f5c8a4"), u32("#d19873"), u32("#9e694b")],
    hair: [u32("#464d5e"), u32("#2b303d"), u32("#1a1e26"), u32("#101218")],
    hat: [u32("#f0d799"), u32("#cfb069"), u32("#9e8042"), u32("#6e5528")],
    shoe: [u32("#545c6b"), u32("#383e4a"), u32("#232730"), u32("#15181f")],
    eye: u32("#1b1d26"),
    eyeHi: u32("#ffffff"),
    blush: u32("#f29d8d"),
    fxPalette: ["#2e4f63", "#5b94b0", "#9ed8ed", "#def8ff", "#ffffff"],
  },
  son_cuoc: {
    id: "son_cuoc",
    name: "Áo Nâu Sơn Cước",
    ink: u32("#1a1310"),
    seam: u32("#3d2c24"),
    tunic: [u32("#c79b79"), u32("#9e7252"), u32("#755038"), u32("#4d3221")],
    sash: [u32("#7da684"), u32("#4e7857"), u32("#32523a"), u32("#1e3324")],
    collar: [u32("#e8d9c5"), u32("#c7b399"), u32("#99846b"), u32("#6b5946")],
    skin: [u32("#ffe6cc"), u32("#f0be97"), u32("#c98f69"), u32("#966143")],
    hair: [u32("#4d3930"), u32("#30221c"), u32("#1c1310"), u32("#120b09")],
    hat: [u32("#edd391"), u32("#c7a65c"), u32("#947638"), u32("#634c20")],
    shoe: [u32("#59473d"), u32("#3d3029"), u32("#261e19"), u32("#17110e")],
    eye: u32("#211612"),
    eyeHi: u32("#ffffff"),
    blush: u32("#eb9484"),
    fxPalette: ["#33543b", "#649e72", "#a8e6b4", "#e3ffea", "#ffffff"],
  },
};

type V3 = [number, number, number];
type M3 = [number, number, number, number, number, number, number, number, number];

const DEG = Math.PI / 180;
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const len = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => mul(a, 1 / (len(a) || 1e-6));
const rotY = (t: number): M3 => {
  const c = Math.cos(t), s = Math.sin(t);
  return [c, 0, s, 0, 1, 0, -s, 0, c];
};
const rotZ = (t: number): M3 => {
  const c = Math.cos(t), s = Math.sin(t);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
};
const mm = (A: M3, B: M3): M3 => {
  const o: number[] = new Array(9);
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++)
      o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c];
  return o as M3;
};
const mv = (M: M3, v: V3): V3 => [
  M[0] * v[0] + M[1] * v[1] + M[2] * v[2],
  M[3] * v[0] + M[4] * v[1] + M[5] * v[2],
  M[6] * v[0] + M[7] * v[1] + M[8] * v[2],
];

export const MORTAL_FRONT_BASE: MortalPose = {
  lean: 0,
  crouch: 0,
  yaw: 56 * DEG,
  fx: -7.5,
  fy: -12.0,
  fz: 5.5,
  bx: 7.5,
  by: -12.0,
  bz: -4.5,
  ffx: -2.2,
  ffy: -2.2,
  fzz: 2.8,
  fbx: 2.2,
  fby: -2.2,
  bzz: -2.8,
  weapon: "unarmed",
  hat: "none",
  sa: -1.15,
  wl: 0.96,
  front: true,
};

function solveChibi(pose: MortalPose) {
  const q = { ...MORTAL_FRONT_BASE, ...pose };
  const lean = q.lean ?? 0;
  const wId: MortalWeaponId = q.weapon ?? "unarmed";
  const sa = q.sa ?? -1.15;
  const wl = q.wl ?? 1;
  const axisZ = Math.sqrt(Math.max(0, 1 - wl * wl)) * (q.wz ?? 1);
  const axis: V3 = [Math.cos(sa) * wl, -Math.sin(sa) * wl, axisZ];
  const side: V3 = [-Math.sin(sa), -Math.cos(sa), 0];

  const turn = q.turn ?? 36 * DEG;
  const tilt = Math.atan2(lean, 14);
  const Rc = mm(rotZ(-tilt), rotY(-turn));
  const nod = tilt * 0.3 + (q.hy ?? 0) * 6 * DEG;
  const roll = (q.hx ?? 0) * 6 * DEG;
  const Rh = mm(rotZ(-nod - roll), rotY(-turn * 0.92));

  const pelvis: V3 = [lean * 0.18, 9.2 - (q.crouch ?? 0) * 0.6, 0];
  const chest: V3 = add(pelvis, mv(Rc, [0, 5.2, 0]));
  const head: V3 = add(chest, mv(Rh, [0.2, 9.8, 0]));

  // Pure round chibi hands & tiny chibi feet directly driven by screen-space pose coords
  const nearHand: V3 = [q.fx ?? -7.5, -(q.fy ?? -12.0), q.fz ?? 5.2];
  const farHand: V3 = q.two && wId !== "unarmed"
    ? [nearHand[0] - axis[0] * 4.5, nearHand[1] - axis[1] * 4.5, nearHand[2] - axis[2] * 4.5]
    : [q.bx ?? 7.5, -(q.by ?? -12.0), q.bz ?? -4.8];
  const footN: V3 = [q.ffx ?? -2.2, -(q.ffy ?? -2.2), q.fzz ?? 2.8];
  const footF: V3 = [q.fbx ?? 2.2, -(q.fby ?? -2.2), q.bzz ?? -2.8];

  return { q, wId, Rc, Rh, pelvis, chest, head, nearHand, farHand, footN, footF, axis, side };
}

// ---- Single 3D Depth Buffer (100% pixelfx standard)
const BW = 240, BH = 200, OX = 120, OY = 155;
const Zb = new Float32Array(BW * BH);
const Tone = new Float32Array(BW * BH);
const Part = new Int8Array(BW * BH);
const Mat = new Int8Array(BW * BH);
const Col = new Uint32Array(BW * BH);
const GlowBuf = new Uint32Array(BW * BH);
const touched: number[] = [];
const LIGHT = unit([-0.45, 0.76, 0.56]);

const MAT = { tunic: 0, sash: 1, collar: 2, skin: 3, hair: 4, hat: 5, shoe: 6, direct: 7 };
const PART = {
  pelvis: 1, waist: 2, chest: 3, head: 4, face: 5, hair: 6, hat: 7,
  handN: 8, handF: 9, footN: 10, footF: 11, weapon: 12,
};

let clipBody = false;
let clipWeapon = false;

function plot(i: number, z: number, tone: number, part: number, mat: number, color: number, glow = 0) {
  if (i < 0 || i >= BW * BH) return;
  if (Part[i] === 0) touched.push(i);
  else if (z <= Zb[i]) return;
  Zb[i] = z; Tone[i] = tone; Part[i] = part; Mat[i] = mat; Col[i] = color; GlowBuf[i] = glow;
}

function sphere(c: V3, r: number, part: number, mat: number, color = 0, glow = 0) {
  const x0 = Math.floor(c[0] - r), x1 = Math.ceil(c[0] + r);
  const y0 = Math.floor(c[1] - r), y1 = Math.ceil(c[1] + r);
  for (let wy = y0; wy <= y1; wy++) {
    if (clipBody && wy < 0.5) continue;
    for (let wx = x0; wx <= x1; wx++) {
      const dx = wx - c[0], dy = wy - c[1], d2 = dx * dx + dy * dy;
      if (d2 > r * r) continue;
      const dz = Math.sqrt(r * r - d2);
      plot((OY - wy) * BW + (OX + wx), c[2] + dz, dot([dx / r, dy / r, dz / r], LIGHT), part, mat, color, glow);
    }
  }
}

function sweep(a: V3, b: V3, ra: number, rb: number, part: number, mat: number, color = 0, glow = 0) {
  const n = Math.max(2, Math.ceil(len(sub(b, a)) / 0.42));
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    sphere(add(a, mul(sub(b, a), u)), ra + (rb - ra) * u, part, mat, color, glow);
  }
}

function ellipsoid(c: V3, R: M3, r: V3, part: number, mat: number) {
  const big = Math.max(r[0], r[1], r[2]);
  const x0 = Math.floor(c[0] - big), x1 = Math.ceil(c[0] + big);
  const y0 = Math.floor(c[1] - big), y1 = Math.ceil(c[1] + big);
  const D = [1 / (r[0] * r[0]), 1 / (r[1] * r[1]), 1 / (r[2] * r[2])];
  const A = new Array<number>(9);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      A[i * 3 + j] = R[i * 3] * D[0] * R[j * 3] + R[i * 3 + 1] * D[1] * R[j * 3 + 1] + R[i * 3 + 2] * D[2] * R[j * 3 + 2];
  for (let wy = y0; wy <= y1; wy++) {
    if (clipBody && wy < 0.5) continue;
    for (let wx = x0; wx <= x1; wx++) {
      const dx = wx - c[0], dy = wy - c[1];
      const qa = A[8], qb = 2 * (A[2] * dx + A[5] * dy);
      const qc = A[0] * dx * dx + 2 * A[1] * dx * dy + A[4] * dy * dy - 1;
      const disc = qb * qb - 4 * qa * qc;
      if (disc < 0) continue;
      const dz = (-qb + Math.sqrt(disc)) / (2 * qa);
      const n = unit([
        A[0] * dx + A[1] * dy + A[2] * dz,
        A[3] * dx + A[4] * dy + A[5] * dz,
        A[6] * dx + A[7] * dy + A[8] * dz,
      ]);
      plot((OY - wy) * BW + (OX + wx), c[2] + dz, dot(n, LIGHT), part, mat, 0);
    }
  }
}

function drawMortalChibiBody(S: ReturnType<typeof solveChibi>, outfit: MortalOutfit) {
  const { Rc, Rh, pelvis, chest, head, nearHand, farHand, footN, footF, q } = S;
  const t = q.sinT ?? 0;
  const amp = q.sinAmp ?? 1;

  // 1. Inverted-Trapezoid Broad-Shoulder Mortal Tunic Torso (wide shoulders tapering to slim hem, ZERO arms/sleeves!)
  ellipsoid(add(chest, mv(Rc, [0, 1.5, 0])), Rc, [3.6, 3.5, 6.2], PART.chest, MAT.tunic);
  ellipsoid(add(pelvis, mv(Rc, [0, 2.2, 0])), Rc, [3.1, 3.2, 4.6], PART.waist, MAT.tunic);
  // Cloth waist sash belt
  ellipsoid(add(pelvis, mv(Rc, [0.1, 0.4, 0])), Rc, [3.3, 1.35, 4.5], PART.pelvis, MAT.sash);
  // Humble crossed V-neck collar lapel
  sweep(add(chest, mv(Rc, [2.7, 3.2, 2.4])), add(chest, mv(Rc, [2.8, -0.6, -1.0])), 1.15, 0.9, PART.chest, MAT.collar);
  sweep(add(chest, mv(Rc, [2.7, 3.2, -2.4])), add(chest, mv(Rc, [2.8, -0.6, 1.0])), 1.15, 0.9, PART.chest, MAT.collar);

  // Sinusoidal fluttering sash tail at hip
  const sash0 = add(pelvis, mv(Rc, [-1.5, 0.2, 3.6]));
  const sash1 = add(sash0, mv(Rc, [-1.2 + Math.sin(t * 3.4) * 1.3 * amp, -3.4, 0.6 + Math.cos(t * 2.6) * 0.8 * amp]));
  const sash2 = add(sash1, mv(Rc, [-1.5 + Math.sin(t * 3.4 - 1.0) * 1.8 * amp, -3.0, 0.4]));
  sweep(sash0, sash1, 1.1, 0.85, PART.pelvis, MAT.sash);
  sweep(sash1, sash2, 0.85, 0.45, PART.pelvis, MAT.sash);

  // 2. BIG ICONIC CHIBI HEAD + Uncovered Cute-Determined Eyes + Topknot + Sinusoidal Hair Ribbon
  ellipsoid(head, Rh, [5.1, 4.9, 5.2], PART.head, MAT.skin);
  ellipsoid(add(head, mv(Rh, [1.2, -0.5, 0])), Rh, [4.3, 4.2, 4.4], PART.face, MAT.skin);
  // High neat hair cap (leaves forehead & eyes 100% uncovered!)
  ellipsoid(add(head, mv(Rh, [-0.95, 2.15, 0])), Rh, [5.55, 4.35, 5.65], PART.hair, MAT.hair);
  // Side hair locks framing cheeks (behind eye plane)
  sweep(add(head, mv(Rh, [-0.3, 2.0, 4.7])), add(head, mv(Rh, [-0.8, -2.6, 4.9])), 1.4, 0.85, PART.hair, MAT.hair);
  sweep(add(head, mv(Rh, [-0.3, 2.0, -4.7])), add(head, mv(Rh, [-0.8, -2.6, -4.9])), 1.4, 0.85, PART.hair, MAT.hair);

  // Humble topknot bun + wooden hairpin + 2 gentle sinusoidal hair-tie ribbons
  const bun = add(head, mv(Rh, [-1.1, 6.2, 0]));
  sphere(bun, 2.35, PART.hair, MAT.hair);
  // Wooden hairpin
  sweep(add(bun, mv(Rh, [0, 0.2, -3.6])), add(bun, mv(Rh, [0, 0.2, 3.6])), 0.6, 0.6, PART.hat, MAT.hat);
  // Sinusoidal hair ribbon tails flowing behind topknot
  for (const [rz, ph] of [[-1.6, 0], [1.6, 1.1]] as [number, number][]) {
    let rp = add(bun, mv(Rh, [-1.8, -0.4, rz]));
    for (let s = 1; s <= 3; s++) {
      const wx = Math.sin(t * 3.6 - s * 0.9 + ph) * 1.9 * amp;
      const wz = Math.cos(t * 2.8 - s * 0.8 + ph) * 1.1 * amp;
      const rn = add(rp, mv(Rc, [-1.9 + wx * 0.5, -2.8, wz * 0.5]));
      sweep(rp, rn, 1.0 - s * 0.16, 0.8 - s * 0.16, PART.hat, MAT.sash);
      rp = rn;
    }
  }

  // Optional Headband or Woven Bamboo Hat (Nón Lá Trúc)
  if (q.hat === "headband") {
    ellipsoid(add(head, mv(Rh, [-0.1, 2.5, 0])), Rh, [5.35, 1.15, 5.45], PART.hat, MAT.sash);
  } else if (q.hat === "bamboo_hat") {
    // Classic Xianxia wide conical woven bamboo hat tilted slightly back so eyes stay 100% visible!
    const hatBase = add(head, mv(Rh, [-0.6, 4.6, 0]));
    const hatTilt = mm(Rh, rotZ(10 * DEG));
    ellipsoid(hatBase, hatTilt, [9.2, 1.65, 9.6], PART.hat, MAT.hat);
    ellipsoid(add(hatBase, mv(hatTilt, [0, 1.8, 0])), hatTilt, [5.4, 2.0, 5.6], PART.hat, MAT.hat);
    sphere(add(hatBase, mv(hatTilt, [0, 3.5, 0])), 1.7, PART.hat, MAT.hat);
  }

  // BIG CRISP UNCOVERED CHIBI EYES (2x3 dark espresso + white sparkle catchlight + rosy cheeks!)
  const faceFwd = mv(Rh, [1, 0, 0]);
  if (faceFwd[2] > -0.15) {
    for (const ez of [-2.05, 2.05]) {
      const ep = add(head, mv(Rh, [5.25, -0.65, ez]));
      const wx = Math.round(ep[0]), wy = Math.round(ep[1]);
      for (const dy of [-1, 0, 1]) {
        const isSparkle = dy === 1;
        plot((OY - (wy + dy)) * BW + (OX + wx), ep[2] + 0.9, 2, PART.face, MAT.direct, isSparkle ? outfit.eyeHi : outfit.eye);
        plot((OY - (wy + dy)) * BW + (OX + wx + (ez > 0 ? -1 : 1)), ep[2] + 0.85, 2, PART.face, MAT.direct, outfit.eye);
      }
      // Subtle rosy chibi cheek pixel below outer eye
      const ch = add(head, mv(Rh, [4.85, -2.35, ez * 1.25]));
      plot((OY - Math.round(ch[1])) * BW + (OX + Math.round(ch[0])), ch[2] + 0.7, 2, PART.face, MAT.direct, outfit.blush);
    }
  }

  // 3. PURE ROUND CIRCLE CHIBI HANDS (100% bare peach skin ball — ZERO armor, ZERO bracer, ZERO forearm!)
  sphere(nearHand, 2.45, PART.handN, MAT.skin);
  sphere(farHand, 2.38, PART.handF, MAT.skin);

  // 4. TINY CHIBI FOOT DOTS (cloth village shoes)
  sphere(footN, 1.95, PART.footN, MAT.shoe);
  sphere(footF, 1.9, PART.footF, MAT.shoe);
}

// ---- Mortal Starting Weapons inside the 3D Z-buffer
function drawMortalWeapon(
  wId: MortalWeaponId,
  H: V3,
  offH: V3,
  axis: V3,
  side: V3,
  q: MortalPose
): V3 {
  if (wId === "unarmed") return H;
  const n = cross(axis, side);
  const T = (i: number, k: number, c: number, lift = 0) => {
    const x = H[0] + axis[0] * i + side[0] * k + n[0] * lift;
    const y = H[1] + axis[1] * i + side[1] * k + n[1] * lift;
    const z = H[2] + axis[2] * i + side[2] * k + n[2] * lift;
    const wx = Math.round(x), wy = Math.round(y);
    if (clipWeapon && wy < 0) return;
    plot((OY - wy) * BW + (OX + wx), z + 0.15, 2, PART.weapon, MAT.direct, c);
  };
  const at = (i: number, k: number): V3 => [
    H[0] + axis[0] * i + side[0] * k,
    H[1] + axis[1] * i + side[1] * k,
    H[2] + axis[2] * i + side[2] * k,
  ];
  const woodA = u32("#c49664"), woodD = u32("#7d5634"), ironA = u32("#dfe6f0"), ironB = u32("#9da8b8"), ironD = u32("#5e6778"), rope = u32("#593a28");

  if (wId === "wood_sword") {
    for (let i = -3.4; i <= 2.2; i += 0.4)
      for (let k = -0.8; k <= 0.8; k += 0.4) T(i, k, rope);
    for (let k = -4.2; k <= 4.2; k += 0.4) { T(2.6, k, woodA); T(3.1, k, woodD); }
    for (let i = 3.4; i <= 24; i += 0.4) {
      const r = i - 3.4, wd = r > 15 ? Math.max(0, ((20.6 - r) / 5.6) * 2.0) : 2.0;
      for (let k = -wd; k <= wd + 0.01; k += 0.4) T(i, k, k < -0.5 ? ironA : k > 0.5 ? ironD : ironB);
    }
    return at(24, 0);
  }

  if (wId === "wood_spear") {
    for (let i = -14; i <= 26; i += 0.4)
      for (let k = -0.6; k <= 0.6; k += 0.4) T(i, k, k > 0 ? woodD : woodA);
    for (let k = -2.0; k <= 2.0; k += 0.4) T(26, k, rope);
    for (let i = 26.4; i <= 35; i += 0.4) {
      const r = i - 26.4, wd = r > 3 ? Math.max(0, ((8.6 - r) / 5.6) * 2.1) : 2.1;
      for (let k = -wd; k <= wd + 0.01; k += 0.4) T(i, k, Math.abs(k) < 0.7 ? ironA : ironB);
    }
    return at(35, 0);
  }

  // Bamboo Bow
  for (let u = -1; u <= 1.001; u += 0.03) {
    const k = u * 15, i = 5.5 * (1 - u * u) - 1;
    T(i, k, woodA);
    T(i + 0.8, k, woodD);
  }
  const tipA = at(-1, -15), tipB = at(-1, 15), mid = q.pull ? offH : at(-1, 0);
  const drawLine = (A: V3, B: V3, c: number) => {
    const steps = Math.max(2, Math.ceil(len(sub(B, A)) / 0.4));
    for (let s = 0; s <= steps; s++) {
      const P = add(A, mul(sub(B, A), s / steps));
      plot((OY - Math.round(P[1])) * BW + (OX + Math.round(P[0])), P[2] + 0.15, 2, PART.weapon, MAT.direct, c);
    }
  };
  drawLine(tipA, mid, u32("#f0e6d2"));
  drawLine(tipB, mid, u32("#f0e6d2"));
  if (q.nocked) {
    const tip = at(13, 0);
    drawLine(mid, tip, woodA);
    for (let i = 10; i <= 13.2; i += 0.4)
      for (let k = -(13.2 - i) * 0.45; k <= (13.2 - i) * 0.45; k += 0.4) T(i, k, ironA);
  }
  return at(13, 0);
}

function finish(outfit: MortalOutfit, weaponTip: V3): MortalPixels {
  const dim = (part: number) => part === PART.handF || part === PART.footF ? 1 : 0;
  const toneOf = (v: number, part: number) => {
    let t = v > 0.78 ? 0 : v > 0.4 ? 1 : v > 0.06 ? 2 : 3;
    return Math.min(3, t + dim(part));
  };

  const tones = new Map<number, number>();
  for (const i of touched) tones.set(i, toneOf(Tone[i], Part[i]));

  for (const i of touched) {
    if (Mat[i] === MAT.direct) continue;
    const t = tones.get(i)!, votes = [0, 0, 0, 0];
    let same = false;
    for (const d of [-1, 1, -BW, BW]) {
      const j = i + d;
      if (Part[j] !== Part[i] || !tones.has(j)) continue;
      const u = tones.get(j)!;
      votes[u]++;
      if (u === t) same = true;
    }
    if (!same && votes.some((v) => v > 0)) tones.set(i, votes.indexOf(Math.max(...votes)));
  }

  const rampOf = (m: number): [number, number, number, number] => {
    switch (m) {
      case MAT.sash: return outfit.sash;
      case MAT.collar: return outfit.collar;
      case MAT.skin: return outfit.skin;
      case MAT.hair: return outfit.hair;
      case MAT.hat: return outfit.hat;
      case MAT.shoe: return outfit.shoe;
      default: return outfit.tunic;
    }
  };

  for (const i of touched) {
    if (Mat[i] === MAT.direct) continue;
    Col[i] = rampOf(Mat[i])[tones.get(i)!];
  }

  const marks = new Map<number, number>();
  for (const i of touched) {
    for (const d of [1, BW]) {
      const j = i + d;
      if (Part[j] === 0 || Part[j] === Part[i]) continue;
      const far = Zb[i] < Zb[j] ? i : j;
      const dz = Math.abs(Zb[i] - Zb[j]);
      const isWeapon = Part[i] === PART.weapon || Part[j] === PART.weapon;
      if (Part[far] === PART.weapon && dz < 1.1) continue;
      if (isWeapon || dz > 2.2) marks.set(far, outfit.ink);
      else if (!marks.has(far)) marks.set(far, outfit.seam);
    }
  }
  for (const [i, c] of marks) Col[i] = c;

  const list = touched.slice();
  const ring = new Set<number>();
  for (const i of list) {
    for (const d of [-1, 1, -BW, BW]) {
      const j = i + d;
      if (j >= 0 && j < BW * BH && Part[j] === 0) ring.add(j);
    }
  }

  const n = list.length + ring.size;
  const xs = new Int16Array(n), ys = new Int16Array(n);
  const color = new Uint32Array(n), glow = new Uint32Array(n);
  let k = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const push = (i: number, c: number, g: number) => {
    const x = (i % BW) - OX, y = ((i / BW) | 0) - OY;
    xs[k] = x; ys[k] = y; color[k] = c; glow[k] = g;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    k++;
  };
  for (const i of list) push(i, Col[i], GlowBuf[i]);
  for (const j of ring) push(j, outfit.ink, 0);

  let zs = 0;
  for (const i of list) zs += Zb[i];
  for (const i of list) { Part[i] = 0; GlowBuf[i] = 0; }
  touched.length = 0;

  return {
    n, xs, ys, color, glow, x0, y0, x1, y1,
    z: list.length ? zs / list.length : 0,
    weaponTip: [Math.round(weaponTip[0]), -Math.round(weaponTip[1])],
  };
}

function turnAll(S: ReturnType<typeof solveChibi>, a: number) {
  const R = rotY(-a), P = (v: V3) => mv(R, v);
  S.pelvis = P(S.pelvis); S.chest = P(S.chest); S.head = P(S.head);
  S.Rc = mm(R, S.Rc); S.Rh = mm(R, S.Rh);
  S.nearHand = P(S.nearHand); S.farHand = P(S.farHand);
  S.footN = P(S.footN); S.footF = P(S.footF);
  S.axis = P(S.axis); S.side = P(S.side);
}

export function renderMortalPose(pose: MortalPose, outfitId: MortalOutfitId = "vai_gai"): MortalPixels {
  const outfit = MORTAL_OUTFITS[outfitId];
  const S = solveChibi(pose);
  const q = S.q;
  const whole = (q.yaw ?? 0) + (q.face === -1 ? Math.PI : 0);
  if (whole) turnAll(S, whole);
  const air = (q.y ?? 0) < -0.5;
  clipBody = !air;
  clipWeapon = !air;
  drawMortalChibiBody(S, outfit);
  clipBody = false;
  const tip = drawMortalWeapon(S.wId, S.nearHand, S.farHand, S.axis, S.side, q);
  clipWeapon = false;
  return finish(outfit, tip);
}

export function blitMortalToFrame(
  frame: { w: number; h: number; ox: number; oy: number; color: Uint32Array; light: Uint32Array },
  res: MortalPixels,
  x: number,
  y: number,
  opts?: { tint?: number; alpha?: number }
) {
  const bx = Math.round(x - frame.ox), by = Math.round(y - frame.oy);
  const tint = opts?.tint ?? 0;
  const alpha = opts?.alpha ?? 1;
  const w = frame.w, h = frame.h;

  for (let i = 0; i < res.n; i++) {
    const px = bx + res.xs[i], py = by + res.ys[i];
    if (px < 0 || py < 0 || px >= w || py >= h) continue;
    if (alpha < 0.99) {
      const b = ((px & 1) * 2 + (py & 1) * 3) % 4;
      if (b / 4 >= alpha) continue;
    }
    const idx = py * w + px;
    frame.color[idx] = tint ? tint : res.color[i];
    if (res.glow[i]) {
      const g = res.glow[i];
      const cur = frame.light[idx];
      frame.light[idx] = rgb(
        Math.min(255, (cur & 255) + (g & 255)),
        Math.min(255, ((cur >>> 8) & 255) + ((g >>> 8) & 255)),
        Math.min(255, ((cur >>> 16) & 255) + ((g >>> 16) & 255))
      );
    }
  }
}
