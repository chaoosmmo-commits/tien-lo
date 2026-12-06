import { FighterRenderState, HeroAnimState } from './heroes';

export type MasterArchetype = 'loi' | 'bach' | 'tienlo';
export type TienLoWeapon = 'sword' | 'bow' | 'spear';

interface Palette {
  outline: string;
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
  eye: string;
  eyeGlow: string;
  crownDk: string;
  crown: string;
  crownHi: string;
  gem: string;
  auraOuter: string;
  auraInner: string;
  ribbon: string;
  ribbonHi: string;
}

const PALETTES: Record<MasterArchetype, Palette> = {
  loi: {
    outline: '#0d071c',
    skin: '#f4dcc8',
    skinSh: '#cfa38b',
    hairDk: '#5b4288',
    hair: '#a78bfa',
    hairHi: '#ede9fe',
    robeDk: '#190f33',
    robe: '#2f1c59',
    robeHi: '#4c2c8c',
    inner: '#120a24',
    trimDk: '#b45309',
    trim: '#f59e0b',
    trimHi: '#fef08a',
    sash: '#9333ea',
    eye: '#2e1065',
    eyeGlow: '#f0abfc',
    crownDk: '#7f1d1d',
    crown: '#dc2626',
    crownHi: '#fb923c',
    gem: '#e879f9',
    auraOuter: '#c084fc',
    auraInner: '#f59e0b',
    ribbon: '#7e22ce',
    ribbonHi: '#d8b4fe',
  },
  bach: {
    outline: '#0a162b',
    skin: '#fae5d3',
    skinSh: '#d4a990',
    hairDk: '#7dd3fc',
    hair: '#e0f2fe',
    hairHi: '#ffffff',
    robeDk: '#7da8cc',
    robe: '#dbeafe',
    robeHi: '#ffffff',
    inner: '#38bdf8',
    trimDk: '#0284c7',
    trim: '#38bdf8',
    trimHi: '#fef08a',
    sash: '#0ea5e9',
    eye: '#0c4a6e',
    eyeGlow: '#67e8f9',
    crownDk: '#0369a1',
    crown: '#38bdf8',
    crownHi: '#f0f9ff',
    gem: '#fde047',
    auraOuter: '#7dd3fc',
    auraInner: '#fef08a',
    ribbon: '#38bdf8',
    ribbonHi: '#e0f2fe',
  },
  tienlo: {
    outline: '#0b141a',
    skin: '#f6d5b8',
    skinSh: '#c99778',
    hairDk: '#111827',
    hair: '#1f2937',
    hairHi: '#475569',
    robeDk: '#134e4a',
    robe: '#1f6f68',
    robeHi: '#2dd4bf',
    inner: '#e2e8f0',
    trimDk: '#a16207',
    trim: '#eab308',
    trimHi: '#fef08a',
    sash: '#78350f',
    eye: '#0f172a',
    eyeGlow: '#5eead4',
    crownDk: '#0f766e',
    crown: '#14b8a6',
    crownHi: '#99f6e4',
    gem: '#5eead4',
    auraOuter: '#2dd4bf',
    auraInner: '#fde047',
    ribbon: '#0d9488',
    ribbonHi: '#99f6e4',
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

/** Counter-rotating 2-Layer Sacred Xianxia Halo (`Pháp Luân`) behind Master Heroes! */
export function drawMasterHalo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  time: number,
  arch: MasterArchetype,
  boost = 1,
): void {
  const pal = PALETTES[arch];
  const rOut = 21 + Math.sin(time * 3.5) * 0.8;
  const rIn = 14;

  // Outer dotted celestial ring + 8 orbiting luminous pearls
  const segs = 40;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2 + time * (arch === 'bach' ? -0.9 : 0.9);
    const x = cx + Math.cos(a) * rOut;
    const y = cy + Math.sin(a) * rOut;
    if (i % 5 === 0) {
      p(ctx, x - 1, y - 1, 3, 3, pal.auraOuter);
      p(ctx, x, y, 1, 1, '#ffffff');
    } else if (i % 2 === 0 || boost > 1.2) {
      p(ctx, x, y, 1, 1, pal.auraOuter);
    }
  }

  // Inner counter-rotating sacred diamond/lotus octagon
  const pts = 8;
  for (let i = 0; i < pts; i++) {
    const a1 = (i / pts) * Math.PI * 2 - time * (arch === 'bach' ? -1.4 : 1.4);
    const a2 = ((i + 1) / pts) * Math.PI * 2 - time * (arch === 'bach' ? -1.4 : 1.4);
    const x1 = cx + Math.cos(a1) * rIn;
    const y1 = cy + Math.sin(a1) * rIn;
    const x2 = cx + Math.cos(a2) * rIn;
    const y2 = cy + Math.sin(a2) * rIn;
    if (i % 2 === 0) {
      pLine(ctx, x1, y1, x2, y2, pal.auraInner, 1);
    }
    p(ctx, x1, y1, 1, 1, '#ffffff');
  }
}

