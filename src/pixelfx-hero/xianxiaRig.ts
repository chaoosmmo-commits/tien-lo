// 100% pixelfx 3D-to-2D Analytic Depth-Buffered Pixel-Art Xianxia Character Rig
// Built directly on the official pixelfx/core/rig.js architecture:
//   - Single 3D Z-buffer (sphere, sweep, ellipsoid, along)
//   - 2-Bone 3D IK solver + 360° yaw rotation (Front-facing Idle <-> 3/4 Side-Profile Combat)
//   - 4-tone flat cel shading + lone-pixel despeckler + depth-aware SEAM/INK lines + 1px outer ink
//   - Dual-buffer output directly into pixelfx frame.color & frame.light (additive glow)

import { hex, rgb } from "../pixelfx/core/color.js";

export type SkinId = "truc_co_loi" | "thanh_van" | "xich_diem" | "dummy_stock";
export type WeaponId = "sword" | "greatsword" | "spear" | "bow" | "unarmed";

export interface XianxiaPose {
  x?: number;
  y?: number;
  lean?: number;
  crouch?: number;
  /** Whole-body rotation about vertical axis (0 = 3/4 right combat profile, -Math.PI/2 = front-facing viewer). */
  yaw?: number;
  /** Optional explicit chest turn override. */
  turn?: number;
  twist?: number;
  hx?: number;
  hy?: number;
  /** Near (right) hand in screen px relative to feet (y negative = up). */
  fx?: number;
  fy?: number;
  fz?: number;
  /** Far (left) hand in screen px relative to feet (y negative = up). */
  bx?: number;
  by?: number;
  bz?: number;
  /** Near / far feet in screen px relative to feet origin. */
  ffx?: number;
  ffy?: number;
  fzz?: number;
  fbx?: number;
  fby?: number;
  bzz?: number;
  armsFront?: boolean;
  toeF?: boolean;
  toeB?: boolean;
  weapon?: WeaponId;
  sa?: number;
  wl?: number;
  wz?: number;
  two?: boolean;
  pull?: boolean;
  nocked?: boolean;
  face?: 1 | -1;
  /** Wind / secondary motion phase for flowing hair & scarf. */
  wind?: number;
  /** Extra weapon/eye glow multiplier (0..1.5). */
  glow?: number;
  /** When true, character stands square facing the camera (Front-Facing Idle). */
  front?: boolean;
  ghost?: boolean;
}

export interface PosedPixels {
  n: number;
  xs: Int16Array;
  ys: Int16Array;
  color: Uint32Array;
  glow: Uint32Array;
  ink: Uint8Array;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  z: number;
  /** Weapon tip in local pixel coords (y negative up), for VFX anchoring. */
  weaponTip: [number, number];
  /** Right hand in local pixel coords. */
  handPos: [number, number];
}

export interface SkinPalette {
  id: SkinId;
  name: string;
  title: string;
  ink: number;
  seam: number;
  robe: [number, number, number, number];
  trim: [number, number, number, number];
  armor: [number, number, number, number];
  skin: [number, number, number, number];
  hair: [number, number, number, number];
  scarf: [number, number, number, number];
  boot: [number, number, number, number];
  eye: number;
  eyeGlow: number;
  bladeHi: number;
  bladeMid: number;
  bladeDark: number;
  bladeGlow: number;
  fxPalette: string[];
  isDummy?: boolean;
}

const u32 = (h: string) => hex(h) >>> 0;

