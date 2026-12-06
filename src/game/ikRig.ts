import { WeaponClass } from './catalog';
import { ActionState } from './physics';

export interface Vec2 {
  x: number;
  y: number;
}

export interface IKChainResult {
  root: Vec2;
  mid: Vec2;
  end: Vec2;
  ang1: number; // world angle root -> mid
  ang2: number; // world angle mid -> end
}

/**
 * Exact analytic 2-Bone IK solver in 2D screen space (+X right, +Y down).
 * bendDir = -1 for legs (knees bend forward +X); bendDir = +1 for arms (elbows bend down/back).
 */
export function solve2BoneIK(
  rootX: number,
  rootY: number,
  targetX: number,
  targetY: number,
  len1: number,
  len2: number,
  bendDir: 1 | -1,
): IKChainResult {
  const dx = targetX - rootX;
  const dy = targetY - rootY;
  const rawDist = Math.hypot(dx, dy);
  const minDist = Math.abs(len1 - len2) + 1.5;
  const maxDist = len1 + len2 - 0.8;
  const dist = Math.max(minDist, Math.min(maxDist, rawDist || 0.001));

  const base = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist)));
  const angA = Math.acos(cosA);
  const ang1 = base + bendDir * angA;

  const midX = rootX + Math.cos(ang1) * len1;
  const midY = rootY + Math.sin(ang1) * len1;
  const endX = rootX + (dx / (rawDist || 1)) * dist;
  const endY = rootY + (dy / (rawDist || 1)) * dist;
  const ang2 = Math.atan2(endY - midY, endX - midX);

  return {
    root: { x: rootX, y: rootY },
    mid: { x: midX, y: midY },
    end: { x: endX, y: endY },
    ang1,
    ang2,
  };
}

export interface Rig18Pose {
  // Core spine & secondary physics
  pelvisX: number;
  pelvisY: number;
  pelvisRot: number;
  chestLean: number;
  headNod: number;
  gourdRot: number;
  wholeSpin: number;
  spinCenterY: number;

  // IK Target positions in 224x300 local puppet space (footY = 284, centerX = 111)
  ankleF: Vec2;
  ankleB: Vec2;
  footFAng: number;
  footBAng: number;
  handF: Vec2; // near-camera hand (sword grip / bowstring pull / spear rear grip)
  handB: Vec2; // far/lead hand (bow riser hold / spear front guide / sword seal)
  elbowFBend: 1 | -1;
  elbowBBend: 1 | -1;

