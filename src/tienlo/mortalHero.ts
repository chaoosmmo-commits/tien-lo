/**
 * TIÊN LỘ — KHỞI NGUYÊN: Tall Heroic `70px` (1:6.5) Mortal Cultivator Rig!
 * Style: Katana ZERO / Blasphemous / Thượng Cổ Long Đài crisp pixel art.
 * - Starts 100% BAREHANDED ('unarmed') in authentic grounded mortal wuxia clothes (no flashy god-halo/gold armor!)
 * - Picking 1 of 3 Ancient Weapons ('bow' | 'sword' | 'spear') permanently defines the player's Class & gear silhouette:
 *     🏹 Cung Tu: Back Quiver + 2-Hand Locked Recurve Bow + Live Stretching Bowstring + Flying Arrows
 *     ⚔️ Kiếm Tu: Hip Scabbard + Hand-Locked Thanh Phong Sword + 3-Hit Katana ZERO Crescent Smear + Steel Parry
 *     🔱 Thương Tu: Battle Arm-Wraps + 2-Hand Locked Huyền Thiết Spear + Flowing Crimson Verlet Tassel
 */

export type MortalClassId = 'unarmed' | 'bow' | 'sword' | 'spear';
export type MortalOutfitTier = 'mortal' | 'initiate';
export type MortalAnimState = 'idle' | 'run' | 'dash' | 'attack' | 'parry' | 'awaken' | 'ult' | 'hurt';

export interface Vec2 {
  x: number;
  y: number;
}

export interface MortalRenderInput {
  x: number;
  y: number;
  facing: 1 | -1;
  state: MortalAnimState;
  heroClass: MortalClassId;
  outfit: MortalOutfitTier;
  useHat: boolean;
  comboStep: 0 | 1 | 2;
  attackPhase: number;
  vx: number;
  flash: number;
  verletId: string;
}

export interface GuardianRenderInput {
  x: number;
  y: number;
  facing: 1 | -1;
  state: 'idle' | 'run' | 'windup_yellow' | 'strike' | 'windup_red' | 'dash_strike' | 'stagger';
  attackPhase: number;
  flash: number;
  telegraph: 'none' | 'yellow' | 'red';
  verletId: string;
}

interface OutfitPalette {
  outline: string;
  outlineLit: string;
  skin: string;
  skinSh: string;
  hairDk: string;
  hair: string;
  hairHi: string;
  tieDk: string;
  tie: string;
  tieHi: string;
  tunicDk: string;
  tunic: string;
  tunicHi: string;
  inner: string;
  sashDk: string;
  sash: string;
  pantsDk: string;
  pants: string;
  wrapDk: string;
  wrap: string;
  bootDk: string;
  boot: string;
  accent: string;
  eyeCol: string;
  eyeGlow: string;
}

const OUTFITS: Record<MortalOutfitTier, OutfitPalette> = {
  // Authentic grounded mortal tunic (homespun slate-indigo & warm hemp-earth, red cloth hair tie, leather wraps)
  mortal: {
    outline: '#0a0d14',
    outlineLit: '#334155',
    skin: '#efd1b8',
    skinSh: '#bd8f74',
    hairDk: '#0f141e',
    hair: '#1e2738',
    hairHi: '#475569',
    tieDk: '#7f1d1d',
    tie: '#b91c1c',
    tieHi: '#ef4444',
    tunicDk: '#2b323f',
    tunic: '#424d5e',
    tunicHi: '#64748b',
    inner: '#cbd5e1',
    sashDk: '#452b1c',
    sash: '#784c30',
    pantsDk: '#181e29',
    pants: '#283142',
    wrapDk: '#524438',
    wrap: '#87725e',
    bootDk: '#141110',
    boot: '#332924',
    accent: '#94a3b8',
    eyeCol: '#0f172a',
    eyeGlow: '#e2e8f0',
  },
  // Optional Sect Initiate Robe (earned after entering the Dao — clean jade-slate wuxia robes)
  initiate: {
    outline: '#091116',
    outlineLit: '#1e5e63',
    skin: '#efd1b8',
    skinSh: '#bd8f74',
    hairDk: '#0f172a',
    hair: '#1e293b',
    hairHi: '#475569',
    tieDk: '#0f766e',
    tie: '#14b8a6',
    tieHi: '#5eead4',
    tunicDk: '#12383b',
    tunic: '#1e5b5c',
    tunicHi: '#2dd4bf',
    inner: '#e2e8f0',
    sashDk: '#78350f',
    sash: '#b45309',
    pantsDk: '#111a26',
    pants: '#1e2f40',
    wrapDk: '#1e3a4a',
    wrap: '#38bdf8',
    bootDk: '#0c131a',
    boot: '#243447',
    accent: '#eab308',
    eyeCol: '#0f172a',
    eyeGlow: '#5eead4',
  },
};

export const CLASS_META: Record<
  Exclude<MortalClassId, 'unarmed'>,
  { name: string; title: string; weaponName: string; color: string; glowRgb: [number, number, number]; desc: string }
> = {
  bow: {
    name: 'Cung Tu',
    title: 'Xạ Thủ Phá Không',
    weaponName: 'Trường Cung Mộc Thiết',
    color: '#34d399',
    glowRgb: [0.22, 0.90, 0.62],
    desc: '2 tay kéo dây cung thật · Bắn liên kích 3 tên · Giữ khoảng cách & Mưa Tên Xuyên Vân',
  },
  sword: {
    name: 'Kiếm Tu',
    title: 'Kiếm Khách Sắc Lạnh',
    weaponName: 'Thanh Phong Phàm Kiếm',
    color: '#38bdf8',
    glowRgb: [0.24, 0.80, 1.0],
    desc: 'Cầm chặt chuôi kiếm · Liên kích 3 nhịp Smear trăng khuyết · Phản Kiếm Parry & Vạn Kiếm 3D→2D',
  },
  spear: {
    name: 'Thương Tu',
    title: 'Thương Khách Phá Trận',
    weaponName: 'Huyền Thiết Trường Thương',
    color: '#fb923c',
    glowRgb: [1.0, 0.56, 0.22],
    desc: '2 tay khóa cán thương · Đâm tầm trung & Xung kích xuyên giáp · Hỏa Long Thương Ảnh',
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

function solveIK2D(root: Vec2, target: Vec2, len1: number, len2: number, bendSign: 1 | -1): { mid: Vec2; end: Vec2 } {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const raw = Math.hypot(dx, dy);
  const d = Math.max(Math.abs(len1 - len2) + 0.4, Math.min(len1 + len2 - 0.3, raw));
  const base = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (len1 * len1 + d * d - len2 * len2) / (2 * len1 * d)));
  const a1 = base + bendSign * Math.acos(cosA);
  const mid = { x: root.x + Math.cos(a1) * len1, y: root.y + Math.sin(a1) * len1 };
  const a2 = Math.atan2(target.y - mid.y, target.x - mid.x);
  const end = { x: mid.x + Math.cos(a2) * len2, y: mid.y + Math.sin(a2) * len2 };
  return { mid, end };
}

