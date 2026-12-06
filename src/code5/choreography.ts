import { MOVE_DURATIONS, MoveId, WeaponKind } from './types';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface IK2Result {
  root: Vec2;
  mid: Vec2;
  end: Vec2;
  ang1: number;
  ang2: number;
}

/** Exact analytic 2-Bone IK in 2D (+X right, +Y down). bendDir: -1 knee forward, +1 elbow down/back. */
export function solveIK2D(
  rx: number,
  ry: number,
  tx: number,
  ty: number,
  l1: number,
  l2: number,
  bendDir: 1 | -1,
): IK2Result {
  const dx = tx - rx;
  const dy = ty - ry;
  const raw = Math.hypot(dx, dy);
  const d = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(l1 + l2 - 0.01, raw || 0.001));
  const base = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const ang1 = base + bendDir * Math.acos(cosA);
  const mx = rx + Math.cos(ang1) * l1;
  const my = ry + Math.sin(ang1) * l1;
  const ex = rx + (dx / (raw || 1)) * d;
  const ey = ry + (dy / (raw || 1)) * d;
  return {
    root: { x: rx, y: ry },
    mid: { x: mx, y: my },
    end: { x: ex, y: ey },
    ang1,
    ang2: Math.atan2(ey - my, ex - mx),
  };
}

/**
 * Unified 12-Principles Martial Arts Pose driving BOTH 2D (Cấp 1 & 2) and 3D (Cấp 3, 4 & 5)!
 * Normalized humanoid units: total height ≈ 1.80 units (feet at y = 0, hip ≈ 0.94, shoulder ≈ 1.42, head ≈ 1.64).
 * Facing RIGHT (+X), UP (+Y), Toward Camera (+Z).
 */
export interface MasterPose {
  move: MoveId;
  progress: number;
  phaseLabel: string;

  // Core root / spine with real 3D twist!
  pelvisX: number;
  pelvisY: number;
  pelvisPitch: number; // lean forward (+) / back (-)
  pelvisYaw: number;   // 3D hip twist (+ turns chest toward camera, - away)
  spinePitch: number;
  spineYaw: number;    // 3D shoulder coil & whip!
  headPitch: number;
  headYaw: number;
  wholeFlip: number;   // 360° somersault / dodge roll pitch

  // Foot IK targets in meters (y=0 is ground, +X forward)
  footF: Vec2; // near-camera / left leg in side view
  footB: Vec2; // far / right leg in side view
  footFPitch: number;
  footBPitch: number;

  // Hand IK targets in meters (+X forward, +Y up, +Z depth toward camera!)
  handF: Vec3; // near-camera hand (sword main hand / bowstring draw hand / spear rear grip)
  handB: Vec3; // far-side hand (bow riser hold / spear front guide / sword seal)
  elbowFBend: 1 | -1;
  elbowBBend: 1 | -1;

  // Face expression
  blink: number;       // 0 = open, 1 = closed
  browFurrow: number;  // 0 = calm, 1 = fierce martial focus!
  mouthOpen: number;   // 0..1 battle cry