export const SKINS: Record<SkinId, SkinPalette> = {
  truc_co_loi: {
    id: "truc_co_loi",
    name: "Trúc Cơ · Lôi Điện",
    title: "Lôi Đình Kiếm Tu",
    ink: u32("#0e0a1a"),
    seam: u32("#231938"),
    robe: [u32("#6c52b8"), u32("#4d388c"), u32("#322361"), u32("#1e1440")],
    trim: [u32("#fff0a6"), u32("#f2c14e"), u32("#b88228"), u32("#784d16")],
    armor: [u32("#ffe88a"), u32("#d9a236"), u32("#8f601d"), u32("#543410")],
    skin: [u32("#ffe4cc"), u32("#f2c29d"), u32("#cc916e"), u32("#996249")],
    hair: [u32("#786aa8"), u32("#463b73"), u32("#29204a"), u32("#18122e")],
    scarf: [u32("#a8f4ff"), u32("#52c6f2"), u32("#2b7cb8"), u32("#1a4878")],
    boot: [u32("#504473"), u32("#352b52"), u32("#211a36"), u32("#140f24")],
    eye: u32("#7cf7ff"),
    eyeGlow: u32("#44e8ff"),
    bladeHi: u32("#ffffff"),
    bladeMid: u32("#b3e5ff"),
    bladeDark: u32("#6b5ce7"),
    bladeGlow: u32("#5ad8ff"),
    fxPalette: ["#2a1866", "#5c3ce6", "#8c7aff", "#6ceeff", "#ffffff"],
  },
  thanh_van: {
    id: "thanh_van",
    name: "Thanh Vân Kiếm Tu",
    title: "Ngọc Bích Ngự Kiếm",
    ink: u32("#0b1218"),
    seam: u32("#1f3442"),
    robe: [u32("#edf8fc"), u32("#c2e2ed"), u32("#86b5c7"), u32("#527e91")],
    trim: [u32("#9fffe8"), u32("#45d4b8"), u32("#208f82"), u32("#135954")],
    armor: [u32("#e6fff9"), u32("#8ee3d0"), u32("#4ca696"), u32("#2a6b61")],
    skin: [u32("#ffe7d4"), u32("#f2c5a2"), u32("#cf9674"), u32("#9c674d")],
    hair: [u32("#4d5d73"), u32("#2f3a4a"), u32("#1c2330"), u32("#11161f")],
    scarf: [u32("#9fffe8"), u32("#3cd9b9"), u32("#1d8f82"), u32("#115452")],
    boot: [u32("#4a6675"), u32("#304754"), u32("#1d2e38"), u32("#121e26")],
    eye: u32("#6affdf"),
    eyeGlow: u32("#2de6c4"),
    bladeHi: u32("#ffffff"),
    bladeMid: u32("#b3fff0"),
    bladeDark: u32("#2cb8a3"),
    bladeGlow: u32("#3ef2d4"),
    fxPalette: ["#0f4240", "#1e8c7e", "#45e6c8", "#a8fff0", "#ffffff"],
  },
  xich_diem: {
    id: "xich_diem",
    name: "Xích Diễm Trọng Kiếm",
    title: "Viêm Hoàng Chiến Giáp",
    ink: u32("#14090d"),
    seam: u32("#36151c"),
    robe: [u32("#5c3a44"), u32("#3e242c"), u32("#29161d"), u32("#1a0d12")],
    trim: [u32("#ffe38a"), u32("#f29430"), u32("#b84b18"), u32("#73250c")],
    armor: [u32("#ff9e66"), u32("#d44626"), u32("#8c2016"), u32("#52100d")],
    skin: [u32("#ffe0c4"), u32("#ebba91"), u32("#c48964"), u32("#915c41")],
    hair: [u32("#ff7d52"), u32("#bd3624"), u32("#701a16"), u32("#3d0c0d")],
    scarf: [u32("#ffe07d"), u32("#ff7726"), u32("#bf2e17"), u32("#6e140b")],
    boot: [u32("#543538"), u32("#382023"), u32("#241215"), u32("#14090b")],
    eye: u32("#ffcf4d"),
    eyeGlow: u32("#ff8824"),
    bladeHi: u32("#fff7cc"),
    bladeMid: u32("#ff9933"),
    bladeDark: u32("#b82914"),
    bladeGlow: u32("#ff6a1a"),
    fxPalette: ["#4d100a", "#b82e14", "#ff7724", "#ffd257", "#ffffff"],
  },
  dummy_stock: {
    id: "dummy_stock",
    name: "Dummy Gốc pixelfx",
    title: "Khung Gốc rig.js",
    ink: u32("#0e0c14"),
    seam: u32("#2a2b33"),
    robe: [u32("#e4e6ec"), u32("#b6b9c3"), u32("#868995"), u32("#5c5e6a")],
    trim: [u32("#e4e6ec"), u32("#b6b9c3"), u32("#868995"), u32("#5c5e6a")],
    armor: [u32("#e4e6ec"), u32("#b6b9c3"), u32("#868995"), u32("#5c5e6a")],
    skin: [u32("#e4e6ec"), u32("#b6b9c3"), u32("#868995"), u32("#5c5e6a")],
    hair: [u32("#6e707c"), u32("#4b4d58"), u32("#34353f"), u32("#2a2b33")],
    scarf: [u32("#f53cd1"), u32("#c429a8"), u32("#8a1875"), u32("#570c4a")],
    boot: [u32("#6e707c"), u32("#4b4d58"), u32("#34353f"), u32("#2a2b33")],
    eye: u32("#f53cd1"),
    eyeGlow: u32("#f53cd1"),
    bladeHi: u32("#ffffff"),
    bladeMid: u32("#e8edf6"),
    bladeDark: u32("#68748f"),
    bladeGlow: u32("#a4afc6"),
    fxPalette: ["#3a2066", "#8c3ce6", "#f53cd1", "#ff9ee8", "#ffffff"],
    isDummy: true,
  },
};

// ---- 3D vector & matrix helpers (identical math to pixelfx/core/rig.js)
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

// ---- Heroic Xianxia pixelfx proportions (~44px tall at 1x native pixels)
const M = {
  pelvis: 20.2,
  spine1: 3.1,
  spine2: 5.0,
  shoulderUp: 2.7,
  shoulderOut: 6.4,
  neckUp: 4.3,
  headUp: 3.6,
  hipDown: 1.1,
  hipOut: 2.9,
  thigh: 8.8,
  shin: 8.5,
  upper: 7.8,
  fore: 7.6,
  turn: 36 * DEG,
};

/** Front-facing Idle stance (facing directly toward screen). */
export const STAND_FRONT: Required<Pick<XianxiaPose, "lean" | "crouch" | "yaw" | "fx" | "fy" | "bx" | "by" | "ffx" | "ffy" | "fbx" | "fby">> & XianxiaPose = {
  lean: 0,
  crouch: 0,
  yaw: 56 * DEG, // turns chest + face straight toward viewer (+z)
  fx: -2.5,
  fy: -16,
  fz: 5.5,
  bx: 4.5,
  by: -15.5,
  bz: -5.5,
  ffx: -1.5,
  ffy: -3.5,
  fzz: 3.2,
  fbx: 2.5,
  fby: -3.5,
  bzz: -3.2,
  front: true,
};