class VerletChain {
  pts: Vec2[];
  prev: Vec2[];
  readonly segLen: number;
  private ready = false;

  constructor(count: number, segLen: number) {
    this.segLen = segLen;
    this.pts = Array.from({ length: count }, () => ({ x: 0, y: 0 }));
    this.prev = Array.from({ length: count }, () => ({ x: 0, y: 0 }));
  }

  step(ax: number, ay: number, windX: number, windY: number, grav: number, time: number, phase: number): void {
    if (!this.ready || Math.hypot(ax - this.pts[0].x, ay - this.pts[0].y) > 45) {
      for (let i = 0; i < this.pts.length; i++) {
        this.pts[i] = { x: ax + windX * i * 0.5, y: ay + i * this.segLen * 0.85 };
        this.prev[i] = { ...this.pts[i] };
      }
      this.ready = true;
    }
    this.pts[0].x = ax;
    this.pts[0].y = ay;
    this.prev[0].x = ax;
    this.prev[0].y = ay;

    for (let i = 1; i < this.pts.length; i++) {
      const pt = this.pts[i];
      const pr = this.prev[i];
      const vx = (pt.x - pr.x) * 0.84;
      const vy = (pt.y - pr.y) * 0.84;
      pr.x = pt.x;
      pr.y = pt.y;
      const gust = Math.sin(time * 7.2 - i * 0.85 + phase) * 0.42;
      pt.x += vx + windX * 0.25 + gust * 0.30;
      pt.y += vy + grav + windY * 0.20 + gust * 0.45;
    }

    for (let iter = 0; iter < 3; iter++) {
      this.pts[0].x = ax;
      this.pts[0].y = ay;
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

interface MortalPhys {
  hair: VerletChain;
  tie: VerletChain;
  sashTail: VerletChain;
}

const physMap = new Map<string, MortalPhys>();
function getMortalPhys(id: string): MortalPhys {
  let pack = physMap.get(id);
  if (!pack) {
    pack = {
      hair: new VerletChain(6, 3.8),
      tie: new VerletChain(5, 3.5),
      sashTail: new VerletChain(5, 3.6),
    };
    physMap.set(id, pack);
  }
  return pack;
}

function drawPixelLimb(
  ctx: CanvasRenderingContext2D,
  a: Vec2,
  b: Vec2,
  thick: number,
  colOut: string,
  colMain: string,
  colHi: string,
): void {
  pLine(ctx, a.x, a.y, b.x, b.y, colOut, thick + 2);
  pLine(ctx, a.x, a.y, b.x, b.y, colMain, thick);
  pLine(ctx, a.x, a.y - 1, b.x, b.y - 1, colHi, Math.max(1, thick - 2));
}

/** Draws the 3 Starter Class Weapons (Grounded Steel/Wood/Iron aesthetic with subtle Dao resonance!) */
export function drawStarterWeapon(
  ctx: CanvasRenderingContext2D,
  gripX: number,
  gripY: number,
  angle: number,
  kind: Exclude<MortalClassId, 'unarmed'>,
  time: number,
  tintOnly: string | null = null,
  bowPullDist = 0,
): void {
  const c = (hex: string) => tintOnly ?? hex;
  ctx.save();
  ctx.translate(Math.round(gripX), Math.round(gripY));
  ctx.rotate(angle);

  if (kind === 'sword') {
    // Thanh Phong Phàm Kiếm (48px razor steel blade + hemp-wrapped hilt + cyan glint)
    p(ctx, -2, -42, 5, 38, c('#0a0f18'));
    p(ctx, -1, -45, 3, 5, c('#0a0f18'));
    p(ctx, -1, -41, 3, 37, c('#cbd5e1'));
    p(ctx, 0, -44, 1, 39, c('#f8fafc'));
    p(ctx, 0, -35, 1, 26, c('#7dd3fc'));
    // Bronze/iron guard
    p(ctx, -6, -5, 13, 4, c('#0a0f18'));
    p(ctx, -5, -4, 11, 2, c('#92400e'));
    p(ctx, -4, -4, 9, 1, c('#f59e0b'));
    // Cloth-wrapped grip (0,0 right in hero's hand!) + tassel
    p(ctx, -2, -1, 4, 10, c('#0a0f18'));
    p(ctx, -1, -1, 2, 9, c('#475569'));
    p(ctx, -2, 8, 4, 3, c('#b45309'));
    p(ctx, -1, 11, 2, 3, c('#38bdf8'));
  } else if (kind === 'bow') {
    // Trường Cung Mộc Thiết (48px laminated wood-iron recurve bow + taut live string + arrow)
    const pull = Math.max(0, bowPullDist);
    pLine(ctx, -6, -24, 3, -14, c('#0a0f18'), 4);
    pLine(ctx, 3, -14, 1, 0, c('#0a0f18'), 4);
    pLine(ctx, 1, 0, 3, 14, c('#0a0f18'), 4);
    pLine(ctx, 3, 14, -6, 24, c('#0a0f18'), 4);

    pLine(ctx, -6, -24, 3, -14, c('#78350f'), 2);
    pLine(ctx, 3, -14, 1, 0, c('#b45309'), 2);
    pLine(ctx, 1, 0, 3, 14, c('#b45309'), 2);
    pLine(ctx, 3, 14, -6, 24, c('#78350f'), 2);
    // Iron reinforced tips & leather grip wrap
    p(ctx, -7, -25, 3, 3, c('#cbd5e1'));
    p(ctx, -7, 23, 3, 3, c('#cbd5e1'));
    p(ctx, -1, -3, 3, 6, c('#334155'));
    // Live Bowstring
    pLine(ctx, -6, -23, -6 - pull, 0, c('#e2e8f0'), 1);
    pLine(ctx, -6 - pull, 0, -6, 23, c('#e2e8f0'), 1);
    // Nocked Wooden/Spirit Arrow when drawing!
    if (pull > 1) {
      pLine(ctx, -6 - pull, 0, 17, 0, c('#94a3b8'), 2);
      pLine(ctx, -5 - pull, 0, 18, 0, c('#a7f3d0'), 1);
      p(ctx, -8 - pull, -2, 3, 1, c('#34d399'));
      p(ctx, -8 - pull, 2, 3, 1, c('#34d399'));
      p(ctx, 16, -2, 3, 5, c('#34d399'));
      p(ctx, 18, -1, 3, 3, c('#ffffff'));
    }
  } else {
    // Huyền Thiết Trường Thương (66px dark ironwood shaft + steel spearhead + crimson tassel)
    p(ctx, -2, -44, 4, 70, c('#0a0f18'));
    p(ctx, -1, -43, 2, 68, c('#573b26'));
    p(ctx, -1, -43, 1, 68, c('#8c6244'));
    // Iron rings & flowing crimson spear tassel
    const tw = Math.round(Math.sin(time * 10.5) * 2.2);
    p(ctx, -3, -34, 6, 3, c('#d97706'));
    p(ctx, -4, -32, 8, 4, c('#991b1b'));
    p(ctx, -5 + tw, -29, 4, 7, c('#dc2626'));
    p(ctx, 1 + tw, -29, 4, 6, c('#f87171'));
    // Sharp tempered steel spear blade
    p(ctx, -4, -50, 8, 16, c('#0a0f18'));
    p(ctx, -3, -49, 6, 15, c('#94a3b8'));
    p(ctx, -2, -55, 4, 19, c('#e2e8f0'));
    p(ctx, -1, -58, 2, 20, c('#ffffff'));
    p(ctx, 0, -52, 1, 14, c('#fb923c'));
  }

  ctx.restore();
}

/**
 * Draws the Tall Heroic `70px` (1:6.5) MORTAL CULTIVATOR (`Phàm Nhân` -> `Cung / Kiếm / Thương Tu`)!
 * Supports 100% Barehanded ('unarmed') combat AND 100% Hand-Locked Bow / Sword / Spear classes!
 */
export function drawMortalHero(ctx: CanvasRenderingContext2D, f: MortalRenderInput, time: number): void {
  const accentCol = f.heroClass === 'unarmed' ? '#cbd5e1' : CLASS_META[f.heroClass].color;

  // Crisp Afterimage Ghosts during dash or fast combo lunge
  if (f.state === 'dash' || (f.state === 'attack' && f.heroClass !== 'bow' && f.attackPhase > 0.28 && f.attackPhase < 0.72)) {
    const count = f.state === 'dash' ? 3 : 1;
    for (let g = count; g >= 1; g--) {
      ctx.save();
      ctx.globalAlpha = g === 3 ? 0.14 : (g === 2 ? 0.24 : 0.34);
      drawMortalCore(ctx, { ...f, x: f.x - f.facing * g * 7, flash: 0 }, time - g * 0.03, accentCol, true);
      ctx.restore();
    }
  }

  drawMortalCore(ctx, f, time, null, false);
}

function drawMortalCore(
  ctx: CanvasRenderingContext2D,
  f: MortalRenderInput,
  time: number,
  tintOnly: string | null,
  isGhost: boolean,
): void {
  const pal = OUTFITS[f.outfit];
  const c = (hex: string) => tintOnly ?? hex;
  const dir = f.facing;
  const st = f.state;
  const cls = f.heroClass;
  const ph = f.attackPhase;
  const combo = f.comboStep;
  const wind = st === 'dash' ? 2.6 : (st === 'run' || st === 'attack' || st === 'ult' ? 1.8 : 0.9);
  const breath = Math.sin(time * 3.0);

  // === 1. HEROIC 1:6.5 KINEMATICS (GROUND Y = 0, HEAD AT Y = -61..-51, TOTAL ~68-70PX!) ===
  let pelvisX = 0;
  let pelvisY = -30 + breath * 0.65;
  let lean = 0.05;

  let footF: Vec2 = { x: 7, y: -1 };
  let footB: Vec2 = { x: -7, y: -1 };
  let handF: Vec2 = { x: 7, y: -33 + breath * 0.7 };
  let handB: Vec2 = { x: 10, y: -39 - breath * 0.5 };
  let swordAngle = 2.06 + breath * 0.04;
  let bowPull = 0;
  let smearAlpha = 0;
  let bareKickArc = false;
  let barePunchArc = false;

  if (st === 'idle') {
    if (cls === 'unarmed') {
      // Relaxed, alert barehanded martial artist stance (hands loose & ready — 0 weapons!)
      handF = { x: 5, y: -30 + breath * 0.8 };
      handB = { x: 11, y: -36 + breath * 0.6 };
    } else if (cls === 'bow') {
      handB = { x: 15, y: -41 + breath * 0.6 };
      handF = { x: 4, y: -40 + breath * 0.6 };
      bowPull = 3 + breath * 1.2;
    } else if (cls === 'spear') {
      handB = { x: 12, y: -37 + breath * 0.6 };
      handF = { x: -5, y: -31 + breath * 0.6 };
    } else {
      // Sword ready stance — relaxed deadly grip, tip clear above floor
      handF = { x: 9, y: -33 + breath * 0.7 };
      handB = { x: 10, y: -41 - breath * 0.5 };
    }
  } else if (st === 'run') {
    const cyc = time * 10.6;
    pelvisY = -28 - Math.abs(Math.sin(cyc)) * 2.8;
    lean = 0.32;
    footF = { x: Math.sin(cyc) * 14, y: -1 - Math.max(0, Math.cos(cyc)) * 8 };
    footB = { x: Math.sin(cyc + Math.PI) * 14, y: -1 - Math.max(0, Math.cos(cyc + Math.PI)) * 8 };
    if (cls === 'unarmed') {
      handF = { x: Math.sin(cyc + Math.PI) * 12, y: -33 + Math.abs(Math.cos(cyc)) * 3 };
      handB = { x: Math.sin(cyc) * 12, y: -35 };
    } else if (cls === 'bow') {
      handB = { x: 14, y: -40 };
      handF = { x: -4, y: -34 };
    } else if (cls === 'spear') {
      handB = { x: 13, y: -33 };
      handF = { x: -6, y: -31 };
    } else {
      handF = { x: -8, y: -30 };
      handB = { x: 12, y: -36 };
      swordAngle = -1.92;
    }
  } else if (st === 'dash') {
    pelvisX = 3;
    pelvisY = -25;
    lean = 0.50;
    footF = { x: 14, y: -2 };
    footB = { x: -16, y: -5 };
    if (cls === 'unarmed') {
      handF = { x: -10, y: -30 };
      handB = { x: 16, y: -38 };
    } else if (cls === 'bow') {
      handB = { x: 17, y: -39 };
      handF = { x: -5, y: -37 };
      bowPull = 6;
    } else if (cls === 'spear') {
      handB = { x: 19, y: -33 };
      handF = { x: -2, y: -32 };
    } else {
      handF = { x: -11, y: -27 };
      handB = { x: 15, y: -35 };
      swordAngle = -1.78;
    }
  } else if (st === 'awaken' || st === 'ult') {
    pelvisY = -27;
    lean = -0.06;
    footF = { x: 10, y: -1 };
    footB = { x: -10, y: -1 };
    if (cls === 'sword') {
      handF = { x: 13, y: -54 };
      handB = { x: 8, y: -42 };
      swordAngle = -0.18;
    } else if (cls === 'bow') {
      handB = { x: 18, y: -46 };
      handF = { x: -4, y: -46 };
      bowPull = 12;
    } else if (cls === 'spear') {
      handB = { x: 14, y: -48 };
      handF = { x: -3, y: -35 };
    } else {
      handF = { x: 14, y: -44 };
      handB = { x: 12, y: -46 };
    }
  } else if (st === 'parry') {
    pelvisX = -2;
    pelvisY = -27;
    lean = -0.10;
    footF = { x: 11, y: -1 };
    footB = { x: -11, y: -1 };
    if (cls === 'unarmed') {
      // Crossed forearm martial block!
      handF = { x: 14, y: -45 };
      handB = { x: 11, y: -41 };
    } else if (cls === 'bow') {
      handB = { x: 15, y: -44 };
      handF = { x: 10, y: -38 };
    } else if (cls === 'spear') {
      handB = { x: 18, y: -43 };
      handF = { x: 2, y: -30 };
    } else {
      handF = { x: 13, y: -43 };
      handB = { x: 6, y: -37 };
      swordAngle = -0.35;
    }
  } else if (st === 'attack') {
    if (cls === 'unarmed') {
      // 3-Hit Barehanded Mortal Martial Arts (1: Straight Jab · 2: Rising Palm · 3: Forward Snap Kick!)
      const sw = ph < 0.22 ? 0 : Math.min(1, (ph - 0.22) / 0.34);
      const ease = 1 - Math.pow(1 - sw, 3);
      if (combo === 2) {
        // High Snap Kick!
        pelvisX = 2 + ease * 5;
        pelvisY = -29;
        lean = -0.22 * ease;
        footB = { x: -6, y: -1 };
        footF = { x: 6 + ease * 21, y: -4 - ease * 28 };
        handF = { x: -6, y: -36 };
        handB = { x: 9, y: -42 };
        smearAlpha = ph >= 0.24 && ph <= 0.68 ? Math.sin(((ph - 0.24) / 0.44) * Math.PI) : 0;
        bareKickArc = smearAlpha > 0.1;
      } else if (combo === 1) {
        // Rising Palm Strike!
        pelvisX = 1 + ease * 5;
        pelvisY = -27;
        lean = 0.26 * ease;
        footF = { x: 12, y: -1 };
        footB = { x: -10, y: -1 };
        handB = { x: 4 + ease * 20, y: -34 - ease * 14 };
        handF = { x: -5, y: -36 };
        smearAlpha = ph >= 0.24 && ph <= 0.65 ? Math.sin(((ph - 0.24) / 0.41) * Math.PI) : 0;
        barePunchArc = smearAlpha > 0.1;
      } else {
        // Snappy Straight Jab!
        pelvisX = ease * 6;
        pelvisY = -27;
        lean = 0.28 * ease;
        footF = { x: 11, y: -1 };
        footB = { x: -10, y: -1 };
        handF = { x: 2 + ease * 21, y: -40 };
        handB = { x: -4, y: -36 };
        smearAlpha = ph >= 0.24 && ph <= 0.65 ? Math.sin(((ph - 0.24) / 0.41) * Math.PI) : 0;
        barePunchArc = smearAlpha > 0.1;
      }
    } else if (cls === 'bow') {
      // 2-Hand Archer Draw -> Snap Release!
      pelvisY = -28;
      lean = 0.12;
      footF = { x: 11, y: -1 };
      footB = { x: -10, y: -1 };
      const drawAmt = ph < 0.56 ? Math.min(1, ph / 0.42) : 0;
      bowPull = drawAmt * 12;
      handB = { x: 18, y: -44 };
      handF = { x: 10 - drawAmt * 13, y: -44 };
    } else if (cls === 'spear') {
      // 2-Hand Spear Combo (0: Long Straight Thrust · 1: High Sweep · 2: Deep Piercing Lunge!)
      const lunge = ph < 0.28 ? -(ph / 0.28) * 6 : (ph < 0.66 ? Math.sin(((ph - 0.28) / 0.38) * Math.PI * 0.5) * (combo === 2 ? 15 : 11) : (1 - (ph - 0.66) / 0.34) * 11);
      pelvisX = lunge * 0.42;
      pelvisY = combo === 2 ? -25 : -27;
      lean = 0.26 + (lunge > 0 ? 0.20 : -0.10);
      footF = { x: 13 + lunge * 0.25, y: -1 };
      footB = { x: -12, y: -1 };
      const liftY = combo === 1 ? -6 : 0;
      handB = { x: 16 + lunge, y: -38 + liftY };
      handF = { x: -6 + lunge, y: -35 + (combo === 1 ? 4 : 0) };
      smearAlpha = ph >= 0.30 && ph <= 0.68 ? Math.sin(((ph - 0.30) / 0.38) * Math.PI) : 0;
    } else {
      // 3-Hit Katana ZERO Sword Combo!
      const sw = ph < 0.26 ? 0 : Math.min(1, (ph - 0.26) / 0.34);
      const ease = 1 - Math.pow(1 - sw, 3);
      if (combo === 1) {
        pelvisX = -3 + ease * 8;
        pelvisY = -27;
        lean = 0.34 - ease * 0.42;
        footF = { x: 12, y: -1 };
        footB = { x: -11, y: -1 };
        handF = { x: 16, y: -22 - ease * 30 };
        handB = { x: -8, y: -35 };
        swordAngle = 2.4 - ease * 3.6;
      } else if (combo === 2) {
        pelvisX = -5 + ease * 13;
        pelvisY = -25;
        lean = 0.46;
        footF = { x: 15, y: -1 };
        footB = { x: -13, y: -1 };
        handF = { x: -4 + ease * 24, y: -38 };
        handB = { x: -9, y: -34 };
        swordAngle = Math.PI * 0.5;
      } else {
        pelvisX = -4 + ease * 9;
        pelvisY = -27;
        lean = -0.14 + ease * 0.50;
        footF = { x: 12, y: -1 };
        footB = { x: -11, y: -1 };
        handF = { x: -6 + ease * 24, y: -56 + ease * 32 };
        handB = { x: -8, y: -36 };
        swordAngle = -2.25 + ease * 3.95;
      }
      smearAlpha = ph >= 0.26 && ph <= 0.65 ? Math.sin(((ph - 0.26) / 0.39) * Math.PI) : 0;
    }
  } else if (st === 'hurt') {
    pelvisX = -4;
    pelvisY = -28;
    lean = -0.22;
    footF = { x: 8, y: -1 };
    footB = { x: -10, y: -1 };
    handF = { x: 3, y: -35 };
    handB = { x: -7, y: -39 };
  }

  // Core Spine & Head Joints (Heroic 1:6.5!)
  const pelvis: Vec2 = { x: pelvisX, y: pelvisY };
  const waist: Vec2 = { x: pelvis.x + Math.sin(lean) * 6, y: pelvis.y - Math.cos(lean) * 6 };
  const chest: Vec2 = { x: waist.x + Math.sin(lean) * 11, y: waist.y - Math.cos(lean) * 11 };
  const neck: Vec2 = { x: chest.x + Math.sin(lean) * 3, y: chest.y - Math.cos(lean) * 3 };
  const headC: Vec2 = { x: neck.x + 1, y: neck.y - 6 };

  const shB: Vec2 = { x: chest.x + 4, y: chest.y + 2 };
  const shF: Vec2 = { x: chest.x - 4, y: chest.y + 2 };
  const hipB: Vec2 = { x: pelvis.x + 2, y: pelvis.y + 1 };
  const hipF: Vec2 = { x: pelvis.x - 2, y: pelvis.y + 1 };

  const legB = solveIK2D(hipB, footB, 15, 15, -1);
  const legF = solveIK2D(hipF, footF, 15, 15, -1);
  const armB = solveIK2D(shB, handB, 11, 11, 1);
  const armF = solveIK2D(shF, handF, 11, 11, 1);

  // Step Verlet physics (hair ponytail + red cloth hair tie + waist sash tail — NO giant god cape on Mortal!)
  const phys = getMortalPhys(f.verletId);
  const localWindX = -1.4 * wind - (f.vx * dir) * 0.08;
  if (!isGhost) {
    phys.hair.step(headC.x - 4, headC.y - 2, localWindX, 0, 0.36, time, 0.3);
    phys.tie.step(headC.x - 5, headC.y - 4, localWindX * 1.25, -0.1, 0.20, time, 1.5);
    phys.sashTail.step(waist.x - 5, waist.y + 2, localWindX * 1.15, 0, 0.42, time, 2.7);
  }

  ctx.save();
  ctx.translate(Math.round(f.x), Math.round(f.y));
  ctx.scale(dir, 1);

  // === 2. CLASS-SPECIFIC BACK GEAR (Bow Quiver ONLY for Bow Class; simple cloth hair & red tie!) ===
  if (cls === 'bow') {
    // Leather Quiver with feathered arrows strapped diagonally across back!
    pLine(ctx, chest.x - 8, chest.y - 2, waist.x - 3, waist.y + 4, c(pal.outline), 6);
    pLine(ctx, chest.x - 8, chest.y - 2, waist.x - 3, waist.y + 4, c('#78350f'), 4);
    p(ctx, chest.x - 11, chest.y - 6, 2, 4, c('#34d399'));
    p(ctx, chest.x - 8, chest.y - 7, 2, 4, c('#e2e8f0'));
    p(ctx, chest.x - 6, chest.y - 5, 2, 3, c('#34d399'));
  }

  // Verlet Hair Ponytail + Red Cloth Hair-Tie Ribbons!
  for (let i = 0; i < phys.hair.pts.length - 1; i++) {
    const a = phys.hair.pts[i];
    const b = phys.hair.pts[i + 1];
    const th = Math.max(1, Math.round(3.2 - i * 0.42));
    pLine(ctx, a.x, a.y + 1, b.x, b.y + 1, c(pal.outline), th + 1);
    pLine(ctx, a.x, a.y, b.x, b.y, i < 2 ? c(pal.hair) : c(pal.hairDk), th);
  }
  for (let i = 0; i < phys.tie.pts.length - 1; i++) {
    const a = phys.tie.pts[i];
    const b = phys.tie.pts[i + 1];
    pLine(ctx, a.x, a.y + 1, b.x, b.y + 1, c(pal.outline), 2);
    pLine(ctx, a.x, a.y, b.x, b.y, i > 1 ? c(pal.tieHi) : c(pal.tie), 1);
  }
  // Waist cloth sash tail
  for (let i = 0; i < phys.sashTail.pts.length - 1; i++) {
    const a = phys.sashTail.pts[i];
    const b = phys.sashTail.pts[i + 1];
    pLine(ctx, a.x, a.y, b.x, b.y, c(pal.outline), 4);
    pLine(ctx, a.x, a.y, b.x, b.y, c(pal.sash), 2);
  }

  // === 3. BACK LEG & BACK ARM ===
  drawPixelLimb(ctx, hipB, legB.mid, 4, c(pal.outline), c(pal.pantsDk), c(pal.pants));
  drawPixelLimb(ctx, legB.mid, legB.end, 3, c(pal.outline), c(pal.bootDk), c(pal.wrapDk));
  p(ctx, legB.end.x - 2, legB.end.y - 2, 7, 3, c(pal.outline));
  p(ctx, legB.end.x - 1, legB.end.y - 1, 5, 2, c(pal.boot));

  drawPixelLimb(ctx, shB, armB.mid, 3, c(pal.outline), c(pal.tunicDk), c(pal.tunic));
  drawPixelLimb(ctx, armB.mid, armB.end, 2, c(pal.outline), c(pal.wrapDk), c(pal.wrap));
  p(ctx, armB.end.x - 1, armB.end.y - 1, 3, 3, c(pal.skinSh));

  // If Bow Class -> Render Recurve Bow tightly in extended Back Hand!
  if (cls === 'bow') {
    drawStarterWeapon(ctx, armB.end.x + 1, armB.end.y, 0, 'bow', time, tintOnly, bowPull);
    p(ctx, armB.end.x - 1, armB.end.y - 1, 3, 3, c(pal.skin));
  }

  // === 4. FRONT LEG (Athletic 30px Leg with Cloth Shin-Wraps & Mortal Boots!) ===
  drawPixelLimb(ctx, hipF, legF.mid, 4, c(pal.outline), c(pal.pants), c(pal.tunicHi));
  drawPixelLimb(ctx, legF.mid, legF.end, 3, c(pal.outline), c(pal.wrap), c(pal.boot));
  p(ctx, legF.end.x - 2, legF.end.y - 2, 7, 3, c(pal.outline));
  p(ctx, legF.end.x - 1, legF.end.y - 1, 5, 2, c(pal.boot));

  // Simple split homespun tunic hem (clean & agile — NOT a giant royal skirt!)
  const flapW = Math.round(Math.sin(time * 5.8 * wind) * 1.4 * wind);
  pLine(ctx, pelvis.x - 4, pelvis.y + 1, pelvis.x - 8 - flapW, pelvis.y + 13, c(pal.outline), 5);
  pLine(ctx, pelvis.x - 4, pelvis.y + 1, pelvis.x - 8 - flapW, pelvis.y + 12, c(pal.tunicDk), 3);
  pLine(ctx, pelvis.x + 1, pelvis.y + 1, pelvis.x + 2, pelvis.y + 11, c(pal.outline), 5);
  pLine(ctx, pelvis.x + 1, pelvis.y + 1, pelvis.x + 2, pelvis.y + 10, c(pal.tunic), 3);

  // Sword Class Hip Scabbard (`Vỏ Kiếm` slung at left hip!)
  if (cls === 'sword') {
    pLine(ctx, waist.x - 12, waist.y + 6, waist.x + 4, waist.y + 1, c(pal.outline), 4);
    pLine(ctx, waist.x - 11, waist.y + 6, waist.x + 3, waist.y + 1, c('#334155'), 2);
    p(ctx, waist.x - 12, waist.y + 5, 2, 2, c('#b45309'));
  }

  // === 5. MORTAL WUXIA V-TUNIC TORSO (CLEAN, GROUNDED, NO FLASHY GOLD ARMOR!) ===
  pLine(ctx, waist.x, waist.y + 2, chest.x, chest.y - 2, c(pal.outline), 10);
  pLine(ctx, waist.x, waist.y + 1, chest.x, chest.y - 1, c(pal.tunic), 8);
  pLine(ctx, waist.x - 3, waist.y + 1, chest.x - 3, chest.y - 1, c(pal.tunicDk), 2);
  pLine(ctx, waist.x + 3, waist.y + 1, chest.x + 3, chest.y - 1, c(pal.tunicHi), 2);
  pLine(ctx, waist.x + 4, waist.y + 1, chest.x + 5, chest.y - 1, c(pal.outlineLit), 1);

  // Crossed plain linen V-collar
  pLine(ctx, chest.x - 2, chest.y - 2, waist.x + 1, waist.y + 1, c(pal.inner), 2);
  pLine(ctx, chest.x + 3, chest.y - 2, waist.x + 1, waist.y, c(pal.accent), 1);

  // Simple tied cloth waist belt + small travel pouch/gourd
  p(ctx, waist.x - 5, waist.y, 10, 4, c(pal.outline));
  p(ctx, waist.x - 4, waist.y + 1, 8, 2, c(pal.sash));
  p(ctx, waist.x + 1, waist.y + 1, 2, 2, c(pal.wrap));
  p(ctx, waist.x - 7, waist.y + 1, 4, 5, c(pal.outline));
  p(ctx, waist.x - 6, waist.y + 2, 2, 3, c('#a16207'));

  // === 6. SLIM NECK + SHARP COLD YOUNG WARRIOR HEAD (`9×10px`, RATIO 1:6.6) ===
  p(ctx, neck.x - 2, neck.y - 3, 4, 4, c(pal.outline));
  p(ctx, neck.x - 1, neck.y - 3, 2, 3, c(pal.skinSh));

  const hx = Math.round(headC.x);
  const hy = Math.round(headC.y);

  p(ctx, hx - 4, hy - 5, 8, 1, c(pal.outline));
  p(ctx, hx - 5, hy - 4, 10, 7, c(pal.outline));
  p(ctx, hx - 4, hy + 3, 8, 2, c(pal.outline));
  p(ctx, hx - 2, hy + 5, 5, 1, c(pal.outline));

  // Natural dark tied-up mortal hair
  p(ctx, hx - 4, hy - 4, 8, 3, c(pal.hair));
  p(ctx, hx - 4, hy - 3, 3, 6, c(pal.hairDk));
  p(ctx, hx - 2, hy - 4, 4, 1, c(pal.hairHi));

  // Sharp face plane
  p(ctx, hx - 1, hy - 1, 5, 5, c(pal.skin));
  p(ctx, hx - 1, hy + 3, 4, 2, c(pal.skinSh));
  p(ctx, hx - 1, hy - 1, 1, 4, c(pal.skinSh));

  // Windswept bangs
  p(ctx, hx - 3, hy - 2, 7, 1, c(pal.hair));
  p(ctx, hx + 1, hy - 1, 1, 2, c(pal.hairDk));
  p(ctx, hx - 3, hy, 2, 6, c(pal.hair));

  // Focused cold warrior eyes (natural dark in idle, sharp glint when attacking/awakened!)
  const blinkT = (time * 0.85) % 4.8;
  const isBlink = blinkT > 4.66 && st === 'idle';
  const eyeLit = st === 'attack' || st === 'parry' || st === 'awaken' || st === 'ult' || f.useHat;
  const glowCol = cls === 'unarmed' ? pal.eyeGlow : CLASS_META[cls].color;
  if (!isBlink) {
    p(ctx, hx, hy, 2, 1, c(pal.outline));
    p(ctx, hx + 3, hy, 2, 1, c(pal.outline));
    p(ctx, hx + 1, hy + 1, 1, 1, c(eyeLit ? glowCol : pal.eyeCol));
    p(ctx, hx + 3, hy + 1, 1, 1, c(eyeLit ? glowCol : pal.eyeCol));
  } else {
    p(ctx, hx, hy + 1, 4, 1, c(pal.outline));
  }

  // Simple tied topknot + cloth band (or optional Bamboo Hat!)
  if (f.useHat) {
    p(ctx, hx - 3, hy - 8, 6, 2, c(pal.outline));
    p(ctx, hx - 8, hy - 6, 16, 2, c(pal.outline));
    p(ctx, hx - 13, hy - 4, 26, 3, c(pal.outline));
    p(ctx, hx - 2, hy - 7, 4, 1, c('#78350f'));
    p(ctx, hx - 7, hy - 5, 14, 1, c('#3b2e26'));
    p(ctx, hx - 11, hy - 4, 22, 1, c('#261d18'));
    p(ctx, hx - 12, hy - 3, 24, 1, c('#854d0e'));
    p(ctx, hx - 2, hy - 1, 6, 1, c(pal.outline));
    p(ctx, hx + 1, hy + 1, 1, 1, c(glowCol));
    p(ctx, hx + 3, hy + 1, 1, 1, c(glowCol));
  } else {
    // Plain mortal hair topknot tied with red/teal cloth strip!
    p(ctx, hx - 3, hy - 8, 5, 4, c(pal.outline));
    p(ctx, hx - 2, hy - 7, 3, 3, c(pal.hair));
    p(ctx, hx - 3, hy - 5, 5, 1, c(pal.tie));
  }

  // === 7. HAND-HELD CLASS WEAPON + SMEAR VFX (NONE WHEN UNARMED!) ===
  if (cls === 'sword') {
    if (smearAlpha > 0.08 && !tintOnly) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const cxA = chest.x + 8;
      const cyA = chest.y + 4;
      const steps = 24;
      const aStart = combo === 1 ? 1.35 : -1.70;
      const aEnd = combo === 1 ? -1.35 : 1.06;
      let pox = 0, poy = 0, pmx = 0, pmy = 0;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const a = aStart + (aEnd - aStart) * u;
        const bell = Math.sin(u * Math.PI);
        const ox = cxA + Math.cos(a) * (31 + bell * 8);
        const oy = cyA + Math.sin(a) * (31 + bell * 8);
        const mx = cxA + Math.cos(a) * (25 + bell * 5);
        const my = cyA + Math.sin(a) * (25 + bell * 5);
        if (i > 0) {
          ctx.globalAlpha = smearAlpha * bell * 0.72;
          pLine(ctx, pmx, pmy, mx, my, '#38bdf8', 5);
          ctx.globalAlpha = smearAlpha * bell * 0.96;
          pLine(ctx, pox, poy, ox, oy, '#ffffff', 2);
        }
        pox = ox; poy = oy; pmx = mx; pmy = my;
      }
      ctx.restore();
    }
    drawStarterWeapon(ctx, armF.end.x, armF.end.y, swordAngle, 'sword', time, tintOnly, 0);
  } else if (cls === 'spear') {
    const shaftAng = Math.atan2(armB.end.y - armF.end.y, armB.end.x - armF.end.x) + Math.PI * 0.5;
    const midX = (armF.end.x + armB.end.x) * 0.5;
    const midY = (armF.end.y + armB.end.y) * 0.5;
    drawStarterWeapon(ctx, midX, midY, shaftAng, 'spear', time, tintOnly, 0);
    if (smearAlpha > 0.08 && !tintOnly) {
      const tipX = midX + Math.sin(shaftAng) * 52;
      const tipY = midY - Math.cos(shaftAng) * 52;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = smearAlpha * 0.88;
      pLine(ctx, tipX - 20, tipY - 4, tipX + 14, tipY, '#fb923c', 4);
      pLine(ctx, tipX - 20, tipY + 4, tipX + 14, tipY, '#fb923c', 4);
      pLine(ctx, tipX - 10, tipY, tipX + 18, tipY, '#ffffff', 2);
      ctx.restore();
    }
  } else if (cls === 'unarmed' && !tintOnly) {
    // Crisp white martial air-cut arc on Barehanded Punch / Snap Kick!
    if (barePunchArc) {
      const hxP = combo === 1 ? armB.end.x : armF.end.x;
      const hyP = combo === 1 ? armB.end.y : armF.end.y;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = smearAlpha * 0.85;
      pLine(ctx, hxP - 10, hyP - 4, hxP + 10, hyP, '#cbd5e1', 3);
      pLine(ctx, hxP - 10, hyP + 4, hxP + 10, hyP, '#cbd5e1', 3);
      pLine(ctx, hxP - 4, hyP, hxP + 13, hyP, '#ffffff', 2);
      ctx.restore();
    } else if (bareKickArc) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = smearAlpha * 0.88;
      pLine(ctx, footF.x - 10, footF.y + 8, footF.x + 8, footF.y - 4, '#cbd5e1', 4);
      pLine(ctx, footF.x - 4, footF.y + 4, footF.x + 10, footF.y - 5, '#ffffff', 2);
      ctx.restore();
    }
  }

