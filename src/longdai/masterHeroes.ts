import { FighterRenderState, HeroAnimState, MasterWeaponKind } from './heroes';

export type MasterArchetype = 'loi' | 'bach' | 'tienlo';
export type TienLoWeapon = 'sword' | 'bow' | 'spear';

interface Vec2 {
  x: number;
  y: number;
}

interface Palette {
  outline: string;
  outlineLit: string; // Selective Outlining on sunlit/rim edges!
  skin: string;
  skinSh: string;
  hairDk: string;
  hair: string;
  hairHi: string;
  robeDk: string;
  robe: string;
  robeHi: string;
  inner: string;
  trimDk: string;
  trim: string;
  trimHi: string;
  sash: string;
  bootDk: string;
  boot: string;
  eyeGlow: string;
  crownDk: string;
  crown: string;
  crownHi: string;
  gem: string;
  auraOuter: string;
  auraInner: string;
  ribbon: string;
  ribbonHi: string;
  cloakDk: string;
  cloak: string;
}

const PALETTES: Record<MasterArchetype, Palette> = {
  loi: {
    outline: '#0c071a',
    outlineLit: '#3b1f6e',
    skin: '#efd2bc',
    skinSh: '#bc8d76',
    hairDk: '#4c3278',
    hair: '#9c7df2',
    hairHi: '#e9d5ff',
    robeDk: '#180d30',
    robe: '#2d1957',
    robeHi: '#4f2d94',
    inner: '#0f0820',
    trimDk: '#9a4308',
    trim: '#f59e0b',
    trimHi: '#fef08a',
    sash: '#7e22ce',
    bootDk: '#110a22',
    boot: '#2c1e4a',
    eyeGlow: '#f0abfc',
    crownDk: '#7f1d1d',
    crown: '#dc2626',
    crownHi: '#fb923c',
    gem: '#e879f9',
    auraOuter: '#c084fc',
    auraInner: '#f59e0b',
    ribbon: '#7e22ce',
    ribbonHi: '#d8b4fe',
    cloakDk: '#140a29',
    cloak: '#341963',
  },
  bach: {
    outline: '#091426',
    outlineLit: '#1e4e79',
    skin: '#f5decb',
    skinSh: '#c49b84',
    hairDk: '#6bb8e8',
    hair: '#d8f1ff',
    hairHi: '#ffffff',
    robeDk: '#5f8eb8',
    robe: '#cbe3f8',
    robeHi: '#f8fafc',
    inner: '#1e3a5f',
    trimDk: '#0369a1',
    trim: '#38bdf8',
    trimHi: '#fef08a',
    sash: '#0284c7',
    bootDk: '#0f1c33',
    boot: '#27456b',
    eyeGlow: '#67e8f9',
    crownDk: '#0369a1',
    crown: '#38bdf8',
    crownHi: '#f0f9ff',
    gem: '#fde047',
    auraOuter: '#7dd3fc',
    auraInner: '#fef08a',
    ribbon: '#0ea5e9',
    ribbonHi: '#e0f2fe',
    cloakDk: '#1d3c63',
    cloak: '#3b73a8',
  },
  tienlo: {
    outline: '#091116',
    outlineLit: '#155e63',
    skin: '#efd0b6',
    skinSh: '#bc8d71',
    hairDk: '#0f172a',
    hair: '#1e293b',
    hairHi: '#475569',
    robeDk: '#0f3d3e',
    robe: '#1b615d',
    robeHi: '#2dd4bf',
    inner: '#cbd5e1',
    trimDk: '#854d0e',
    trim: '#eab308',
    trimHi: '#fef08a',
    sash: '#7f1d1d',
    bootDk: '#0c131a',
    boot: '#273545',
    eyeGlow: '#5eead4',
    crownDk: '#0f766e',
    crown: '#14b8a6',
    crownHi: '#99f6e4',
    gem: '#5eead4',
    auraOuter: '#2dd4bf',
    auraInner: '#fde047',
    ribbon: '#0d9488',
    ribbonHi: '#99f6e4',
    cloakDk: '#0a292b',
    cloak: '#134e4a',
  },
};

function p(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string): void {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function pLine(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, col: string, t = 1): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  ctx.fillStyle = col;
  const h = Math.floor(t / 2);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    ctx.fillRect(Math.round(x0 + dx * u) - h, Math.round(y0 + dy * u) - h, t, t);
  }
}

/** Exact Analytic 2-Bone IK Solver for Tall Heroic Pixel Arms & Legs! */
function solveIK2D(root: Vec2, target: Vec2, len1: number, len2: number, bendSign: 1 | -1): { mid: Vec2; end: Vec2 } {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const raw = Math.hypot(dx, dy);
  const d = Math.max(Math.abs(len1 - len2) + 0.5, Math.min(len1 + len2 - 0.3, raw));
  const base = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (len1 * len1 + d * d - len2 * len2) / (2 * len1 * d)));
  const a1 = base + bendSign * Math.acos(cosA);
  const mid = { x: root.x + Math.cos(a1) * len1, y: root.y + Math.sin(a1) * len1 };
  const a2 = Math.atan2(target.y - mid.y, target.x - mid.x);
  const end = { x: mid.x + Math.cos(a2) * len2, y: mid.y + Math.sin(a2) * len2 };
  return { mid, end };
}

/**
 * Real Verlet Cloth & Hair Physics Chain!
 * Gives hair, sweeping split cloak & waist ribbons authentic momentum, inertia, and wind whip!
 */
class VerletChain {
  pts: Vec2[];
  prev: Vec2[];
  readonly segLen: number;
  private initialized = false;

  constructor(count: number, segLen: number) {
    this.segLen = segLen;
    this.pts = Array.from({ length: count }, () => ({ x: 0, y: 0 }));
    this.prev = Array.from({ length: count }, () => ({ x: 0, y: 0 }));
  }