/** 3/4 Side-profile combat stance (angled dynamically for attacks & running). */
export const STAND_SIDE: XianxiaPose = {
  lean: 1.5,
  crouch: 2.5,
  yaw: 0,
  fx: 7,
  fy: -19,
  fz: 4.5,
  bx: 6,
  by: -20,
  bz: -4.5,
  ffx: 6,
  ffy: -3.5,
  fbx: -6,
  fby: -3.5,
  front: false,
};

interface BoneFrame {
  t: V3;
  R: M3;
}

function ik(a: V3, target: V3, L1: number, L2: number, pole: V3) {
  let to = sub(target, a), d = len(to);
  const reach = L1 + L2 - 0.02;
  if (d > reach) {
    to = mul(to, reach / d);
    d = reach;
  }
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

const WEAPON_META: Record<WeaponId, { two?: number; across?: boolean }> = {
  sword: { two: -4.4 },
  greatsword: { two: -5.2 },
  spear: { two: -12 },
  bow: { across: true },
  unarmed: {},
};

function solve(pose: XianxiaPose) {
  const q = { ...STAND_FRONT, ...pose };
  const lean = q.lean ?? 0;
  const wId: WeaponId = q.weapon ?? "sword";
  const W = wId !== "unarmed" ? WEAPON_META[wId] : null;
  const sa = q.sa ?? -0.35;
  const wl = q.wl ?? 1;
  const axisZ = Math.sqrt(Math.max(0, 1 - wl * wl)) * (q.wz ?? 1);
  const axis: V3 = [Math.cos(sa) * wl, -Math.sin(sa) * wl, axisZ];
  const side: V3 = [-Math.sin(sa), -Math.cos(sa), 0];
  const two = !!(q.two && W?.two);
  const nearZ = q.fz ?? (two ? 3 : 4.5);

  const fwd = ((q.fx ?? -2.5) - -3) / 24;
  const farFwd = two ? 0 : ((q.bx ?? 4.5) - 5) / 22;
  let turn = M.turn + (fwd >= 0 ? -42 * DEG * Math.min(1, fwd) : 26 * DEG * Math.min(1, -fwd * 1.8));
  turn += (farFwd > 0 ? 32 * DEG * Math.min(1, farFwd) : 0) + (q.twist ?? 0) * 4 * DEG;
  if (q.turn !== undefined) turn = q.turn;
  const hipTurn = M.turn + (turn - M.turn) * 0.45;
  const tilt = Math.atan2(lean, 13);
  const Rp = mm(rotZ(-tilt * 0.25), rotY(-hipTurn));
  const Rc = mm(rotZ(-tilt), rotY(-turn));

  const ankleN: V3 = [q.ffx ?? -1.5, -(q.ffy ?? -3.5) - 1.8, q.fzz ?? 2.6];
  const ankleF: V3 = [q.fbx ?? 2.5, -(q.fby ?? -3.5) - 1.8, q.bzz ?? -2.6];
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

  const nearT: V3 = [q.fx ?? -2.5, -(q.fy ?? -16), nearZ];
  const farT: V3 = two && W?.two
    ? [nearT[0] + axis[0] * W.two, nearT[1] + axis[1] * W.two, nearZ + axis[2] * W.two]
    : [q.bx ?? 4.5, -(q.by ?? -15.5), q.bz ?? (q.armsFront ? 5.5 : -4.5)];
  const sN = pick(1, nearT), sF = pick(-1, farT);

  const pole = (s: number, T: V3, shoulder: V3, hold: V3 | null) => {
    const up = clamp01((T[1] - shoulder[1] + 2) / 10);
    const base: V3 = [-0.55 + up * 1.1, -1 + up * 0.9, s * (0.45 + up * 0.5)];
    if (!hold) return base;
    const u = unit(sub(T, shoulder));
    let best = base, score = Infinity;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const x = unit(cross(u, [0.3, 1, 0.2])), y = cross(u, x);
      const v = add(mul(x, Math.cos(a)), mul(y, Math.sin(a)));
      const A = ik(shoulder, T, M.upper, M.fore, v);
      const f = unit(sub(A.end, A.joint));
      const cost = Math.abs(dot(f, hold)) * 0.7 + (1 - dot(unit(base), v)) * 0.55;
      if (cost < score) { score = cost; best = v; }
    }
    return best;
  };

  const holdN = W ? (W.across ? side : axis) : null;
  const holdF = two && W ? (W.across ? side : axis) : null;
  const armN = ik(sN, nearT, M.upper, M.fore, pole(1, nearT, sN, holdN));
  const armF = ik(sF, farT, M.upper, M.fore, pole(-1, farT, sF, holdF));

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
  return { B, wId, W, q, axis, side, armN, armF, legN, legF, sN, sF, hipN, hipF, turn };
}

// ---- Single 3D Depth Buffer (exact pixelfx/core/rig.js technique + Glow channel)
const BW = 260, BH = 220, OX = 130, OY = 165;
const Zb = new Float32Array(BW * BH);
const Tone = new Float32Array(BW * BH);
const Part = new Int8Array(BW * BH);
const Mat = new Int8Array(BW * BH);
const Col = new Uint32Array(BW * BH);
const GlowBuf = new Uint32Array(BW * BH);
const touched: number[] = [];
const LIGHT = unit([-0.48, 0.72, 0.56]);