  // === 8. FRONT ARM + CLOTH WRAPS + CLENCHED HAND OVER GRIP ===
  drawPixelLimb(ctx, shF, armF.mid, 3, c(pal.outline), c(pal.tunicHi), c(pal.tunicHi));
  drawPixelLimb(ctx, armF.mid, armF.end, 2, c(pal.outline), c(pal.wrap), c(pal.accent));
  p(ctx, armF.end.x - 2, armF.end.y - 2, 4, 4, c(pal.outline));
  p(ctx, armF.end.x - 1, armF.end.y - 1, 2, 2, c(pal.skin));

  // Parry Spark Cross
  if (st === 'parry' && !tintOnly) {
    const sx = armF.end.x + 4;
    const sy = armF.end.y - 5;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    pLine(ctx, sx - 11, sy, sx + 11, sy, '#fde047', 2);
    pLine(ctx, sx, sy - 11, sx, sy + 11, '#fde047', 2);
    p(ctx, sx - 2, sy - 2, 5, 5, '#ffffff');
    ctx.restore();
  }

  ctx.restore();

  // Exact Character Silhouette White Hit-Flash!
  if (f.flash > 0.08 && !tintOnly && !isGhost) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.75, f.flash * 0.78);
    drawMortalCore(ctx, { ...f, flash: 0 }, time, '#ffffff', true);
    ctx.restore();
  }
}