  step(anchorX: number, anchorY: number, windX: number, windY: number, gravity: number, time: number, phase: number): void {
    if (!this.initialized || Math.hypot(anchorX - this.pts[0].x, anchorY - this.pts[0].y) > 45) {
      for (let i = 0; i < this.pts.length; i++) {
        const px = anchorX + windX * i * 0.65;
        const py = anchorY + i * this.segLen * 0.85;
        this.pts[i] = { x: px, y: py };
        this.prev[i] = { x: px, y: py };
      }
      this.initialized = true;
    }

    this.pts[0].x = anchorX;
    this.pts[0].y = anchorY;
    this.prev[0].x = anchorX;
    this.prev[0].y = anchorY;

    const damp = 0.84;
    for (let i = 1; i < this.pts.length; i++) {
      const pt = this.pts[i];
      const pr = this.prev[i];
      const vx = (pt.x - pr.x) * damp;
      const vy = (pt.y - pr.y) * damp;
      pr.x = pt.x;
      pr.y = pt.y;
      const gust = Math.sin(time * 7.8 - i * 0.8 + phase) * 0.48;
      pt.x += vx + windX * 0.28 + gust * 0.35;
      pt.y += vy + gravity + windY * 0.22 + gust * 0.52;
    }

    // Distance constraint solver (3 iterations for crisp cloth silhouette)
    for (let iter = 0; iter < 3; iter++) {
      this.pts[0].x = anchorX;
      this.pts[0].y = anchorY;
      for (let i = 1; i < this.pts.length; i++) {
        const a = this.pts[i - 1];
        const b = this.pts[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const diff = (dist - this.segLen) / dist;
        if (i === 1) {
          b.x -= dx * diff;
          b.y -= dy * diff;
        } else {
          a.x += dx * diff * 0.25;
          a.y += dy * diff * 0.25;
          b.x -= dx * diff * 0.75;
          b.y -= dy * diff * 0.75;
        }
      }
    }
  }
}

interface HeroPhysicsPack {
  hair: VerletChain;
  cloakTop: VerletChain;
  cloakBot: VerletChain;
  ribbon: VerletChain;
  lastX: number;
}

const physicsPool = new Map<string, HeroPhysicsPack>();

function getPhysics(key: string): HeroPhysicsPack {
  let pack = physicsPool.get(key);
  if (!pack) {
    pack = {
      hair: new VerletChain(7, 4.2),
      cloakTop: new VerletChain(7, 5.4),
      cloakBot: new VerletChain(7, 5.2),
      ribbon: new VerletChain(6, 4.0),
      lastX: 0,
    };
    physicsPool.set(key, pack);
  }
  return pack;
}

/** Draws a pixel-snapped thick articulated limb with selective outline & cel-shading! */
function drawPixelLimb(
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  b: Vec2,
  thick: number,
  colOutline: string,
  colMain: string,
  colHi: string,
): void {
  pLine(ctx, a.x, a.y, b.x, b.y, colOutline, thick + 2);
  pLine(ctx, a.x, a.y, b.x, b.y, colMain, thick);
  pLine(ctx, a.x, a.y - 1, b.x, b.y - 1, colHi, Math.max(1, thick - 2));
}

/** Counter-rotating 2-Layer Sacred Xianxia Halo (`Pháp Luân`) scaled cleanly for 70px Tall Heroes! */
export function drawMasterHalo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  time: number,
  arch: MasterArchetype,
  boost = 1,
): void {
  const pal = PALETTES[arch];
  const rOut = 23 + Math.sin(time * 3.2) * 0.8;
  const rIn = 15;

  const segs = 40;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2 + time * (arch === 'bach' ? -0.85 : 0.85);
    const x = cx + Math.cos(a) * rOut;
    const y = cy + Math.sin(a) * rOut;
    if (i % 5 === 0) {
      p(ctx, x - 1, y - 1, 2, 2, pal.auraOuter);
      p(ctx, x, y, 1, 1, '#ffffff');
    } else if (i % 2 === 0 || boost > 1.2) {
      p(ctx, x, y, 1, 1, pal.auraOuter);
    }
  }

  const pts = 8;
  for (let i = 0; i < pts; i++) {
    const a1 = (i / pts) * Math.PI * 2 - time * (arch === 'bach' ? -1.3 : 1.3);
    const a2 = ((i + 1) / pts) * Math.PI * 2 - time * (arch === 'bach' ? -1.3 : 1.3);
    const x1 = cx + Math.cos(a1) * rIn;
    const y1 = cy + Math.sin(a1) * rIn;
    const x2 = cx + Math.cos(a2) * rIn;
    const y2 = cy + Math.sin(a2) * rIn;
    if (i % 2 === 0) pLine(ctx, x1, y1, x2, y2, pal.auraInner, 1);
    p(ctx, x1, y1, 1, 1, '#ffffff');
  }
}

/**
 * Draws a Hand-Held High-Craft Pixel Weapon anchored STRICTLY AT THE HERO'S GRIP HAND!
 * Zero floating weapons — grip (0,0) aligns directly inside the character's clenched fingers!
 */
export function drawHeldWeapon(
  ctx: CanvasRenderingContext2D,
  gripX: number,
  gripY: number,
  angle: number,
  kind: MasterWeaponKind,
  time: number,
  tintOnly: string | null = null,
  bowPullDist = 0,
): void {
  const c = (hex: string) => tintOnly ?? hex;
  ctx.save();
  ctx.translate(Math.round(gripX), Math.round(gripY));
  ctx.rotate(angle);

  if (kind === 'loi_halberd') {
    // 66px Thunder Halberd gripped along shaft (0,0 = mid-grip!)
    p(ctx, -2, -46, 4, 68, c('#0c071a'));
    p(ctx, -1, -45, 2, 66, c('#64748b'));
    p(ctx, -1, -45, 1, 66, c('#e2e8f0'));
    // Twin crescent thunder-axe wings
    p(ctx, -12, -38, 24, 13, c('#0c071a'));
    p(ctx, -11, -37, 22, 11, c('#312e81'));
    p(ctx, -10, -36, 20, 9, c('#38bdf8'));
    p(ctx, -5, -35, 10, 7, c('#9333ea'));
    p(ctx, -2, -34, 4, 5, c('#f0abfc'));
    p(ctx, -1, -33, 2, 3, c('#ffffff'));
    p(ctx, -12, -35, 2, 7, c('#f0f9ff'));
    p(ctx, 10, -35, 2, 7, c('#f0f9ff'));
    // Spear apex
    p(ctx, -2, -52, 4, 10, c('#0c071a'));
    p(ctx, -1, -51, 2, 9, c('#e0f2fe'));
    p(ctx, 0, -54, 1, 6, c('#ffffff'));
    // Golden collar & pommel spike
    p(ctx, -3, -24, 6, 2, c('#f59e0b'));
    p(ctx, -3, 20, 6, 4, c('#f59e0b'));
    p(ctx, -1, 22, 2, 2, c('#fef08a'));
  } else if (kind === 'bach_sword' || kind === 'tienlo_sword') {
    // 52px Sleek Immortal Longsword (0,0 = hand grip right below golden crossguard!)
    const isJade = kind === 'tienlo_sword';
    // Razor tapered blade (tip at y = -46)
    p(ctx, -2, -44, 5, 40, c('#091426'));
    p(ctx, -1, -47, 3, 5, c('#091426'));
    p(ctx, -1, -43, 3, 39, c(isJade ? '#99f6e4' : '#bae6fd'));
    p(ctx, 0, -46, 1, 41, c('#ffffff'));
    p(ctx, 0, -38, 1, 30, c(isJade ? '#14b8a6' : '#38bdf8'));
    // Ornate winged crossguard at y = -4
    p(ctx, -7, -5, 15, 4, c('#091426'));
    p(ctx, -6, -4, 13, 2, c('#ca8a04'));
    p(ctx, -5, -4, 11, 1, c('#fde047'));
    p(ctx, -1, -4, 3, 2, c(isJade ? '#2dd4bf' : '#38bdf8'));
    // Wrapped grip (y = -1..+7) + pommel (y = +8)
    p(ctx, -2, -1, 4, 10, c('#091426'));
    p(ctx, -1, -1, 2, 9, c('#1e293b'));
    p(ctx, -2, 8, 4, 3, c('#eab308'));
    p(ctx, -1, 9, 2, 1, c('#fef08a'));
  } else if (kind === 'tienlo_bow') {
    // 48px Golden-Jade Recurve Spirit Bow gripped tightly at (0,0)
    const pull = Math.max(0, bowPullDist);
    // Upper & lower curved recurve limbs
    pLine(ctx, -6, -24, 3, -14, c('#091116'), 4);
    pLine(ctx, 3, -14, 1, 0, c('#091116'), 4);
    pLine(ctx, 1, 0, 3, 14, c('#091116'), 4);
    pLine(ctx, 3, 14, -6, 24, c('#091116'), 4);

    pLine(ctx, -6, -24, 3, -14, c('#d97706'), 2);
    pLine(ctx, 3, -14, 1, 0, c('#f59e0b'), 2);
    pLine(ctx, 1, 0, 3, 14, c('#f59e0b'), 2);
    pLine(ctx, 3, 14, -6, 24, c('#d97706'), 2);
    // Jade grip wrap right at (0,0)
    p(ctx, -1, -3, 3, 6, c('#14b8a6'));
    p(ctx, 0, -2, 1, 4, c('#99f6e4'));
    // Live Stretching Golden Bowstring
    pLine(ctx, -6, -23, -6 - pull, 0, c('#fef08a'), 1);
    pLine(ctx, -6 - pull, 0, -6, 23, c('#fef08a'), 1);
    // Nocked Glowing Spirit Arrow!
    if (pull > 1) {
      pLine(ctx, -6 - pull, 0, 18, 0, c('#2dd4bf'), 2);
      pLine(ctx, -5 - pull, 0, 19, 0, c('#ffffff'), 1);
      p(ctx, 17, -2, 3, 5, c('#5eead4'));
      p(ctx, 19, -1, 3, 3, c('#ffffff'));
    }
  } else {
    // 68px Dragon-Flame War Spear gripped along shaft (0,0 = mid-grip!)
    p(ctx, -2, -46, 4, 72, c('#091116'));
    p(ctx, -1, -45, 2, 70, c('#334155'));
    p(ctx, -1, -45, 1, 70, c('#94a3b8'));
    // Crimson flowing tassel below spearhead
    const tw = Math.round(Math.sin(time * 11) * 2.2);
    p(ctx, -4, -34, 8, 4, c('#991b1b'));
    p(ctx, -5 + tw, -31, 4, 7, c('#dc2626'));
    p(ctx, 1 + tw, -31, 4, 6, c('#f87171'));
    // Gold dragon collar
    p(ctx, -3, -36, 6, 3, c('#eab308'));
    p(ctx, -2, -36, 4, 1, c('#fef08a'));
    // Razor gleaming jade spearhead
    p(ctx, -4, -52, 8, 16, c('#091116'));
    p(ctx, -3, -51, 6, 15, c('#14b8a6'));
    p(ctx, -2, -56, 4, 19, c('#99f6e4'));
    p(ctx, -1, -59, 2, 20, c('#ffffff'));
  }

  ctx.restore();
}