// Material IDs mapped to SkinPalette 4-tone ramps
const MAT = {
  robe: 0,
  trim: 1,
  armor: 2,
  skin: 3,
  hair: 4,
  scarf: 5,
  boot: 6,
  direct: 7, // direct color (weapon / eyes / jade gem)
};

const PART = {
  pelvis: 1, waist: 2, chest: 3, skirt: 4, neck: 5, head: 6, face: 7, hair: 8, crown: 9,
  scarf: 10, pauldronN: 11, upperN: 12, foreN: 13, handN: 14,
  pauldronF: 15, upperF: 16, foreF: 17, handF: 18,
  thighN: 19, shinN: 20, footN: 21, thighF: 22, shinF: 23, footF: 24, weapon: 25,
};

let clipBody = false;
let clipWeapon = false;
let onlyPart = 0;

function plot(i: number, z: number, tone: number, part: number, mat: number, color: number, glow = 0) {
  if (i < 0 || i >= BW * BH) return;
  if (onlyPart && part !== onlyPart) return;
  if (Part[i] === 0) touched.push(i);
  else if (z <= Zb[i]) return;
  Zb[i] = z;
  Tone[i] = tone;
  Part[i] = part;
  Mat[i] = mat;
  Col[i] = color;
  GlowBuf[i] = glow;
}

function sphere(c: V3, r: number, part: number, mat: number, glow = 0) {
  const x0 = Math.floor(c[0] - r), x1 = Math.ceil(c[0] + r);
  const y0 = Math.floor(c[1] - r), y1 = Math.ceil(c[1] + r);
  for (let wy = y0; wy <= y1; wy++) {
    if (clipBody && wy < 1.2) continue;
    for (let wx = x0; wx <= x1; wx++) {
      const dx = wx - c[0], dy = wy - c[1], d2 = dx * dx + dy * dy;
      if (d2 > r * r) continue;
      const dz = Math.sqrt(r * r - d2);
      const n: V3 = [dx / r, dy / r, dz / r];
      plot((OY - wy) * BW + (OX + wx), c[2] + dz, dot(n, LIGHT), part, mat, 0, glow);
    }
  }
}