/**
 * Draws 1 of the 3 Ancient Stone Weapon Pedestals on the Dao Altar (`Cung` · `Kiếm` · `Thương`)!
 * Hovering slightly above the carved stone plinth, inviting the barehanded Mortal Hero to claim their Class!
 */
export function drawWeaponPedestal(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  kind: Exclude<MortalClassId, 'unarmed'>,
  time: number,
  isNear: boolean,
  claimed: boolean,
): void {
  const meta = CLASS_META[kind];
  const rx = Math.round(x);
  const gy = Math.round(groundY);

  // Carved dark stone plinth base
  p(ctx, rx - 18, gy - 6, 36, 6, '#090e1a');
  p(ctx, rx - 17, gy - 5, 34, 4, '#1e293b');
  p(ctx, rx - 14, gy - 12, 28, 7, '#090e1a');
  p(ctx, rx - 13, gy - 11, 26, 5, '#334155');
  p(ctx, rx - 12, gy - 11, 24, 1, isNear ? meta.color : '#64748b');

  // Subtle carved rune glow in center of pedestal
  p(ctx, rx - 4, gy - 9, 8, 2, claimed ? '#1e293b' : meta.color);

  if (!claimed) {
    const hover = Math.sin(time * 3.4 + x * 0.05) * 2.5;
    // Soft vertical shrine light pillar when player approaches!
    if (isNear) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.22 + Math.sin(time * 6) * 0.06;
      p(ctx, rx - 12, gy - 82, 24, 70, meta.color);
      ctx.globalAlpha = 0.35;
      p(ctx, rx - 4, gy - 82, 8, 70, '#ffffff');
      ctx.restore();
    }

    // Crisp starter weapon displayed above the pedestal ready to be gripped!
    const wy = gy - 36 + hover;
    const ang = kind === 'bow' ? 0 : (kind === 'spear' ? 0.16 : 0);
    drawStarterWeapon(ctx, rx, wy + (kind === 'sword' ? 14 : (kind === 'spear' ? 10 : 0)), ang, kind, time, null, 0);

    // Floating pixel spark motes around unclaimed weapon
    for (let i = 0; i < 3; i++) {
      const mx = rx + Math.sin(time * 2.6 + i * 2.1) * 11;
      const my = gy - 20 - ((time * 18 + i * 16) % 44);
      p(ctx, mx, my, 1, 1, i === 0 ? '#ffffff' : meta.color);
    }
  }
}

