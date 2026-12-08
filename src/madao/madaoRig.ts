// 100% pixelfx 3D-to-2D Analytic Depth-Buffered Demonic Path (Ma Đạo) Character Rig
// Built strictly on pixelfx principles:
//   - Single 3D Z-buffer (sphere, sweep, ellipsoid, along) -> 0 PNG, 0 blur, 0 vector gradients
//   - Multi-segment sinusoidal chains (horns, 3-strand silver-crimson hair, 3-tail tattered demon cape, floating rune halo)
//   - Front-Facing Levitating Idle (0° Front) <-> 3/4 Side-Profile Combat (0° Side) + 360° Yaw Spin
//   - Dual-buffer output directly into pixelfx frame.color & frame.light (additive neon demonic bloom)

import { hex, rgb } from "../pixelfx/core/color.js";

export type MaDaoSkinId = "huyet_nguyet" | "u_minh" | "hon_don";
export type MaDaoWeaponId = "scythe" | "demon_blade" | "claws";
export type MaDaoBodyMode = "chibi" | "tall";

export interface MaDaoPose {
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
  toeF?: boolean;
  toeB?: boolean;
  weapon?: MaDaoWeaponId;
  bodyMode?: MaDaoBodyMode;
  sa?: number;
  wl?: number;
  wz?: number;
  two?: boolean;
  face?: 1 | -1;
  /** Master time for multi-phase sinusoidal motion (cape, hair, halo, hover). */
  sinT?: number;
  /** Sinusoidal wave amplitude multiplier (1 = idle, 1.8 = combat fury). */
  sinAmp?: number;
  /** Emissive intensity (0.5..2.0). */
  glow?: number;
  front?: boolean;
}

export interface MaDaoPixels {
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

export interface MaDaoSkin {
  id: MaDaoSkinId;
  name: string;
  title: string;
  ink: number;
  seam: number;
  armor: [number, number, number, number];
  cloth: [number, number, number, number];
  accent: [number, number, number, number];
  skin: [number, number, number, number];
  hair: [number, number, number, number];
  horn: [number, number, number, number];
  eye: number;
  eyeGlow: number;
  bladeHi: number;
  bladeMid: number;
  bladeDark: number;
  bladeGlow: number;
  haloColor: number;
  fxPalette: string[];
}

const u32 = (h: string) => hex(h) >>> 0;

export const MADAO_SKINS: Record<MaDaoSkinId, MaDaoSkin> = {
  huyet_nguyet: {
    id: "huyet_nguyet",
    name: "Huyết Nguyệt Ma Tôn",
    title: "Cửu U Huyết Sát",
    ink: u32("#0c050a"),
    seam: u32("#29101c"),
    armor: [u32("#4d3a4a"), u32("#2e202d"), u32("#1c121c"), u32("#100911")],
    cloth: [u32("#8f1d34"), u32("#5e1022"), u32("#3b0916"), u32("#21040c")],
    accent: [u32("#ff738f"), u32("#e6294f"), u32("#991230"), u32("#59081b")],
    skin: [u32("#f2e4e8"), u32("#d6bfc7"), u32("#a88c97"), u32("#785e6a")],
    hair: [u32("#ffffff"), u32("#d6ced9"), u32("#96889e"), u32("#5a4d63")],
    horn: [u32("#ff667d"), u32("#b81d39"), u32("#6b0c20"), u32("#380511")],
    eye: u32("#ff3355"),
    eyeGlow: u32("#ff1f44"),
    bladeHi: u32("#fff0f5"),
    bladeMid: u32("#ff3b62"),
    bladeDark: u32("#7a0b26"),
    bladeGlow: u32("#ff224b"),
    haloColor: u32("#ff2954"),
    fxPalette: ["#2e0512", "#8f0e2c", "#e62249", "#ff758f", "#fff2f5"],
  },
  u_minh: {
    id: "u_minh",
    name: "U Minh Quỷ Đế",
    title: "Hoàng Tuyền Ma Hỏa",
    ink: u32("#050c0b"),
    seam: u32("#102926"),
    armor: [u32("#3a4d4c"), u32("#202e2e"), u32("#121c1d"), u32("#091011")],
    cloth: [u32("#1d6e5e"), u32("#10473e"), u32("#092b27"), u32("#041716")],
    accent: [u32("#9effdc"), u32("#29f2b2"), u32("#129972"), u32("#085741")],
    skin: [u32("#e2f0ed"), u32("#bad1cc"), u32("#88a6a0"), u32("#5b7872")],
    hair: [u32("#7cf7d4"), u32("#34a88e"), u32("#1b5e54"), u32("#0e3330")],
    horn: [u32("#80ffd9"), u32("#1fc296"), u32("#0d6b54"), u32("#06382c")],
    eye: u32("#33ffbe"),
    eyeGlow: u32("#1affb2"),
    bladeHi: u32("#eafff8"),
    bladeMid: u32("#2effba"),
    bladeDark: u32("#0d6e54"),
    bladeGlow: u32("#1ef5ae"),
    haloColor: u32("#24f5b2"),
    fxPalette: ["#06241f", "#0e6b58", "#1ed9a3", "#7affd8", "#f0fffb"],
  },
  hon_don: {
    id: "hon_don",
    name: "Hỗn Độn Thôn Thiên",
    title: "Hư Không Ma Hoàng",
    ink: u32("#090612"),
    seam: u32("#201238"),
    armor: [u32("#4e3e6b"), u32("#2f2247"), u32("#1b122e"), u32("#0f091c")],
    cloth: [u32("#6d24b3"), u32("#451378"), u32("#29094d"), u32("#16042b")],
    accent: [u32("#ffe38a"), u32("#f2b035"), u32("#a86518"), u32("#5e3109")],
    skin: [u32("#ece6f5"), u32("#cbc0db"), u32("#998aad"), u32("#695b7d")],
    hair: [u32("#e4b3ff"), u32("#a854f2"), u32("#6022a3"), u32("#320e5e")],
    horn: [u32("#ffdf73"), u32("#cc8224"), u32("#78410e"), u32("#421e06")],
    eye: u32("#ffd447"),
    eyeGlow: u32("#ffaa1a"),
    bladeHi: u32("#fdf2ff"),
    bladeMid: u32("#c45eff"),
    bladeDark: u32("#591299"),
    bladeGlow: u32("#b847ff"),
    haloColor: u32("#c95eff"),
    fxPalette: ["#1f073d", "#6318b8", "#b347ff", "#e8a6ff", "#ffffff"],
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
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

// Taller, imposing Demon Sovereign silhouette (~46px tall + horns & halo)
const M = {
  pelvis: 21.0,
  spine1: 3.3,
  spine2: 5.4,
  shoulderUp: 2.9,
  shoulderOut: 6.9,
  neckUp: 4.4,
  headUp: 3.6,
  hipDown: 1.1,
  hipOut: 2.8,
  thigh: 9.2,
  shin: 8.8,
  upper: 8.2,
  fore: 7.9,
  turn: 36 * DEG,
};

export const MADAO_FRONT_BASE: MaDaoPose = {
  lean: 0,
  crouch: 0,
  yaw: 56 * DEG,
  fx: -7.0,
  fy: -17.5,
  fz: 5.5,
  bx: 7.5,
  by: -18.5,
  bz: -4.5,
  ffx: -2.4,
  ffy: -3.5,
  fzz: 3.4,
  fbx: 2.4,
  fby: -3.5,
  bzz: -3.4,
  weapon: "scythe",
  sa: -1.35,
  wl: 0.96,
  front: true,
};

interface BoneFrame { t: V3; R: M3; }

function ik(a: V3, target: V3, L1: number, L2: number, pole: V3) {
  let to = sub(target, a), d = len(to);
  const reach = L1 + L2 - 0.02;
  if (d > reach) { to = mul(to, reach / d); d = reach; }
  const u = unit(to);
  const alongD = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - alongD * alongD));
  let v = sub(pole, mul(u, dot(pole, u)));
  v = len(v) < 1e-4 ? unit(cross(u, [0, 0, 1])) : unit(v);
  return { joint: add(a, add(mul(u, alongD), mul(v, h))), end: add(a, to), u, v };
}

function boneFrame(a: V3, b: V3, pole: V3): BoneFrame {
  const x = unit(sub(b, a));
  let y = sub(pole, mul(x, dot(pole, x)));
  y = len(y) < 1e-4 ? unit(cross(x, [0, 0, 1])) : unit(y);
  const z = cross(x, y);
  return { t: a, R: [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]] };
}