/**
 * Draws the Upgraded TALL HEROIC `70px` Master Pixel Xianxia Warrior!
 * - True Heroic 1:6.5 Proportions (Katana ZERO / Blasphemous / Moonscars style — ZERO CHIBI!)
 * - 22-Bone Hidden Rig + Exact Analytic 2-Bone IK Arms & Legs + Real Verlet Hair/Cloak/Ribbon Physics
 * - 100% HAND-LOCKED Weapons (Sword, Two-Handed Bow, Two-Handed Spear & Thunder Halberd!)
 * - Razor-crisp Katana ZERO Pixel Smear Arcs + Neon Afterimage Ghosts + Toggleable `Nón Lá U Minh` Bamboo Hat!
 */
export function drawMasterFighter(
  ctx: CanvasRenderingContext2D,
  f: FighterRenderState,
  arch: MasterArchetype,
  time: number,
  showHalo = true,
): void {
  if (f.state === 'hidden') return;

  const pal = PALETTES[arch];
  const weaponKind: MasterWeaponKind =
    f.weaponKind ?? (arch === 'loi' ? 'loi_halberd' : (arch === 'bach' ? 'bach_sword' : 'tienlo_sword'));

  // Neon Afterimage Ghosts (`Tàn Ảnh`) during dash, slash lunge & flurry!
  if (f.state === 'dash' || f.state === 'flurry' || (f.state === 'slash' && (f.attackPhase ?? 0) > 0.25 && (f.attackPhase ?? 0) < 0.72)) {
    const ghostCount = f.state === 'dash' ? 3 : 2;
    for (let g = ghostCount; g >= 1; g--) {
      ctx.save();
      ctx.globalAlpha = g === 3 ? 0.14 : (g === 2 ? 0.24 : 0.38);
      const stepBack = f.state === 'dash' ? 8 : 4;
      const ghost: FighterRenderState = {
        ...f,
        x: f.x - f.facing * g * stepBack,
        flash: 0,
        verletId: undefined,
      };
      drawTallHeroCore(ctx, ghost, arch, weaponKind, time - g * 0.035, pal.auraOuter, true);
      ctx.restore();
    }
  }

  const jitterX = f.state === 'flurry' ? Math.sin(time * 74) * 1.8 : (f.state === 'chained' ? Math.sin(time * 48) * 1.0 : 0);
  const cx = Math.round(f.x + jitterX);
  const fy = Math.round(f.y);

  // Subtle Sacred Halo behind back (centered on tall chest at y - 42!)
  if (showHalo) {
    drawMasterHalo(ctx, cx - f.facing * 2, fy - 42, time, arch, f.state === 'beam' ? 1.5 : 1);
  }

  // Boss Attack Telegraph Glint Ring (Yellow = Parryable! Red = Unblockable Dash!)
  if (f.telegraph && f.telegraph !== 'none') {
    const tCol = f.telegraph === 'yellow' ? '#fde047' : '#fb7185';
    const r = 10 + Math.sin(time * 28) * 3;
    pLine(ctx, cx - r, fy - 54, cx + r, fy - 54, tCol, 2);
    pLine(ctx, cx, fy - 54 - r, cx, fy - 54 + r, tCol, 2);
    p(ctx, cx - 2, fy - 56, 5, 5, '#ffffff');
  }

  drawTallHeroCore(ctx, { ...f, x: cx, y: fy }, arch, weaponKind, time, null, false);
}