function sweep(a: V3, b: V3, ra: number, rb: number, part: number, mat: number, bulge = 0) {
  const n = Math.max(2, Math.ceil(len(sub(b, a)) / 0.42));
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    sphere(add(a, mul(sub(b, a), u)), ra + (rb - ra) * u + bulge * Math.sin(u * Math.PI), part, mat);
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
    if (clipBody && wy < 1.2) continue;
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

function drawXianxiaBody(S: ReturnType<typeof solve>, skin: SkinPalette) {
  const { B, armN, armF, legN, legF, sN, sF, hipN, hipF, q } = S;
  const wind = q.wind ?? 0;
  const dummy = !!skin.isDummy;

  // Pelvis & flared Taoist lower robe skirt
  ellipsoid(add(B.pelvis.t, mv(B.pelvis.R, [0, -0.3, 0])), B.pelvis.R, [3.2, 2.8, 4.5], PART.pelvis, MAT.robe);
  if (!dummy) {
    // Gold/Jade waist sash belt
    ellipsoid(add(B.waist.t, mv(B.waist.R, [0.1, -1.2, 0])), B.waist.R, [3.5, 1.35, 4.8], PART.waist, MAT.trim);
    // Flowing front & back robe panels (move subtly with wind)
    const sway = Math.sin(wind * 2.4) * 1.1;
    const frontHem = add(B.pelvis.t, mv(B.pelvis.R, [1.4 + sway * 0.4, -7.2, 0]));
    sweep(add(B.pelvis.t, mv(B.pelvis.R, [1.0, -1.2, 0])), frontHem, 2.6, 3.1, PART.skirt, MAT.robe);
    const backHem = add(B.pelvis.t, mv(B.pelvis.R, [-2.2 + sway, -8.4, 0]));
    sweep(add(B.pelvis.t, mv(B.pelvis.R, [-1.2, -1.0, 0])), backHem, 3.0, 3.8, PART.skirt, MAT.robe);
  } else {
    sweep(B.pelvis.t, B.chest.t, 3.0, 3.3, PART.waist, MAT.boot);
  }

  // Chest (broad heroic shoulders tapering to waist)
  ellipsoid(add(B.chest.t, mv(B.chest.R, [0.2, 1.0, 0])), B.chest.R, [3.6, 4.5, 5.9], PART.chest, MAT.robe);
  if (!dummy) {
    // Crossed Xianxia collar lapel trim
    sweep(
      add(B.chest.t, mv(B.chest.R, [2.7, 3.3, 2.2])),
      add(B.chest.t, mv(B.chest.R, [2.8, -1.5, -1.2])),
      1.1, 0.9, PART.chest, MAT.trim
    );
    sweep(
      add(B.chest.t, mv(B.chest.R, [2.7, 3.3, -2.2])),
      add(B.chest.t, mv(B.chest.R, [2.8, -1.5, 1.2])),
      1.1, 0.9, PART.chest, MAT.trim
    );
  }

  // Neck & Head + Skin Face
  sweep(B.neck.t, add(B.neck.t, mv(B.head.R, [0, 1.7, 0])), 1.35, 1.2, PART.neck, MAT.skin);
  ellipsoid(B.head.t, B.head.R, [3.2, 3.5, 3.1], PART.head, dummy ? MAT.robe : MAT.skin);
  ellipsoid(add(B.head.t, mv(B.head.R, [0.85, -0.35, 0])), B.head.R, [2.6, 2.9, 2.6], PART.face, dummy ? MAT.robe : MAT.skin);

  if (!dummy) {
    // Sculpted Xianxia hair cap + high bangs (leaving eyes 100% clear) + topknot + golden/jade crown
    ellipsoid(add(B.head.t, mv(B.head.R, [-0.55, 1.05, 0])), B.head.R, [3.6, 3.3, 3.65], PART.hair, MAT.hair);
    // Side hair locks framing cheeks (behind eyes)
    sweep(add(B.head.t, mv(B.head.R, [0.1, 1.8, 3.0])), add(B.head.t, mv(B.head.R, [-0.4, -2.8, 3.2])), 1.15, 0.75, PART.hair, MAT.hair);
    sweep(add(B.head.t, mv(B.head.R, [0.1, 1.8, -3.0])), add(B.head.t, mv(B.head.R, [-0.4, -2.8, -3.2])), 1.15, 0.75, PART.hair, MAT.hair);
    // Topknot bun & ornate crown
    const bun = add(B.head.t, mv(B.head.R, [-0.8, 4.6, 0]));
    sphere(bun, 2.0, PART.hair, MAT.hair);
    ellipsoid(add(B.head.t, mv(B.head.R, [-0.6, 3.7, 0])), B.head.R, [1.9, 1.25, 2.1], PART.crown, MAT.armor);
    // Hairpin sticking out horizontally
    sweep(add(bun, mv(B.head.R, [0, 0.2, -3.6])), add(bun, mv(B.head.R, [0, 0.2, 3.6])), 0.65, 0.65, PART.crown, MAT.trim);
    // Flowing rear hair ponytail (3D chain swayed by wind!)
    const h0 = add(B.head.t, mv(B.head.R, [-2.8, 1.5, 0]));
    const h1 = add(h0, mv(B.chest.R, [-3.4 + Math.sin(wind * 3.1) * 1.3, -4.5, Math.cos(wind * 2.2) * 1.2]));
    const h2 = add(h1, mv(B.chest.R, [-4.0 + Math.sin(wind * 3.1 - 1.0) * 1.9, -4.8, Math.cos(wind * 2.2 - 0.8) * 1.8]));
    sweep(h0, h1, 1.65, 1.2, PART.hair, MAT.hair);
    sweep(h1, h2, 1.15, 0.55, PART.hair, MAT.hair);

    // Flowing Xianxia Immortal Ribbon / Scarf behind shoulders (3D depth-sorted!)
    const sc0 = add(B.chest.t, mv(B.chest.R, [-2.6, 3.0, 2.6]));
    const sc1 = add(sc0, mv(B.chest.R, [-5.2 + Math.sin(wind * 2.6) * 2.0, -3.2 + Math.cos(wind * 2.0) * 1.1, 2.8]));
    const sc2 = add(sc1, mv(B.chest.R, [-6.0 + Math.sin(wind * 2.6 - 1.1) * 2.5, -4.5, 1.4]));
    sweep(sc0, sc1, 1.35, 1.15, PART.scarf, MAT.scarf);
    sweep(sc1, sc2, 1.1, 0.6, PART.scarf, MAT.scarf);
  }

  // Arms + Pauldrons + Wide sleeves + Hands
  const drawArm = (
    A: ReturnType<typeof ik>,
    sh: V3,
    pCap: number,
    up: number,
    fo: number,
    ha: number,
    sideSign: number
  ) => {
    if (!dummy) {
      // Broad armored Xianxia shoulder pauldron
      ellipsoid(add(sh, mv(B.chest.R, [0, 0.8, sideSign * 0.6])), B.chest.R, [2.7, 2.3, 2.9], pCap, MAT.armor);
    } else {
      sphere(sh, 2.5, up, MAT.robe);
    }
    sweep(sh, A.joint, 2.2, 1.75, up, MAT.robe);
    sweep(A.joint, A.end, 1.8, 1.35, fo, dummy ? MAT.robe : MAT.trim, 0.25);
    sphere(A.end, 1.85, ha, dummy ? MAT.robe : MAT.skin);
  };
  drawArm(armN, sN, PART.pauldronN, PART.upperN, PART.foreN, PART.handN, 1);
  drawArm(armF, sF, PART.pauldronF, PART.upperF, PART.foreF, PART.handF, -1);

  // Legs & Cultivator Boots
  const drawLeg = (L: ReturnType<typeof ik>, hip: V3, th: number, sh: number, fo: number, footFrame: BoneFrame) => {
    sweep(hip, L.joint, 3.1, 2.2, th, MAT.robe);
    sweep(L.joint, L.end, 2.15, 1.5, sh, MAT.boot, 0.35);
    const R = footFrame.R, a = footFrame.t;
    sweep(add(a, mv(R, [-1.5, -0.6, 0])), add(a, mv(R, [4.5, -1.1, 0])), 1.75, 1.3, fo, MAT.boot);
  };
  drawLeg(legN, hipN, PART.thighN, PART.shinN, PART.footN, B.footN);
  drawLeg(legF, hipF, PART.thighF, PART.shinF, PART.footF, B.footF);

  // Crisp glowing eyes on front of face (always visible in Front-Facing Idle AND 3/4 Combat!)
  if (!dummy) {
    const faceForward = mv(B.head.R, [1, 0, 0]);
    if (faceForward[2] > -0.15) {
      const eyeGlowCol = (q.glow ?? 1) > 0.1 ? skin.eyeGlow : 0;
      for (const ez of [-1.25, 1.25]) {
        const ep = add(B.head.t, mv(B.head.R, [3.35, -0.35, ez]));
        const wx = Math.round(ep[0]), wy = Math.round(ep[1]);
        plot((OY - wy) * BW + (OX + wx), ep[2] + 0.6, 2, PART.face, MAT.direct, skin.eye, eyeGlowCol);
        plot((OY - wy + 1) * BW + (OX + wx), ep[2] + 0.55, 2, PART.face, MAT.direct, skin.eye, eyeGlowCol);
      }
    }
  }
}

// ---- Weapons drawn directly inside the 3D Z-buffer + additive light glow
function drawWeapon(
  wId: WeaponId,
  H: V3,
  axis: V3,
  side: V3,
  off: V3,
  q: XianxiaPose,
  skin: SkinPalette
): V3 {
  const n = cross(axis, side);
  const glowAmt = q.glow ?? 1;
  const gCol = glowAmt > 0.1 ? skin.bladeGlow : 0;
  const T = (i: number, k: number, c: number, lift = 0, glow = 0) => {
    const x = H[0] + axis[0] * i + side[0] * k + n[0] * lift;
    const y = H[1] + axis[1] * i + side[1] * k + n[1] * lift;
    const z = H[2] + axis[2] * i + side[2] * k + n[2] * lift;
    const wx = Math.round(x), wy = Math.round(y);
    if (clipWeapon && wy < 0) return;
    plot((OY - wy) * BW + (OX + wx), z + 0.15, 2, PART.weapon, MAT.direct, c, glow);
  };
  const at = (i: number, k: number): V3 => [
    H[0] + axis[0] * i + side[0] * k,
    H[1] + axis[1] * i + side[1] * k,
    H[2] + axis[2] * i + side[2] * k,
  ];
  const gold = skin.trim[1], goldD = skin.trim[2], grip = u32("#542824"), gripD = u32("#2e1414");

  if (wId === "sword" || wId === "greatsword") {
    const isHeavy = wId === "greatsword";
    const end = q.two || isHeavy ? -7.0 : -3.2;
    const length = isHeavy ? 33 : 27;
    const bw = isHeavy ? 3.2 : 2.1;
    // Grip & pommel
    for (let i = end; i <= 2.2; i += 0.4)
      for (let k = -0.8; k <= 0.81; k += 0.4) T(i, k, k > 0 ? gripD : grip);
    for (let k = -1.6; k <= 1.6; k += 0.4) T(end - 0.5, k, gold);
    // Winged Xianxia crossguard
    const cw = isHeavy ? 6.4 : 4.8;
    for (let k = -cw; k <= cw; k += 0.4) {
      T(2.6, k, Math.abs(k) > cw - 1 ? goldD : gold);
      T(3.1, k, goldD);
    }
    // Luminous Spirit Blade with additive pixelfx light channel!
    for (let i = 3.4; i <= 3.4 + length; i += 0.4) {
      const r = i - 3.4;
      const wd = r > length - 6 ? Math.max(0, ((length - r) / 6) * bw) : bw;
      for (let k = -wd; k <= wd + 0.01; k += 0.4) {
        const isCore = Math.abs(k) < bw * 0.35;
        const c = k < -bw * 0.35 ? skin.bladeHi : k > bw * 0.35 ? skin.bladeDark : skin.bladeMid;
        T(i, k, c, 0, isCore ? gCol : 0);
      }
    }
    return at(3.4 + length, 0);
  }

  if (wId === "spear") {
    for (let i = -18; i <= 35; i += 0.4)
      for (let k = -0.6; k <= 0.61; k += 0.4) T(i, k, k > 0 ? u32("#4d2c19") : u32("#875230"));
    for (let k = -2.8; k <= 2.8; k += 0.4) T(35, k, gold, 0, gCol);
    // Red/cyan spirit tassel near spearhead
    for (let i = 30; i <= 34.5; i += 0.45)
      for (let k = 0.8; k <= 2.6; k += 0.45) T(i, k, skin.scarf[1]);
    for (let i = 35.4; i <= 47; i += 0.4) {
      const r = i - 35.4, wd = r > 5 ? Math.max(0, ((11.6 - r) / 6.6) * 2.2) : 2.2;
      for (let k = -wd; k <= wd + 0.01; k += 0.4) {
        T(i, k, Math.abs(k) < 0.7 ? skin.bladeHi : skin.bladeMid, 0, gCol);
      }
    }
    return at(47, 0);
  }

  if (wId === "bow") {
    for (let u = -1; u <= 1.001; u += 0.025) {
      const k = u * 18, i = 6.5 * (1 - u * u) - 1;
      T(i, k, Math.abs(u) > 0.8 ? gold : skin.robe[1], 0, Math.abs(u) > 0.85 ? gCol : 0);
      T(i + 0.8, k, skin.robe[2]);
    }
    const tipA = at(-1, -18), tipB = at(-1, 18), mid = q.pull ? off : at(-1, 0);
    const drawLine = (A: V3, B: V3, c: number, glow = 0) => {
      const steps = Math.max(2, Math.ceil(len(sub(B, A)) / 0.4));
      for (let s = 0; s <= steps; s++) {
        const P = add(A, mul(sub(B, A), s / steps));
        plot((OY - Math.round(P[1])) * BW + (OX + Math.round(P[0])), P[2] + 0.15, 2, PART.weapon, MAT.direct, c, glow);
      }
    };
    drawLine(tipA, mid, skin.bladeHi);
    drawLine(tipB, mid, skin.bladeHi);
    if (q.nocked) {
      const tip = at(15, 0);
      drawLine(mid, tip, skin.bladeMid, gCol);
      for (let i = 11; i <= 15.5; i += 0.4)
        for (let k = -(15.5 - i) * 0.45; k <= (15.5 - i) * 0.45; k += 0.4)
          T(i, k, skin.bladeHi, 0, gCol);
    }
    return at(15, 0);
  }

  return H;
}

function finish(skin: SkinPalette, weaponTip: V3, handPos: V3): PosedPixels {
  const dim = (part: number) =>
    (part >= PART.pauldronF && part <= PART.handF) || (part >= PART.thighF && part <= PART.footF) ? 1 : 0;
  const toneOf = (v: number, part: number) => {
    let t = v > 0.78 ? 0 : v > 0.4 ? 1 : v > 0.06 ? 2 : 3;
    return Math.min(3, t + dim(part));
  };

  const tones = new Map<number, number>();
  for (const i of touched) tones.set(i, toneOf(Tone[i], Part[i]));

  // Lone-pixel despeckler (exact pixelfx/core/rig.js quality pass)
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
      case MAT.trim: return skin.trim;
      case MAT.armor: return skin.armor;
      case MAT.skin: return skin.skin;
      case MAT.hair: return skin.hair;
      case MAT.scarf: return skin.scarf;
      case MAT.boot: return skin.boot;
      default: return skin.robe;
    }
  };

  for (const i of touched) {
    if (Mat[i] === MAT.direct) continue;
    Col[i] = rampOf(Mat[i])[tones.get(i)!];
  }

  // Depth-aware SEAM vs INK internal lines
  const marks = new Map<number, number>();
  for (const i of touched) {
    for (const d of [1, BW]) {
      const j = i + d;
      if (Part[j] === 0 || Part[j] === Part[i]) continue;
      const far = Zb[i] < Zb[j] ? i : j;
      const dz = Math.abs(Zb[i] - Zb[j]);
      const isWeapon = Part[i] === PART.weapon || Part[j] === PART.weapon;
      if (Part[far] === PART.weapon && dz < 1.1) continue;
      if (isWeapon || dz > 2.1) marks.set(far, skin.ink);
      else if (!marks.has(far)) marks.set(far, skin.seam);
    }
  }
  for (const [i, c] of marks) Col[i] = c;

  // 1px crisp outer ink outline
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
  const color = new Uint32Array(n), glow = new Uint32Array(n), ink = new Uint8Array(n);
  let k = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  const push = (i: number, c: number, g: number, isInk: boolean) => {
    const x = (i % BW) - OX, y = ((i / BW) | 0) - OY;
    xs[k] = x; ys[k] = y; color[k] = c; glow[k] = g; ink[k] = isInk ? 1 : 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    k++;
  };
  for (const i of list) push(i, Col[i], GlowBuf[i], Col[i] === skin.ink);
  for (const j of ring) push(j, skin.ink, 0, true);

  let zs = 0;
  for (const i of list) zs += Zb[i];
  for (const i of list) { Part[i] = 0; GlowBuf[i] = 0; }
  touched.length = 0;

  return {
    n, xs, ys, color, glow, ink, x0, y0, x1, y1,
    z: list.length ? zs / list.length : 0,
    weaponTip: [Math.round(weaponTip[0]), -Math.round(weaponTip[1])],
    handPos: [Math.round(handPos[0]), -Math.round(handPos[1])],
  };
}