/** Draws a sine-flowing multi-segment pixel ponytail or celestial silk ribbon! */
function drawFlowingStrand(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  segs: number,
  stepX: number,
  stepY: number,
  amp: number,
  freq: number,
  time: number,
  phase: number,
  colDk: string,
  colMid: string,
  colHi: string,
  thickBase: number,
): void {
  let prevX = sx;
  let prevY = sy;
  for (let i = 1; i <= segs; i++) {
    const u = i / segs;
    const nx = sx + stepX * i;
    const ny = sy + stepY * i + Math.sin(time * freq - i * 0.72 + phase) * amp * u;
    const w = Math.max(1, Math.round(thickBase * (1 - u * 0.58)));
    pLine(ctx, prevX, prevY + 1, nx, ny + 1, colDk, w);
    pLine(ctx, prevX, prevY, nx, ny, u > 0.65 ? colHi : colMid, w);
    prevX = nx;
    prevY = ny;
  }
}

/**
 * Draws the Upgraded AAA Indie `52px` Master Pixel Xianxia Hero!
 * Features:
 * - 1px hue-shifted dark outline + 4-step cel shading
 * - Expressive animated anime-pixel face (blinking, catchlights, battle brow glare!)
 * - Multi-layer sculpted hair + flowing wind-whipped ponytail & Celestial Silk Ribbons (`Tiên Đái`)
 * - Layered Daoist battle robe, crossed golden lapel, sculpted pauldrons, embroidered hem, split coat-tails
 * - Dynamic martial stances + neon afterimage ghosts (`Tàn Ảnh`) during dashes/flurry!
 */
export function drawMasterFighter(
  ctx: CanvasRenderingContext2D,
  f: FighterRenderState,
  arch: MasterArchetype,
  time: number,
  showHalo = true,
): void {
  if (f.state === 'hidden') return;

  // Neon Afterimage Ghosts (`Tàn Ảnh`) during dash & flurry!
  if (f.state === 'dash' || f.state === 'flurry') {
    const pal = PALETTES[arch];
    for (let g = 2; g >= 1; g--) {
      ctx.save();
      ctx.globalAlpha = g === 2 ? 0.18 : 0.34;
      const ghost: FighterRenderState = {
        ...f,
        x: f.x - f.facing * g * (f.state === 'dash' ? 9 : 4),
        flash: 0,
      };
      drawMasterBodyCore(ctx, ghost, arch, time - g * 0.04, pal.auraOuter);
      ctx.restore();
    }
  }

  const jitterX = f.state === 'flurry' ? Math.sin(time * 74) * 2.2 : (f.state === 'chained' ? Math.sin(time * 48) * 1.1 : 0);
  const bobY = f.state === 'chained' ? 2 : Math.sin(time * 4.4 + (arch === 'bach' ? 1.8 : 0)) * 1.4;
  const cx = Math.round(f.x + jitterX);
  const fy = Math.round(f.y + bobY);

  // 2-Layer Counter-Rotating Sacred Halo behind back!
  if (showHalo) {
    drawMasterHalo(ctx, cx - f.facing * 2, fy - 27, time, arch, f.state === 'beam' ? 1.6 : 1);
  }

  drawMasterBodyCore(ctx, { ...f, x: cx, y: fy }, arch, time, null);
}

