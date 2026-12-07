import type { Pose, RigJoints, Vec2, WeaponType } from './types';

export const DEG = Math.PI / 180;

/**
 * Master Heroic Xianxia Proportions (~1:7.1 head-to-body ratio, ZERO chibi!)
 * Total standing height = 154 rig units; Head height = 21 rig units.
 * Ground is at y = 0; upward is -Y; facing right is +X.
 */
export const BONE_LEN = {
  // Legs = 82 units (53% of height — graceful martial stance)
  thigh: 37,
  shin: 36,
  ankleH: 9,
  footBall: 10.5,
  footToe: 6.5,
  // Spine & Torso = 38 units
  torso: 38,
  hipHalfW: 5.5,
  clavicleW: 8.0,
  // Neck & Head = 30 units
  neck1: 4.5,
  neck2: 4.5,
  headH: 21,
  headW: 15.2,
  // Arms = 64 units total
  upperArm: 27,
  forearm: 25,
  hand: 9.5,
  // Weapon base lengths
  swordLen: 64,
  swordPommel: 13,
  spearLen: 88,
  spearPommel: 40,
  bowRadius: 34,
} as const;

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function easeVal(t: number, mode: 'io' | 'snap' | 'out' | 'back' | 'lin'): number {
  const x = clamp(t, 0, 1);
  if (mode === 'lin') return x;
  if (mode === 'io') return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  if (mode === 'snap') return x < 0.25 ? 4 * x * x * x : 1 - Math.pow(1 - x, 3) * 0.92;
  if (mode === 'out') return 1 - Math.pow(1 - x, 3);
  // 'back' overshoot
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

/** Underdamped spring for organic martial overshoot & follow-through */
export class Spring {
  v = 0;
  vel = 0;
  constructor(
    public k: number,
    public d: number,
    initial = 0,
  ) {
    this.v = initial;
  }
  reset(val: number): void {
    this.v = val;
    this.vel = 0;
  }
  step(target: number, dt: number): number {
    const f = (target - this.v) * this.k - this.vel * this.d;
    this.vel += f * dt;
    this.v += this.vel * dt;
    return this.v;
  }
}

/** Verlet cloth/hair/silk physics chain */
export class VerletChain {
  pts: Vec2[] = [];
  prev: Vec2[] = [];
  segLen: number;
  gravity: number;
  damping: number;
  windScale: number;

  constructor(
    count: number,
    segLen: number,
    startX: number,
    startY: number,
    gravity = 240,
    damping = 0.96,
    windScale = 1,
  ) {
    this.segLen = segLen;
    this.gravity = gravity;
    this.damping = damping;
    this.windScale = windScale;
    for (let i = 0; i < count; i++) {
      this.pts.push({ x: startX - i * segLen * 0.25, y: startY + i * segLen * 0.95 });
      this.prev.push({ x: startX - i * segLen * 0.25, y: startY + i * segLen * 0.95 });
    }
  }

  snapTo(anchor: Vec2, dirX = -0.25, dirY = 0.95): void {
    for (let i = 0; i < this.pts.length; i++) {
      const px = anchor.x + dirX * i * this.segLen;
      const py = anchor.y + dirY * i * this.segLen;
      this.pts[i].x = px;
      this.pts[i].y = py;
      this.prev[i].x = px;
      this.prev[i].y = py;
    }
  }

  update(
    anchor: Vec2,
    dt: number,
    windX: number,
    windY: number,
    groundY = 0,
    guides?: { idx: number; x: number; y: number; pull: number }[],
  ): void {
    const dt2 = dt * dt;
    this.pts[0].x = anchor.x;
    this.pts[0].y = anchor.y;
    this.prev[0].x = anchor.x;
    this.prev[0].y = anchor.y;

    for (let i = 1; i < this.pts.length; i++) {
      const p = this.pts[i];
      const o = this.prev[i];
      const vx = (p.x - o.x) * this.damping;
      const vy = (p.y - o.y) * this.damping;
      o.x = p.x;
      o.y = p.y;
      const wave = Math.sin(performance.now() * 0.0045 + i * 0.7) * 16 * this.windScale;
      p.x += vx + (windX * this.windScale + wave) * dt2;
      p.y += vy + (this.gravity + windY * this.windScale) * dt2;
    }

    if (guides) {
      for (const g of guides) {
        if (g.idx > 0 && g.idx < this.pts.length) {
          this.pts[g.idx].x = lerp(this.pts[g.idx].x, g.x, g.pull);
          this.pts[g.idx].y = lerp(this.pts[g.idx].y, g.y, g.pull);
        }
      }
    }

    // Distance constraints (5 iterations for crisp silk stiffness)
    for (let iter = 0; iter < 5; iter++) {
      this.pts[0].x = anchor.x;
      this.pts[0].y = anchor.y;
      for (let i = 1; i < this.pts.length; i++) {
        const a = this.pts[i - 1];
        const b = this.pts[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const diff = (dist - this.segLen) / dist;
        if (i === 1) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.45;
          a.y += dy * diff * 0.45;
          b.x -= dx * diff * 0.55;
          b.y -= dy * diff * 0.55;
        }
        if (b.y > groundY - 1.5) b.y = groundY - 1.5;
      }
    }
  }
}

/** Analytical 2-bone Inverse Kinematics solver */
export function solveIK2(
  root: Vec2,
  target: Vec2,
  l1: number,
  l2: number,
  bendSign: 1 | -1,
): { mid: Vec2; end: Vec2 } {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const maxReach = l1 + l2 - 0.5;
  const minReach = Math.abs(l1 - l2) + 0.5;
  const rawDist = Math.hypot(dx, dy) || 0.001;
  const d = clamp(rawDist, minReach, maxReach);
  const baseAngle = Math.atan2(dy, dx);
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const angle1 = baseAngle + bendSign * Math.acos(cosA);
  const mid: Vec2 = {
    x: root.x + Math.cos(angle1) * l1,
    y: root.y + Math.sin(angle1) * l1,
  };
  const end: Vec2 =
    rawDist > maxReach
      ? { x: root.x + (dx / rawDist) * maxReach, y: root.y + (dy / rawDist) * maxReach }
      : { x: target.x, y: target.y };
  return { mid, end };
}

/** Staggered underdamped spring bank for every anatomical joint */
export class SkeletonSprings {
  x = new Spring(190, 20);
  y = new Spring(190, 20);
  pelvis = new Spring(230, 22);
  sp = new Spring(210, 20);
  ch = new Spring(195, 19);
  nk = new Spring(175, 17);
  hd = new Spring(160, 16);
  clavNX = new Spring(240, 23);
  clavNY = new Spring(240, 23);
  clavFX = new Spring(240, 23);
  clavFY = new Spring(240, 23);
  // Staggered stiffness: shoulder (230) > elbow (175) > wrist (130) for whip action!
  aN0 = new Spring(230, 21);
  aN1 = new Spring(175, 17);
  aN2 = new Spring(135, 14);
  aF0 = new Spring(230, 21);
  aF1 = new Spring(175, 17);
  aF2 = new Spring(135, 14);
  lN0 = new Spring(240, 23);
  lN1 = new Spring(200, 20);
  lN2 = new Spring(165, 17);
  lF0 = new Spring(240, 23);
  lF1 = new Spring(200, 20);
  lF2 = new Spring(165, 17);
  toeN = new Spring(180, 18);
  toeF = new Spring(180, 18);
  w = new Spring(140, 13);
  bowPull = new Spring(210, 20);

  reset(p: Pose): void {
    this.x.reset(p.x);
    this.y.reset(p.y);
    this.pelvis.reset(p.pelvis);
    this.sp.reset(p.sp);
    this.ch.reset(p.ch);
    this.nk.reset(p.nk);
    this.hd.reset(p.hd);
    this.clavNX.reset(p.clavN[0]);
    this.clavNY.reset(p.clavN[1]);
    this.clavFX.reset(p.clavF[0]);
    this.clavFY.reset(p.clavF[1]);
    this.aN0.reset(p.aN[0]);
    this.aN1.reset(p.aN[1]);
    this.aN2.reset(p.aN[2]);
    this.aF0.reset(p.aF[0]);
    this.aF1.reset(p.aF[1]);
    this.aF2.reset(p.aF[2]);
    this.lN0.reset(p.lN[0]);
    this.lN1.reset(p.lN[1]);
    this.lN2.reset(p.lN[2]);
    this.lF0.reset(p.lF[0]);
    this.lF1.reset(p.lF[1]);
    this.lF2.reset(p.lF[2]);
    this.toeN.reset(p.toeN);
    this.toeF.reset(p.toeF);
    this.w.reset(p.w);
    this.bowPull.reset(p.bowPull);
  }

  step(p: Pose, dt: number): Pose {
    return {
      x: this.x.step(p.x, dt),
      y: this.y.step(p.y, dt),
      pelvis: this.pelvis.step(p.pelvis, dt),
      sp: this.sp.step(p.sp, dt),
      ch: this.ch.step(p.ch, dt),
      nk: this.nk.step(p.nk, dt),
      hd: this.hd.step(p.hd, dt),
      clavN: [this.clavNX.step(p.clavN[0], dt), this.clavNY.step(p.clavN[1], dt)],
      clavF: [this.clavFX.step(p.clavF[0], dt), this.clavFY.step(p.clavF[1], dt)],
      aN: [
        this.aN0.step(p.aN[0], dt),
        this.aN1.step(p.aN[1], dt),
        this.aN2.step(p.aN[2], dt),
      ],
      aF: [
        this.aF0.step(p.aF[0], dt),
        this.aF1.step(p.aF[1], dt),
        this.aF2.step(p.aF[2], dt),
      ],
      lN: [
        this.lN0.step(p.lN[0], dt),
        this.lN1.step(p.lN[1], dt),
        this.lN2.step(p.lN[2], dt),
      ],
      lF: [
        this.lF0.step(p.lF[0], dt),
        this.lF1.step(p.lF[1], dt),
        this.lF2.step(p.lF[2], dt),
      ],
      toeN: this.toeN.step(p.toeN, dt),
      toeF: this.toeF.step(p.toeF, dt),
      w: this.w.step(p.w, dt),
      bowPull: clamp(this.bowPull.step(p.bowPull, dt), 0, 1.05),
      gripN: p.gripN,
      gripF: p.gripF,
      expr: p.expr,
      ikMode: p.ikMode,
      rideSword: p.rideSword,
      swordHalo: p.swordHalo,
      taijiSeal: p.taijiSeal,
    };
  }
}

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  const s = clamp(t, 0, 1);
  return {
    x: lerp(a.x, b.x, s),
    y: lerp(a.y, b.y, s),
    pelvis: lerp(a.pelvis, b.pelvis, s),
    sp: lerp(a.sp, b.sp, s),
    ch: lerp(a.ch, b.ch, s),
    nk: lerp(a.nk, b.nk, s),
    hd: lerp(a.hd, b.hd, s),
    clavN: [lerp(a.clavN[0], b.clavN[0], s), lerp(a.clavN[1], b.clavN[1], s)],
    clavF: [lerp(a.clavF[0], b.clavF[0], s), lerp(a.clavF[1], b.clavF[1], s)],
    aN: [lerp(a.aN[0], b.aN[0], s), lerp(a.aN[1], b.aN[1], s), lerp(a.aN[2], b.aN[2], s)],
    aF: [lerp(a.aF[0], b.aF[0], s), lerp(a.aF[1], b.aF[1], s), lerp(a.aF[2], b.aF[2], s)],
    lN: [lerp(a.lN[0], b.lN[0], s), lerp(a.lN[1], b.lN[1], s), lerp(a.lN[2], b.lN[2], s)],
    lF: [lerp(a.lF[0], b.lF[0], s), lerp(a.lF[1], b.lF[1], s), lerp(a.lF[2], b.lF[2], s)],
    toeN: lerp(a.toeN, b.toeN, s),
    toeF: lerp(a.toeF, b.toeF, s),
    w: lerp(a.w, b.w, s),
    bowPull: lerp(a.bowPull, b.bowPull, s),
    gripN: s < 0.5 ? a.gripN : b.gripN,
    gripF: s < 0.5 ? a.gripF : b.gripF,
    expr: s < 0.5 ? a.expr : b.expr,
    ikMode: s < 0.5 ? a.ikMode : b.ikMode,
    rideSword: s < 0.5 ? a.rideSword : b.rideSword,
    swordHalo: lerp(a.swordHalo ?? 0, b.swordHalo ?? 0, s),
    taijiSeal: lerp(a.taijiSeal ?? 0, b.taijiSeal ?? 0, s),
  };
}