function solve(pose: MaDaoPose) {
  const q = { ...MADAO_FRONT_BASE, ...pose };
  const lean = q.lean ?? 0;
  const wId: MaDaoWeaponId = q.weapon ?? "scythe";
  const twoDist = wId === "scythe" ? -10 : wId === "demon_blade" ? -5.5 : 0;
  const sa = q.sa ?? -1.35;
  const wl = q.wl ?? 1;
  const axisZ = Math.sqrt(Math.max(0, 1 - wl * wl)) * (q.wz ?? 1);
  const axis: V3 = [Math.cos(sa) * wl, -Math.sin(sa) * wl, axisZ];
  const side: V3 = [-Math.sin(sa), -Math.cos(sa), 0];
  const two = !!(q.two && twoDist !== 0);
  const nearZ = q.fz ?? (two ? 3 : 4.8);

  const fwd = ((q.fx ?? -7) - -3) / 24;
  const farFwd = two ? 0 : ((q.bx ?? 7.5) - 5) / 22;
  let turn = M.turn + (fwd >= 0 ? -42 * DEG * Math.min(1, fwd) : 26 * DEG * Math.min(1, -fwd * 1.8));
  turn += (farFwd > 0 ? 32 * DEG * Math.min(1, farFwd) : 0) + (q.twist ?? 0) * 4 * DEG;
  if (q.turn !== undefined) turn = q.turn;
  const hipTurn = M.turn + (turn - M.turn) * 0.45;
  const tilt = Math.atan2(lean, 13);
  const Rp = mm(rotZ(-tilt * 0.25), rotY(-hipTurn));
  const Rc = mm(rotZ(-tilt), rotY(-turn));

  const ankleN: V3 = [q.ffx ?? -2.4, -(q.ffy ?? -3.5) - 1.8, q.fzz ?? 2.8];
  const ankleF: V3 = [q.fbx ?? 2.4, -(q.fby ?? -3.5) - 1.8, q.bzz ?? -2.8];
  let pelvis: V3 = [lean * 0.2, M.pelvis - (q.crouch ?? 0), 0];
  const hipAt = (s: number) => add(pelvis, mv(Rp, [0, -M.hipDown, s * M.hipOut]));
  const maxLeg = (M.thigh + M.shin) * 0.995;
  for (const [s, a] of [[1, ankleN], [-1, ankleF]] as [number, V3][]) {
    const h = hipAt(s), dx = h[0] - a[0], dz = h[2] - a[2], flat = dx * dx + dz * dz;
    if (flat < maxLeg * maxLeg) {
      const top = a[1] + Math.sqrt(maxLeg * maxLeg - flat);
      if (h[1] > top) pelvis = [pelvis[0], pelvis[1] - (h[1] - top), pelvis[2]];
    }
  }

  const waist = add(pelvis, [Math.sin(tilt * 0.45) * M.spine1, Math.cos(tilt * 0.45) * M.spine1, 0]);
  const chest = add(waist, [Math.sin(tilt) * M.spine2, Math.cos(tilt) * M.spine2, 0]);
  const neck = add(chest, mv(Rc, [0, M.neckUp, 0]));
  const headTurn = M.turn * 0.9 + (turn - M.turn) * 0.35;
  const nod = tilt * 0.35 + (q.hy ?? 0) * 7 * DEG;
  const roll = (q.hx ?? 0) * 7 * DEG;
  const Rh = mm(rotZ(-nod - roll), rotY(-headTurn));
  const head = add(neck, mv(Rh, [0.15, M.headUp, 0]));

  const pick = (s: number, target: V3) => {
    const base = add(chest, mv(Rc, [0, M.shoulderUp, s * M.shoulderOut]));
    const to = sub(target, base), d = len(to);
    return add(base, mul(unit(to), Math.min(1.8, Math.max(0, d - 11) * 0.35)));
  };

  const nearT: V3 = [q.fx ?? -7, -(q.fy ?? -17.5), nearZ];
  const farT: V3 = two
    ? [nearT[0] + axis[0] * twoDist, nearT[1] + axis[1] * twoDist, nearZ + axis[2] * twoDist]
    : [q.bx ?? 7.5, -(q.by ?? -18.5), q.bz ?? -4.5];
  const sN = pick(1, nearT), sF = pick(-1, farT);

  const pole = (s: number, T: V3, shoulder: V3): V3 => {
    const up = clamp01((T[1] - shoulder[1] + 2) / 10);
    return [-0.55 + up * 1.1, -1 + up * 0.9, s * (0.45 + up * 0.5)];
  };

  const armN = ik(sN, nearT, M.upper, M.fore, pole(1, nearT, sN));
  const armF = ik(sF, farT, M.upper, M.fore, pole(-1, farT, sF));
  const kneePole = (s: number) => mv(Rp, [1, 0, s * 0.35]);
  const hipN = hipAt(1), hipF = hipAt(-1);
  const legN = ik(hipN, ankleN, M.thigh, M.shin, kneePole(1));
  const legF = ik(hipF, ankleF, M.thigh, M.shin, kneePole(-1));
  const footDir = (s: number): V3 => {
    const t = hipTurn * 0.6 + s * 8 * DEG;
    return [Math.cos(t), 0, Math.sin(t)];
  };

  const B: Record<string, BoneFrame> = {
    pelvis: { t: pelvis, R: Rp },
    waist: { t: waist, R: mm(rotZ(-tilt * 0.6), rotY(-(turn + hipTurn) / 2)) },
    chest: { t: chest, R: Rc },
    head: { t: head, R: Rh },
    neck: { t: neck, R: Rh },
    upperN: boneFrame(sN, armN.joint, armN.v),
    foreN: boneFrame(armN.joint, armN.end, armN.v),
    upperF: boneFrame(sF, armF.joint, armF.v),
    foreF: boneFrame(armF.joint, armF.end, armF.v),
    thighN: boneFrame(hipN, legN.joint, legN.v),
    shinN: boneFrame(legN.joint, legN.end, legN.v),
    thighF: boneFrame(hipF, legF.joint, legF.v),
    shinF: boneFrame(legF.joint, legF.end, legF.v),
    footN: { t: legN.end, R: mm(rotY(-Math.atan2(footDir(1)[2], footDir(1)[0])), rotZ(q.toeF ? -55 * DEG : 0)) },
    footF: { t: legF.end, R: mm(rotY(-Math.atan2(footDir(-1)[2], footDir(-1)[0])), rotZ(q.toeB ? -55 * DEG : 0)) },
  };
  return { B, wId, q, axis, side, armN, armF, legN, legF, sN, sF, hipN, hipF };
}