/**
 * Draws the `70px` Tall Mountain Gate Guardian (`Thủ Vệ Sơn Môn`) opponent for immediate class combat testing!
 */
export function drawGateGuardian(ctx: CanvasRenderingContext2D, g: GuardianRenderInput, time: number): void {
  const f: MortalRenderInput = {
    x: g.x,
    y: g.y,
    facing: g.facing,
    state:
      g.state === 'windup_yellow' || g.state === 'strike'
        ? 'attack'
        : (g.state === 'windup_red' || g.state === 'dash_strike'
          ? 'dash'
          : (g.state === 'stagger' ? 'hurt' : g.state)),
    heroClass: 'sword',
    outfit: 'initiate',
    useHat: true,
    comboStep: 0,
    attackPhase: g.attackPhase,
    vx: g.state === 'dash_strike' ? g.facing * 240 : 0,
    flash: g.flash,
    verletId: g.verletId,
  };

  // Telegraph Glint Cross (Yellow = Parryable! Red = Unblockable!)
  if (g.telegraph !== 'none') {
    const col = g.telegraph === 'yellow' ? '#fde047' : '#fb7185';
    const r = 10 + Math.sin(time * 26) * 3;
    pLine(ctx, g.x - r, g.y - 54, g.x + r, g.y - 54, col, 2);
    pLine(ctx, g.x, g.y - 54 - r, g.x, g.y - 54 + r, col, 2);
    p(ctx, g.x - 2, g.y - 56, 5, 5, '#ffffff');
  }

  // Slight obsidian violet tint ring under Guardian to visually distinguish enemy from player!
  p(ctx, g.x - 10, g.y - 2, 20, 2, g.state === 'stagger' ? '#fde047' : '#fb7185');
  drawMortalHero(ctx, f, time);
}