/**
 * Compute all 37 real anatomical body joints + weapon joints from Pose.
 * Convention:
 *   Joint angles for limbs are specified relative to straight-down (+PI/2),
 *   where POSITIVE angle swings limb FORWARD (+X / counter-clockwise in Canvas Y-down).
 */
export function computeRig(
  pose: Pose,
  originX: number,
  groundY: number,
  weaponType: WeaponType,
  breath: number,
): RigJoints {
  const pelvis: Vec2 = {
    x: originX + pose.x,
    y: groundY - 82 + pose.y + breath * 0.9,
  };

  // 6-segment Bézier spine from pelvis -> chest
  const pelvisRad = pose.pelvis * DEG;
  const spRad = (pose.pelvis + pose.sp) * DEG;
  const chRad = (pose.pelvis + pose.sp + pose.ch) * DEG;

  const p0 = pelvis;
  const p1: Vec2 = {
    x: p0.x + Math.sin(pelvisRad) * (BONE_LEN.torso * 0.36),
    y: p0.y - Math.cos(pelvisRad) * (BONE_LEN.torso * 0.36),
  };
  const p2: Vec2 = {
    x: p1.x + Math.sin(spRad) * (BONE_LEN.torso * 0.34),
    y: p1.y - Math.cos(spRad) * (BONE_LEN.torso * 0.34),
  };
  const chest: Vec2 = {
    x: p2.x + Math.sin(chRad) * (BONE_LEN.torso * 0.32),
    y: p2.y - Math.cos(chRad) * (BONE_LEN.torso * 0.32),
  };

  const spine: Vec2[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const u = 1 - t;
    spine.push({
      x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * chest.x,
      y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * chest.y,
    });
  }

  const torsoRad = Math.atan2(chest.y - pelvis.y, chest.x - pelvis.x);

  // 2-segment neck + gaze-stabilizing head
  const neckBase: Vec2 = {
    x: chest.x + Math.sin(chRad) * 2.5,
    y: chest.y - Math.cos(chRad) * 2.5,
  };
  const nk1Rad = chRad + pose.nk * 0.45 * DEG;
  const nk2Rad = chRad + pose.nk * DEG;
  const neckMid: Vec2 = {
    x: neckBase.x + Math.sin(nk1Rad) * BONE_LEN.neck1,
    y: neckBase.y - Math.cos(nk1Rad) * BONE_LEN.neck1,
  };
  const headBase: Vec2 = {
    x: neckMid.x + Math.sin(nk2Rad) * BONE_LEN.neck2,
    y: neckMid.y - Math.cos(nk2Rad) * BONE_LEN.neck2,
  };
  // Gaze stabilization dampens extreme torso lean slightly for noble head posture
  const headTilt = (pose.hd + (pose.pelvis + pose.sp + pose.ch) * 0.28 + pose.nk * 0.5) * DEG;
  const headCenter: Vec2 = {
    x: headBase.x + Math.sin(headTilt) * (BONE_LEN.headH * 0.48),
    y: headBase.y - Math.cos(headTilt) * (BONE_LEN.headH * 0.48),
  };
  const headTop: Vec2 = {
    x: headBase.x + Math.sin(headTilt) * BONE_LEN.headH,
    y: headBase.y - Math.cos(headTilt) * BONE_LEN.headH,
  };

  // Dual Clavicles & Shoulders (3/4 heroic view: near shoulder slightly back-left, far shoulder slightly forward-right)
  const cosC = Math.cos(chRad);
  const sinC = Math.sin(chRad);
  const clavN: Vec2 = {
    x: chest.x - cosC * 3.5 + pose.clavN[0] * 0.5,
    y: chest.y - sinC * 3.5 + 3.5 + pose.clavN[1] * 0.5,
  };
  const clavF: Vec2 = {
    x: chest.x + cosC * 4.5 + pose.clavF[0] * 0.5,
    y: chest.y + sinC * 4.5 + 3.0 + pose.clavF[1] * 0.5,
  };
  const shN: Vec2 = {
    x: chest.x - cosC * BONE_LEN.clavicleW + pose.clavN[0],
    y: chest.y - sinC * BONE_LEN.clavicleW + 4.5 + pose.clavN[1] + breath * 0.4,
  };
  const shF: Vec2 = {
    x: chest.x + cosC * (BONE_LEN.clavicleW + 1.2) + pose.clavF[0],
    y: chest.y + sinC * (BONE_LEN.clavicleW + 1.2) + 3.5 + pose.clavF[1] + breath * 0.4,
  };

  // Legs FK (2-segment foot: ankle -> ball -> toe + heel)
  const computeLeg = (hipOffX: number, ang: [number, number, number], toeDeg: number) => {
    const hip: Vec2 = {
      x: pelvis.x + Math.cos(pelvisRad) * hipOffX,
      y: pelvis.y + Math.sin(pelvisRad) * hipOffX + 4,
    };
    const a1 = Math.PI / 2 - ang[0] * DEG;
    const kn: Vec2 = {
      x: hip.x + Math.cos(a1) * BONE_LEN.thigh,
      y: hip.y + Math.sin(a1) * BONE_LEN.thigh,
    };
    const a2 = a1 - ang[1] * DEG; // negative knee angle bends shin backward naturally
    const an: Vec2 = {
      x: kn.x + Math.cos(a2) * BONE_LEN.shin,
      y: kn.y + Math.sin(a2) * BONE_LEN.shin,
    };
    const footRad = -ang[2] * DEG;
    const hl: Vec2 = {
      x: an.x - Math.cos(footRad) * 4.5,
      y: an.y + BONE_LEN.ankleH - Math.sin(footRad) * 2.0,
    };
    const bl: Vec2 = {
      x: an.x + Math.cos(footRad) * BONE_LEN.footBall,
      y: an.y + BONE_LEN.ankleH + Math.sin(footRad) * BONE_LEN.footBall * 0.65,
    };
    const toeRad = footRad - toeDeg * DEG;
    const to: Vec2 = {
      x: bl.x + Math.cos(toeRad) * BONE_LEN.footToe,
      y: bl.y + Math.sin(toeRad) * BONE_LEN.footToe,
    };
    return { hip, kn, an, hl, bl, to };
  };

  const nearLeg = computeLeg(-BONE_LEN.hipHalfW, pose.lN, pose.toeN);
  const farLeg = computeLeg(BONE_LEN.hipHalfW, pose.lF, pose.toeF);

  // Arms FK helper
  const computeArmFK = (sh: Vec2, ang: [number, number, number]) => {
    const a1 = Math.PI / 2 - ang[0] * DEG;
    const el: Vec2 = {
      x: sh.x + Math.cos(a1) * BONE_LEN.upperArm,
      y: sh.y + Math.sin(a1) * BONE_LEN.upperArm,
    };
    const a2 = a1 - ang[1] * DEG;
    const wr: Vec2 = {
      x: el.x + Math.cos(a2) * BONE_LEN.forearm,
      y: el.y + Math.sin(a2) * BONE_LEN.forearm,
    };
    const a3 = a2 - ang[2] * DEG;
    const hd: Vec2 = {
      x: wr.x + Math.cos(a3) * (BONE_LEN.hand * 0.55),
      y: wr.y + Math.sin(a3) * (BONE_LEN.hand * 0.55),
    };
    const fg: Vec2 = {
      x: wr.x + Math.cos(a3) * BONE_LEN.hand,
      y: wr.y + Math.sin(a3) * BONE_LEN.hand,
    };
    const th: Vec2 = {
      x: hd.x + Math.cos(a3 - 0.65) * 4.2,
      y: hd.y + Math.sin(a3 - 0.65) * 4.2,
    };
    return { el, wr, hd, fg, th, wristRad: a3 };
  };

  let armN = computeArmFK(shN, pose.aN);
  let armF = computeArmFK(shF, pose.aF);

  // Compute weapon anchor & optional 2-bone IK for Spear / Bow / 2H Sword
  let wGrip: Vec2 = { ...armN.hd };
  let wAngle = armN.wristRad - pose.w * DEG;
  let wLen: number = BONE_LEN.swordLen;
  let wPom: number = BONE_LEN.swordPommel;
  let bowTop: Vec2 | undefined;
  let bowBot: Vec2 | undefined;
  let bowNock: Vec2 | undefined;

  if (weaponType === 'spear') {
    wLen = BONE_LEN.spearLen;
    wPom = BONE_LEN.spearPommel;
    if (pose.ikMode === 'spear_2h') {
      // Near hand grips mid-front shaft; far hand IK-locks onto rear shaft!
      const rearGrip: Vec2 = {
        x: wGrip.x - Math.cos(wAngle) * 28,
        y: wGrip.y - Math.sin(wAngle) * 28,
      };
      const solved = solveIK2(shF, rearGrip, BONE_LEN.upperArm, BONE_LEN.forearm, 1);
      const wrA = Math.atan2(solved.end.y - solved.mid.y, solved.end.x - solved.mid.x);
      armF = {
        el: solved.mid,
        wr: solved.end,
        hd: { x: solved.end.x + Math.cos(wrA) * 4, y: solved.end.y + Math.sin(wrA) * 4 },
        fg: { x: solved.end.x + Math.cos(wrA) * 8, y: solved.end.y + Math.sin(wrA) * 8 },
        th: { x: solved.end.x + Math.cos(wrA - 0.5) * 5, y: solved.end.y + Math.sin(wrA - 0.5) * 5 },
        wristRad: wrA,
      };
    }
  } else if (weaponType === 'bow') {
    // Far arm holds bow outstretched forward; Near arm IK-draws the string back past cheek!
    wGrip = { ...armF.hd };
    wAngle = -pose.w * DEG; // 0 = straight right (+X), -25deg = aiming upward
    wLen = 28;
    wPom = 10;
    const pull = pose.bowPull;
    const flexBack = pull * 6.5;
    const perpX = -Math.sin(wAngle);
    const perpY = Math.cos(wAngle);
    const fwdX = Math.cos(wAngle);
    const fwdY = Math.sin(wAngle);
    bowTop = {
      x: wGrip.x - fwdX * (10 + flexBack) - perpX * BONE_LEN.bowRadius,
      y: wGrip.y - fwdY * (10 + flexBack) - perpY * BONE_LEN.bowRadius,
    };
    bowBot = {
      x: wGrip.x - fwdX * (10 + flexBack) + perpX * BONE_LEN.bowRadius,
      y: wGrip.y - fwdY * (10 + flexBack) + perpY * BONE_LEN.bowRadius,
    };
    const stringMid: Vec2 = {
      x: (bowTop.x + bowBot.x) * 0.5,
      y: (bowTop.y + bowBot.y) * 0.5,
    };
    const drawTarget: Vec2 = {
      x: stringMid.x - fwdX * (pull * 27),
      y: stringMid.y - fwdY * (pull * 27),
    };
    if (pose.ikMode === 'bow_draw') {
      // High-back martial archer elbow (bendSign = -1 lifts elbow cleanly above shoulder line!)
      const solved = solveIK2(shN, drawTarget, BONE_LEN.upperArm, BONE_LEN.forearm, -1);
      const wrA = wAngle;
      armN = {
        el: solved.mid,
        wr: solved.end,
        hd: { x: solved.end.x + fwdX * 3.5, y: solved.end.y + fwdY * 3.5 },
        fg: { x: solved.end.x + fwdX * 7.5, y: solved.end.y + fwdY * 7.5 },
        th: { x: solved.end.x + fwdX * 4 - perpX * 3, y: solved.end.y + fwdY * 4 - perpY * 3 },
        wristRad: wrA,
      };
      bowNock = { ...armN.hd };
    } else {
      bowNock = stringMid;
    }
  } else if (weaponType === 'sword' && pose.ikMode === 'sword_2h') {
    const offGrip: Vec2 = {
      x: wGrip.x - Math.cos(wAngle) * 7,
      y: wGrip.y - Math.sin(wAngle) * 7,
    };
    const solved = solveIK2(shF, offGrip, BONE_LEN.upperArm, BONE_LEN.forearm, 1);
    const wrA = Math.atan2(solved.end.y - solved.mid.y, solved.end.x - solved.mid.x);
    armF = {
      el: solved.mid,
      wr: solved.end,
      hd: { x: solved.end.x + Math.cos(wrA) * 4, y: solved.end.y + Math.sin(wrA) * 4 },
      fg: { x: solved.end.x + Math.cos(wrA) * 8, y: solved.end.y + Math.sin(wrA) * 8 },
      th: { x: solved.end.x + Math.cos(wrA - 0.5) * 5, y: solved.end.y + Math.sin(wrA - 0.5) * 5 },
      wristRad: wrA,
    };
  } else if (weaponType === 'unarmed') {
    wLen = 14;
    wPom = 4;
  }

  // Ride sword beneath feet during Kiếm Tu hover/flight!
  const rideSword = Boolean(pose.rideSword && weaponType === 'sword');
  if (rideSword) {
    wGrip = {
      x: (nearLeg.bl.x + farLeg.bl.x) * 0.5 - 12,
      y: Math.max(nearLeg.bl.y, farLeg.bl.y) + 4,
    };
    wAngle = -0.03;
  }

  const wTip: Vec2 =
    weaponType === 'bow'
      ? { x: wGrip.x + Math.cos(wAngle) * 26, y: wGrip.y + Math.sin(wAngle) * 26 }
      : { x: wGrip.x + Math.cos(wAngle) * wLen, y: wGrip.y + Math.sin(wAngle) * wLen };
  const wMid: Vec2 = { x: (wGrip.x + wTip.x) * 0.5, y: (wGrip.y + wTip.y) * 0.5 };
  const wPommel: Vec2 = {
    x: wGrip.x - Math.cos(wAngle) * wPom,
    y: wGrip.y - Math.sin(wAngle) * wPom,
  };

  return {
    pelvis,
    spine,
    chest,
    neckBase,
    neckMid,
    headBase,
    headCenter,
    headTop,
    clavN,
    clavF,
    shN,
    elN: armN.el,
    wrN: armN.wr,
    hdN: armN.hd,
    fgN: armN.fg,
    thN: armN.th,
    shF,
    elF: armF.el,
    wrF: armF.wr,
    hdF: armF.hd,
    fgF: armF.fg,
    thF: armF.th,
    hipN: nearLeg.hip,
    knN: nearLeg.kn,
    anN: nearLeg.an,
    hlN: nearLeg.hl,
    blN: nearLeg.bl,
    toN: nearLeg.to,
    hipF: farLeg.hip,
    knF: farLeg.kn,
    anF: farLeg.an,
    hlF: farLeg.hl,
    blF: farLeg.bl,
    toF: farLeg.to,
    wGrip,
    wMid,
    wTip,
    wPommel,
    wAngle,
    bowTop,
    bowBot,
    bowNock,
    pelvisRad,
    torsoRad,
    neckRad: nk2Rad,
    headRad: headTilt,
    gripN: pose.gripN,
    gripF: pose.gripF,
    expr: pose.expr,
    bowPull: pose.bowPull,
    rideSword,
    swordHalo: pose.swordHalo ?? 0,
    taijiSeal: pose.taijiSeal ?? 0,
  };
}