function drawTallHeroCore(
  ctx: CanvasRenderingContext2D,
  f: FighterRenderState,
  arch: MasterArchetype,
  weaponKind: MasterWeaponKind,
  time: number,
  tintOnly: string | null,
  isGhost: boolean,
): void {
  const pal = PALETTES[arch];
  const c = (hex: string) => tintOnly ?? hex;
  const dir = f.facing;
  const st = f.state;
  const ph = f.attackPhase ?? ((time * 1.35) % 1);
  const combo = f.comboStep ?? 0;
  const isBow = weaponKind === 'tienlo_bow';
  const isPolearm = weaponKind === 'tienlo_spear' || weaponKind === 'loi_halberd';

  const wind = st === 'beam' ? 2.6 : (st === 'dash' ? 2.8 : (st === 'run' || st === 'slash' || st === 'flurry' ? 1.9 : 1.0));
  const breath = Math.sin(time * 3.2 + (arch === 'bach' ? 1.6 : 0));

  // === 1. COMPUTE TALL HEROIC 1:6.5 KINEMATICS (LOCAL COORDS: +X = FORWARD, Y = 0 AT FLOOR!) ===
  let pelvisX = 0;
  let pelvisY = -30 + breath * 0.7;
  let lean = 0.06; // forward torso lean radians
  let headTilt = 0;

  let footF: Vec2 = { x: 7, y: -1 };
  let footB: Vec2 = { x: -8, y: -1 };

  // Hand IK targets (shoulders are ~16px above pelvis, arm segments 11 + 11 = 22px)
  let handF: Vec2 = { x: 9, y: -33 + breath * 0.8 };
  let handB: Vec2 = { x: 11, y: -41 - breath * 0.6 }; // serene sword-seal hand!
  let swordAngle = 2.08 + breath * 0.04; // diagonal blade stopping gracefully above mirror floor!
  let bowPull = 0;
  let smearAlpha = 0;
  let weaponOnBack = false;
  let bowShootArrow = false;

  if (st === 'run') {
    const cyc = time * 10.5;
    pelvisY = -28 - Math.abs(Math.sin(cyc)) * 3.0;
    lean = 0.34;
    footF = { x: Math.sin(cyc) * 14, y: -1 - Math.max(0, Math.cos(cyc)) * 8 };
    footB = { x: Math.sin(cyc + Math.PI) * 14, y: -1 - Math.max(0, Math.cos(cyc + Math.PI)) * 8 };
    if (isBow) {
      handB = { x: 14, y: -40 };
      handF = { x: -4, y: -34 };
    } else if (isPolearm) {
      handB = { x: 13, y: -33 };
      handF = { x: -6, y: -31 };
    } else {
      handF = { x: -8, y: -30 };
      handB = { x: 12, y: -36 };
      swordAngle = -1.92; // sleek Katana ZERO trailing sword!
    }
  } else if (st === 'dash') {
    pelvisX = 3;
    pelvisY = -25;
    lean = 0.52;
    footF = { x: 14, y: -2 };
    footB = { x: -16, y: -5 };
    if (isBow) {
      handB = { x: 18, y: -38 };
      handF = { x: -6, y: -36 };
      bowPull = 8;
    } else if (isPolearm) {
      handB = { x: 19, y: -33 };
      handF = { x: -2, y: -32 };
    } else {
      handF = { x: -11, y: -27 };
      handB = { x: 15, y: -35 };
      swordAngle = -1.78;
    }
  } else if (st === 'slash' || st === 'clash') {
    const p0 = st === 'clash' ? 0.48 + Math.sin(time * 18) * 0.06 : ph;
    if (isBow) {
      // Two-Handed Archer Volley Draw & Snap Release!
      pelvisY = -28;
      lean = 0.14;
      footF = { x: 11, y: -1 };
      footB = { x: -10, y: -1 };
      const drawAmt = p0 < 0.62 ? Math.min(1, p0 / 0.45) : 0;
      bowPull = drawAmt * 11;
      handB = { x: 18, y: -44 }; // Extended front bow grip!
      handF = { x: 10 - drawAmt * 12, y: -44 }; // Rear draw hand pulling string to cheek!
      if (p0 >= 0.62 && p0 < 0.92) bowShootArrow = true;
    } else if (isPolearm) {
      // Two-Handed Polearm Windup -> Supersonic Lunge Thrust!
      const lunge = p0 < 0.30 ? -(p0 / 0.30) * 6 : (p0 < 0.68 ? Math.sin(((p0 - 0.30) / 0.38) * Math.PI * 0.5) * 12 : (1 - (p0 - 0.68) / 0.32) * 12);
      pelvisX = lunge * 0.45;
      pelvisY = -27;
      lean = 0.24 + (lunge > 0 ? 0.18 : -0.10);
      footF = { x: 13 + lunge * 0.3, y: -1 };
      footB = { x: -12, y: -1 };
      handB = { x: 15 + lunge, y: -38 };
      handF = { x: -6 + lunge, y: -35 };
      smearAlpha = p0 >= 0.32 && p0 <= 0.68 ? Math.sin(((p0 - 0.32) / 0.36) * Math.PI) : 0;
    } else {
      // 3-Hit Katana ZERO Martial Sword Combo!
      if (combo === 1) {
        // Reverse Upward Crescent Slash!
        const sw = p0 < 0.28 ? 0 : Math.min(1, (p0 - 0.28) / 0.34);
        const ease = 1 - Math.pow(1 - sw, 3);
        pelvisX = -3 + ease * 8;
        pelvisY = -27;
        lean = 0.35 - ease * 0.42;
        footF = { x: 12, y: -1 };
        footB = { x: -11, y: -1 };
        handF = { x: 16, y: -22 - ease * 30 };
        handB = { x: -8, y: -35 };
        swordAngle = 2.4 - ease * 3.6;
        smearAlpha = p0 >= 0.28 && p0 <= 0.65 ? Math.sin(((p0 - 0.28) / 0.37) * Math.PI) : 0;
      } else if (combo === 2) {
        // Piercing Iaijutsu Lunge Thrust!
        const sw = p0 < 0.25 ? 0 : Math.min(1, (p0 - 0.25) / 0.32);
        const ease = 1 - Math.pow(1 - sw, 3);
        pelvisX = -5 + ease * 13;
        pelvisY = -25;
        lean = 0.46;
        footF = { x: 15, y: -1 };
        footB = { x: -13, y: -1 };
        handF = { x: -4 + ease * 24, y: -38 };
        handB = { x: -9, y: -34 };
        swordAngle = Math.PI * 0.5; // horizontal dead-straight piercing sword!
        smearAlpha = p0 >= 0.25 && p0 <= 0.64 ? Math.sin(((p0 - 0.25) / 0.39) * Math.PI) : 0;
      } else {
        // Hit 1 / Clash: Overhead High-Speed Diagonal Cleave!
        const sw = p0 < 0.28 ? 0 : Math.min(1, (p0 - 0.28) / 0.32);
        const ease = 1 - Math.pow(1 - sw, 3);
        pelvisX = -4 + ease * 9;
        pelvisY = -27;
        lean = -0.14 + ease * 0.52;
        footF = { x: 12, y: -1 };
        footB = { x: -11, y: -1 };
        handF = { x: -6 + ease * 24, y: -56 + ease * 32 };
        handB = { x: -8, y: -36 };
        swordAngle = -2.25 + ease * 3.95;
        smearAlpha = p0 >= 0.28 && p0 <= 0.64 ? Math.sin(((p0 - 0.28) / 0.36) * Math.PI) : 0;
      }
    }
  } else if (st === 'parry') {
    // Iron-Guard Sekiro Parry Stance!
    pelvisX = -2;
    pelvisY = -27;
    lean = -0.10;
    footF = { x: 11, y: -1 };
    footB = { x: -11, y: -1 };
    handF = { x: 13, y: -43 };
    handB = { x: 6, y: -37 };
    swordAngle = -0.35;
  } else if (st === 'flurry') {
    // Rapid Martial Blade/Fist Flurry!
    const fast = Math.sin(time * 52);
    pelvisY = -27;
    lean = 0.26;
    footF = { x: 11, y: -1 };
    footB = { x: -10, y: -1 };
    handF = { x: 14 + fast * 6, y: -40 + Math.cos(time * 52) * 5 };
    handB = { x: 12 - fast * 6, y: -36 - Math.cos(time * 52) * 5 };
    swordAngle = 0.95 + fast * 1.15;
    smearAlpha = 0.72;
  } else if (st === 'beam' || st === 'charge') {
    // Horse-Stance Energy Beam Blast (Weapon slung across back!)
    weaponOnBack = true;
    pelvisY = -26;
    lean = st === 'beam' ? 0.24 : -0.06;
    footF = { x: 12, y: -1 };
    footB = { x: -12, y: -1 };
    handF = { x: 17, y: -40 + Math.sin(time * 28) * 1.2 };
    handB = { x: 15, y: -44 - Math.sin(time * 28) * 1.2 };
  } else if (st === 'chained') {
    weaponOnBack = true;
    pelvisY = -25;
    lean = -0.18;
    footF = { x: 6, y: -1 };
    footB = { x: -6, y: -1 };
    handF = { x: -2, y: -28 };
    handB = { x: 2, y: -28 };
  } else {
    // IDLE: Cold Heroic Tall Master Stance!
    if (isBow) {
      handB = { x: 15, y: -41 + breath * 0.7 };
      handF = { x: 5, y: -41 + breath * 0.7 };
      bowPull = 4 + breath * 1.5;
    } else if (isPolearm) {
      // Heroic Polearm Ready Stance: both hands gripping shaft across chest/hip!
      handB = { x: 12, y: -37 + breath * 0.6 };
      handF = { x: -5, y: -31 + breath * 0.6 };
    }
  }

  // Core Spine & Head Joints (Heroic 1:6.5 Proportions!)
  const pelvis: Vec2 = { x: pelvisX, y: pelvisY };
  const waist: Vec2 = { x: pelvis.x + Math.sin(lean) * 6, y: pelvis.y - Math.cos(lean) * 6 };
  const chest: Vec2 = { x: waist.x + Math.sin(lean) * 11, y: waist.y - Math.cos(lean) * 11 };
  const neck: Vec2 = { x: chest.x + Math.sin(lean) * 3, y: chest.y - Math.cos(lean) * 3 };
  const headCenter: Vec2 = { x: neck.x + 1 + headTilt, y: neck.y - 6 };

  const shB: Vec2 = { x: chest.x + 4, y: chest.y + 2 };
  const shF: Vec2 = { x: chest.x - 4, y: chest.y + 2 };
  const hipB: Vec2 = { x: pelvis.x + 2, y: pelvis.y + 1 };
  const hipF: Vec2 = { x: pelvis.x - 2, y: pelvis.y + 1 };

  // Solve Analytic 2-Bone IK for both Legs (15+15 = 30px!) & both Arms (11+11 = 22px!)
  const legB = solveIK2D(hipB, footB, 15, 15, -1);
  const legF = solveIK2D(hipF, footF, 15, 15, -1);
  const armB = solveIK2D(shB, handB, 11, 11, 1);
  const armF = solveIK2D(shF, handF, 11, 11, 1);

  // === 2. STEP REAL VERLET PHYSICS FOR HAIR, SWEEPING CLOAK & WAIST RIBBON ===
  const vKey = f.verletId ?? `${arch}_${isGhost ? 'g' : 'm'}`;
  const phys = getPhysics(vKey);
  const velX = f.vx !== undefined ? f.vx : (st === 'dash' ? dir * 18 : (st === 'run' ? dir * 9 : 0));
  const localWindX = -1.6 * wind - (velX * dir) * 0.12;
  const localWindY = st === 'beam' ? -0.55 : 0;

  if (!isGhost) {
    phys.hair.step(headCenter.x - 4, headCenter.y - 1, localWindX * 1.05, localWindY, 0.38, time, 0.2);
    phys.cloakTop.step(chest.x - 5, chest.y + 1, localWindX * 1.25, localWindY, 0.45, time, 1.3);
    phys.cloakBot.step(waist.x - 4, waist.y + 4, localWindX * 1.10, localWindY, 0.52, time, 2.2);
    phys.ribbon.step(waist.x - 5, waist.y + 2, localWindX * 1.35, localWindY - 0.18, 0.22, time, 3.1);
  }

  ctx.save();
  ctx.translate(Math.round(f.x), Math.round(f.y));
  ctx.scale(dir, 1);

  // === 3. BACK VERLET FLOWING CLOAK & LONG HAIR TAIL ===
  // Sweep filled cloth polygon between cloakTop & cloakBot Verlet chains!
  for (let i = 0; i < phys.cloakTop.pts.length - 1; i++) {
    const a1 = phys.cloakTop.pts[i];
    const a2 = phys.cloakTop.pts[i + 1];
    const b1 = phys.cloakBot.pts[i];
    const b2 = phys.cloakBot.pts[i + 1];
    const mid1 = { x: (a1.x + b1.x) * 0.5, y: (a1.y + b1.y) * 0.5 };
    const mid2 = { x: (a2.x + b2.x) * 0.5, y: (a2.y + b2.y) * 0.5 };
    pLine(ctx, a1.x, a1.y, a2.x, a2.y, c(pal.outline), 5);
    pLine(ctx, mid1.x, mid1.y, mid2.x, mid2.y, c(pal.cloakDk), 6);
    pLine(ctx, b1.x, b1.y, b2.x, b2.y, c(pal.cloak), 4);
    if (i === phys.cloakTop.pts.length - 2) {
      // Gold embroidered tattered cloak hem!
      pLine(ctx, a2.x, a2.y, b2.x, b2.y, c(pal.trim), 2);
    }
  }

  // Verlet Celestial Silk Ribbon
  for (let i = 0; i < phys.ribbon.pts.length - 1; i++) {
    const a = phys.ribbon.pts[i];
    const b = phys.ribbon.pts[i + 1];
    pLine(ctx, a.x, a.y + 1, b.x, b.y + 1, c(pal.outline), 2);
    pLine(ctx, a.x, a.y, b.x, b.y, i > 2 ? c(pal.ribbonHi) : c(pal.ribbon), 2);
  }

  // Verlet Flowing Long Hair Ponytail!
  for (let i = 0; i < phys.hair.pts.length - 1; i++) {
    const a = phys.hair.pts[i];
    const b = phys.hair.pts[i + 1];
    const th = Math.max(1, Math.round(3.6 - i * 0.45));
    pLine(ctx, a.x, a.y + 1, b.x, b.y + 1, c(pal.outline), th + 1);
    pLine(ctx, a.x, a.y, b.x, b.y, i < 2 ? c(pal.hair) : c(pal.hairDk), th);
  }

  // Back-Mounted Sheathed Weapon (only during Beam / Chained!)
  if (weaponOnBack && f.weaponVisible) {
    drawHeldWeapon(ctx, chest.x - 4, chest.y + 2, -0.58, weaponKind, time, tintOnly, 0);
  }

  // === 4. BACK LEG & BACK ARM (2-Bone IK, darker atmospheric shade!) ===
  drawPixelLimb(ctx, hipB, legB.mid, 4, c(pal.outline), c(pal.robeDk), c(pal.robe));
  drawPixelLimb(ctx, legB.mid, legB.end, 3, c(pal.outline), c(pal.bootDk), c(pal.boot));
  // Back martial boot foot
  p(ctx, legB.end.x - 2, legB.end.y - 2, 7, 3, c(pal.outline));
  p(ctx, legB.end.x - 1, legB.end.y - 1, 5, 2, c(pal.boot));

  // Back Arm (extended holding Bow / front grip of Polearm / Sword-Seal!)
  drawPixelLimb(ctx, shB, armB.mid, 3, c(pal.outline), c(pal.robeDk), c(pal.robe));
  drawPixelLimb(ctx, armB.mid, armB.end, 2, c(pal.outline), c(pal.boot), c(pal.trimDk));
  p(ctx, armB.end.x - 1, armB.end.y - 1, 3, 3, c(pal.skinSh));

  // If holding Bow, render Bow RIGHT IN BACK HAND before Front Arm draws string!
  if (isBow && f.weaponVisible && !weaponOnBack) {
    drawHeldWeapon(ctx, armB.end.x + 1, armB.end.y, 0, weaponKind, time, tintOnly, bowPull);
    // Clenched fingers over bow handle!
    p(ctx, armB.end.x - 1, armB.end.y - 1, 3, 3, c(pal.skin));
  }

  // === 5. FRONT LEG (Long Athletic 30px Martial Leg + High-Collar Boot!) ===
  drawPixelLimb(ctx, hipF, legF.mid, 4, c(pal.outline), c(pal.robe), c(pal.robeHi));
  drawPixelLimb(ctx, legF.mid, legF.end, 3, c(pal.outline), c(pal.boot), c(pal.trimDk));
  // Gold knee guard & shin greave detail
  p(ctx, legF.mid.x - 1, legF.mid.y - 1, 3, 2, c(pal.trim));
  p(ctx, legF.end.x - 2, legF.end.y - 2, 7, 3, c(pal.outline));
  p(ctx, legF.end.x - 1, legF.end.y - 1, 5, 2, c(pal.boot));
  p(ctx, legF.end.x + 1, legF.end.y - 1, 2, 1, c(pal.trim));

  // === 6. SPLIT FLOWING DAOIST COAT-TAILS (EXPOSING LONG ATHLETIC LEGS!) ===
  const tailKick = Math.max(0, (legF.mid.x - pelvis.x) * 0.4);
  const flapWave = Math.round(Math.sin(time * 6.5 * wind) * 1.8 * wind);
  // Rear coat-tail
  pLine(ctx, pelvis.x - 4, pelvis.y + 1, pelvis.x - 10 - flapWave, pelvis.y + 17, c(pal.outline), 6);
  pLine(ctx, pelvis.x - 4, pelvis.y + 1, pelvis.x - 10 - flapWave, pelvis.y + 16, c(pal.robeDk), 4);
  p(ctx, pelvis.x - 12 - flapWave, pelvis.y + 15, 4, 2, c(pal.trim));
  // Narrow central martial loin-tab (leaves legs clean & athletic!)
  pLine(ctx, pelvis.x + 1, pelvis.y + 1, pelvis.x + 2 + tailKick * 0.4, pelvis.y + 15, c(pal.outline), 5);
  pLine(ctx, pelvis.x + 1, pelvis.y + 1, pelvis.x + 2 + tailKick * 0.4, pelvis.y + 14, c(pal.robe), 3);
  p(ctx, pelvis.x + 1 + tailKick * 0.4, pelvis.y + 13, 3, 2, c(pal.trimHi));

  // === 7. HEROIC V-TAPER TORSO (BROAD SHOULDERS -> NARROW WAIST -> HIGH V-COLLAR!) ===
  // Broad upper chest & tapered waist
  pLine(ctx, waist.x, waist.y + 2, chest.x, chest.y - 2, c(pal.outline), 11);
  pLine(ctx, waist.x, waist.y + 1, chest.x, chest.y - 1, c(pal.robe), 9);
  // Shadowed back torso & sunlit front chest bevel (Selective Outlining!)
  pLine(ctx, waist.x - 3, waist.y + 1, chest.x - 4, chest.y - 1, c(pal.robeDk), 3);
  pLine(ctx, waist.x + 3, waist.y + 1, chest.x + 4, chest.y - 1, c(pal.robeHi), 2);
  pLine(ctx, waist.x + 5, waist.y + 1, chest.x + 6, chest.y - 1, c(pal.outlineLit), 1);

  // High Crossed Immortal V-Lapel Collar + Inner Silk Tunic
  pLine(ctx, chest.x - 2, chest.y - 2, waist.x + 1, waist.y + 1, c(pal.trim), 2);
  pLine(ctx, chest.x + 4, chest.y - 2, waist.x + 1, waist.y, c(pal.trimHi), 1);
  p(ctx, chest.x, chest.y - 2, 3, 4, c(pal.inner));

  // Tapered Waist Martial Belt + Glowing Jade Buckle
  p(ctx, waist.x - 5, waist.y, 11, 4, c(pal.outline));
  p(ctx, waist.x - 4, waist.y + 1, 9, 2, c(pal.sash));
  p(ctx, waist.x + 1, waist.y, 3, 3, c(pal.trimHi));
  p(ctx, waist.x + 2, waist.y + 1, 1, 1, c(pal.gem));

  // Tiên Lộ Wine Gourd at back waist
  if (arch === 'tienlo') {
    p(ctx, waist.x - 8, waist.y + 1, 4, 6, c(pal.outline));
    p(ctx, waist.x - 7, waist.y + 2, 2, 4, c('#d97706'));
    p(ctx, waist.x - 7, waist.y + 2, 1, 2, c('#fde68a'));
  }

  // === 8. SLIM NECK + COMPACT SHARP WARRIOR HEAD (`9×10px`, RATIO 1:6.6 — ZERO CHIBI!) ===
  p(ctx, neck.x - 2, neck.y - 3, 4, 4, c(pal.outline));
  p(ctx, neck.x - 1, neck.y - 3, 2, 3, c(pal.skinSh));

  const hx = Math.round(headCenter.x);
  const hy = Math.round(headCenter.y);

  // Compact angular cranium & sharp jawline (9x10px total!)
  p(ctx, hx - 4, hy - 5, 8, 1, c(pal.outline));
  p(ctx, hx - 5, hy - 4, 10, 7, c(pal.outline));
  p(ctx, hx - 4, hy + 3, 8, 2, c(pal.outline));
  p(ctx, hx - 2, hy + 5, 5, 1, c(pal.outline)); // sharp warrior chin!

  // Hair cap
  p(ctx, hx - 4, hy - 4, 8, 3, c(pal.hair));
  p(ctx, hx - 4, hy - 3, 3, 6, c(pal.hairDk));
  p(ctx, hx - 2, hy - 4, 4, 1, c(pal.hairHi));

  // Cold chiseled face plane (+X facing, NO pink anime blush!)
  p(ctx, hx - 1, hy - 1, 5, 5, c(pal.skin));
  p(ctx, hx - 1, hy + 3, 4, 2, c(pal.skinSh)); // strong jaw shadow
  p(ctx, hx - 1, hy - 1, 1, 4, c(pal.skinSh)); // cheek hollow shadow

  // Windswept sharp bangs framing temple
  p(ctx, hx - 3, hy - 2, 7, 1, c(pal.hair));
  p(ctx, hx + 1, hy - 1, 1, 2, c(pal.hairDk));
  p(ctx, hx - 3, hy, 2, 6, c(pal.hair)); // side lock

  // Piercing Narrow Cold Warrior Eyes (1px razor slit + glowing sword-intent flare!)
  const blinkT = (time * 0.85 + (arch === 'bach' ? 1.7 : 0)) % 4.6;
  const isBlink = blinkT > 4.48 && st === 'idle';
  const flare = st === 'slash' || st === 'clash' || st === 'parry' || st === 'beam' || st === 'dash' || f.useHat;
  if (!isBlink) {
    p(ctx, hx, hy, 2, 1, c(pal.outline));
    p(ctx, hx + 3, hy, 2, 1, c(pal.outline));
    p(ctx, hx + 1, hy + 1, 1, 1, c(flare ? pal.eyeGlow : '#0f172a'));
    p(ctx, hx + 3, hy + 1, 1, 1, c(flare ? pal.eyeGlow : '#0f172a'));
    if (flare && !tintOnly) {
      // Subtle Katana ZERO luminous eye-trail spark!
      p(ctx, hx, hy + 1, 1, 1, '#ffffff');
    }
  } else {
    p(ctx, hx, hy + 1, 4, 1, c(pal.outline));
  }

  // Headgear: Toggleable `Nón Lá U Minh` (Wide Dark Wuxia Bamboo Hat!) OR Sleek Sculpted Crown/Topknot!
  if (f.useHat) {
    // Wide Sleek Dark Conical Bamboo Hat (`26px` wide × `7px` tall) casting mysterious shadow over brow!
    p(ctx, hx - 3, hy - 8, 6, 2, c(pal.outline));
    p(ctx, hx - 8, hy - 6, 16, 2, c(pal.outline));
    p(ctx, hx - 13, hy - 4, 26, 3, c(pal.outline));
    // Woven dark bamboo layers + golden accent rim
    p(ctx, hx - 2, hy - 7, 4, 1, c(pal.trim));
    p(ctx, hx - 7, hy - 5, 14, 1, c('#3b2e26'));
    p(ctx, hx - 11, hy - 4, 22, 1, c('#261d18'));
    p(ctx, hx - 12, hy - 3, 24, 1, c(pal.trimDk));
    p(ctx, hx - 4, hy - 3, 14, 1, c(pal.trim));
    // Shadow cast over upper face — leaves piercing glowing eyes shining from darkness!
    p(ctx, hx - 2, hy - 1, 6, 1, c(pal.outline));
    p(ctx, hx + 1, hy + 1, 1, 1, c(pal.eyeGlow));
    p(ctx, hx + 3, hy + 1, 1, 1, c(pal.eyeGlow));
  } else if (arch === 'loi') {
    // Sleek Compact Crimson-Gold Dragon Horns (NOT oversized chibi!)
    p(ctx, hx - 4, hy - 9, 2, 5, c(pal.outline));
    p(ctx, hx - 5, hy - 10, 2, 2, c(pal.crownHi));
    p(ctx, hx - 4, hy - 8, 1, 3, c(pal.crown));
    p(ctx, hx + 2, hy - 9, 2, 5, c(pal.outline));
    p(ctx, hx + 3, hy - 10, 2, 2, c(pal.crownHi));
    p(ctx, hx + 2, hy - 8, 1, 3, c(pal.crown));
    p(ctx, hx - 2, hy - 8, 4, 4, c(pal.crownDk));
    p(ctx, hx - 1, hy - 7, 2, 2, c(pal.gem));
  } else if (arch === 'bach') {
    // Sleek Crystal Ice-Dragon Crown
    p(ctx, hx - 4, hy - 9, 2, 5, c(pal.crown));
    p(ctx, hx - 5, hy - 10, 2, 2, c(pal.crownHi));
    p(ctx, hx + 2, hy - 9, 2, 5, c(pal.crown));
    p(ctx, hx + 3, hy - 10, 2, 2, c(pal.crownHi));
    p(ctx, hx - 1, hy - 9, 2, 5, c(pal.crownHi));
    p(ctx, hx - 1, hy - 6, 2, 1, c(pal.gem));
  } else {
    // Sleek Immortal Jade Topknot + Thin Gold Hairpin!
    p(ctx, hx - 3, hy - 9, 5, 4, c(pal.outline));
    p(ctx, hx - 2, hy - 8, 3, 3, c(pal.hair));
    p(ctx, hx - 1, hy - 7, 2, 2, c(pal.crown));
    p(ctx, hx - 6, hy - 7, 11, 1, c(pal.trimHi));
  }

  // === 9. HAND-LOCKED WEAPON (SWORD / TWO-HAND POLEARM) + KATANA ZERO SMEAR ARC! ===
  if (f.weaponVisible && !weaponOnBack && !isBow) {
    if (isPolearm) {
      // EXACT Two-Hand Shaft Vector from Rear Hand (armF) -> Front Hand (armB)!
      const shaftAng = Math.atan2(armB.end.y - armF.end.y, armB.end.x - armF.end.x) + Math.PI * 0.5;
      const midX = (armF.end.x + armB.end.x) * 0.5;
      const midY = (armF.end.y + armB.end.y) * 0.5;
      drawHeldWeapon(ctx, midX, midY, shaftAng, weaponKind, time, tintOnly, 0);

      // Piercing Spear/Halberd Smear Flash!
      if (smearAlpha > 0.08 && !tintOnly) {
        const tipX = midX + Math.sin(shaftAng) * 52;
        const tipY = midY - Math.cos(shaftAng) * 52;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = smearAlpha * 0.85;
        pLine(ctx, tipX - 18, tipY - 4, tipX + 14, tipY, pal.auraOuter, 4);
        pLine(ctx, tipX - 18, tipY + 4, tipX + 14, tipY, pal.auraOuter, 4);
        pLine(ctx, tipX - 10, tipY, tipX + 18, tipY, '#ffffff', 2);
        ctx.restore();
      }
    } else {
      // Sword gripped strictly inside Front Hand (armF.end)!
      if (smearAlpha > 0.08 && !tintOnly) {
        // Razor-crisp Solid Curved Katana ZERO Pixel Crescent Smear Ribbon!
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const cxA = chest.x + 8;
        const cyA = chest.y + 4;
        const steps = 26;
        const aStart = combo === 1 ? 1.35 : -1.72;
        const aEnd = combo === 1 ? -1.35 : 1.08;
        let prevOx = 0, prevOy = 0, prevMx = 0, prevMy = 0;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const a = aStart + (aEnd - aStart) * u;
          const bell = Math.sin(u * Math.PI);
          const rOut = 32 + bell * 9;
          const rMid = 26 + bell * 5;
          const ox = cxA + Math.cos(a) * rOut;
          const oy = cyA + Math.sin(a) * rOut;
          const mx = cxA + Math.cos(a) * rMid;
          const my = cyA + Math.sin(a) * rMid;
          if (i > 0) {
            ctx.globalAlpha = smearAlpha * bell * 0.72;
            pLine(ctx, prevMx, prevMy, mx, my, pal.auraOuter, 5);
            ctx.globalAlpha = smearAlpha * bell * 0.96;
            pLine(ctx, prevOx, prevOy, ox, oy, '#ffffff', 2);
          }
          prevOx = ox; prevOy = oy; prevMx = mx; prevMy = my;
        }
        ctx.restore();
      }
      drawHeldWeapon(ctx, armF.end.x, armF.end.y, swordAngle, weaponKind, time, tintOnly, 0);
    }
  }

  // === 10. FRONT ARM + SCULPTED SHOULDER PAULDRON + CLENCHED GRIP HAND OVER HILT! ===
  drawPixelLimb(ctx, shF, armF.mid, 3, c(pal.outline), c(pal.robeHi), c(pal.robeHi));
  drawPixelLimb(ctx, armF.mid, armF.end, 2, c(pal.outline), c(pal.boot), c(pal.trim));
  // Sharp Armored Dragon Shoulder Pauldron snapped to Front Shoulder!
  p(ctx, shF.x - 4, shF.y - 3, 7, 5, c(pal.outline));
  p(ctx, shF.x - 3, shF.y - 2, 5, 3, c(pal.trimDk));
  p(ctx, shF.x - 2, shF.y - 2, 4, 2, c(pal.trim));
  p(ctx, shF.x - 1, shF.y - 2, 2, 1, c(pal.trimHi));
  // Front Hand Clenched OVER weapon grip!
  p(ctx, armF.end.x - 2, armF.end.y - 2, 4, 4, c(pal.outline));
  p(ctx, armF.end.x - 1, armF.end.y - 1, 2, 2, c(pal.skin));

  // Bow Released Spirit Arrow Streak!
  if (bowShootArrow && !tintOnly) {
    const fly = Math.min(1, (ph - 0.62) / 0.30);
    const ax = armB.end.x + 14 + fly * 92;
    const ay = armB.end.y;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    pLine(ctx, ax - 24, ay, ax, ay, pal.auraOuter, 3);
    pLine(ctx, ax - 16, ay, ax + 4, ay, '#ffffff', 1);
    ctx.restore();
  }

  // Parry Cross-Spark Diamond when in Parry stance!
  if (st === 'parry' && !tintOnly) {
    const sx = armF.end.x + 4;
    const sy = armF.end.y - 6;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    pLine(ctx, sx - 12, sy, sx + 12, sy, '#fde047', 2);
    pLine(ctx, sx, sy - 12, sx, sy + 12, '#fde047', 2);
    p(ctx, sx - 2, sy - 2, 5, 5, '#ffffff');
    ctx.restore();
  }

  ctx.restore();

  // Exact Character Silhouette White Hit-Flash (ZERO white rectangle block!)
  if (f.flash > 0.08 && !tintOnly && !isGhost) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.75, f.flash * 0.78);
    drawTallHeroCore(ctx, { ...f, flash: 0 }, arch, weaponKind, time, '#ffffff', true);
    ctx.restore();
  }
}