// ---- Single 3D Depth Buffer
const BW = 280, BH = 240, OX = 140, OY = 175;
const Zb = new Float32Array(BW * BH);
const Tone = new Float32Array(BW * BH);
const Part = new Int8Array(BW * BH);
const Mat = new Int8Array(BW * BH);
const Col = new Uint32Array(BW * BH);
const GlowBuf = new Uint32Array(BW * BH);
const touched: number[] = [];
const LIGHT = unit([-0.45, 0.72, 0.56]);

const MAT = { armor: 0, cloth: 1, accent: 2, skin: 3, hair: 4, horn: 5, direct: 6 };
const PART = {
  pelvis: 1, waist: 2, chest: 3, skirt: 4, neck: 5, head: 6, face: 7, hair: 8, horn: 9,
  cape: 10, halo: 11, pauldronN: 12, upperN: 13, foreN: 14, handN: 15,
  pauldronF: 16, upperF: 17, foreF: 18, handF: 19,
  thighN: 20, shinN: 21, footN: 22, thighF: 23, shinF: 24, footF: 25, weapon: 26,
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
    if (clipBody && wy < 0.8) continue;
    for (let wx = x0; wx <= x1; wx++) {
      const dx = wx - c[0], dy = wy - c[1], d2 = dx * dx + dy * dy;
      if (d2 > r * r) continue;
      const dz = Math.sqrt(r * r - d2);
      plot((OY - wy) * BW + (OX + wx), c[2] + dz, dot([dx / r, dy / r, dz / r], LIGHT), part, mat, color, glow);
    }
  }
}