/** Draw anatomical 37-joint skeleton + red pivot crosshairs + cyan joint-cap overlap rings */
export function drawSkeletonOverlay(ctx: CanvasRenderingContext2D, J: RigJoints): void {
  ctx.save();
  const seg = (a: Vec2, b: Vec2, color: string, w = 2.2) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  const jointCap = (p: Vec2, r: number) => {
    ctx.strokeStyle = 'rgba(72, 232, 255, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([2.5, 2.5]);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const pivot = (p: Vec2, r = 3.2, col = '#ff4d6d') => {
    ctx.fillStyle = '#0e131e';
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    // Red pivot crosshair
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x - r * 0.7, p.y);
    ctx.lineTo(p.x + r * 0.7, p.y);
    ctx.moveTo(p.x, p.y - r * 0.7);
    ctx.lineTo(p.x, p.y + r * 0.7);
    ctx.stroke();
  };

  // Joint overlap rings proving zero gap on full bend
  jointCap(J.shN, 6.2);
  jointCap(J.elN, 4.8);
  jointCap(J.wrN, 3.6);
  jointCap(J.knN, 5.6);
  jointCap(J.anN, 4.2);

  // Far limbs (cool cyan)
  seg(J.chest, J.clavF, '#56cfe1', 1.8);
  seg(J.clavF, J.shF, '#56cfe1', 1.8);
  seg(J.shF, J.elF, '#56cfe1', 2.0);
  seg(J.elF, J.wrF, '#56cfe1', 1.8);
  seg(J.wrF, J.fgF, '#72efdd', 1.5);
  seg(J.pelvis, J.hipF, '#56cfe1', 1.8);
  seg(J.hipF, J.knF, '#56cfe1', 2.2);
  seg(J.knF, J.anF, '#56cfe1', 2.0);
  seg(J.anF, J.blF, '#72efdd', 1.6);
  seg(J.blF, J.toF, '#72efdd', 1.4);

  // Spine & Head (warm gold)
  for (let i = 0; i < J.spine.length - 1; i++) {
    seg(J.spine[i], J.spine[i + 1], '#ffd166', 2.6);
  }
  seg(J.neckBase, J.neckMid, '#ffd166', 2.1);
  seg(J.neckMid, J.headBase, '#ffd166', 2.1);
  seg(J.headBase, J.headTop, '#ffe699', 1.8);

  // Near limbs (jade emerald)
  seg(J.chest, J.clavN, '#38e8b0', 2.0);
  seg(J.clavN, J.shN, '#38e8b0', 2.0);
  seg(J.shN, J.elN, '#38e8b0', 2.5);
  seg(J.elN, J.wrN, '#38e8b0', 2.2);
  seg(J.wrN, J.fgN, '#80ffdb', 1.7);
  seg(J.hdN, J.thN, '#80ffdb', 1.3);
  seg(J.pelvis, J.hipN, '#38e8b0', 2.0);
  seg(J.hipN, J.knN, '#38e8b0', 2.6);
  seg(J.knN, J.anN, '#38e8b0', 2.3);
  seg(J.anN, J.blN, '#80ffdb', 1.8);
  seg(J.blN, J.toN, '#80ffdb', 1.5);

  // Weapon bone (amber)
  seg(J.wPommel, J.wTip, '#ff9f1c', 2.2);

  // Pivot nodes
  for (const s of J.spine) pivot(s, 2.2, '#ffd166');
  pivot(J.neckMid, 2.1, '#ffd166');
  pivot(J.headBase, 2.6, '#ff4d6d');
  pivot(J.clavN, 2.2, '#38e8b0');
  pivot(J.clavF, 2.0, '#56cfe1');
  pivot(J.shN, 3.2, '#ff4d6d');
  pivot(J.elN, 3.0, '#ff4d6d');
  pivot(J.wrN, 2.6, '#ff4d6d');
  pivot(J.shF, 2.6, '#56cfe1');
  pivot(J.elF, 2.5, '#56cfe1');
  pivot(J.wrF, 2.3, '#56cfe1');
  pivot(J.hipN, 3.0, '#ff4d6d');
  pivot(J.knN, 3.0, '#ff4d6d');
  pivot(J.anN, 2.6, '#ff4d6d');
  pivot(J.blN, 2.0, '#80ffdb');
  pivot(J.hipF, 2.5, '#56cfe1');
  pivot(J.knF, 2.5, '#56cfe1');
  pivot(J.anF, 2.2, '#56cfe1');
  pivot(J.wGrip, 3.1, '#ff9f1c');

  ctx.restore();
}