function drawMasterBodyCore(
  ctx: CanvasRenderingContext2D,
  f: FighterRenderState,
  arch: MasterArchetype,
  time: number,
  tintOnly: string | null,
): void {
  const pal = PALETTES[arch];
  const c = (hex: string) => tintOnly ?? hex;
  const dir = f.facing;
  const wind = f.state === 'beam' ? 2.4 : (f.state === 'dash' || f.state === 'flurry' ? 1.9 : 1.0);
  const lean = f.state === 'dash' ? 4 : (f.state === 'flurry' ? 2 : (f.state === 'beam' ? -1 : 0));
  const crouch = f.state === 'chained' ? 3 : (f.state === 'beam' || f.state === 'charge' ? 2 : 0);

  ctx.save();
  ctx.translate(Math.round(f.x), Math.round(f.y));
  ctx.scale(dir, 1);

  // === 1. BACK FLOWING HAIR PONYTAIL, CLOAK & CELESTIAL SILK RIBBONS (`Tiên Đái`) ===
  // Back figure-8 hovering immortal silk streamer behind shoulders (signature Xianxia detail!)
  if (arch === 'bach' || arch === 'loi') {
    const rx0 = -4 + lean;
    const ry0 = -32 + crouch;
    const wave = Math.sin(time * 5.2 * wind) * 3;
    pLine(ctx, rx0 - 11, ry0 - 5 + wave, rx0 - 2, ry0 - 9 - wave * 0.4, c(pal.ribbonHi), 2);
    pLine(ctx, rx0 - 2, ry0 - 9 - wave * 0.4, rx0 + 7, ry0 - 3 + wave * 0.5, c(pal.ribbon), 2);
    drawFlowingStrand(ctx, rx0 - 10, ry0 - 4 + wave, 6, -2.5 * wind, 3.2, 2.8 * wind, 7.2, time, 0.5, c(pal.outline), c(pal.ribbon), c(pal.ribbonHi), 2);
    drawFlowingStrand(ctx, rx0 - 7, ry0 + 6, 5, -2.6 * wind, 2.4, 2.2 * wind, 8.0, time, 2.1, c(pal.outline), c(pal.ribbon), c(pal.ribbonHi), 2);
  } else {
    // Tiên Lộ fluttering headband ribbons!
    drawFlowingStrand(ctx, -6 + lean, -39 + crouch, 5, -2.4 * wind, 1.4, 2.4, 7.5, time, 0.4, c(pal.outline), c(pal.trim), c(pal.trimHi), 2);
    drawFlowingStrand(ctx, -6 + lean, -37 + crouch, 4, -2.2 * wind, 2.2, 1.8, 8.2, time, 1.9, c(pal.outline), c(pal.ribbon), c(pal.ribbonHi), 1);
  }

  // Flowing back hair tail
  drawFlowingStrand(
    ctx, -5 + lean, -34 + crouch, 6, -2.1 * wind, 2.8, 2.2 * wind, 6.4, time, 0,
    c(pal.outline), c(pal.hairDk), c(pal.hair), 4,
  );

  // Back sweeping coat/cloak panel
  const cloakWave = Math.round(Math.sin(time * 6.5 * wind) * 2 * wind);
  p(ctx, -11 - Math.round(wind * 2), -24 + crouch, 9, 20 - crouch, c(pal.outline));
  p(ctx, -10 - Math.round(wind * 2), -23 + crouch, 7, 18 - crouch, c(pal.robeDk));
  p(ctx, -12 - cloakWave, -10, 5, 7, c(pal.robe));
  p(ctx, -12 - cloakWave, -4, 5, 1, c(pal.trim)); // gold hem edge

  // === 2. BOOTS & MARTIAL STANCE LEGS ===
  const stride = f.state === 'dash' ? 5 : (f.state === 'beam' || f.state === 'charge' ? 4 : (f.state === 'flurry' ? 3 : 1));
  // Back leg
  p(ctx, -6 - stride, -11, 6, 11, c(pal.outline));
  p(ctx, -5 - stride, -10, 4, 9, c(pal.robeDk));
  p(ctx, -5 - stride, -4, 5, 3, c(pal.trimDk)); // armored boot shin
  p(ctx, -4 - stride, -2, 4, 1, c(pal.trim));
  // Front leg
  p(ctx, 1 + stride, -11, 6, 11, c(pal.outline));
  p(ctx, 2 + stride, -10, 4, 9, c(pal.robe));
  p(ctx, 2 + stride, -4, 5, 3, c(pal.trimDk));
  p(ctx, 3 + stride, -2, 4, 1, c(pal.trimHi));

  // === 3. BACK ARM ===
  if (f.state === 'flurry') {
    const ext = Math.round(Math.sin(time * 58 + 2.4) * 6);
    p(ctx, 4 + ext, -26 + crouch, 9, 5, c(pal.outline));
    p(ctx, 5 + ext, -25 + crouch, 7, 3, c(pal.auraOuter));
    p(ctx, 10 + ext, -25 + crouch, 3, 3, '#ffffff');
  } else if (f.state === 'beam' || f.state === 'charge') {
    p(ctx, 5 + lean, -25 + crouch, 8, 5, c(pal.outline));
    p(ctx, 6 + lean, -24 + crouch, 6, 3, c(pal.robeHi));
    p(ctx, 11 + lean, -24 + crouch, 3, 3, c(pal.auraOuter));
  }

  // === 4. SCULPTED HEROIC TORSO (TAPERED WAIST + FLARING A-LINE XIANXIA SKIRT HEM!) ===
  const tx = lean;
  const ty = crouch;
  // Upper chest silhouette (broad shoulders tapering into martial waist!)
  p(ctx, -8 + tx, -29 + ty, 16, 10, c(pal.outline));
  p(ctx, -7 + tx, -28 + ty, 4, 9, c(pal.robeDk));
  p(ctx, -3 + tx, -28 + ty, 6, 9, c(pal.robe));
  p(ctx, 3 + tx, -28 + ty, 4, 9, c(pal.robeHi));
  // Narrower sculpted waist under sash
  p(ctx, -7 + tx, -20 + ty, 14, 5, c(pal.outline));
  p(ctx, -6 + tx, -19 + ty, 12, 4, c(pal.sash));
  // Flaring A-Line Daoist Robe Skirt Hem (wider & flowing gracefully over boots!)
  p(ctx, -8 + tx, -15 + ty, 16, 4, c(pal.outline));
  p(ctx, -10 + tx, -12 + ty, 20, 6 - Math.min(3, ty), c(pal.outline));
  p(ctx, -7 + tx, -15 + ty, 4, 4, c(pal.robeDk));
  p(ctx, -3 + tx, -15 + ty, 6, 4, c(pal.robe));
  p(ctx, 3 + tx, -15 + ty, 4, 4, c(pal.robeHi));
  p(ctx, -9 + tx, -12 + ty, 5, 5 - Math.min(3, ty), c(pal.robeDk));
  p(ctx, -4 + tx, -12 + ty, 8, 5 - Math.min(3, ty), c(pal.robe));
  p(ctx, 4 + tx, -12 + ty, 5, 5 - Math.min(3, ty), c(pal.robeHi));

  // Crossed Immortal V-Lapel Collar + Inner Robe!
  p(ctx, -1 + tx, -28 + ty, 5, 7, c(pal.inner));
  pLine(ctx, -3 + tx, -28 + ty, 3 + tx, -21 + ty, c(pal.trim), 2);
  pLine(ctx, 5 + tx, -28 + ty, 2 + tx, -22 + ty, c(pal.trimHi), 1);

  // Ornate Gold-Trimmed Waist Sash + Glowing Gem Buckle + Hanging Silk Tassel!
  p(ctx, -7 + tx, -20 + ty, 14, 1, c(pal.trim));
  p(ctx, -7 + tx, -15 + ty, 14, 1, c(pal.trimDk));
  p(ctx, 0 + tx, -19 + ty, 4, 4, c(pal.trimHi));
  p(ctx, 1 + tx, -18 + ty, 2, 2, c(pal.gem));
  p(ctx, 1 + tx, -14 + ty, 2, 7, c(pal.sash));
  p(ctx, 1 + tx, -8 + ty, 2, 2, c(pal.trimHi));
  // Lower robe gold cloud-scroll embroidered hem border!
  p(ctx, -9 + tx, -8, 18, 2, c(pal.trimDk));
  for (let ex = -8 + tx; ex <= 7 + tx; ex += 3) {
    p(ctx, ex, -8, 2, 1, c(pal.trimHi));
  }
  // Center front robe split showing inner martial tunic
  p(ctx, -1 + tx, -13 + ty, 2, 6, c(pal.inner));

  // Sculpted Curved Armored Shoulder Pauldron (layered 2-plate curve!)
  p(ctx, -10 + tx, -29 + ty, 8, 5, c(pal.outline));
  p(ctx, -9 + tx, -30 + ty, 6, 1, c(pal.outline));
  p(ctx, -9 + tx, -29 + ty, 6, 4, c(pal.trimDk));
  p(ctx, -8 + tx, -29 + ty, 5, 2, c(pal.trim));
  p(ctx, -7 + tx, -29 + ty, 3, 1, c(pal.trimHi));
  // Far shoulder hint
  p(ctx, 5 + tx, -29 + ty, 4, 4, c(pal.outline));
  p(ctx, 6 + tx, -28 + ty, 2, 2, c(pal.trim));

  // Tiên Lộ iconic carved wooden gourd at waist!
  if (arch === 'tienlo') {
    p(ctx, -11 + tx, -19 + ty, 5, 7, c(pal.outline));
    p(ctx, -10 + tx, -18 + ty, 3, 2, '#b45309');
    p(ctx, -10 + tx, -16 + ty, 3, 3, '#d97706');
    p(ctx, -9 + tx, -16 + ty, 1, 1, '#fef08a');
  }

  // === 5. ROUNDED ANIME-PIXEL HEAD, V-TAPERED JAW, LAYERED BANGS & BLINKING EYES ===
  const hx = tx + 1;
  const hy = -44 + ty;

  // Sculpted Rounded Anime Cranium + Tapered V-Chin Silhouette (ZERO blocky corners!)
  p(ctx, hx - 6, hy, 12, 1, c(pal.outline));        // rounded top crown
  p(ctx, hx - 7, hy + 1, 14, 2, c(pal.outline));    // upper forehead curve
  p(ctx, hx - 8, hy + 3, 16, 9, c(pal.outline));    // mid cranium/cheeks
  p(ctx, hx - 7, hy + 12, 14, 2, c(pal.outline));   // tapered cheek curve
  p(ctx, hx - 5, hy + 14, 11, 1, c(pal.outline));   // V-tapered anime chin!

  // Layered Shaded Hair Crown Volume
  p(ctx, hx - 6, hy + 1, 12, 3, c(pal.hairDk));
  p(ctx, hx - 7, hy + 3, 14, 9, c(pal.hairDk));
  p(ctx, hx - 6, hy + 2, 11, 5, c(pal.hair));
  p(ctx, hx - 4, hy + 1, 7, 2, c(pal.hairHi));      // curved anime hair halo gloss!
  p(ctx, hx - 2, hy + 3, 4, 1, c(pal.hairHi));

  // Sculpted Tapered Face Plane (+X facing)
  p(ctx, hx - 3, hy + 5, 10, 7, c(pal.skin));
  p(ctx, hx - 2, hy + 12, 8, 2, c(pal.skin));       // tapered lower face
  p(ctx, hx - 2, hy + 13, 7, 1, c(pal.skinSh));     // soft V-chin shade
  p(ctx, hx - 3, hy + 5, 2, 7, c(pal.skinSh));      // cheek depth shadow

  // Organic Layered Spiky Anime Bangs & Long Framing Side-Locks!
  p(ctx, hx - 5, hy + 4, 12, 2, c(pal.hair));
  p(ctx, hx - 3, hy + 6, 2, 2, c(pal.hairDk));      // left bang lock
  p(ctx, hx + 1, hy + 5, 2, 3, c(pal.hair));        // center wispy bang spike!
  p(ctx, hx + 5, hy + 5, 2, 2, c(pal.hairDk));      // right temple bang
  p(ctx, hx - 6, hy + 6, 3, 10, c(pal.outline));    // framing side-lock outline
  p(ctx, hx - 5, hy + 6, 2, 10, c(pal.hair));
  p(ctx, hx - 4, hy + 7, 1, 7, c(pal.hairHi));

  // Expressive Eyes (natural periodic blink + glowing battle intensity!)
  const blinkPhase = (time * 0.9 + (arch === 'bach' ? 1.5 : 0)) % 4.2;
  const isBlinking = blinkPhase > 4.05 && f.state === 'idle';
  const intense = f.state === 'flurry' || f.state === 'beam' || f.state === 'clash' || f.state === 'charge';

  if (isBlinking) {
    p(ctx, hx - 1, hy + 9, 3, 1, c(pal.outline));
    p(ctx, hx + 4, hy + 9, 2, 1, c(pal.outline));
  } else {
    // Near eye (3x3 crisp layered anime pixel eye)
    p(ctx, hx - 1, hy + 7, 3, 1, c(pal.outline));
    p(ctx, hx - 1, hy + 8, 3, 3, '#f8fafc');
    p(ctx, hx, hy + 8, 2, 3, c(pal.eye));
    p(ctx, hx + 1, hy + 8, 1, 1, '#ffffff');
    p(ctx, hx, hy + 10, 2, 1, c(pal.eyeGlow));
    // Far eye
    p(ctx, hx + 4, hy + 7, 2, 1, c(pal.outline));
    p(ctx, hx + 4, hy + 8, 2, 3, c(pal.eye));
    p(ctx, hx + 5, hy + 8, 1, 1, '#ffffff');
    p(ctx, hx + 4, hy + 10, 2, 1, c(pal.eyeGlow));
    if (intense) {
      p(ctx, hx - 1, hy + 6, 3, 1, c(pal.eyeGlow));
      p(ctx, hx + 4, hy + 6, 2, 1, c(pal.eyeGlow));
    }
  }
  p(ctx, hx - 2, hy + 11, 2, 1, 'rgba(244,114,182,0.38)');
  p(ctx, hx + 2, hy + 12, 2, 1, c(pal.skinSh));

  // === 6. SIGNATURE SCULPTED DRAGON CROWN / IMMORTAL HAIRPIN ===
  if (arch === 'loi') {
    // Curved Crimson-Gold Twin Dragon Horns + Flame Tiara + Amethyst Jewel
    p(ctx, hx - 7, hy - 5, 3, 6, c(pal.outline));
    p(ctx, hx - 8, hy - 6, 2, 2, c(pal.outline));
    p(ctx, hx - 6, hy - 4, 2, 4, c(pal.crown));
    p(ctx, hx - 7, hy - 5, 2, 2, c(pal.crownHi));
    p(ctx, hx + 4, hy - 5, 3, 6, c(pal.outline));
    p(ctx, hx + 6, hy - 6, 2, 2, c(pal.outline));
    p(ctx, hx + 5, hy - 4, 2, 4, c(pal.crown));
    p(ctx, hx + 5, hy - 5, 2, 2, c(pal.crownHi));
    p(ctx, hx - 3, hy - 6, 6, 7, c(pal.outline));
    p(ctx, hx - 2, hy - 5, 4, 5, c(pal.crownDk));
    p(ctx, hx - 1, hy - 4, 2, 4, c(pal.crownHi));
    p(ctx, hx - 1, hy - 2, 2, 2, c(pal.gem));
    p(ctx, hx - 5, hy, 10, 2, c(pal.trim));
  } else if (arch === 'bach') {
    // Crystal Ice-Dragon Antlers + Floating Frost Shards!
    p(ctx, hx - 7, hy - 6, 3, 7, c(pal.outline));
    p(ctx, hx - 8, hy - 7, 2, 2, c(pal.outline));
    p(ctx, hx - 6, hy - 5, 2, 5, c(pal.crown));
    p(ctx, hx - 7, hy - 6, 2, 3, c(pal.crownHi));
    p(ctx, hx + 4, hy - 6, 3, 7, c(pal.outline));
    p(ctx, hx + 6, hy - 7, 2, 2, c(pal.outline));
    p(ctx, hx + 5, hy - 5, 2, 5, c(pal.crown));
    p(ctx, hx + 5, hy - 6, 2, 3, c(pal.crownHi));
    p(ctx, hx - 2, hy - 7, 4, 8, c(pal.outline));
    p(ctx, hx - 1, hy - 6, 2, 6, c(pal.crownHi));
    p(ctx, hx - 1, hy - 2, 2, 2, c(pal.gem));
    p(ctx, hx - 5, hy, 10, 2, c(pal.crown));
    const fBob = Math.round(Math.sin(time * 5) * 1.5);
    p(ctx, hx - 10, hy - 4 + fBob, 2, 2, '#e0f2fe');
    p(ctx, hx + 9, hy - 5 - fBob, 2, 2, '#bae6fd');
  } else {
    // Tiên Lộ Jade Topknot + Golden Hairpin + Cultivator Headband!
    p(ctx, hx - 4, hy - 5, 7, 6, c(pal.outline));
    p(ctx, hx - 3, hy - 4, 5, 4, c(pal.hair));
    p(ctx, hx - 2, hy - 3, 3, 2, c(pal.crown));
    p(ctx, hx - 8, hy - 2, 15, 1, c(pal.trimHi));
    p(ctx, hx - 6, hy + 2, 12, 2, c(pal.inner));
    p(ctx, hx + 3, hy + 2, 2, 2, c(pal.gem));
  }

  // === 7. FRONT ARM & WIDE DRAPED IMMORTAL SLEEVE ===
  if (f.state === 'flurry') {
    const ext = Math.round(Math.sin(time * 58) * 7);
    p(ctx, 2 + ext, -22 + crouch, 10, 6, c(pal.outline));
    p(ctx, 3 + ext, -21 + crouch, 8, 4, c(pal.robeHi));
    p(ctx, 9 + ext, -21 + crouch, 4, 4, c(pal.auraOuter));
    p(ctx, 11 + ext, -20 + crouch, 2, 2, '#ffffff');
  } else if (f.state === 'beam' || f.state === 'charge') {
    p(ctx, 1 + tx, -23 + ty, 11, 6, c(pal.outline));
    p(ctx, 2 + tx, -22 + ty, 8, 4, c(pal.robeHi));
    p(ctx, 4 + tx, -22 + ty, 5, 1, c(pal.trimHi));
    p(ctx, 9 + tx, -22 + ty, 3, 4, c(pal.skin));
    p(ctx, 11 + tx, -22 + ty, 2, 4, c(pal.auraOuter));
  } else if (f.state === 'clash') {
    p(ctx, 1 + tx, -28 + ty, 9, 6, c(pal.outline));
    p(ctx, 2 + tx, -27 + ty, 7, 4, c(pal.robeHi));
    p(ctx, 7 + tx, -27 + ty, 3, 3, c(pal.skin));
  } else if (f.state === 'chained') {
    p(ctx, -6 + tx, -22 + ty, 6, 9, c(pal.outline));
    p(ctx, -5 + tx, -21 + ty, 4, 7, c(pal.robe));
    p(ctx, -4 + tx, -15 + ty, 3, 2, c(pal.skin));
  } else {
    // Graceful flared Daoist wide sleeve draping down cleanly!
    p(ctx, -6 + tx, -24 + ty, 7, 8, c(pal.outline));
    p(ctx, -7 + tx, -18 + ty, 8, 5, c(pal.outline));
    p(ctx, -5 + tx, -23 + ty, 5, 9, c(pal.robeHi));
    p(ctx, -6 + tx, -17 + ty, 6, 3, c(pal.robe));
    p(ctx, -6 + tx, -15 + ty, 6, 2, c(pal.trim));
    p(ctx, -3 + tx, -13 + ty, 3, 3, c(pal.skin));
  }

  // Hit flash overlay
  if (f.flash > 0.05 && !tintOnly) {
    ctx.globalAlpha = Math.min(0.85, f.flash);
    p(ctx, -10 + tx, -48 + ty, 20, 48 - ty, '#ffffff');
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

/**
 * Draws Ornate High-Craft `36–46px` Pixel Spirit Weapons (Sword / Halberd / Bow / Spear)!
 */
export function drawMasterWeapon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  kind: 'loi_halberd' | 'bach_sword' | 'tienlo_sword' | 'tienlo_bow' | 'tienlo_spear',
  time: number,
): void {
  const hover = Math.sin(time * 5.0 + x * 0.05) * 2.2;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y + hover));
  ctx.rotate(angle);

  if (kind === 'loi_halberd') {
    p(ctx, -2, -32, 4, 48, '#0d071c');
    p(ctx, -1, -31, 2, 46, '#64748b');
    p(ctx, -1, -31, 1, 46, '#e2e8f0');
    p(ctx, -11, -28, 22, 13, '#0d071c');
    p(ctx, -10, -27, 20, 11, '#312e81');
    p(ctx, -9, -26, 18, 9, '#38bdf8');
    p(ctx, -5, -25, 10, 7, '#9333ea');
    p(ctx, -2, -24, 4, 5, '#f0abfc');
    p(ctx, -1, -23, 2, 3, '#ffffff');
    p(ctx, -11, -25, 2, 7, '#f0f9ff');
    p(ctx, 9, -25, 2, 7, '#f0f9ff');
    p(ctx, -2, -37, 4, 8, '#0d071c');
    p(ctx, -1, -36, 2, 7, '#e0f2fe');
    p(ctx, 0, -38, 1, 4, '#ffffff');
    p(ctx, -3, -15, 6, 2, '#f59e0b');
    p(ctx, -3, 13, 6, 4, '#f59e0b');
    p(ctx, -1, 14, 2, 2, '#fef08a');
  } else if (kind === 'bach_sword' || kind === 'tienlo_sword') {
    const isJade = kind === 'tienlo_sword';
    p(ctx, -3, -36, 6, 38, '#0a162b');
    p(ctx, -2, -35, 4, 36, isJade ? '#99f6e4' : '#bae6fd');
    p(ctx, -1, -38, 2, 39, '#ffffff');
    p(ctx, -1, -32, 2, 26, isJade ? '#14b8a6' : '#38bdf8');
    p(ctx, 0, -34, 1, 22, '#f0f9ff');
    p(ctx, -10, 0, 20, 5, '#0a162b');
    p(ctx, -9, 1, 18, 3, '#ca8a04');
    p(ctx, -8, 1, 16, 2, '#facc15');
    p(ctx, -3, 0, 6, 6, '#fef08a');
    p(ctx, -1, 2, 2, 2, isJade ? '#2dd4bf' : '#38bdf8');
    p(ctx, -2, 6, 4, 10, '#0a162b');
    p(ctx, -1, 6, 2, 9, '#334155');
    p(ctx, -3, 14, 6, 4, '#facc15');
    p(ctx, -1, 15, 2, 2, isJade ? '#5eead4' : '#e0f2fe');
  } else if (kind === 'tienlo_bow') {
    const pull = 4 + Math.sin(time * 4.5) * 3.5;
    pLine(ctx, -4, -22, 6, -12, '#0b141a', 4);
    pLine(ctx, 6, -12, 4, 0, '#0b141a', 4);
    pLine(ctx, 4, 0, 6, 12, '#0b141a', 4);
    pLine(ctx, 6, 12, -4, 22, '#0b141a', 4);

    pLine(ctx, -4, -22, 6, -12, '#d97706', 2);
    pLine(ctx, 6, -12, 4, 0, '#f59e0b', 2);
    pLine(ctx, 4, 0, 6, 12, '#f59e0b', 2);
    pLine(ctx, 6, 12, -4, 22, '#d97706', 2);
    p(ctx, 3, -3, 3, 6, '#2dd4bf');
    pLine(ctx, -4, -21, -4 - pull, 0, '#fef08a', 1);
    pLine(ctx, -4 - pull, 0, -4, 21, '#fef08a', 1);
    pLine(ctx, -4 - pull, 0, 14, 0, '#2dd4bf', 2);
    pLine(ctx, -3 - pull, 0, 15, 0, '#ffffff', 1);
    p(ctx, 13, -2, 3, 5, '#5eead4');
    p(ctx, 15, -1, 3, 3, '#ffffff');
  } else {
    p(ctx, -2, -30, 4, 56, '#0b141a');
    p(ctx, -1, -29, 2, 54, '#475569');
    p(ctx, -1, -29, 1, 54, '#94a3b8');
    const tw = Math.round(Math.sin(time * 9) * 2);
    p(ctx, -5, -20, 10, 5, '#991b1b');
    p(ctx, -6 + tw, -17, 4, 6, '#ef4444');
    p(ctx, 2 + tw, -17, 4, 5, '#f87171');
    p(ctx, -4, -38, 8, 17, '#0b141a');
    p(ctx, -3, -37, 6, 15, '#14b8a6');
    p(ctx, -2, -41, 4, 18, '#99f6e4');
    p(ctx, -1, -43, 2, 18, '#ffffff');
    p(ctx, -3, -22, 6, 3, '#facc15');
  }

  ctx.restore();
}