function sweep(a: V3, b: V3, ra: number, rb: number, part: number, mat: number, bulge = 0, color = 0, glow = 0) {
  const n = Math.max(2, Math.ceil(len(sub(b, a)) / 0.42));
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    sphere(add(a, mul(sub(b, a), u)), ra + (rb - ra) * u + bulge * Math.sin(u * Math.PI), part, mat, color, glow);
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
    if (clipBody && wy < 0.8) continue;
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

function drawMaDaoBody(S: ReturnType<typeof solve>, skin: MaDaoSkin) {
  const { B, armN, armF, legN, legF, sN, sF, hipN, hipF, q } = S;
  const t = q.sinT ?? 0;
  const amp = q.sinAmp ?? 1;
  const glowAmt = q.glow ?? 1;

  // 1. Floating 3D Demonic Rune Halo behind back (orbits with sinusoidal tilt!)
  const haloCenter = add(B.chest.t, mv(B.chest.R, [-6.5, 5.5 + Math.sin(t * 2.2) * 1.4, 0]));
  const haloR = 11.5;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + t * 1.1;
    const isOrb = i % 6 === 0;
    const lp: V3 = [Math.sin(a * 2 + t * 2) * 0.8, Math.cos(a) * haloR, Math.sin(a) * haloR];
    const wp = add(haloCenter, mv(B.chest.R, lp));
    const wx = Math.round(wp[0]), wy = Math.round(wp[1]);
    if (isOrb) {
      sphere(wp, 1.35, PART.halo, MAT.direct, skin.bladeHi, skin.haloColor);
    } else if (i % 2 === 0) {
      plot((OY - wy) * BW + (OX + wx), wp[2], 2, PART.halo, MAT.direct, skin.haloColor, skin.haloColor);
    }
  }

  // 2. Pelvis, Crimson Belt & Sinusoidal Flowing Tattered Demon Skirt
  ellipsoid(add(B.pelvis.t, mv(B.pelvis.R, [0, -0.2, 0])), B.pelvis.R, [3.2, 2.8, 4.4], PART.pelvis, MAT.armor);
  ellipsoid(add(B.waist.t, mv(B.waist.R, [0.1, -1.0, 0])), B.waist.R, [3.6, 1.4, 4.9], PART.waist, MAT.accent);
  // Glowing core skull/rune clasp at waist
  const clasp = add(B.waist.t, mv(B.waist.R, [3.4, -0.9, 0]));
  sphere(clasp, 1.3, PART.waist, MAT.direct, skin.eye, skin.eyeGlow);

  // Tattered front & side loincloth strips with traveling sine waves
  for (const [zOff, phase] of [[0, 0], [3.2, 1.1], [-3.2, 2.2]] as [number, number][]) {
    let prev = add(B.pelvis.t, mv(B.pelvis.R, [1.0, -1.2, zOff]));
    for (let seg = 1; seg <= 3; seg++) {
      const waveX = Math.sin(t * 3.4 - seg * 0.9 + phase) * 1.6 * amp;
      const waveZ = Math.cos(t * 2.6 - seg * 0.8 + phase) * 1.1 * amp;
      const next = add(prev, mv(B.pelvis.R, [waveX * 0.55 - 0.3, -3.1, waveZ * 0.45]));
      sweep(prev, next, 2.1 - seg * 0.35, 1.8 - seg * 0.4, PART.skirt, seg === 3 ? MAT.accent : MAT.cloth);
      prev = next;
    }
  }

  // 3. Broad Dark-Iron Chest + High Demon Collar + Glowing Chest Sigil
  ellipsoid(add(B.chest.t, mv(B.chest.R, [0.2, 1.1, 0])), B.chest.R, [3.8, 4.8, 6.2], PART.chest, MAT.armor);
  // High upturned demonic collar framing neck
  sweep(
    add(B.chest.t, mv(B.chest.R, [-1.5, 4.0, 3.8])),
    add(B.chest.t, mv(B.chest.R, [-2.5, 7.6, 4.6])),
    1.5, 0.8, PART.chest, MAT.cloth
  );
  sweep(
    add(B.chest.t, mv(B.chest.R, [-1.5, 4.0, -3.8])),
    add(B.chest.t, mv(B.chest.R, [-2.5, 7.6, -4.6])),
    1.5, 0.8, PART.chest, MAT.cloth
  );
  // Glowing crimson chest sigil
  const sigil = add(B.chest.t, mv(B.chest.R, [3.7, 1.5, 0]));
  sphere(sigil, 1.35, PART.chest, MAT.direct, skin.eye, glowAmt > 0.2 ? skin.eyeGlow : 0);

  // 4. 3-Tail Tattered Demon Cape with Traveling Sinusoidal Waves (3D depth-sorted!)
  for (const [zBase, phase, lenScale] of [[-4.2, 0.0, 1.0], [0, 0.9, 1.25], [4.2, 1.8, 1.0]] as [number, number, number][]) {
    let p0 = add(B.chest.t, mv(B.chest.R, [-2.8, 3.2, zBase]));
    for (let s = 1; s <= 4; s++) {
      const waveX = Math.sin(t * 3.8 - s * 0.95 + phase) * 2.5 * amp;
      const waveZ = Math.cos(t * 2.9 - s * 0.8 + phase) * 1.8 * amp;
      const p1 = add(p0, mv(B.chest.R, [-2.6 + waveX * 0.55, -4.2 * lenScale + Math.sin(t * 3.8 - s) * 0.6, waveZ * 0.6]));
      sweep(p0, p1, 2.2 - s * 0.3, 1.8 - s * 0.35, PART.cape, s === 4 ? MAT.accent : MAT.cloth);
      p0 = p1;
    }
  }

  // 5. Head, Pale Demon Face, Glowing Crimson Eyes, Curved Demon Horns & 3-Strand Sinusoidal Long Hair
  sweep(B.neck.t, add(B.neck.t, mv(B.head.R, [0, 1.7, 0])), 1.35, 1.2, PART.neck, MAT.skin);
  ellipsoid(B.head.t, B.head.R, [3.2, 3.5, 3.05], PART.head, MAT.skin);
  ellipsoid(add(B.head.t, mv(B.head.R, [0.85, -0.35, 0])), B.head.R, [2.55, 2.85, 2.55], PART.face, MAT.skin);
  // Wild demonic hair crown
  ellipsoid(add(B.head.t, mv(B.head.R, [-0.6, 1.2, 0])), B.head.R, [3.7, 3.3, 3.65], PART.hair, MAT.hair);

  // Curved 3D Demon Horns sweeping upward & outward
  for (const hz of [-1, 1]) {
    const hBase = add(B.head.t, mv(B.head.R, [0.4, 2.6, hz * 2.4]));
    const hMid = add(B.head.t, mv(B.head.R, [0.8, 5.4, hz * 4.5]));
    const hTip = add(B.head.t, mv(B.head.R, [-0.5, 8.2, hz * 3.8]));
    sweep(hBase, hMid, 1.35, 0.9, PART.horn, MAT.horn);
    sweep(hMid, hTip, 0.9, 0.35, PART.horn, MAT.horn);
  }

  // 3 Flowing Sinusoidal Long Hair Strands
  for (const [hz, ph] of [[-2.4, 0.4], [0, 0.0], [2.4, 1.2]] as [number, number][]) {
    let hp = add(B.head.t, mv(B.head.R, [-2.5, 1.6, hz]));
    for (let s = 1; s <= 3; s++) {
      const wx = Math.sin(t * 4.2 - s * 1.0 + ph) * 2.1 * amp;
      const wz = Math.cos(t * 3.2 - s * 0.9 + ph) * 1.4 * amp;
      const hn = add(hp, mv(B.chest.R, [-2.2 + wx * 0.5, -4.2, wz * 0.5]));
      sweep(hp, hn, 1.5 - s * 0.28, 1.2 - s * 0.3, PART.hair, MAT.hair);
      hp = hn;
    }
  }

  // Glowing Demon Eyes (sharp glowing crimson/emerald/gold slits)
  const faceFwd = mv(B.head.R, [1, 0, 0]);
  if (faceFwd[2] > -0.15) {
    for (const ez of [-1.25, 1.25]) {
      const ep = add(B.head.t, mv(B.head.R, [3.4, -0.35, ez]));
      const wx = Math.round(ep[0]), wy = Math.round(ep[1]);
      plot((OY - wy) * BW + (OX + wx), ep[2] + 0.7, 2, PART.face, MAT.direct, skin.eye, skin.eyeGlow);
      plot((OY - wy + 1) * BW + (OX + wx), ep[2] + 0.65, 2, PART.face, MAT.direct, skin.eye, skin.eyeGlow);
    }
  }

  // 6. Spiked Demon Pauldrons + Arms + Clawed Gauntlets
  const drawArm = (A: ReturnType<typeof ik>, sh: V3, pCap: number, up: number, fo: number, ha: number, sSign: number) => {
    ellipsoid(add(sh, mv(B.chest.R, [0, 1.0, sSign * 0.7])), B.chest.R, [2.9, 2.5, 3.2], pCap, MAT.armor);
    // Outward demon shoulder spike
    const spBase = add(sh, mv(B.chest.R, [0, 2.0, sSign * 2.2]));
    const spTip = add(sh, mv(B.chest.R, [-0.6, 5.2, sSign * 5.0]));
    sweep(spBase, spTip, 1.15, 0.35, pCap, MAT.accent);
    sweep(sh, A.joint, 2.25, 1.75, up, MAT.armor);
    sweep(A.joint, A.end, 1.9, 1.45, fo, MAT.accent, 0.3);
    sphere(A.end, 1.95, ha, MAT.armor);
  };
  drawArm(armN, sN, PART.pauldronN, PART.upperN, PART.foreN, PART.handN, 1);
  drawArm(armF, sF, PART.pauldronF, PART.upperF, PART.foreF, PART.handF, -1);

  // 7. Armored Demon Legs & Greaves
  const drawLeg = (L: ReturnType<typeof ik>, hip: V3, th: number, sh: number, fo: number, footFrame: BoneFrame) => {
    sweep(hip, L.joint, 3.15, 2.25, th, MAT.armor);
    sweep(L.joint, L.end, 2.2, 1.55, sh, MAT.armor, 0.4);
    const R = footFrame.R, a = footFrame.t;
    sweep(add(a, mv(R, [-1.5, -0.6, 0])), add(a, mv(R, [4.6, -1.1, 0])), 1.8, 1.3, fo, MAT.armor);
  };
  drawLeg(legN, hipN, PART.thighN, PART.shinN, PART.footN, B.footN);
  drawLeg(legF, hipF, PART.thighF, PART.shinF, PART.footF, B.footF);
}