let cachedStripCanvas: HTMLCanvasElement | null = null;

/**
 * Renders the 3× Pixel Loupe Comparison Strip (`1140×330`, `380×110` @ 3×, `hy = 88`):
 *  [1. Cũ 32px Chibi + Vũ Khí Bay] vs [2. Mới Lôi Long 70px Cầm Kích 2 Tay] · [3. Mới Bạch Long 70px Cầm Kiếm] · [4. Mới Tiên Lộ 70px Cầm Kiếm/Cung/Thương + Nón Lá]
 */
export function drawHeroShowcaseStrip(
  canvas: HTMLCanvasElement,
  time: number,
  poseState: HeroAnimState,
  tienloWeapon: TienLoWeapon,
  useHat: boolean,
  drawOldChibi: (ctx: CanvasRenderingContext2D, f: FighterRenderState, isLoi: boolean, t: number) => void,
): void {
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;
  const scale = 3;
  const pw = Math.floor(W / scale);
  const ph = Math.floor(H / scale);

  if (!cachedStripCanvas || cachedStripCanvas.width !== pw || cachedStripCanvas.height !== ph) {
    cachedStripCanvas = document.createElement('canvas');
    cachedStripCanvas.width = pw;
    cachedStripCanvas.height = ph;
  }
  const off = cachedStripCanvas;
  const o = off.getContext('2d')!;
  o.imageSmoothingEnabled = false;
  o.clearRect(0, 0, pw, ph);

  const hy = ph - 22;
  const grad = o.createLinearGradient(0, 0, 0, hy);
  grad.addColorStop(0, '#050914');
  grad.addColorStop(1, '#0d1b36');
  o.fillStyle = grad;
  o.fillRect(0, 0, pw, hy);

  const slotW = pw / 4;
  o.fillStyle = 'rgba(148, 163, 184, 0.16)';
  for (let i = 1; i < 4; i++) o.fillRect(Math.round(slotW * i), 4, 1, ph - 8);

  const mkFighter = (
    x: number,
    facing: 1 | -1,
    weaponKind: MasterWeaponKind,
    verletId: string,
    hat = false,
  ): FighterRenderState => ({
    x,
    y: hy,
    facing,
    state: poseState,
    weaponAngle: -0.25,
    weaponOffsetX: 16,
    weaponOffsetY: -20,
    weaponVisible: true,
    flash: 0,
    weaponKind,
    comboStep: (Math.floor(time * 0.9) % 3) as 0 | 1 | 2,
    attackPhase: (time * 1.15) % 1,
    useHat: hat,
    verletId,
  });

  // Slot 1: Old 32px Chibi (with floating sword beside him for honest comparison!)
  drawOldChibi(o, mkFighter(slotW * 0.5, 1, 'loi_halberd', 'old'), true, time);

  // Slot 2: NEW 70px Tall Heroic Lôi Long holding Thunder Halberd with 2 hands!
  drawMasterFighter(o, mkFighter(slotW * 1.5, 1, 'loi_halberd', 'show_loi', false), 'loi', time, true);

  // Slot 3: NEW 70px Tall Heroic Bạch Long holding Immortal Sword!
  drawMasterFighter(o, mkFighter(slotW * 2.5, -1, 'bach_sword', 'show_bach', false), 'bach', time, true);

  // Slot 4: NEW 70px Tall Heroic Tiên Lộ holding Sword / 2-Hand Bow / 2-Hand Spear (+ optional Nón Lá U Minh!)
  const tlWpn: MasterWeaponKind =
    tienloWeapon === 'sword' ? 'tienlo_sword' : (tienloWeapon === 'bow' ? 'tienlo_bow' : 'tienlo_spear');
  drawMasterFighter(o, mkFighter(slotW * 3.5, 1, tlWpn, 'show_tienlo', useHat), 'tienlo', time, true);

  // Crisp Mirror Reflection strip at bottom of showcase
  o.fillStyle = '#071022';
  o.fillRect(0, hy, pw, ph - hy);
  o.save();
  o.globalAlpha = 0.52;
  o.translate(0, hy * 2);
  o.scale(1, -1);
  o.drawImage(off, 0, 0, pw, hy, 0, 0, pw, hy);
  o.restore();
  o.fillStyle = '#38bdf8';
  o.fillRect(0, hy, pw, 1);

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(off, 0, 0, W, H);

  const wpnLabel = tienloWeapon === 'sword' ? 'Cầm Linh Kiếm' : (tienloWeapon === 'bow' ? '2 Tay Kéo Cung' : '2 Tay Cầm Thương');
  const hatTag = useHat ? ' + Nón Lá U Minh' : '';
  const labels = [
    { t: 'CŨ · CHIBI LÙN 32PX', s: 'Đầu to · Chân ngắn · Vũ khí bay rời', c: '#94a3b8' },
    { t: 'MỚI · LÔI LONG 70PX (1:6.5)', s: '2 tay cầm Lôi Kích · Verlet Tóc/Áo', c: '#d8b4fe' },
    { t: 'MỚI · BẠCH LONG 70PX (1:6.5)', s: 'Tay cầm Kiếm sắc lạnh · Chân dài IK', c: '#7dd3fc' },
    { t: 'MỚI · TIÊN LỘ 70PX (KATANA ZERO)', s: `${wpnLabel}${hatTag}`, c: '#5eead4' },
  ];
  const sw = W / 4;
  ctx.textAlign = 'center';
  labels.forEach((lb, idx) => {
    const cx = sw * (idx + 0.5);
    ctx.fillStyle = lb.c;
    ctx.font = '700 11.5px system-ui, sans-serif';
    ctx.fillText(lb.t, cx, 17);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 10px system-ui, sans-serif';
    ctx.fillText(lb.s, cx, H - 7);
  });
  ctx.textAlign = 'left';
}