let cachedShowcase: HTMLCanvasElement | null = null;

/**
 * 3× Pixel Loupe Comparison Strip (`1140×330`, `380×110` @ 3×):
 * Shows the SAME Tall `70px` Mortal Character in all 4 states side-by-side:
 *  [1. Phàm Nhân · Tay Không] · [2. Cung Tu (2 Tay Kéo Cung)] · [3. Kiếm Tu (Cầm Kiếm + Smear)] · [4. Thương Tu (2 Tay Cầm Thương)]
 */
export function drawMortalShowcaseStrip(
  canvas: HTMLCanvasElement,
  time: number,
  pose: MortalAnimState,
  outfit: MortalOutfitTier,
  useHat: boolean,
  activeClass: MortalClassId,
): void {
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;
  const scale = 3;
  const pw = Math.floor(W / scale);
  const ph = Math.floor(H / scale);

  if (!cachedShowcase || cachedShowcase.width !== pw || cachedShowcase.height !== ph) {
    cachedShowcase = document.createElement('canvas');
    cachedShowcase.width = pw;
    cachedShowcase.height = ph;
  }
  const off = cachedShowcase;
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
  const classes: MortalClassId[] = ['unarmed', 'bow', 'sword', 'spear'];

  // Subtle highlight column for the player's currently chosen Class!
  classes.forEach((cls, idx) => {
    if (cls === activeClass) {
      o.fillStyle = 'rgba(45, 212, 191, 0.08)';
      o.fillRect(Math.round(idx * slotW), 0, Math.round(slotW), hy);
    }
  });
  o.fillStyle = 'rgba(148, 163, 184, 0.16)';
  for (let i = 1; i < 4; i++) o.fillRect(Math.round(slotW * i), 4, 1, ph - 8);

  classes.forEach((cls, idx) => {
    drawMortalHero(
      o,
      {
        x: slotW * (idx + 0.5),
        y: hy,
        facing: 1,
        state: pose,
        heroClass: cls,
        outfit,
        useHat,
        comboStep: (Math.floor(time * 0.95) % 3) as 0 | 1 | 2,
        attackPhase: (time * 1.15) % 1,
        vx: pose === 'dash' ? 20 : (pose === 'run' ? 10 : 0),
        flash: 0,
        verletId: `show_mortal_${cls}`,
      },
      time,
    );
  });

  // Crisp Mirror Reflection strip at bottom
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

  // Clean subtle dark header & footer ribbons so text NEVER collides with mirror reflections or raised weapons!
  ctx.fillStyle = 'rgba(5, 9, 18, 0.72)';
  ctx.fillRect(0, 0, W, 24);
  ctx.fillStyle = 'rgba(5, 9, 18, 0.86)';
  ctx.fillRect(0, H - 22, W, 22);

  const labels = [
    { t: 'KHỞI ĐẦU · PHÀM NHÂN TAY KHÔNG', s: 'Áo vải thô · Quyền & Đá 3 nhịp · Không vũ khí', c: activeClass === 'unarmed' ? '#fde68a' : '#cbd5e1' },
    { t: 'CLASS 1 · CUNG TU (2 TAY)', s: 'Ống tên lưng · Kéo dây cung thật · Xạ kích xa', c: activeClass === 'bow' ? '#34d399' : '#94a3b8' },
    { t: 'CLASS 2 · KIẾM TU (CẦM TAY)', s: 'Vỏ kiếm hông · Smear trăng khuyết · Parry', c: activeClass === 'sword' ? '#38bdf8' : '#94a3b8' },
    { t: 'CLASS 3 · THƯƠNG TU (2 TAY)', s: 'Khóa cán thương · Tua đỏ Verlet · Đâm phá giáp', c: activeClass === 'spear' ? '#fb923c' : '#94a3b8' },
  ];
  const sw = W / 4;
  ctx.textAlign = 'center';
  labels.forEach((lb, idx) => {
    const cx = sw * (idx + 0.5);
    ctx.fillStyle = lb.c;
    ctx.font = '700 11.5px system-ui, sans-serif';
    ctx.fillText(lb.t, cx, 16);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '500 10px system-ui, sans-serif';
    ctx.fillText(lb.s, cx, H - 7);
  });
  ctx.textAlign = 'left';
}