// ---- Demonic Weapons inside the same 3D Z-Buffer + glowing light channel
function drawMaDaoWeapon(
  wId: MaDaoWeaponId,
  H: V3,
  offH: V3,
  axis: V3,
  side: V3,
  skin: MaDaoSkin
): V3 {
  const n = cross(axis, side);
  const T = (i: number, k: number, c: number, lift = 0, glow = 0) => {
    const x = H[0] + axis[0] * i + side[0] * k + n[0] * lift;
    const y = H[1] + axis[1] * i + side[1] * k + n[1] * lift;
    const z = H[2] + axis[2] * i + side[2] * k + n[2] * lift;
    const wx = Math.round(x), wy = Math.round(y);
    if (clipWeapon && wy < 0) return;
    plot((OY - wy) * BW + (OX + wx), z + 0.18, 2, PART.weapon, MAT.direct, c, glow);
  };
  const at = (i: number, k: number): V3 => [
    H[0] + axis[0] * i + side[0] * k,
    H[1] + axis[1] * i + side[1] * k,
    H[2] + axis[2] * i + side[2] * k,
  ];
  const shaftA = skin.armor[0], shaftD = skin.armor[2], gold = skin.accent[1];

  if (wId === "scythe") {
    // Long obsidian demonic polearm shaft
    for (let i = -20; i <= 34; i += 0.4)
      for (let k = -0.65; k <= 0.65; k += 0.4) T(i, k, k > 0 ? shaftD : shaftA);
    // Glowing demonic skull/ring collar at top
    for (let k = -2.4; k <= 2.4; k += 0.4) T(33.5, k, gold, 0, skin.bladeGlow);
    // Massive curved Crescent Blood-Scythe blade!
    for (let j = 0; j <= 30; j += 0.4) {
      const u = j / 30;
      const w = 3.8 * (1 - u * 0.85) + 0.4;
      const b = 34.5 - u * u * 14.5;
      for (let k = -w; k <= w; k += 0.4) {
        const edge = k > w * 0.25;
        const c = edge ? skin.bladeHi : k < -w * 0.35 ? skin.bladeDark : skin.bladeMid;
        T(b + k, j + 1.0, c, 0, edge ? skin.bladeGlow : 0);
      }
    }
    return at(20, 31);
  }

  if (wId === "demon_blade") {
    for (let i = -8; i <= 2.5; i += 0.4)
      for (let k = -0.9; k <= 0.9; k += 0.4) T(i, k, k > 0 ? shaftD : shaftA);
    // Horned demon crossguard
    for (let k = -7.5; k <= 7.5; k += 0.4) {
      const sweepFwd = Math.abs(k) * 0.25;
      T(2.8 + sweepFwd, k, gold, 0, Math.abs(k) > 5 ? skin.bladeGlow : 0);
      T(3.5 + sweepFwd, k, shaftD);
    }
    // Wide obsidian greatsword with glowing crimson rune core
    for (let i = 3.6; i <= 38; i += 0.4) {
      const r = i - 3.6;
      const wd = r > 28 ? Math.max(0, ((34.4 - r) / 6.4) * 3.6) : 3.6;
      for (let k = -wd; k <= wd + 0.01; k += 0.4) {
        const isRune = Math.abs(k) < 0.95 && r < 27;
        const isEdge = Math.abs(k) > wd - 0.85;
        const c = isRune ? skin.bladeHi : isEdge ? skin.bladeMid : skin.bladeDark;
        T(i, k, c, 0, isRune || isEdge ? skin.bladeGlow : 0);
      }
    }
    return at(38, 0);
  }

  // Soul-Reaper Claws on BOTH hands!
  const drawClawOn = (hand: V3) => {
    for (const q0 of [-2.4, 0, 2.4]) {
      for (let i = 1.8; i <= 11.5; i += 0.4) {
        const u = (i - 1.8) / 9.7, k = q0 + u * u * 2.2;
        const x = hand[0] + axis[0] * i + side[0] * k;
        const y = hand[1] + axis[1] * i + side[1] * k;
        const z = hand[2] + axis[2] * i + side[2] * k;
        plot((OY - Math.round(y)) * BW + (OX + Math.round(x)), z + 0.2, 2, PART.weapon, MAT.direct, u > 0.45 ? skin.bladeHi : skin.bladeMid, skin.bladeGlow);
      }
    }
  };
  drawClawOn(H);
  drawClawOn(offH);
  return at(11.5, 0);
}