  // Weapon & VFX channels
  swordPitch: number;  // 0 = straight up, +PI/2 = forward horizontal, -PI/2 = back
  swordRoll: number;   // 3D slash plane tilt
  bowPitch: number;
  bowDraw: number;     // 0..1 live taut bowstring stretch!
  showArrow: boolean;
  arrowFly: number;    // 0 = none, 0..1 flying glowing arrow progress!
  spearSpin: number | null;
  slashArc: number;    // 0..1 intensity of Mức 2 curved energy slash ribbon
  slashKind: 'cleave' | 'uppercut' | 'lunge' | 'whirl' | 'parry';
  gourdSwing: number;
  windX: number;       // cloth & hair wind impulse
  auraPulse: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOut = (t: number) => {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

/** Smooth 3-stage martial arts curve: Anticipation (0..a) -> Explosive Snap (a..b) -> Follow-through/Settle (b..1) */
function martialCurve(p: number, a: number, b: number): { k: number; phase: string } {
  if (p < a) {
    return { k: -0.22 * easeOut(p / a), phase: 'LẤY ĐÀ (Anticipation)' };
  }
  if (p < b) {
    const s = easeOut((p - a) / (b - a));
    // Slight elastic overshoot at snap peak!
    const over = Math.sin(s * Math.PI) * 0.08;
    return { k: lerp(-0.22, 1.0, s) + over, phase: 'BUNG LỰC (Snap!)' };
  }
  const r = easeInOut((p - b) / (1 - b));
  return { k: lerp(1.0, 0.88, r), phase: 'DƯ CHẤN (Follow-Through)' };
}

/** Auto-choreographed 10-move kata sequencer so all 5 levels show off their full martial range seamlessly. */
const KATA_SEQ: MoveId[] = ['run', 'attack1', 'attack2', 'attack3', 'dodge', 'jump', 'skill', 'parry', 'idle'];

export function resolveKataMove(totalTime: number): { move: MoveId; localTime: number } {
  const cycleLen = KATA_SEQ.reduce((acc, m) => acc + (m === 'run' ? 1.44 : (m === 'idle' ? 1.2 : MOVE_DURATIONS[m])), 0);
  let t = totalTime % cycleLen;
  for (const m of KATA_SEQ) {
    const dur = m === 'run' ? 1.44 : (m === 'idle' ? 1.2 : MOVE_DURATIONS[m]);
    if (t < dur) return { move: m, localTime: t };
    t -= dur;
  }
  return { move: 'idle', localTime: 0 };
}

export function computeMasterPose(
  weapon: WeaponKind,
  move: MoveId,
  moveTime: number,
  totalTime: number,
): MasterPose {
  const dur = MOVE_DURATIONS[move];
  const p = move === 'idle' || move === 'run' ? (moveTime % dur) / dur : clamp01(moveTime / dur);
  const breath = Math.sin(totalTime * 3.4);
  const blinkCycle = totalTime % 4.3;
  const blink = blinkCycle > 4.12 ? Math.sin(((blinkCycle - 4.12) / 0.18) * Math.PI) : 0;

  const pose: MasterPose = {
    move,
    progress: p,
    phaseLabel: 'HÔ HẤP LINH KHÍ',
    pelvisX: 0,
    pelvisY: 0.94 + breath * 0.015,
    pelvisPitch: 0.03,
    pelvisYaw: 0.18,
    spinePitch: breath * 0.02,
    spineYaw: 0.12,
    headPitch: -0.02 + Math.sin(totalTime * 3.4 - 0.6) * 0.025,
    headYaw: -0.10,
    wholeFlip: 0,
    footF: { x: -0.14, y: 0 },
    footB: { x: 0.18, y: 0 },
    footFPitch: 0,
    footBPitch: 0,
    handF: { x: -0.16, y: 0.94 + breath * 0.014, z: 0.16 },
    handB: { x: 0.30, y: 1.15 + breath * 0.016, z: -0.12 },
    elbowFBend: 1,
    elbowBBend: 1,
    blink,
    browFurrow: 0.15,
    mouthOpen: 0,
    swordPitch: 0.95 + breath * 0.03,
    swordRoll: 0,
    bowPitch: -0.08,
    bowDraw: 0.15,
    showArrow: false,
    arrowFly: 0,
    spearSpin: null,
    slashArc: 0,
    slashKind: 'cleave',
    gourdSwing: Math.sin(totalTime * 3.4 - 1.1) * 0.09,
    windX: -0.25 - Math.sin(totalTime * 2.5) * 0.12,
    auraPulse: 0.35 + breath * 0.12,
  };

  // === IDLE STANCES PER CLASS ===
  if (move === 'idle') {
    if (weapon === 'bow') {
      pose.pelvisYaw = -0.24;
      pose.spineYaw = -0.32;
      pose.headYaw = 0.25;
      pose.footF = { x: -0.18, y: 0 };
      pose.footB = { x: 0.22, y: 0 };
      pose.handB = { x: 0.44, y: 1.24 + breath * 0.012, z: -0.04 };
      pose.handF = { x: 0.08, y: 1.16 + breath * 0.012, z: 0.16 };
      pose.bowDraw = 0.18 + breath * 0.04;
      pose.showArrow = true;
    } else if (weapon === 'spear') {
      pose.pelvisY = 0.90 + breath * 0.014;
      pose.pelvisYaw = -0.18;
      pose.spineYaw = -0.12;
      pose.footF = { x: -0.22, y: 0 };
      pose.footB = { x: 0.26, y: 0 };
      pose.handF = { x: -0.14, y: 1.02 + breath * 0.012, z: 0.16 };
      pose.handB = { x: 0.34, y: 1.22 + breath * 0.012, z: -0.06 };
    } else {
      // Xianxia Sword Guard: near hand holds blade angled down-forward, far hand sword-finger seal!
      pose.pelvisYaw = 0.20;
      pose.spineYaw = 0.16;
      pose.handF = { x: -0.10, y: 0.96 + breath * 0.012, z: 0.18 };
      pose.handB = { x: 0.26, y: 1.20 + breath * 0.016, z: -0.10 };
      pose.swordPitch = 2.15 + breath * 0.03;
    }
    return pose;
  }

  // === ATHLETIC XIANXIA SPRINT (TRUE 95° KNEE LIFT + 3D PELVIS/SHOULDER COUNTER-TWIST!) ===
  if (move === 'run') {
    const a = p * Math.PI * 2;
    const sF = Math.sin(a), cF = Math.cos(a);
    const sB = Math.sin(a + Math.PI), cB = Math.cos(a + Math.PI);

    pose.phaseLabel = 'KHINH CÔNG CHẠY BƯỚC DÀI';
    pose.pelvisY = 0.87 + Math.abs(cF) * 0.075;
    pose.pelvisPitch = 0.24;
    pose.pelvisYaw = sF * 0.26;
    pose.spinePitch = 0.16 + Math.sin(a * 2) * 0.04;
    pose.spineYaw = -sF * 0.34; // Opposite twist to hips — true human athletics!
    pose.headPitch = -0.24;
    pose.headYaw = sF * 0.12;
    pose.browFurrow = 0.45;
    pose.gourdSwing = -0.45 + Math.sin(a * 2 - 0.8) * 0.26;
    pose.windX = -1.35 - Math.abs(sF) * 0.3;

    const liftF = Math.max(0, cF) * 0.34;
    const liftB = Math.max(0, cB) * 0.34;
    pose.footF = { x: sF * 0.38, y: liftF };
    pose.footB = { x: sB * 0.38, y: liftB };
    pose.footFPitch = cF > 0 ? 0.55 * cF : -0.20 * Math.max(0, -sF);
    pose.footBPitch = cB > 0 ? 0.55 * cB : -0.20 * Math.max(0, -sB);

    if (weapon === 'bow') {
      pose.handB = { x: 0.40 + sB * 0.06, y: 1.14 + Math.abs(cF) * 0.04, z: -0.08 };
      pose.handF = { x: -0.08 + sF * 0.14, y: 1.00 - sF * 0.06, z: 0.16 };
      pose.bowPitch = -0.28;
      pose.bowDraw = 0;
    } else if (weapon === 'spear') {
      pose.handF = { x: -0.22 + sF * 0.05, y: 1.04 + Math.abs(cF) * 0.05, z: 0.16 };
      pose.handB = { x: 0.28 + sF * 0.05, y: 1.12 + Math.abs(cF) * 0.05, z: -0.06 };
    } else {
      // Iconic Wuxia trailing sword sprint!
      pose.handF = { x: -0.34 + sF * 0.09, y: 1.02 - sF * 0.05, z: 0.18 };
      pose.handB = { x: 0.34 + sB * 0.15, y: 1.14 - sB * 0.09, z: -0.14 };
      pose.swordPitch = -2.25;
      pose.swordRoll = -0.25;
    }
    return pose;
  }

  // === ACROBATIC 360° DODGE ROLL ===
  if (move === 'dodge') {
    pose.phaseLabel = 'LĂN NÉ 360° (Invincible Roll)';
    const arc = Math.sin(p * Math.PI);
    pose.pelvisY = lerp(0.90, 0.56, arc);
    pose.pelvisPitch = 0.55;
    pose.spinePitch = 0.45;
    pose.wholeFlip = easeInOut(p) * Math.PI * 2;
    pose.footF = { x: 0.18, y: 0.32 * arc };
    pose.footB = { x: -0.16, y: 0.24 * arc };
    pose.handF = { x: 0.16, y: 0.82, z: 0.18 };
    pose.handB = { x: 0.24, y: 0.86, z: -0.16 };
    pose.browFurrow = 0.7;
    pose.windX = -2.1;
    pose.auraPulse = 0.9;
    return pose;
  }

  // === DOUBLE JUMP AERIAL FLIP ===
  if (move === 'jump') {
    pose.phaseLabel = 'KHINH CÔNG NHẢY 2 BƯỚC';
    const arc = Math.sin(p * Math.PI);
    pose.pelvisY = 0.94 + arc * 0.48;
    pose.pelvisPitch = 0.15;
    pose.spinePitch = 0.10;
    pose.wholeFlip = p > 0.25 && p < 0.80 ? easeInOut((p - 0.25) / 0.55) * Math.PI * 2 : 0;
    pose.footF = { x: 0.16, y: 0.30 + arc * 0.36 };
    pose.footB = { x: -0.20, y: 0.10 + arc * 0.30 };
    pose.footFPitch = 0.55;
    pose.footBPitch = 0.42;
    pose.handF = { x: -0.22, y: 1.24 + arc * 0.42, z: 0.18 };
    pose.handB = { x: 0.34, y: 1.38 + arc * 0.42, z: -0.14 };
    pose.swordPitch = -1.6;
    pose.windX = -1.1;
    return pose;
  }

  // === GOLDEN PARRY GUARD ===
  if (move === 'parry') {
    pose.phaseLabel = 'PHẢN ĐÒN KIM QUANG [Q]';
    const flash = Math.sin(clamp01(p / 0.55) * Math.PI);
    pose.pelvisY = 0.84;
    pose.pelvisYaw = -0.35;
    pose.spinePitch = -0.12;
    pose.spineYaw = -0.40;
    pose.headYaw = 0.35;
    pose.footF = { x: -0.24, y: 0 };
    pose.footB = { x: 0.28, y: 0 };
    pose.handF = { x: 0.28, y: 1.22, z: 0.16 };
    pose.handB = { x: 0.38, y: 1.18, z: -0.05 };
    pose.swordPitch = 0.28;
    pose.bowPitch = -0.25;
    pose.browFurrow = 0.95;
    pose.slashArc = flash;
    pose.slashKind = 'parry';
    pose.auraPulse = 0.95;
    return pose;
  }

  // === BOW CLASS CHOREOGRAPHY (3D SHOULDER ALIGNMENT + LIVE STRING + KNEELING SHOT + 3-ARROW VOLLEY) ===
  if (weapon === 'bow') {
    if (move === 'attack1' || move === 'attack2') {
      const releaseP = 0.56;
      const draw = p < releaseP ? easeOut(p / releaseP) : Math.max(0, 1 - (p - releaseP) / 0.14);
      pose.phaseLabel = p < releaseP ? 'KÉO DÂY CUNG TỤ KHÍ' : 'PHÓNG LINH TIỄN!';
      pose.pelvisY = move === 'attack2' ? 0.86 : 0.90;
      pose.pelvisYaw = -0.45;
      pose.spineYaw = lerp(-0.45, -0.78, draw);
      pose.spinePitch = lerp(0.02, -0.10, draw);
      pose.headYaw = 0.65;
      pose.footF = { x: -0.24, y: 0 };
      pose.footB = { x: 0.30, y: 0 };
      pose.handB = { x: 0.50, y: pose.pelvisY + 0.38 + (move === 'attack2' ? 0.06 : 0), z: -0.04 };
      pose.handF = p < releaseP
        ? { x: lerp(0.32, 0.04, draw), y: pose.pelvisY + 0.38, z: 0.16 }
        : { x: lerp(0.04, -0.08, clamp01((p - releaseP) * 3.5)), y: pose.pelvisY + 0.30, z: 0.22 };
      pose.bowPitch = move === 'attack2' ? -0.10 : 0;
      pose.bowDraw = draw;
      pose.showArrow = p < releaseP + 0.02;
      pose.arrowFly = p >= releaseP ? clamp01((p - releaseP) / 0.42) : 0;
      pose.browFurrow = 0.85;
      pose.windX = p >= releaseP ? -1.4 : -0.4;
      return pose;
    }

    if (move === 'attack3') {
      // SIGNATURE BOW FINISHER: DEEP 95° IK KNEELING SNIPER SHOT!
      const drop = easeOut(clamp01(p / 0.26));
      const releaseP = 0.62;
      const draw = p < releaseP ? easeOut(clamp01((p - 0.12) / (releaseP - 0.12))) : Math.max(0, 1 - (p - releaseP) / 0.14);
      pose.phaseLabel = p < releaseP ? 'QUỲ GỐI 95° NGẮM BẮN TỈA' : 'XUYÊN VÂN PHÁ GIÁP TIỄN!';
      pose.pelvisY = lerp(0.92, 0.56, drop);
      pose.pelvisPitch = lerp(0.04, 0.14, drop);
      pose.pelvisYaw = -0.42;
      pose.spineYaw = lerp(-0.35, -0.74, draw);
      pose.headYaw = 0.62;
      pose.footF = { x: lerp(-0.14, 0.34, drop), y: 0 };
      pose.footB = { x: lerp(0.18, -0.34, drop), y: 0 };
      pose.footBPitch = lerp(0, 0.95, drop);
      pose.handB = { x: 0.52, y: pose.pelvisY + 0.36, z: -0.04 };
      pose.handF = p < releaseP
        ? { x: lerp(0.32, 0.02, draw), y: pose.pelvisY + 0.36, z: 0.16 }
        : { x: -0.08, y: pose.pelvisY + 0.28, z: 0.22 };
      pose.bowDraw = draw;
      pose.showArrow = p < releaseP + 0.02;
      pose.arrowFly = p >= releaseP ? clamp01((p - releaseP) / 0.36) : 0;
      pose.browFurrow = 1.0;
      pose.auraPulse = 0.95;
      return pose;
    }

    // Bow Skill: Tam Tiễn Phá Thiên (Leaping Mid-Air 3-Arrow Volley!)
    const arc = Math.sin(p * Math.PI);
    const releaseP = 0.48;
    const draw = p < releaseP ? easeOut(p / releaseP) : Math.max(0, 1 - (p - releaseP) / 0.15);
    pose.phaseLabel = p < releaseP ? 'PHI THÂN TỤ TAM TIỄN' : 'TAM TIỄN PHÁ THIÊN [E]!';
    pose.pelvisY = 0.96 + arc * 0.34;
    pose.pelvisYaw = -0.45;
    pose.spinePitch = -0.22;
    pose.spineYaw = lerp(-0.4, -0.82, draw);
    pose.headYaw = 0.65;
    pose.footF = { x: 0.18, y: 0.28 + arc * 0.28 };
    pose.footB = { x: -0.24, y: 0.10 + arc * 0.22 };
    pose.handB = { x: 0.52, y: pose.pelvisY + 0.36, z: -0.04 };
    pose.handF = p < releaseP
      ? { x: lerp(0.32, 0.02, draw), y: pose.pelvisY + 0.36, z: 0.16 }
      : { x: -0.10, y: pose.pelvisY + 0.26, z: 0.22 };
    pose.bowPitch = -0.10;
    pose.bowDraw = draw;
    pose.showArrow = p < releaseP + 0.02;
    pose.arrowFly = p >= releaseP ? clamp01((p - releaseP) / 0.48) : 0;
    pose.browFurrow = 1.0;
    pose.mouthOpen = p > 0.35 && p < 0.65 ? 0.8 : 0;
    pose.auraPulse = 1.0;
    pose.windX = -1.8;
    return pose;
  }

  // === SPEAR CLASS CHOREOGRAPHY (2 HANDS LOCKED TO SHAFT + 3D HIP DRIVE + 95° KNEE LUNGE + WHIRLWIND!) ===
  if (weapon === 'spear') {
    if (move === 'attack1') {
      const { k, phase } = martialCurve(p, 0.28, 0.56);
      pose.phaseLabel = phase;
      pose.pelvisY = 0.84;
      pose.pelvisYaw = lerp(-0.55, 0.48, clamp01(k));
      pose.spinePitch = lerp(-0.08, 0.32, clamp01(k));
      pose.spineYaw = lerp(-0.62, 0.55, clamp01(k));
      pose.footF = { x: -0.26, y: 0 };
      pose.footB = { x: 0.34, y: 0 };
      pose.handF = { x: lerp(-0.28, 0.16, k), y: 1.04, z: 0.14 };
      pose.handB = { x: lerp(0.18, 0.62, k), y: 1.06, z: -0.04 };
      pose.slashArc = p > 0.26 && p < 0.72 ? Math.sin(((p - 0.26) / 0.46) * Math.PI) : 0;
      pose.slashKind = 'lunge';
      pose.browFurrow = 0.85;
      pose.windX = -1.5;
      return pose;
    }

    if (move === 'attack2') {
      const { k, phase } = martialCurve(p, 0.30, 0.62);
      pose.phaseLabel = phase;
      pose.pelvisY = lerp(0.92, 0.80, clamp01(k));
      pose.spinePitch = lerp(-0.26, 0.38, clamp01(k));
      pose.spineYaw = lerp(-0.45, 0.55, clamp01(k));
      pose.footF = { x: -0.24, y: 0 };
      pose.footB = { x: 0.32, y: 0 };
      pose.handF = { x: lerp(-0.04, -0.14, k), y: lerp(1.42, 0.96, k), z: 0.16 };
      pose.handB = { x: lerp(0.28, 0.52, k), y: lerp(1.66, 0.88, k), z: -0.04 };
      pose.slashArc = p > 0.28 && p < 0.76 ? Math.sin(((p - 0.28) / 0.48) * Math.PI) : 0;
      pose.slashKind = 'cleave';
      pose.browFurrow = 0.9;
      return pose;
    }

    if (move === 'attack3') {
      // SIGNATURE SPEAR FINISHER: DEEP 95° KNEE LUNGE DRAGON THRUST!
      const { k, phase } = martialCurve(p, 0.30, 0.58);
      const lunge = clamp01(k);
      pose.phaseLabel = `${phase} · HẠ GỐI 95°`;
      pose.pelvisX = lerp(-0.10, 0.18, lunge);
      pose.pelvisY = lerp(0.90, 0.62, lunge);
      pose.pelvisPitch = lerp(0.05, 0.32, lunge);
      pose.pelvisYaw = lerp(-0.65, 0.52, lunge);
      pose.spinePitch = lerp(-0.10, 0.38, lunge);
      pose.spineYaw = lerp(-0.72, 0.62, lunge);
      pose.footF = { x: lerp(0.10, 0.52, lunge), y: 0 };
      pose.footB = { x: lerp(-0.18, -0.46, lunge), y: 0 };
      pose.footBPitch = 0.62 * lunge;
      pose.handF = { x: lerp(-0.28, 0.22, k), y: pose.pelvisY + 0.24, z: 0.14 };
      pose.handB = { x: lerp(0.18, 0.68, k), y: pose.pelvisY + 0.26, z: -0.04 };
      pose.slashArc = p > 0.28 && p < 0.78 ? Math.sin(((p - 0.28) / 0.50) * Math.PI) : 0;
      pose.slashKind = 'lunge';
      pose.browFurrow = 1.0;
      pose.mouthOpen = p > 0.28 && p < 0.58 ? 0.75 : 0;
      pose.gourdSwing = -0.65 * lunge;
      pose.windX = -2.0;
      pose.auraPulse = 1.0;
      return pose;
    }

    // Spear Skill: Long Quyển Cửu Thiên (2-Hand Figure-8 Spin + Explosive Final Lance!)
    pose.phaseLabel = p < 0.62 ? 'QUAY THƯƠNG BÁT TỰ 360°' : 'LONG THƯƠNG PHÁ KHÔNG [E]!';
    pose.pelvisY = 0.80;
    pose.footF = { x: -0.26, y: 0 };
    pose.footB = { x: 0.36, y: 0 };
    if (p < 0.62) {
      const ang = (p / 0.62) * Math.PI * 4;
      pose.pelvisYaw = Math.sin(ang * 0.5) * 0.55;
      pose.spineYaw = Math.sin(ang * 0.5) * 0.75;
      pose.handF = { x: 0.12 - Math.cos(ang) * 0.22, y: 1.12 - Math.sin(ang) * 0.20, z: 0.16 };
      pose.handB = { x: 0.12 + Math.cos(ang) * 0.22, y: 1.12 + Math.sin(ang) * 0.20, z: -0.06 };
      pose.spearSpin = ang;
      pose.slashArc = 0.85;
      pose.slashKind = 'whirl';
    } else {
      const f = easeOut((p - 0.62) / 0.24);
      pose.spinePitch = 0.38 * f;
      pose.spineYaw = 0.65 * f;
      pose.handF = { x: lerp(-0.18, 0.22, f), y: 1.02, z: 0.14 };
      pose.handB = { x: lerp(0.24, 0.68, f), y: 1.04, z: -0.04 };
      pose.slashArc = 1.0 - (p - 0.62) * 2.2;
      pose.slashKind = 'lunge';
    }
    pose.browFurrow = 1.0;
    pose.mouthOpen = p > 0.55 && p < 0.82 ? 0.9 : 0;
    pose.auraPulse = 1.0;
    pose.windX = -2.2;
    return pose;
  }

  // === SWORD CLASS CHOREOGRAPHY (TRUE 3D SHOULDER COIL -> EXPLOSIVE WHIP -> 360° SPINNING FINISHER!) ===
  if (move === 'attack1') {
    // Hit 1: Overhead Coiled Xianxia Cleave (Strong Anticipation -> Whip!)
    const { k, phase } = martialCurve(p, 0.30, 0.56);
    const ck = clamp01(k);
    pose.phaseLabel = phase;
    pose.pelvisY = lerp(0.94, 0.82, ck);
    pose.pelvisYaw = lerp(-0.55, 0.62, ck);
    pose.spinePitch = lerp(-0.22, 0.36, ck);
    pose.spineYaw = lerp(-0.78, 0.84, ck); // HUGE 93° 3D torso whip!
    pose.headYaw = lerp(0.45, -0.30, ck);
    pose.footF = { x: -0.26, y: 0 };
    pose.footB = { x: 0.34, y: 0 };
    pose.handF = { x: lerp(-0.20, 0.48, k), y: lerp(1.66, 0.82, k), z: lerp(0.20, 0.10, ck) };
    pose.handB = { x: lerp(0.28, -0.18, ck), y: lerp(1.22, 1.04, ck), z: -0.18 };
    pose.swordPitch = lerp(-1.15, 2.55, k);
    pose.swordRoll = 0.25;
    pose.slashArc = p > 0.28 && p < 0.72 ? Math.sin(((p - 0.28) / 0.44) * Math.PI) : 0;
    pose.slashKind = 'cleave';
    pose.browFurrow = 0.88;
    pose.windX = -1.6;
    return pose;
  }

  if (move === 'attack2') {
    // Hit 2: Reverse Rising Uppercut Slash!
    const { k, phase } = martialCurve(p, 0.26, 0.56);
    const ck = clamp01(k);
    pose.phaseLabel = phase;
    pose.pelvisY = lerp(0.80, 0.96, ck);
    pose.pelvisYaw = lerp(0.65, -0.58, ck);
    pose.spinePitch = lerp(0.32, -0.20, ck);
    pose.spineYaw = lerp(0.75, -0.78, ck);
    pose.footF = { x: -0.20, y: 0 };
    pose.footB = { x: 0.32, y: 0 };
    pose.handF = { x: lerp(0.20, 0.46, k), y: lerp(0.72, 1.68, k), z: 0.16 };
    pose.handB = { x: lerp(-0.18, 0.24, ck), y: 1.08, z: -0.16 };
    pose.swordPitch = lerp(2.70, -0.55, k);
    pose.swordRoll = -0.30;
    pose.slashArc = p > 0.24 && p < 0.72 ? Math.sin(((p - 0.24) / 0.48) * Math.PI) : 0;
    pose.slashKind = 'uppercut';
    pose.browFurrow = 0.92;
    pose.windX = -1.7;
    return pose;
  }

  if (move === 'attack3') {
    // Hit 3 (Signature Sword Finisher): 360° Spinning Body Twist + Deep 95° Lunge Piercing Thrust!
    const { k, phase } = martialCurve(p, 0.30, 0.60);
    const lunge = clamp01(k);
    pose.phaseLabel = `${phase} · XOAY 360° ĐÂM XUYÊN`;
    pose.pelvisX = lerp(-0.10, 0.20, lunge);
    pose.pelvisY = lerp(0.92, 0.64, lunge);
    pose.pelvisPitch = lerp(0.05, 0.32, lunge);
    pose.pelvisYaw = p < 0.52 ? (p / 0.52) * Math.PI * 2 : 0.45;
    pose.spinePitch = 0.36 * lunge;
    pose.spineYaw = 0.45 * lunge;
    pose.footF = { x: lerp(0.08, 0.50, lunge), y: 0 };
    pose.footB = { x: lerp(-0.16, -0.44, lunge), y: 0 };
    pose.footBPitch = 0.58 * lunge;
    pose.handF = { x: lerp(-0.22, 0.58, k), y: pose.pelvisY + 0.26, z: 0.14 };
    pose.handB = { x: -0.24, y: pose.pelvisY + 0.30, z: -0.16 };
    pose.swordPitch = 1.57; // Razor horizontal forward!
    pose.slashArc = p > 0.28 && p < 0.80 ? Math.sin(((p - 0.28) / 0.52) * Math.PI) : 0;
    pose.slashKind = 'lunge';
    pose.browFurrow = 1.0;
    pose.mouthOpen = p > 0.26 && p < 0.62 ? 0.8 : 0;
    pose.gourdSwing = -0.7 * lunge;
    pose.auraPulse = 1.0;
    pose.windX = -2.2;
    return pose;
  }

  // Sword Skill: Thanh Long Trảm — Aerial 360° Spin + Massive Descending Dragon-Crescent Wave!
  const arc = Math.sin(p * Math.PI);
  const strike = easeOut(clamp01((p - 0.38) / 0.30));
  pose.phaseLabel = p < 0.38 ? 'NGỰ KHÍ PHI THÂN TỤ KIẾM' : 'THANH LONG TRẢM [E]!';
  pose.pelvisY = 0.90 + arc * 0.44 - strike * 0.18;
  pose.pelvisYaw = p < 0.45 ? (p / 0.45) * Math.PI * 2 : lerp(0, 0.82, strike);
  pose.spinePitch = lerp(-0.32, 0.44, strike);
  pose.spineYaw = lerp(-0.85, 0.92, strike);
  pose.footF = { x: lerp(0.14, 0.42, strike), y: Math.max(0, arc * 0.32 - strike * 0.25) };
  pose.footB = { x: lerp(-0.20, -0.34, strike), y: Math.max(0, arc * 0.22 - strike * 0.20) };
  pose.handF = { x: lerp(-0.26, 0.56, strike), y: pose.pelvisY + lerp(0.68, -0.02, strike), z: 0.16 };
  pose.handB = { x: -0.24, y: pose.pelvisY + 0.34, z: -0.16 };
  pose.swordPitch = lerp(-1.45, 2.50, strike);
  pose.slashArc = p > 0.34 && p < 0.88 ? Math.sin(((p - 0.34) / 0.54) * Math.PI) : 0;
  pose.slashKind = 'whirl';
  pose.browFurrow = 1.0;
  pose.mouthOpen = p > 0.35 && p < 0.72 ? 0.95 : 0;
  pose.auraPulse = 1.0;
  pose.windX = -2.5;
  return pose;
}