function turnAll(S: ReturnType<typeof solve>, a: number) {
  const R = rotY(-a), P = (v: V3) => mv(R, v);
  for (const f of Object.values(S.B)) {
    f.t = P(f.t);
    f.R = mm(R, f.R);
  }
  for (const A of [S.armN, S.armF, S.legN, S.legF]) {
    A.joint = P(A.joint);
    A.end = P(A.end);
  }
  S.sN = P(S.sN); S.sF = P(S.sF); S.hipN = P(S.hipN); S.hipF = P(S.hipF);
  S.axis = P(S.axis); S.side = P(S.side);
}

/** Render a Xianxia pose into pixel arrays (100% pixelfx standard). */
export function renderXianxiaPose(pose: XianxiaPose, skinId: SkinId = "truc_co_loi"): PosedPixels {
  const skin = SKINS[skinId];
  const S = solve(pose);
  const q = S.q;
  const whole = (q.yaw ?? 0) + (q.face === -1 ? Math.PI : 0);
  if (whole) turnAll(S, whole);
  const air = (q.y ?? 0) < -0.5;
  clipBody = !air;
  clipWeapon = !air;
  drawXianxiaBody(S, skin);
  clipBody = false;
  let tip: V3 = S.armN.end;
  if (S.wId !== "unarmed") {
    tip = drawWeapon(S.wId, S.armN.end, S.axis, S.side, S.armF.end, q, skin);
  }
  clipWeapon = false;
  return finish(skin, tip, S.armN.end);
}