let cachedStripCanvas: HTMLCanvasElement | null = null;

/**
 * Helper to render a crisp 3× Loupe Comparison Strip showing:
 *   [Cũ 32px Video] vs [Lôi Long 52px Mới] · [Bạch Long 52px Mới] · [Nhân Vật Tiên Lộ 52px (Kiếm/Cung/Giáo)]
 */
export function drawHeroShowcaseStrip(
  canvas: HTMLCanvasElement,
  time: number,
  poseState: HeroAnimState,
  tienloWeapon: TienLoWeapon,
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

  const hy = ph - 18;
  const grad = o.createLinearGradient(0, 0, 0, hy);
  grad.addColorStop(0, '#060a16');
  grad.addColorStop(1, '#0e1b34');
  o.fillStyle = grad;
  o.fillRect(0, 0, pw, hy);

  const slotW = pw / 4;
  o.fillStyle = 'rgba(148, 163, 184, 0.16)';
  for (let i = 1; i < 4; i++) o.fillRect(Math.round(slotW * i), 4, 1, ph - 8);

  const baseFighter = (x: number, facing: 1 | -1 = 1): FighterRenderState => ({
    x, y: hy, facing, state: poseState,
    weaponAngle: -0.25, weaponOffsetX: 16, weaponOffsetY: -22, weaponVisible: true, flash: 0,
  });

  drawOldChibi(o, baseFighter(slotW * 0.5, 1), true, time);

  const x2 = slotW * 1.5;
  drawMasterFighter(o, baseFighter(x2 - 4, 1), 'loi', time, true);
  drawMasterWeapon(o, x2 + 19, hy - 22, 0.28 + Math.sin(time * 2.5) * 0.08, 'loi_halberd', time);

  const x3 = slotW * 2.5;
  drawMasterFighter(o, baseFighter(x3 + 4, -1), 'bach', time, true);
  drawMasterWeapon(o, x3 - 19, hy - 22, -0.28 - Math.sin(time * 2.5) * 0.08, 'bach_sword', time);

  const x4 = slotW * 3.5;
  drawMasterFighter(o, baseFighter(x4 - 4, 1), 'tienlo', time, true);
  const wKind = tienloWeapon === 'sword' ? 'tienlo_sword' : (tienloWeapon === 'bow' ? 'tienlo_bow' : 'tienlo_spear');
  const wAng = tienloWeapon === 'bow' ? 0 : (tienloWeapon === 'spear' ? 0.42 : 0.25);
  drawMasterWeapon(o, x4 + 19, hy - 22, wAng, wKind, time);

  // Crisp Mirror Reflection strip at bottom of showcase
  o.fillStyle = '#071022';
  o.fillRect(0, hy, pw, ph - hy);
  o.save();
  o.globalAlpha = 0.45;
  o.translate(0, hy * 2);
  o.scale(1, -1);
  o.drawImage(off, 0, 0, pw, hy, 0, 0, pw, hy);
  o.restore();
  o.fillStyle = '#38bdf8';
  o.fillRect(0, hy, pw, 1);

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);
  ctx.drawImage(off, 0, 0, W, H);

  const wpnLabel = tienloWeapon === 'sword' ? 'Linh Kiếm' : (tienloWeapon === 'bow' ? 'Thần Cung' : 'Hỏa Long Thương');
  const labels = [
    { t: 'CŨ · CHIBI 32PX (VIDEO)', s: 'Khối 28px · Ít chi tiết áo & mặt', c: '#94a3b8' },
    { t: 'MỚI · LÔI LONG 52PX', s: 'Vương miện sừng · Giáp vai · Pháp luân', c: '#d8b4fe' },
    { t: 'MỚI · BẠCH LONG 52PX', s: 'Tiên đái số 8 · Mắt chớp · Thêu vàng', c: '#7dd3fc' },
    { t: 'MỚI · NHÂN VẬT TIÊN LỘ', s: `Đạo bào Ngọc Bích · ${wpnLabel}`, c: '#5eead4' },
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