  // Weapon-specific parameters
  swordWristTilt: number;
  bowAngle: number;
  bowDraw: number; // 0 = slack, 1 = fully drawn string to cheek!
  showNockedArrow: boolean;
  spearSpinAngle: number | null; // non-null during spinning spear skill
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Generates full 18-joint Spine-grade IK pose targets for Kiếm · Cung · Giáo.
 * Every state drives real hip-knee-ankle and shoulder-elbow-wrist 2-Bone IK!
 */
export function computeRig18Pose(
  weaponClass: WeaponClass,
  action: ActionState,
  actionTime: number,
  time: number,
  vx: number,
): Rig18Pose {
  const breath = Math.sin(time * 3.6);
  const pose: Rig18Pose = {
    pelvisX: 111,
    pelvisY: 132 + breath * 1.8,
    pelvisRot: 0,
    chestLean: breath * 0.015,
    headNod: Math.sin(time * 3.6 - 0.5) * 0.025,
    gourdRot: Math.sin(time * 3.6 - 1.1) * 0.08 - Math.max(-0.35, Math.min(0.35, vx / 650)),
    wholeSpin: 0,
    spinCenterY: 178,
    ankleF: { x: 95, y: 265 },
    ankleB: { x: 125, y: 260 },
    footFAng: 0,
    footBAng: 0,
    handF: { x: 88, y: 155 },
    handB: { x: 160, y: 124 },
    elbowFBend: 1,
    elbowBBend: 1,
    swordWristTilt: 0.78,
    bowAngle: 0,
    bowDraw: 0,
    showNockedArrow: false,
    spearSpinAngle: null,
  };

  // === CLASS IDLE STANCES ===
  if (action === 'idle') {
    if (weaponClass === 'bow') {
      pose.pelvisY = 135 + breath * 1.6;
      pose.chestLean = 0.04;
      pose.ankleF = { x: 90, y: 265 };
      pose.ankleB = { x: 132, y: 262 };
      pose.handB = { x: 168, y: 98 + breath * 1.5 }; // Lead hand holds bow slightly raised ready!
      pose.handF = { x: 122, y: 114 + breath * 1.2 }; // Near hand hovers near bowstring!
      pose.bowAngle = -0.10;
      pose.bowDraw = 0.14;
      pose.showNockedArrow = true;
    } else if (weaponClass === 'spear') {
      pose.pelvisY = 138 + breath * 1.8;
      pose.chestLean = 0.08;
      pose.ankleF = { x: 86, y: 265 };
      pose.ankleB = { x: 138, y: 262 };
      pose.handF = { x: 88, y: 134 + breath * 1.5 }; // Rear grip at waist
      pose.handB = { x: 148, y: 106 + breath * 1.5 }; // Front guide hand forward-high
    } else {
      // Sword / Unarmed Xianxia guard stance
      pose.handF = { x: 88, y: 154 + breath * 1.5 };
      pose.handB = { x: 158, y: 123 + breath * 1.8 };
      pose.swordWristTilt = 0.85 + breath * 0.03;
    }
    return pose;
  }

  // === TRUE GROUNDED 2-BONE IK RUNNING GAIT (VISIBLE KNEE & ANKLE BENDING!) ===
  if (action === 'run') {
    const p = time * 11.8;
    const sF = Math.sin(p);
    const cF = Math.cos(p);
    const sB = Math.sin(p + Math.PI);
    const cB = Math.cos(p + Math.PI);

    // Pelvis bobs dynamically twice per stride cycle + athletic forward lean
    pose.pelvisY = 142 - Math.abs(sF) * 10;
    pose.pelvisRot = 0.06;
    pose.chestLean = 0.22 + Math.sin(p * 2) * 0.03;
    pose.headNod = -0.14;
    pose.gourdRot = -0.36 + Math.sin(p * 2 - 0.7) * 0.22;

    // Foot stride ellipses: when swinging forward (c > 0), foot lifts high -> KNEE BENDS 95°!
    // When pushing back on ground (c <= 0), foot stays flat on floorY=265!
    const liftF = Math.max(0, cF) * 44;
    const liftB = Math.max(0, cB) * 44;
    pose.ankleF = { x: 108 + sF * 44, y: 265 - liftF };
    pose.ankleB = { x: 108 + sB * 44, y: 262 - liftB };
    pose.footFAng = cF > 0 ? 0.38 * cF : -0.12 * Math.max(0, -sF);
    pose.footBAng = cB > 0 ? 0.38 * cB : -0.12 * Math.max(0, -sB);

    if (weaponClass === 'bow') {
      pose.handB = { x: 162 + sB * 7, y: 106 + Math.abs(sF) * 4 };
      pose.handF = { x: 96 + sF * 14, y: 136 - sF * 8 };
      pose.bowAngle = -0.22;
      pose.bowDraw = 0;
    } else if (weaponClass === 'spear') {
      // Carry spear cleanly diagonally across body with BOTH IK hands!
      pose.handF = { x: 76 + sF * 6, y: 132 + Math.abs(sF) * 5 };
      pose.handB = { x: 142 + sF * 6, y: 118 + Math.abs(sF) * 5 };
    } else {
      // Heroic Xianxia trailing sword arm + pumping front arm!
      pose.handF = { x: 64 + sF * 12, y: 132 - sF * 8 };
      pose.handB = { x: 152 + sB * 18, y: 120 - sB * 12 };
      pose.swordWristTilt = -2.15;
    }
    return pose;
  }

  // === JUMP / DOUBLE JUMP / FALL / WALL SLIDE / ROLL ===
  if (action === 'jump' || action === 'doubleJump') {
    pose.pelvisY = 128;
    pose.chestLean = 0.14;
    pose.headNod = -0.12;
    pose.gourdRot = 0.32;
    pose.ankleF = { x: 122, y: 224 }; // Front knee tucked high!
    pose.ankleB = { x: 86, y: 256 };  // Rear leg trailing!
    pose.footFAng = 0.45;
    pose.footBAng = 0.35;
    pose.handF = { x: 78, y: 116 };
    pose.handB = { x: 162, y: 92 };
    pose.swordWristTilt = 1.45;
    if (action === 'doubleJump' && actionTime < 0.30) {
      pose.wholeSpin = (actionTime / 0.30) * Math.PI * 2;
    }
    return pose;
  }

  if (action === 'fall') {
    pose.pelvisY = 126;
    pose.chestLean = -0.05;
    pose.gourdRot = -0.45;
    pose.ankleF = { x: 116, y: 242 };
    pose.ankleB = { x: 96, y: 260 };
    pose.footFAng = 0.35;
    pose.footBAng = 0.25;
    pose.handF = { x: 66, y: 96 };
    pose.handB = { x: 164, y: 84 };
    pose.swordWristTilt = 1.1;
    return pose;
  }

  if (action === 'wallSlide') {
    pose.pelvisY = 136;
    pose.chestLean = -0.12;
    pose.ankleF = { x: 118, y: 238 };
    pose.ankleB = { x: 98, y: 262 };
    pose.handF = { x: 80, y: 124 };
    pose.handB = { x: 160, y: 74 };
    return pose;
  }

  if (action === 'roll') {
    const p = Math.min(1, actionTime / 0.34);
    pose.pelvisY = 186;
    pose.chestLean = 0.55;
    pose.ankleF = { x: 126, y: 236 };
    pose.ankleB = { x: 92, y: 242 };
    pose.handF = { x: 122, y: 168 };
    pose.handB = { x: 144, y: 158 };
    pose.wholeSpin = p * Math.PI * 2;
    pose.spinCenterY = 205;
    return pose;
  }

  if (action === 'parry') {
    pose.pelvisY = 144;
    pose.chestLean = -0.08;
    pose.ankleF = { x: 80, y: 265 };
    pose.ankleB = { x: 142, y: 262 };
    pose.handF = { x: 132, y: 102 };
    pose.handB = { x: 148, y: 112 };
    pose.swordWristTilt = 0.35;
    pose.bowAngle = -0.25;
    return pose;
  }

  // === BOW CLASS 18-JOINT IK MOVESET (LIVE BOWSTRING + KNEELING CROUCH SHOT!) ===
  if (weaponClass === 'bow') {
    if (action === 'attack1' || action === 'attack2') {
      const dur = action === 'attack2' ? 0.36 : 0.30;
      const p = Math.min(1, actionTime / dur);
      const releaseT = 0.56;
      const draw = p < releaseT ? easeOutCubic(p / releaseT) : Math.max(0, 1 - (p - releaseT) / 0.16);

      pose.pelvisY = 142 + (action === 'attack2' ? 6 : 0);
      pose.chestLean = lerp(-0.02, -0.08, draw);
      pose.headNod = 0.04;
      pose.ankleF = { x: 78, y: 265 };
      pose.ankleB = { x: 148, y: 262 };
      // Lead arm extends STRAIGHT toward target holding the bow!
      pose.handB = { x: 178, y: pose.pelvisY - 46 - (action === 'attack2' ? 6 : 0) };
      // Pulling arm draws string cleanly back to jaw/cheek, then follows through level behind shoulder!
      pose.handF = p < releaseT
        ? { x: lerp(152, 108, draw), y: lerp(pose.pelvisY - 42, pose.pelvisY - 44, draw) }
        : { x: lerp(108, 92, Math.min(1, (p - releaseT) * 3)), y: lerp(pose.pelvisY - 44, pose.pelvisY - 30, Math.min(1, (p - releaseT) * 3)) };
      pose.bowAngle = action === 'attack2' ? -0.07 : 0;
      pose.bowDraw = draw;
      pose.showNockedArrow = p < releaseT + 0.03;
      return pose;
    }

    if (action === 'attack3') {
      // SIGNATURE 18-JOINT SHOWCASE: DEEP KNEELING SNIPER SHOT!
      const p = Math.min(1, actionTime / 0.48);
      const drop = easeOutCubic(Math.min(1, p / 0.25));
      const releaseT = 0.60;
      const draw = p < releaseT ? easeOutCubic(p / releaseT) : Math.max(0, 1 - (p - releaseT) / 0.16);

      pose.pelvisY = lerp(136, 184, drop);
      pose.chestLean = lerp(0.05, 0.12, drop);
      pose.headNod = -0.06;
      pose.gourdRot = 0.28 * drop;
      pose.ankleF = { x: lerp(95, 144, drop), y: 265 };
      pose.ankleB = { x: lerp(125, 68, drop), y: 263 };
      pose.footFAng = 0;
      pose.footBAng = lerp(0, 0.72, drop);
      pose.handB = { x: 180, y: pose.pelvisY - 42 };
      pose.handF = p < releaseT
        ? { x: lerp(152, 108, draw), y: pose.pelvisY - 42 }
        : { x: lerp(108, 92, Math.min(1, (p - releaseT) * 3)), y: pose.pelvisY - 30 };
      pose.bowAngle = -0.04;
      pose.bowDraw = draw;
      pose.showNockedArrow = p < releaseT + 0.03;
      return pose;
    }

    if (action === 'skill') {
      // TAM TIỄN LIÊN CHÂU — Heroic airborne/leaping 3-Arrow Volley!
      const p = Math.min(1, actionTime / 0.50);
      const releaseT = 0.48;
      const draw = p < releaseT ? easeOutCubic(p / releaseT) : Math.max(0, 1 - (p - releaseT) / 0.18);
      const arc = Math.sin(p * Math.PI);

      pose.pelvisY = 128 - arc * 26;
      pose.chestLean = -0.14;
      pose.ankleF = { x: 126, y: 226 - arc * 16 };
      pose.ankleB = { x: 84, y: 252 - arc * 10 };
      pose.footFAng = 0.45;
      pose.footBAng = 0.35;
      pose.handB = { x: 180, y: pose.pelvisY - 44 };
      pose.handF = p < releaseT
        ? { x: lerp(150, 106, draw), y: pose.pelvisY - 44 }
        : { x: 92, y: pose.pelvisY - 30 };
      pose.bowAngle = -0.10;
      pose.bowDraw = draw;
      pose.showNockedArrow = p < releaseT + 0.03;
      return pose;
    }
  }

  // === SPEAR CLASS 18-JOINT IK MOVESET (TWO-HANDED SHAFT LOCK + DEEP 95° LUNGE!) ===
  if (weaponClass === 'spear') {
    if (action === 'attack1') {
      // Song Thủ Đâm Thẳng (Two-Handed Horizontal Thrust!)
      const p = Math.min(1, actionTime / 0.26);
      const thrust = p < 0.35 ? easeOutCubic(p / 0.35) : Math.max(0, 1 - (p - 0.35) / 0.65);
      pose.pelvisY = 148;
      pose.chestLean = lerp(0.06, 0.28, thrust);
      pose.ankleF = { x: 74, y: 265 };
      pose.ankleB = { x: 152, y: 262 };
      pose.handF = { x: lerp(70, 114, thrust), y: 122 };
      pose.handB = { x: lerp(130, 178, thrust), y: 118 };
      return pose;
    }

    if (action === 'attack2') {
      // Thượng Đỉnh Quét Ngang (High Overhead Polearm Chop -> Low Sweep!)
      const p = Math.min(1, actionTime / 0.28);
      const e = easeOutCubic(p);
      pose.pelvisY = 144 + e * 8;
      pose.chestLean = lerp(-0.18, 0.30, e);
      pose.ankleF = { x: 78, y: 265 };
      pose.ankleB = { x: 150, y: 262 };
      pose.handF = { x: lerp(96, 84, e), y: lerp(86, 134, e) };
      pose.handB = { x: lerp(136, 166, e), y: lerp(54, 146, e) };
      return pose;
    }

    if (action === 'attack3') {
      // SIGNATURE SPEAR SHOWCASE: HẠ BỘ XUNG PHONG ĐÂM SÂU (Deep 95° Knee Lunge Thrust!)
      const p = Math.min(1, actionTime / 0.38);
      const lunge = p < 0.42 ? easeOutCubic(p / 0.42) : Math.max(0, 1 - (p - 0.42) / 0.58);
      pose.pelvisY = lerp(142, 174, lunge);
      pose.chestLean = lerp(0.10, 0.38, lunge);
      pose.headNod = -0.18 * lunge;
      pose.gourdRot = -0.45 * lunge;
      // Wide warrior lunge: front foot planted far ahead (deep 95° knee bend!), rear leg extended straight behind!
      pose.ankleF = { x: lerp(95, 164, lunge), y: 265 };
      pose.ankleB = { x: lerp(125, 48, lunge), y: 263 };
      pose.footBAng = 0.42 * lunge;
      pose.handF = { x: lerp(72, 126, lunge), y: pose.pelvisY - 22 };
      pose.handB = { x: lerp(134, 188, lunge), y: pose.pelvisY - 24 };
      return pose;
    }

    if (action === 'skill') {
      // LONG QUYỂN BÁT TỰ (Whirlwind Spear Spin + Blazing Final Lance!)
      const p = Math.min(1, actionTime / 0.50);
      pose.pelvisY = 152;
      pose.chestLean = p < 0.65 ? 0.14 : 0.36;
      pose.ankleF = { x: 72, y: 265 };
      pose.ankleB = { x: 156, y: 262 };
      if (p < 0.65) {
        const spinP = p / 0.65;
        const ang = spinP * Math.PI * 4;
        pose.handF = { x: 122 - Math.cos(ang) * 26, y: 112 - Math.sin(ang) * 24 };
        pose.handB = { x: 122 + Math.cos(ang) * 26, y: 112 + Math.sin(ang) * 24 };
        pose.spearSpinAngle = ang;
      } else {
        pose.handF = { x: 124, y: 122 };
        pose.handB = { x: 188, y: 120 };
      }
      return pose;
    }
  }

  // === SWORD CLASS 18-JOINT IK MOVESET (DEAD CELLS SNAPPY CLEAVE / UPPERCUT / LUNGE!) ===
  if (action === 'attack1') {
    const p = Math.min(1, actionTime / 0.24);
    const e = easeOutCubic(p);
    pose.pelvisY = 142 + e * 8;
    pose.chestLean = lerp(-0.18, 0.34, e);
    pose.headNod = -0.10;
    pose.ankleF = { x: 76, y: 265 };
    pose.ankleB = { x: 148, y: 262 };
    // Sword arm winds up high behind head (elbow bent!) then cleaves sharply forward-down!
    pose.handF = { x: lerp(72, 160, e), y: lerp(42, 146, e) };
    pose.handB = { x: 96, y: 126 }; // Off-hand Sword Finger Seal near hip!
    pose.swordWristTilt = lerp(-1.25, 2.35, e);
    return pose;
  }

  if (action === 'attack2') {
    const p = Math.min(1, actionTime / 0.24);
    const e = easeOutCubic(p);
    pose.pelvisY = 148 - e * 10;
    pose.chestLean = lerp(0.28, -0.12, e);
    pose.ankleF = { x: 82, y: 265 };
    pose.ankleB = { x: 148, y: 262 };
    // Rising Reverse Uppercut Slash!
    pose.handF = { x: lerp(118, 152, e), y: lerp(158, 48, e) };
    pose.handB = { x: 92, y: 116 };
    pose.swordWristTilt = lerp(2.55, -0.45, e);
    return pose;
  }

  if (action === 'attack3') {
    // Deep 90°-Knee Sword Lunge Finisher!
    const p = Math.min(1, actionTime / 0.34);
    const lunge = p < 0.45 ? easeOutCubic(p / 0.45) : Math.max(0, 1 - (p - 0.45) / 0.55);
    pose.pelvisY = lerp(142, 168, lunge);
    pose.chestLean = lerp(0.10, 0.36, lunge);
    pose.ankleF = { x: lerp(95, 160, lunge), y: 265 };
    pose.ankleB = { x: lerp(125, 52, lunge), y: 263 };
    pose.footBAng = 0.40 * lunge;
    pose.handF = { x: lerp(78, 174, lunge), y: pose.pelvisY - 26 };
    pose.handB = { x: 86, y: pose.pelvisY - 20 };
    pose.swordWristTilt = 1.57; // Razor horizontal forward thrust!
    return pose;
  }

  // Sword Skill: Kiếm Khí Toàn Lực
  const p = Math.min(1, actionTime / 0.46);
  const e = easeOutCubic(p);
  pose.pelvisY = 146 - Math.sin(p * Math.PI) * 18;
  pose.chestLean = lerp(-0.22, 0.38, e);
  pose.ankleF = { x: 146, y: 265 };
  pose.ankleB = { x: 64, y: 262 };
  pose.handF = { x: lerp(68, 172, e), y: lerp(40, 128, e) };
  pose.handB = { x: 92, y: 118 };
  pose.swordWristTilt = lerp(-1.4, 1.85, e);
  return pose;
}