/** Exploded parts view (matching pixelfx/core/rig.js posedParts). */
export function renderXianxiaExploded(pose: XianxiaPose, skinId: SkinId = "truc_co_loi") {
  const out: { name: string; res: PosedPixels; cx: number; cy: number }[] = [];
  for (const [name, pId] of Object.entries(PART)) {
    onlyPart = pId;
    const res = renderXianxiaPose(pose, skinId);
    onlyPart = 0;
    if (!res.n) continue;
    let cx = 0, cy = 0;
    for (let i = 0; i < res.n; i++) { cx += res.xs[i]; cy += res.ys[i]; }
    out.push({ name, res, cx: cx / res.n, cy: cy / res.n });
  }
  return out;
}

/** 3D Skeleton joints & bones for X-Ray overlay (matching pixelfx/core/rig.js skeleton). */
export function xianxiaSkeleton(pose: XianxiaPose) {
  const S = solve(pose);
  const q = S.q;
  const whole = (q.yaw ?? 0) + (q.face === -1 ? Math.PI : 0);
  if (whole) turnAll(S, whole);
  const { B, armN, armF, legN, legF, sN, sF, hipN, hipF } = S;
  const at = (f: BoneFrame, v: V3) => add(f.t, mv(f.R, v));
  const raw: Record<string, V3> = {
    pelvis: B.pelvis.t, waist: B.waist.t, chest: B.chest.t, neck: B.neck.t, head: B.head.t,
    crown: at(B.head, [0, 4.6, 0]),
    shoulderN: sN, elbowN: armN.joint, handN: armN.end,
    shoulderF: sF, elbowF: armF.joint, handF: armF.end,
    hipN, kneeN: legN.joint, ankleN: legN.end, toeN: at(B.footN, [4.5, -1.1, 0]),
    hipF, kneeF: legF.joint, ankleF: legF.end, toeF: at(B.footF, [4.5, -1.1, 0]),
  };
  const joints: Record<string, V3> = {};
  for (const [k, v] of Object.entries(raw)) joints[k] = [v[0], -v[1], v[2]];
  const bones: [string, string][] = [
    ["pelvis", "waist"], ["waist", "chest"], ["chest", "neck"], ["neck", "head"], ["head", "crown"],
    ["chest", "shoulderN"], ["shoulderN", "elbowN"], ["elbowN", "handN"],
    ["chest", "shoulderF"], ["shoulderF", "elbowF"], ["elbowF", "handF"],
    ["pelvis", "hipN"], ["hipN", "kneeN"], ["kneeN", "ankleN"], ["ankleN", "toeN"],
    ["pelvis", "hipF"], ["hipF", "kneeF"], ["kneeF", "ankleF"], ["ankleF", "toeF"],
  ];
  return { joints, bones };
}