function finish(skin: MaDaoSkin, weaponTip: V3): MaDaoPixels {
  const dim = (part: number) =>
    (part >= PART.pauldronF && part <= PART.handF) || (part >= PART.thighF && part <= PART.footF) ? 1 : 0;
  const toneOf = (v: number, part: number) => {
    let t = v > 0.78 ? 0 : v > 0.4 ? 1 : v > 0.06 ? 2 : 3;
    return Math.min(3, t + dim(part));
  };

  const tones = new Map<number, number>();
  for (const i of touched) tones.set(i, toneOf(Tone[i], Part[i]));

  // Lone-pixel despeckler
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
      case MAT.cloth: return skin.cloth;
      case MAT.accent: return skin.accent;
      case MAT.skin: return skin.skin;
      case MAT.hair: return skin.hair;
      case MAT.horn: return skin.horn;
      default: return skin.armor;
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
      if (Part[far] === PART.halo) continue;
      const isWeapon = Part[i] === PART.weapon || Part[j] === PART.weapon;
      if (Part[far] === PART.weapon && dz < 1.1) continue;
      if (isWeapon || dz > 2.1) marks.set(far, skin.ink);
      else if (!marks.has(far)) marks.set(far, skin.seam);
    }
  }
  for (const [i, c] of marks) Col[i] = c;

  const list = touched.slice();
  const ring = new Set<number>();
  for (const i of list) {
    if (Part[i] === PART.halo) continue;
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
  for (const j of ring) push(j, skin.ink, 0);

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

function turnAll(S: ReturnType<typeof solve>, a: number) {
  const R = rotY(-a), P = (v: V3) => mv(R, v);
  for (const f of Object.values(S.B)) { f.t = P(f.t); f.R = mm(R, f.R); }
  for (const A of [S.armN, S.armF, S.legN, S.legF]) { A.joint = P(A.joint); A.end = P(A.end); }
  S.sN = P(S.sN); S.sF = P(S.sF); S.hipN = P(S.hipN); S.hipF = P(S.hipF);
  S.axis = P(S.axis); S.side = P(S.side);
}

function drawMaDaoChibiBody(S: ReturnType<typeof solve>, skin: MaDaoSkin) {
  const { B, q } = S;
  const t = q.sinT ?? 0;
  const amp = q.sinAmp ?? 1;
  const glowAmt = q.glow ?? 1;
  const R = B.chest.R;
  const Rh = B.head.R;

  // Chibi anchor points (compact ~30px body + big iconic head + curved horns!)
  const pelvis: V3 = [B.pelvis.t[0] * 0.7, 9.5 - (q.crouch ?? 0) * 0.45, B.pelvis.t[2] * 0.7];
  const chest: V3 = add(pelvis, mv(R, [0, 5.2, 0]));
  const head: V3 = add(chest, mv(Rh, [0.2, 9.8, 0]));

  // 1. Floating 3D Demonic Rune Halo behind chibi back
  const haloCenter = add(chest, mv(R, [-6.0, 7.2 + Math.sin(t * 2.4) * 1.4, 0]));
  const haloR = 11.2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + t * 1.25;
    const lp: V3 = [Math.sin(a * 2 + t * 2) * 0.7, Math.cos(a) * haloR, Math.sin(a) * haloR];
    const wp = add(haloCenter, mv(R, lp));
    if (i % 6 === 0) {
      sphere(wp, 1.35, PART.halo, MAT.direct, skin.bladeHi, skin.haloColor);
    } else if (i % 2 === 0) {
      plot((OY - Math.round(wp[1])) * BW + (OX + Math.round(wp[0])), wp[2], 2, PART.halo, MAT.direct, skin.haloColor, skin.haloColor);
    }
  }

  // 2. Inverted-Trapezoid Broad-Shoulder Chibi Torso (wide shoulders tapering to slim waist, NO arms/sleeves!)
  ellipsoid(add(chest, mv(R, [0, 1.6, 0])), R, [3.6, 3.4, 6.2], PART.chest, MAT.armor);
  ellipsoid(add(pelvis, mv(R, [0, 2.2, 0])), R, [3.1, 3.0, 4.6], PART.waist, MAT.cloth);
  ellipsoid(add(pelvis, mv(R, [0.1, 0.2, 0])), R, [3.2, 1.25, 4.3], PART.pelvis, MAT.accent);
  // Glowing waist rune & chest sigil
  sphere(add(chest, mv(R, [3.5, 1.4, 0])), 1.2, PART.chest, MAT.direct, skin.eye, glowAmt > 0.2 ? skin.eyeGlow : 0);
  // High upturned chibi demon collar
  sweep(add(chest, mv(R, [-1.4, 3.4, 4.0])), add(chest, mv(R, [-2.4, 6.8, 5.2])), 1.4, 0.75, PART.chest, MAT.cloth);
  sweep(add(chest, mv(R, [-1.4, 3.4, -4.0])), add(chest, mv(R, [-2.4, 6.8, -5.2])), 1.4, 0.75, PART.chest, MAT.cloth);

  // 3. 3-Tail Tattered Chibi Demon Cape with Traveling Sinusoidal Waves
  for (const [zBase, phase, lenScale] of [[-4.0, 0.0, 0.95], [0, 0.9, 1.15], [4.0, 1.8, 0.95]] as [number, number, number][]) {
    let p0 = add(chest, mv(R, [-2.8, 2.6, zBase]));
    for (let s = 1; s <= 4; s++) {
      const waveX = Math.sin(t * 4.0 - s * 0.95 + phase) * 2.4 * amp;
      const waveZ = Math.cos(t * 3.0 - s * 0.8 + phase) * 1.6 * amp;
      const p1 = add(p0, mv(R, [-2.4 + waveX * 0.55, -3.2 * lenScale + Math.sin(t * 4.0 - s) * 0.5, waveZ * 0.55]));
      sweep(p0, p1, 2.1 - s * 0.28, 1.7 - s * 0.32, PART.cape, s === 4 ? MAT.accent : MAT.cloth);
      p0 = p1;
    }
  }

  // 4. BIG ICONIC CHIBI HEAD + Uncovered Glowing Eyes + Curved Horns + 3-Strand Sinusoidal Hair
  ellipsoid(head, Rh, [5.1, 4.9, 5.2], PART.head, MAT.skin);
  ellipsoid(add(head, mv(Rh, [1.2, -0.5, 0])), Rh, [4.3, 4.2, 4.4], PART.face, MAT.skin);
  // High demon hair crown (strictly above eyebrows -> eyes 100% uncovered!)
  ellipsoid(add(head, mv(Rh, [-0.9, 2.1, 0])), Rh, [5.6, 4.4, 5.7], PART.hair, MAT.hair);
  // Side hair framing cheeks (behind eye plane)
  sweep(add(head, mv(Rh, [-0.2, 2.2, 4.8])), add(head, mv(Rh, [-0.8, -3.4, 5.0])), 1.5, 0.9, PART.hair, MAT.hair);
  sweep(add(head, mv(Rh, [-0.2, 2.2, -4.8])), add(head, mv(Rh, [-0.8, -3.4, -5.0])), 1.5, 0.9, PART.hair, MAT.hair);

  // Curved 3D Demon Horns sweeping up from the big chibi head!
  for (const hz of [-1, 1]) {
    const hBase = add(head, mv(Rh, [0.5, 4.0, hz * 3.6]));
    const hMid = add(head, mv(Rh, [1.0, 7.6, hz * 6.4]));
    const hTip = add(head, mv(Rh, [-0.6, 10.6, hz * 5.2]));
    sweep(hBase, hMid, 1.65, 1.05, PART.horn, MAT.horn);
    sweep(hMid, hTip, 1.05, 0.4, PART.horn, MAT.horn);
  }

  // 3 Flowing Sinusoidal Long Hair Strands trailing behind chibi head
  for (const [hz, ph] of [[-3.2, 0.4], [0, 0.0], [3.2, 1.2]] as [number, number][]) {
    let hp = add(head, mv(Rh, [-4.2, 1.8, hz]));
    for (let s = 1; s <= 3; s++) {
      const wx = Math.sin(t * 4.4 - s * 1.0 + ph) * 2.2 * amp;
      const wz = Math.cos(t * 3.4 - s * 0.9 + ph) * 1.4 * amp;
      const hn = add(hp, mv(R, [-2.2 + wx * 0.5, -3.8, wz * 0.5]));
      sweep(hp, hn, 1.8 - s * 0.3, 1.4 - s * 0.35, PART.hair, MAT.hair);
      hp = hn;
    }
  }

  // BIG EXPRESSIVE GLOWING CHIBI EYES (2x3 crisp pixels, 100% uncovered!)
  const faceFwd = mv(Rh, [1, 0, 0]);
  if (faceFwd[2] > -0.15) {
    for (const ez of [-2.1, 2.1]) {
      const ep = add(head, mv(Rh, [5.25, -0.6, ez]));
      const wx = Math.round(ep[0]), wy = Math.round(ep[1]);
      for (const dy of [-1, 0, 1]) {
        const col = dy === -1 ? skin.bladeHi : skin.eye;
        plot((OY - (wy + dy)) * BW + (OX + wx), ep[2] + 0.9, 2, PART.face, MAT.direct, col, skin.eyeGlow);
        plot((OY - (wy + dy)) * BW + (OX + wx + (ez > 0 ? -1 : 1)), ep[2] + 0.85, 2, PART.face, MAT.direct, skin.eye, skin.eyeGlow);
      }
    }
  }

  // 5. PURE ROUND CIRCLE CHIBI HANDS (Soul Knight Prequel style — NO forearm, NO bracer, NO armor!)
  const nearHand: V3 = [S.armN.end[0] * 0.82, Math.max(4, S.armN.end[1] * 0.68), S.armN.end[2] * 0.9];
  const farHand: V3 = [S.armF.end[0] * 0.82, Math.max(4, S.armF.end[1] * 0.68), S.armF.end[2] * 0.9];
  sphere(nearHand, 2.45, PART.handN, MAT.skin);
  sphere(farHand, 2.35, PART.handF, MAT.skin);

  // 6. TINY CHIBI FOOT DOTS (Soul Knight Prequel style!)
  const footN: V3 = [S.legN.end[0] * 0.72, Math.max(1.8, S.legN.end[1] * 0.55), S.legN.end[2] * 0.85];
  const footF: V3 = [S.legF.end[0] * 0.72, Math.max(1.8, S.legF.end[1] * 0.55), S.legF.end[2] * 0.85];
  sphere(footN, 1.95, PART.footN, MAT.armor);
  sphere(footF, 1.9, PART.footF, MAT.armor);

  // Return chibi hand positions for weapon anchoring
  S.armN.end = nearHand;
  S.armF.end = farHand;
}

