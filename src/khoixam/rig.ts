import type { ActionMode, FootMode, RigMetrics, WeaponMode } from './types';

export const DEG = Math.PI / 180;

export interface Vec2 {
  x: number;
  y: number;
}

export interface RigPose {
  x: number;
  y: number;
  pelvis: number;
  torso: number;
  head: number;
  aN: [number, number, number]; // shoulder, elbow, wrist (deg from straight down, + forward)
  aF: [number, number, number];
  lN: [number, number, number]; // hip, knee, ankle
  lF: [number, number, number];
  w: number; // weapon local deg
  bowPull: number;
  ik: 'none' | 'spear_2h' | 'bow_draw' | 'sword_2h';
  rideSword?: boolean;
}

export interface Keyframe {
  d: number;
  ease: 'io' | 'snap' | 'out' | 'lin';
  pose: RigPose;
  trail?: boolean;
  hit?: boolean;
}

export interface ComputedRig {
  pelvis: Vec2;
  chest: Vec2;
  neck: Vec2;
  head: Vec2;
  headTop: Vec2;
  shN: Vec2;
  elN: Vec2;
  wrN: Vec2;
  hdN: Vec2;
  shF: Vec2;
  elF: Vec2;
  wrF: Vec2;
  hdF: Vec2;
  hipN: Vec2;
  knN: Vec2;
  anN: Vec2;
  ftN: Vec2;
  hipF: Vec2;
  knF: Vec2;
  anF: Vec2;
  ftF: Vec2;
  wGrip: Vec2;
  wMid: Vec2;
  wTip: Vec2;
  wAngle: number;
  bowTop?: Vec2;
  bowBot?: Vec2;
  bowNock?: Vec2;
  torsoRad: number;
  headRad: number;
  pelvisRad: number;
  bowPull: number;
  rideSword: boolean;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function ease(t: number, m: Keyframe['ease']): number {
  const x = clamp(t, 0, 1);
  if (m === 'lin') return x;
  if (m === 'io') return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  if (m === 'out') return 1 - Math.pow(1 - x, 3);
  return x < 0.25 ? 4 * x * x * x : 1 - Math.pow(1 - x, 3) * 0.92;
}

export function lerpPose(a: RigPose, b: RigPose, t: number): RigPose {
  const s = clamp(t, 0, 1);
  return {
    x: lerp(a.x, b.x, s),
    y: lerp(a.y, b.y, s),
    pelvis: lerp(a.pelvis, b.pelvis, s),
    torso: lerp(a.torso, b.torso, s),
    head: lerp(a.head, b.head, s),
    aN: [lerp(a.aN[0], b.aN[0], s), lerp(a.aN[1], b.aN[1], s), lerp(a.aN[2], b.aN[2], s)],
    aF: [lerp(a.aF[0], b.aF[0], s), lerp(a.aF[1], b.aF[1], s), lerp(a.aF[2], b.aF[2], s)],
    lN: [lerp(a.lN[0], b.lN[0], s), lerp(a.lN[1], b.lN[1], s), lerp(a.lN[2], b.lN[2], s)],
    lF: [lerp(a.lF[0], b.lF[0], s), lerp(a.lF[1], b.lF[1], s), lerp(a.lF[2], b.lF[2], s)],
    w: lerp(a.w, b.w, s),
    bowPull: lerp(a.bowPull, b.bowPull, s),
    ik: s < 0.5 ? a.ik : b.ik,
    rideSword: s < 0.5 ? a.rideSword : b.rideSword,
  };
}

function solveIK2(root: Vec2, target: Vec2, l1: number, l2: number, sign: 1 | -1): { mid: Vec2; end: Vec2 } {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const maxR = l1 + l2 - 0.5;
  const minR = Math.abs(l1 - l2) + 0.5;
  const raw = Math.hypot(dx, dy) || 0.001;
  const d = clamp(raw, minR, maxR);
  const base = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const a1 = base + sign * Math.acos(cosA);
  const mid = { x: root.x + Math.cos(a1) * l1, y: root.y + Math.sin(a1) * l1 };
  const end =
    raw > maxR ? { x: root.x + (dx / raw) * maxR, y: root.y + (dy / raw) * maxR } : { ...target };
  return { mid, end };
}

/**
 * Compute full joint hierarchy scaled cleanly to ANY RigMetrics (1:3.0 / 1:4.3 / 1:6.0)!
 * Notice: the EXACT SAME pose angles work seamlessly across all 3 proportions!
 */
export function computeRig(
  M: RigMetrics,
  pose: RigPose,
  originX: number,
  groundY: number,
  weaponMode: WeaponMode,
  footMode: FootMode,
  breath: number,
): ComputedRig {
  const standH = M.thighLen + M.shinLen + M.footH;
  const scaleMove = standH / 62;
  const pelvis: Vec2 = {
    x: originX + pose.x * scaleMove,
    y: groundY - standH + pose.y * scaleMove + breath * 1.1,
  };

  const pelvisRad = pose.pelvis * DEG;
  const torsoRad = (pose.pelvis + pose.torso) * DEG;
  const chest: Vec2 = {
    x: pelvis.x + Math.sin(torsoRad) * M.torsoLen,
    y: pelvis.y - Math.cos(torsoRad) * M.torsoLen,
  };
  const neck: Vec2 = {
    x: chest.x + Math.sin(torsoRad) * M.neckLen,
    y: chest.y - Math.cos(torsoRad) * M.neckLen,
  };
  const headRad = (pose.head + (pose.pelvis + pose.torso) * 0.35) * DEG;
  const head: Vec2 = {
    x: neck.x + Math.sin(headRad) * (M.headH * 0.45),
    y: neck.y - Math.cos(headRad) * (M.headH * 0.45),
  };
  const headTop: Vec2 = {
    x: neck.x + Math.sin(headRad) * M.headH,
    y: neck.y - Math.cos(headRad) * M.headH,
  };

  // Shoulders (3/4 heroic offset)
  const cosT = Math.cos(torsoRad);
  const sinT = Math.sin(torsoRad);
  const shN: Vec2 = {
    x: chest.x - cosT * M.shHalfW,
    y: chest.y - sinT * M.shHalfW + 3.5 + breath * 0.4,
  };
  const shF: Vec2 = {
    x: chest.x + cosT * (M.shHalfW * 0.95),
    y: chest.y + sinT * (M.shHalfW * 0.95) + 3.0 + breath * 0.4,
  };

  // Legs FK
  const calcLeg = (hipOffX: number, ang: [number, number, number]) => {
    const hip: Vec2 = {
      x: pelvis.x + Math.cos(pelvisRad) * hipOffX,
      y: pelvis.y + Math.sin(pelvisRad) * hipOffX + 2.5,
    };
    const a1 = Math.PI / 2 - ang[0] * DEG;
    const kn: Vec2 = {
      x: hip.x + Math.cos(a1) * M.thighLen,
      y: hip.y + Math.sin(a1) * M.thighLen,
    };
    const a2 = a1 - ang[1] * DEG;
    const an: Vec2 = {
      x: kn.x + Math.cos(a2) * M.shinLen,
      y: kn.y + Math.sin(a2) * M.shinLen,
    };
    // If merged11, foot follows shin cleanly; if split12, foot articulates on ankle angle!
    const ftRad = footMode === 'split12' ? -ang[2] * DEG : a2 - Math.PI * 0.5;
    const ft: Vec2 = {
      x: an.x + Math.cos(ftRad) * M.footLen,
      y: an.y + Math.sin(ftRad) * M.footLen + (footMode === 'split12' ? M.footH * 0.45 : 0),
    };
    return { hip, kn, an, ft };
  };

  const legN = calcLeg(-M.hipHalfW, pose.lN);
  const legF = calcLeg(M.hipHalfW, pose.lF);

  // Arms FK
  const calcArm = (sh: Vec2, ang: [number, number, number]) => {
    const a1 = Math.PI / 2 - ang[0] * DEG;
    const el: Vec2 = {
      x: sh.x + Math.cos(a1) * M.upperArmLen,
      y: sh.y + Math.sin(a1) * M.upperArmLen,
    };
    const a2 = a1 - ang[1] * DEG;
    const wr: Vec2 = {
      x: el.x + Math.cos(a2) * M.forearmLen,
      y: el.y + Math.sin(a2) * M.forearmLen,
    };
    const a3 = a2 - ang[2] * DEG;
    const hd: Vec2 = {
      x: wr.x + Math.cos(a3) * M.handLen,
      y: wr.y + Math.sin(a3) * M.handLen,
    };
    return { el, wr, hd, a3 };
  };

  let armN = calcArm(shN, pose.aN);
  let armF = calcArm(shF, pose.aF);

  let wGrip: Vec2 = { ...armN.hd };
  let wAngle = armN.a3 - pose.w * DEG;
  let wLen = 58 * M.weaponScale;
  let bowTop: Vec2 | undefined;
  let bowBot: Vec2 | undefined;
  let bowNock: Vec2 | undefined;

  if (weaponMode === 'spear') {
    wLen = 82 * M.weaponScale;
    if (pose.ik === 'spear_2h') {
      const rear: Vec2 = {
        x: wGrip.x - Math.cos(wAngle) * (24 * M.weaponScale),
        y: wGrip.y - Math.sin(wAngle) * (24 * M.weaponScale),
      };
      const solved = solveIK2(shF, rear, M.upperArmLen, M.forearmLen, 1);
      const wa = Math.atan2(solved.end.y - solved.mid.y, solved.end.x - solved.mid.x);
      armF = {
        el: solved.mid,
        wr: solved.end,
        hd: { x: solved.end.x + Math.cos(wa) * M.handLen, y: solved.end.y + Math.sin(wa) * M.handLen },
        a3: wa,
      };
    }
  } else if (weaponMode === 'bow') {
    wGrip = { ...armF.hd };
    wAngle = -pose.w * DEG;
    const br = 28 * M.weaponScale;
    const pull = pose.bowPull;
    const fx = Math.cos(wAngle);
    const fy = Math.sin(wAngle);
    const px = -fy;
    const py = fx;
    bowTop = { x: wGrip.x - fx * (8 + pull * 5) - px * br, y: wGrip.y - fy * (8 + pull * 5) - py * br };
    bowBot = { x: wGrip.x - fx * (8 + pull * 5) + px * br, y: wGrip.y - fy * (8 + pull * 5) + py * br };
    const mid = { x: (bowTop.x + bowBot.x) * 0.5, y: (bowTop.y + bowBot.y) * 0.5 };
    const drawPt = { x: mid.x - fx * (pull * 22 * M.weaponScale), y: mid.y - fy * (pull * 22 * M.weaponScale) };
    if (pose.ik === 'bow_draw') {
      const solved = solveIK2(shN, drawPt, M.upperArmLen, M.forearmLen, -1);
      armN = {
        el: solved.mid,
        wr: solved.end,
        hd: { x: solved.end.x + fx * M.handLen * 0.6, y: solved.end.y + fy * M.handLen * 0.6 },
        a3: wAngle,
      };
      bowNock = { ...armN.hd };
    } else {
      bowNock = mid;
    }
  } else if (weaponMode === 'sword' && pose.ik === 'sword_2h') {
    const off: Vec2 = { x: wGrip.x - Math.cos(wAngle) * 6, y: wGrip.y - Math.sin(wAngle) * 6 };
    const solved = solveIK2(shF, off, M.upperArmLen, M.forearmLen, 1);
    const wa = Math.atan2(solved.end.y - solved.mid.y, solved.end.x - solved.mid.x);
    armF = {
      el: solved.mid,
      wr: solved.end,
      hd: { x: solved.end.x + Math.cos(wa) * M.handLen, y: solved.end.y + Math.sin(wa) * M.handLen },
      a3: wa,
    };
  } else if (weaponMode === 'unarmed') {
    wLen = 10;
  }

  const rideSword = Boolean(pose.rideSword && weaponMode === 'sword');
  if (rideSword) {
    wGrip = { x: (legN.an.x + legF.an.x) * 0.5 - 12, y: Math.max(legN.an.y, legF.an.y) + M.footH + 2 };
    wAngle = -0.02;
  }

  const wTip: Vec2 =
    weaponMode === 'bow'
      ? { x: wGrip.x + Math.cos(wAngle) * 20, y: wGrip.y + Math.sin(wAngle) * 20 }
      : { x: wGrip.x + Math.cos(wAngle) * wLen, y: wGrip.y + Math.sin(wAngle) * wLen };
  const wMid: Vec2 = { x: (wGrip.x + wTip.x) * 0.5, y: (wGrip.y + wTip.y) * 0.5 };

  return {
    pelvis,
    chest,
    neck,
    head,
    headTop,
    shN,
    elN: armN.el,
    wrN: armN.wr,
    hdN: armN.hd,
    shF,
    elF: armF.el,
    wrF: armF.wr,
    hdF: armF.hd,
    hipN: legN.hip,
    knN: legN.kn,
    anN: legN.an,
    ftN: legN.ft,
    hipF: legF.hip,
    knF: legF.kn,
    anF: legF.an,
    ftF: legF.ft,
    wGrip,
    wMid,
    wTip,
    wAngle,
    bowTop,
    bowBot,
    bowNock,
    torsoRad,
    headRad,
    pelvisRad,
    bowPull: pose.bowPull,
    rideSword,
  };
}

/* ============================================================================
 *  SHARED ANIMATION LIBRARY (Works seamlessly on ALL 3 Rig Proportions!)
 * ============================================================================ */
function P(p: Partial<RigPose>): RigPose {
  return {
    x: 0,
    y: 0,
    pelvis: 2,
    torso: 3,
    head: 0,
    aN: [-22, 26, -8],
    aF: [36, 68, 12],
    lN: [-16, -14, 0],
    lF: [22, -16, 0],
    w: -18,
    bowPull: 0,
    ik: 'none',
    rideSword: false,
    ...p,
  };
}

const ANIMS: Record<WeaponMode, Record<ActionMode, Keyframe[]>> = {
  sword: {
    idle: [
      { d: 1.0, ease: 'io', pose: P({ y: 0, aN: [-24, 24, -10], aF: [38, 72, 14], w: -18 }) },
      { d: 1.0, ease: 'io', pose: P({ y: 2.2, aN: [-20, 28, -8], aF: [42, 76, 16], lN: [-17, -18, 0], lF: [23, -20, 0], w: -15 }) },
    ],
    run: [
      { d: 0.16, ease: 'lin', pose: P({ y: 4, pelvis: 14, torso: 12, head: -6, aN: [-54, 14, -16], aF: [52, 56, 12], lN: [48, -32, 10], lF: [-40, -52, -26], w: -26 }) },
      { d: 0.14, ease: 'out', pose: P({ y: -7, pelvis: 16, torso: 10, head: -6, aN: [-58, 18, -14], aF: [42, 66, 14], lN: [18, -62, -16], lF: [26, -20, 8], w: -24 }) },
      { d: 0.16, ease: 'lin', pose: P({ y: 4, pelvis: 14, torso: 12, head: -6, aN: [-50, 12, -18], aF: [58, 52, 10], lN: [-40, -52, -26], lF: [48, -32, 10], w: -28 }) },
      { d: 0.14, ease: 'out', pose: P({ y: -7, pelvis: 16, torso: 10, head: -6, aN: [-56, 16, -14], aF: [46, 62, 14], lN: [26, -20, 8], lF: [18, -62, -16], w: -24 }) },
    ],
    combo: [
      { d: 0.16, ease: 'io', pose: P({ x: -6, y: 10, pelvis: 12, torso: 12, aN: [-42, 34, -22], aF: [52, 62, 12], lN: [-26, -42, -10], lF: [42, -44, 0], w: -38 }) },
      { d: 0.13, ease: 'snap', trail: true, hit: true, pose: P({ x: 18, y: -4, pelvis: 6, torso: -6, aN: [134, 14, 14], aF: [-28, 44, 10], lN: [34, -24, 0], lF: [-28, -18, -12], w: 30 }) },
      { d: 0.15, ease: 'io', trail: true, pose: P({ x: 20, y: 4, pelvis: -4, torso: -8, aN: [152, 38, 18], aF: [46, 76, 12], lN: [22, -30, 0], lF: [-24, -28, -8], w: 42 }) },
      { d: 0.13, ease: 'snap', trail: true, hit: true, pose: P({ x: 28, y: 10, pelvis: 20, torso: 14, aN: [46, 10, -16], aF: [-38, 36, 12], lN: [44, -40, 0], lF: [-38, -22, -16], w: -22 }) },
      { d: 0.22, ease: 'out', trail: true, pose: P({ x: 14, y: -32, pelvis: -10, torso: -12, aN: [162, 24, 16], aF: [148, 34, 10], lN: [40, -76, -24], lF: [-22, -64, -26], w: 34, ik: 'sword_2h' }) },
      { d: 0.14, ease: 'snap', trail: true, hit: true, pose: P({ x: 30, y: 11, pelvis: 24, torso: 16, aN: [50, 8, -20], aF: [40, 18, -10], lN: [48, -48, 0], lF: [-44, -24, -18], w: -26, ik: 'sword_2h' }) },
      { d: 0.32, ease: 'out', pose: P({ y: 0, aN: [-24, 24, -10], aF: [38, 72, 14], w: -18 }) },
    ],
    ultimate: [
      { d: 0.3, ease: 'out', pose: P({ x: -10, y: -28, pelvis: -4, torso: -6, aN: [-16, 42, -10], aF: [144, 24, 16], lN: [14, -34, -22], lF: [-16, -46, -26], w: -20 }) },
      { d: 0.3, ease: 'io', pose: P({ x: -12, y: -34, pelvis: -6, torso: -8, aN: [126, 26, 12], aF: [134, 32, 14], lN: [18, -38, -24], lF: [-18, -50, -28], w: 22 }) },
      { d: 0.18, ease: 'snap', trail: true, hit: true, pose: P({ x: 16, y: -26, pelvis: 16, torso: 12, aN: [92, 8, 4], aF: [88, 12, 8], lN: [26, -34, -20], lF: [-30, -38, -24], w: 4 }) },
      { d: 0.36, ease: 'out', pose: P({ y: 0, aN: [-24, 24, -10], aF: [38, 72, 14], w: -18 }) },
    ],
    hover: [
      { d: 1.1, ease: 'io', pose: P({ y: -26, pelvis: 0, torso: 1, aN: [-16, 48, 6], aF: [48, 66, 16], lN: [-10, -10, -4], lF: [14, -12, -2], w: 0, rideSword: true }) },
      { d: 1.1, ease: 'io', pose: P({ y: -32, pelvis: 1, torso: 2, aN: [-14, 52, 8], aF: [52, 70, 18], lN: [-12, -12, -6], lF: [16, -14, -4], w: 0, rideSword: true }) },
    ],
  },
  spear: {
    idle: [
      { d: 1.0, ease: 'io', pose: P({ y: 2, aN: [44, 48, -6], aF: [-10, 42, 0], lN: [-20, -18, 0], lF: [26, -22, 0], w: -26, ik: 'spear_2h' }) },
      { d: 1.0, ease: 'io', pose: P({ y: 4.5, aN: [46, 52, -4], aF: [-8, 45, 0], lN: [-22, -22, 0], lF: [28, -26, 0], w: -24, ik: 'spear_2h' }) },
    ],
    run: [
      { d: 0.16, ease: 'lin', pose: P({ y: 4, pelvis: 16, torso: 12, aN: [34, 42, -14], lN: [46, -32, 8], lF: [-38, -50, -24], w: -32, ik: 'spear_2h' }) },
      { d: 0.14, ease: 'out', pose: P({ y: -6, pelvis: 18, torso: 10, aN: [38, 46, -12], lN: [18, -58, -14], lF: [26, -22, 6], w: -28, ik: 'spear_2h' }) },
      { d: 0.16, ease: 'lin', pose: P({ y: 4, pelvis: 16, torso: 12, aN: [32, 40, -16], lN: [-38, -50, -24], lF: [46, -32, 8], w: -34, ik: 'spear_2h' }) },
      { d: 0.14, ease: 'out', pose: P({ y: -6, pelvis: 18, torso: 10, aN: [38, 46, -12], lN: [26, -22, 6], lF: [18, -58, -14], w: -28, ik: 'spear_2h' }) },
    ],
    combo: [
      { d: 0.16, ease: 'io', pose: P({ x: -8, y: 10, pelvis: 10, torso: 8, aN: [-8, 94, -8], lN: [-26, -40, -8], lF: [36, -42, 0], w: 2, ik: 'spear_2h' }) },
      { d: 0.13, ease: 'snap', trail: true, hit: true, pose: P({ x: 22, y: 8, pelvis: 20, torso: 14, aN: [88, 6, 0], lN: [46, -40, 0], lF: [-44, -16, -20], w: 0, ik: 'spear_2h' }) },
      { d: 0.16, ease: 'io', trail: true, pose: P({ x: 10, y: 0, pelvis: -6, torso: -8, aN: [142, 26, 10], lN: [18, -24, 0], lF: [-22, -26, -8], w: 18, ik: 'spear_2h' }) },
      { d: 0.14, ease: 'snap', trail: true, hit: true, pose: P({ x: 24, y: 10, pelvis: 18, torso: 14, aN: [48, 10, -14], lN: [44, -40, 0], lF: [-38, -22, -16], w: -14, ik: 'spear_2h' }) },
      { d: 0.32, ease: 'out', pose: P({ y: 2, aN: [44, 48, -6], lN: [-20, -18, 0], lF: [26, -22, 0], w: -26, ik: 'spear_2h' }) },
    ],
    ultimate: [
      { d: 0.26, ease: 'out', pose: P({ x: 0, y: -36, pelvis: -12, torso: -10, aN: [154, 22, 16], lN: [34, -64, -24], lF: [-24, -56, -26], w: -54, ik: 'spear_2h' }) },
      { d: 0.15, ease: 'snap', trail: true, hit: true, pose: P({ x: 26, y: 12, pelvis: 24, torso: 16, aN: [74, 8, -8], lN: [50, -48, 0], lF: [-46, -24, -18], w: -10, ik: 'spear_2h' }) },
      { d: 0.36, ease: 'out', pose: P({ y: 2, aN: [44, 48, -6], lN: [-20, -18, 0], lF: [26, -22, 0], w: -26, ik: 'spear_2h' }) },
    ],
    hover: [
      { d: 1.1, ease: 'io', pose: P({ y: -24, pelvis: -2, torso: 2, aN: [46, 52, -4], lN: [-12, -26, -18], lF: [20, -34, -22], w: -34, ik: 'spear_2h' }) },
      { d: 1.1, ease: 'io', pose: P({ y: -30, pelvis: 0, torso: 3, aN: [50, 54, -2], lN: [-14, -28, -20], lF: [22, -36, -24], w: -32, ik: 'spear_2h' }) },
    ],
  },
  bow: {
    idle: [
      { d: 1.0, ease: 'io', pose: P({ y: 2, aF: [76, 14, 0], lN: [-18, -16, 0], lF: [22, -18, 0], w: -10, bowPull: 0.15, ik: 'bow_draw' }) },
      { d: 1.0, ease: 'io', pose: P({ y: 4, aF: [78, 16, 0], lN: [-20, -20, 0], lF: [24, -22, 0], w: -8, bowPull: 0.2, ik: 'bow_draw' }) },
    ],
    run: [
      { d: 0.16, ease: 'lin', pose: P({ y: 4, pelvis: 14, torso: 10, aF: [60, 20, 0], aN: [-34, 42, 0], lN: [46, -32, 8], lF: [-38, -48, -24], w: -20, bowPull: 0, ik: 'none' }) },
      { d: 0.14, ease: 'out', pose: P({ y: -6, pelvis: 16, torso: 10, aF: [66, 22, 0], aN: [-28, 48, 0], lN: [18, -58, -14], lF: [26, -22, 6], w: -18, bowPull: 0, ik: 'none' }) },
      { d: 0.16, ease: 'lin', pose: P({ y: 4, pelvis: 14, torso: 10, aF: [58, 18, 0], aN: [-38, 40, 0], lN: [-38, -48, -24], lF: [46, -32, 8], w: -22, bowPull: 0, ik: 'none' }) },
      { d: 0.14, ease: 'out', pose: P({ y: -6, pelvis: 16, torso: 10, aF: [66, 22, 0], aN: [-28, 48, 0], lN: [26, -22, 6], lF: [18, -58, -14], w: -18, bowPull: 0, ik: 'none' }) },
    ],
    combo: [
      { d: 0.28, ease: 'io', pose: P({ x: -8, y: 6, pelvis: -4, torso: 0, aF: [90, 4, 0], lN: [-24, -28, 0], lF: [30, -30, 0], w: 2, bowPull: 0.96, ik: 'bow_draw' }) },
      { d: 0.14, ease: 'snap', hit: true, pose: P({ x: -12, y: 5, pelvis: -8, torso: -2, aF: [96, 4, 0], aN: [-42, 42, 0], lN: [-24, -24, 0], lF: [28, -26, 0], w: 6, bowPull: 0.04, ik: 'none' }) },
      { d: 0.26, ease: 'out', pose: P({ x: 0, y: -24, pelvis: 4, torso: 4, aF: [84, 4, 0], lN: [32, -66, -22], lF: [-22, -56, -24], w: -8, bowPull: 0.95, ik: 'bow_draw' }) },
      { d: 0.15, ease: 'snap', hit: true, pose: P({ x: -8, y: -20, pelvis: -4, torso: 0, aF: [88, 4, 0], aN: [-44, 40, 0], lN: [26, -56, -20], lF: [-26, -50, -22], w: -4, bowPull: 0, ik: 'none' }) },
      { d: 0.34, ease: 'out', pose: P({ y: 2, aF: [76, 14, 0], lN: [-18, -16, 0], lF: [22, -18, 0], w: -10, bowPull: 0.15, ik: 'bow_draw' }) },
    ],
    ultimate: [
      { d: 0.34, ease: 'out', pose: P({ x: -10, y: -30, pelvis: -6, torso: -2, aF: [92, 2, 0], lN: [18, -36, -22], lF: [-20, -48, -26], w: 2, bowPull: 1.0, ik: 'bow_draw' }) },
      { d: 0.16, ease: 'snap', hit: true, pose: P({ x: -18, y: -26, pelvis: -12, torso: -6, aF: [100, 4, 0], aN: [-50, 36, 0], lN: [16, -34, -18], lF: [-28, -42, -22], w: 10, bowPull: 0, ik: 'none' }) },
      { d: 0.36, ease: 'out', pose: P({ y: 2, aF: [76, 14, 0], lN: [-18, -16, 0], lF: [22, -18, 0], w: -10, bowPull: 0.15, ik: 'bow_draw' }) },
    ],
    hover: [
      { d: 1.1, ease: 'io', pose: P({ y: -24, pelvis: -2, torso: 2, aF: [78, 16, 0], lN: [-10, -24, -18], lF: [18, -32, -22], w: -8, bowPull: 0.22, ik: 'bow_draw' }) },
      { d: 1.1, ease: 'io', pose: P({ y: -30, pelvis: 0, torso: 3, aF: [82, 16, 0], lN: [-12, -26, -20], lF: [20, -34, -24], w: -6, bowPull: 0.28, ik: 'bow_draw' }) },
    ],
  },
  unarmed: {
    idle: [
      { d: 1.0, ease: 'io', pose: P({ y: 2, aN: [14, 82, 12], aF: [64, 34, 16], lN: [-20, -20, 0], lF: [24, -22, 0] }) },
      { d: 1.0, ease: 'io', pose: P({ y: 4.5, aN: [18, 86, 14], aF: [68, 38, 18], lN: [-22, -24, 0], lF: [26, -26, 0] }) },
    ],
    run: [
      { d: 0.15, ease: 'lin', pose: P({ y: 4, pelvis: 16, torso: 12, aN: [-42, 64, 6], aF: [56, 56, 8], lN: [48, -32, 8], lF: [-40, -50, -24] }) },
      { d: 0.14, ease: 'out', pose: P({ y: -6, pelvis: 18, torso: 10, aN: [-12, 74, 8], aF: [24, 68, 8], lN: [20, -58, -14], lF: [26, -22, 6] }) },
      { d: 0.15, ease: 'lin', pose: P({ y: 4, pelvis: 16, torso: 12, aN: [56, 56, 8], aF: [-42, 64, 6], lN: [-40, -50, -24], lF: [48, -32, 8] }) },
      { d: 0.14, ease: 'out', pose: P({ y: -6, pelvis: 18, torso: 10, aN: [24, 68, 8], aF: [-12, 74, 8], lN: [26, -22, 6], lF: [20, -58, -14] }) },
    ],
    combo: [
      { d: 0.14, ease: 'io', pose: P({ x: 4, y: 10, pelvis: 14, torso: 10, aN: [-26, 94, 0], aF: [70, 24, 10], lN: [-24, -40, -8], lF: [42, -42, 0] }) },
      { d: 0.11, ease: 'snap', hit: true, pose: P({ x: 24, y: 7, pelvis: 20, torso: 14, aN: [92, 4, 0], aF: [-36, 72, 0], lN: [46, -38, 0], lF: [-42, -18, -18] }) },
      { d: 0.18, ease: 'snap', hit: true, pose: P({ x: 22, y: -22, pelvis: -16, torso: -12, aN: [-32, 48, 12], aF: [52, 52, 16], lN: [106, -8, -16], lF: [-24, -64, -26] }) },
      { d: 0.14, ease: 'snap', hit: true, pose: P({ x: 28, y: 8, pelvis: 24, torso: 16, aN: [92, 6, 36], aF: [86, 10, 34], lN: [48, -44, 0], lF: [-44, -18, -20] }) },
      { d: 0.34, ease: 'out', pose: P({ y: 2, aN: [14, 82, 12], aF: [64, 34, 16], lN: [-20, -20, 0], lF: [24, -22, 0] }) },
    ],
    ultimate: [
      { d: 0.32, ease: 'out', pose: P({ x: 0, y: -28, pelvis: 0, torso: 1, aN: [24, 92, 24], aF: [46, 84, 24], lN: [42, -96, -18], lF: [28, -88, -18] }) },
      { d: 0.16, ease: 'snap', hit: true, pose: P({ x: 18, y: -22, pelvis: 18, torso: 12, aN: [92, 6, 40], aF: [84, 10, 36], lN: [26, -40, -20], lF: [-28, -36, -22] }) },
      { d: 0.36, ease: 'out', pose: P({ y: 2, aN: [14, 82, 12], aF: [64, 34, 16], lN: [-20, -20, 0], lF: [24, -22, 0] }) },
    ],
    hover: [
      { d: 1.1, ease: 'io', pose: P({ y: -26, pelvis: 0, torso: 1, aN: [22, 88, 22], aF: [36, 86, 22], lN: [44, -98, -20], lF: [30, -90, -20] }) },
      { d: 1.1, ease: 'io', pose: P({ y: -32, pelvis: 0, torso: 2, aN: [26, 92, 24], aF: [40, 88, 24], lN: [46, -100, -20], lF: [32, -92, -20] }) },
    ],
  },
};

export function getFrames(weapon: WeaponMode, action: ActionMode): Keyframe[] {
  return ANIMS[weapon][action];
}

export function drawSkeletonBones(ctx: CanvasRenderingContext2D, R: ComputedRig, M: RigMetrics): void {
  ctx.save();
  const seg = (a: Vec2, b: Vec2, col: string, w = 2.1) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  const cap = (p: Vec2, r: number) => {
    ctx.strokeStyle = 'rgba(72, 232, 255, 0.72)';
    ctx.lineWidth = 1.15;
    ctx.setLineDash([2.5, 2.5]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const piv = (p: Vec2, col = '#ff4d6d') => {
    ctx.fillStyle = '#0d111a';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(p.x - 2, p.y);
    ctx.lineTo(p.x + 2, p.y);
    ctx.moveTo(p.x, p.y - 2);
    ctx.lineTo(p.x, p.y + 2);
    ctx.stroke();
  };

  // Joint-Cap overlap rings (proving 0-gap on bend!)
  cap(R.shN, M.upperArmR1);
  cap(R.elN, M.forearmR1);
  cap(R.wrN, M.handR);
  cap(R.knN, M.shinR1);
  cap(R.anN, M.shinR2);

  // Far limbs
  seg(R.chest, R.shF, '#56cfe1', 1.8);
  seg(R.shF, R.elF, '#56cfe1', 2.0);
  seg(R.elF, R.wrF, '#56cfe1', 1.8);
  seg(R.wrF, R.hdF, '#80ffdb', 1.5);
  seg(R.pelvis, R.hipF, '#56cfe1', 1.8);
  seg(R.hipF, R.knF, '#56cfe1', 2.0);
  seg(R.knF, R.anF, '#56cfe1', 1.8);
  seg(R.anF, R.ftF, '#80ffdb', 1.5);

  // Spine & Head
  seg(R.pelvis, R.chest, '#ffd166', 2.6);
  seg(R.chest, R.neck, '#ffd166', 2.2);
  seg(R.neck, R.headTop, '#ffe899', 1.8);

  // Near limbs
  seg(R.chest, R.shN, '#38e8b0', 2.0);
  seg(R.shN, R.elN, '#38e8b0', 2.4);
  seg(R.elN, R.wrN, '#38e8b0', 2.2);
  seg(R.wrN, R.hdN, '#80ffdb', 1.7);
  seg(R.pelvis, R.hipN, '#38e8b0', 2.0);
  seg(R.hipN, R.knN, '#38e8b0', 2.4);
  seg(R.knN, R.anN, '#38e8b0', 2.2);
  seg(R.anN, R.ftN, '#80ffdb', 1.7);

  // Weapon axis
  seg(R.wGrip, R.wTip, '#ff9f1c', 2.1);

  for (const p of [R.pelvis, R.chest, R.neck, R.shN, R.elN, R.wrN, R.hipN, R.knN, R.anN]) piv(p);
  for (const p of [R.shF, R.elF, R.wrF, R.hipF, R.knF, R.anF]) piv(p, '#56cfe1');
  piv(R.wGrip, '#ff9f1c');
  ctx.restore();
}