/** Blit a PosedPixels result directly into a pixelfx Frame's color & light buffers. */
export function blitPosedToFrame(
  frame: { w: number; h: number; ox: number; oy: number; color: Uint32Array; light: Uint32Array },
  res: PosedPixels,
  x: number,
  y: number,
  opts?: { tint?: number; alpha?: number; glowScale?: number }
) {
  const bx = Math.round(x - frame.ox), by = Math.round(y - frame.oy);
  const tint = opts?.tint ?? 0;
  const alpha = opts?.alpha ?? 1;
  const glowScale = opts?.glowScale ?? 0.55;
  const w = frame.w, h = frame.h;

  for (let i = 0; i < res.n; i++) {
    const px = bx + res.xs[i], py = by + res.ys[i];
    if (px < 0 || py < 0 || px >= w || py >= h) continue;
    // Bayer 2x2 dither for ghost after-images
    if (alpha < 0.99) {
      const b = ((px & 1) * 2 + (py & 1) * 3) % 4;
      if (b / 4 >= alpha) continue;
    }
    const idx = py * w + px;
    frame.color[idx] = tint ? tint : res.color[i];
    if (res.glow[i] && glowScale > 0) {
      const g = res.glow[i];
      const gr = Math.min(255, ((g & 255) * glowScale) | 0);
      const gg = Math.min(255, (((g >>> 8) & 255) * glowScale) | 0);
      const gb = Math.min(255, (((g >>> 16) & 255) * glowScale) | 0);
      // Additive write into pixelfx frame.light
      const cur = frame.light[idx];
      const nr = Math.min(255, (cur & 255) + gr);
      const ng = Math.min(255, ((cur >>> 8) & 255) + gg);
      const nb = Math.min(255, ((cur >>> 16) & 255) + gb);
      frame.light[idx] = rgb(nr, ng, nb);
    }
  }
}