export function renderMaDaoPose(pose: MaDaoPose, skinId: MaDaoSkinId = "huyet_nguyet"): MaDaoPixels {
  const skin = MADAO_SKINS[skinId];
  const S = solve(pose);
  const q = S.q;
  const whole = (q.yaw ?? 0) + (q.face === -1 ? Math.PI : 0);
  if (whole) turnAll(S, whole);
  const air = (q.y ?? 0) < -0.5;
  clipBody = !air;
  clipWeapon = !air;
  if ((q.bodyMode ?? "chibi") === "chibi") {
    drawMaDaoChibiBody(S, skin);
  } else {
    drawMaDaoBody(S, skin);
  }
  clipBody = false;
  const tip = drawMaDaoWeapon(S.wId, S.armN.end, S.armF.end, S.axis, S.side, skin);
  clipWeapon = false;
  return finish(skin, tip);
}

export function blitMaDaoToFrame(
  frame: { w: number; h: number; ox: number; oy: number; color: Uint32Array; light: Uint32Array },
  res: MaDaoPixels,
  x: number,
  y: number,
  opts?: { tint?: number; alpha?: number; glowScale?: number }
) {
  const bx = Math.round(x - frame.ox), by = Math.round(y - frame.oy);
  const tint = opts?.tint ?? 0;
  const alpha = opts?.alpha ?? 1;
  const glowScale = opts?.glowScale ?? 0.72;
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
    if (res.glow[i] && glowScale > 0) {
      const g = res.glow[i];
      const cur = frame.light[idx];
      const nr = Math.min(255, (cur & 255) + (((g & 255) * glowScale) | 0));
      const ng = Math.min(255, ((cur >>> 8) & 255) + ((((g >>> 8) & 255) * glowScale) | 0));
      const nb = Math.min(255, ((cur >>> 16) & 255) + ((((g >>> 16) & 255) * glowScale) | 0));
      frame.light[idx] = rgb(nr, ng, nb);
    }
  }
}
