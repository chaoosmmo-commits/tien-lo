/**
 * Ultra-crisp Chibi Pixel Art Heroes (exact ~28-32px proportions from the reference video)
 * + Orbiting Geometric Back Halo Rings + Floating Rotating Spirit Weapons!
 */

export type HeroAnimState =
  | 'idle'
  | 'run'
  | 'dash'
  | 'slash'
  | 'clash'
  | 'flurry'
  | 'parry'
  | 'charge'
  | 'beam'
  | 'chained'
  | 'hidden';

export type MasterWeaponKind = 'loi_halberd' | 'bach_sword' | 'tienlo_sword' | 'tienlo_bow' | 'tienlo_spear';

export interface FighterRenderState {
  x: number;
  y: number;
  facing: 1 | -1;
  state: HeroAnimState;
  weaponAngle: number;
  weaponOffsetX: number;
  weaponOffsetY: number;
  weaponVisible: boolean;
  flash: number;
  /** Optional rich combat fields for 70px Tall Heroic Hand-Held Rig */
  weaponKind?: MasterWeaponKind;
  comboStep?: 0 | 1 | 2;
  attackPhase?: number;
  vx?: number;
  useHat?: boolean;
  telegraph?: 'none' | 'yellow' | 'red';
  /** Persistent key for Verlet cloth/hair physics */
  verletId?: string;
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** Draws the iconic dotted rotating sacred halo ring behind both Dragon Sovereigns! */
export function drawBackHalo(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  time: number,
  isLoi: boolean,
  intensity = 1,
): void {
  const rx = Math.round(cx);
  const ry = Math.round(cy);
  const segs = 28;
  const baseCol = isLoi ? '#e9d5ff' : '#e0f2fe';
  const accentCol = isLoi ? '#f97316' : '#38bdf8';

  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2 + time * (isLoi ? 1.1 : -1.1);
    const x = Math.round(rx + Math.cos(a) * radius);
    const y = Math.round(ry + Math.sin(a) * radius);
    if (i % 7 === 0) {
      // Orbiting rune bead
      px(ctx, x - 1, y - 1, 3, 3, accentCol);
      px(ctx, x, y, 1, 1, '#ffffff');
    } else if (i % 2 === 0 || intensity > 1.2) {
      px(ctx, x, y, 1, 1, baseCol);
    }
  }
}

/** Draws Lôi Long (Purple-Black Sovereign) or Bạch Long (Ice-White Sovereign) in crisp 30px pixel chibi art! */
export function drawChibiFighter(
  ctx: CanvasRenderingContext2D,
  f: FighterRenderState,
  isLoi: boolean,
  time: number,
): void {
  if (f.state === 'hidden') return;

  const jitterX = f.state === 'flurry' ? Math.sin(time * 78) * 2.5 : (f.state === 'chained' ? Math.sin(time * 52) * 1.1 : 0);
  const bobY = f.state === 'chained' ? 2 : Math.sin(time * 5 + (isLoi ? 0 : 1.7)) * 1.2;
  const cx = Math.round(f.x + jitterX);
  const fy = Math.round(f.y + bobY); // feet y (horizon = 180)
  const dir = f.facing;

  // Back sacred rotating ring!
  drawBackHalo(ctx, cx - dir * 1, fy - 15, 13, time, isLoi, f.state === 'beam' ? 1.6 : 1);

  ctx.save();
  ctx.translate(cx, fy);
  ctx.scale(dir, 1);

  if (isLoi) {
    // === LÔI LONG (Dark Royal Purple Robe · Silver-Lavender Hair · Crimson Horn Crown) ===
    // Flowing violet-black cloak hem
    px(ctx, -7, -14, 14, 12, '#1e1338');
    px(ctx, -6, -13, 12, 10, '#312059');
    px(ctx, -2, -13, 4, 11, '#110a24'); // center split
    px(ctx, -1, -12, 2, 7, '#a855f7');  // violet waist sash ribbon
    px(ctx, -6, -12, 12, 2, '#f59e0b'); // gold belt accent
    // Legs / boots
    const stride = f.state === 'dash' ? 3 : 0;
    px(ctx, -4 - stride, -3, 3, 3, '#0f0a1e');
    px(ctx, 1 + stride, -3, 3, 3, '#0f0a1e');
    // Head + silver hair
    px(ctx, -5, -23, 10, 10, '#c4b5fd'); // silver-lavender hair outline
    px(ctx, -4, -22, 8, 8, '#f1f5f9');   // pale sovereign skin
    px(ctx, -4, -23, 8, 3, '#a78bfa');   // bangs
    // Sharp eyes facing right (+X)
    px(ctx, 0, -19, 2, 2, '#1e1b4b');
    px(ctx, 3, -19, 1, 2, '#1e1b4b');
    px(ctx, 1, -19, 1, 1, '#f0abfc');    // glowing purple glint
    // Iconic Crimson-Obsidian Dragon Horn Crown!
    px(ctx, -6, -26, 2, 3, '#ef4444');
    px(ctx, -2, -27, 4, 4, '#dc2626');
    px(ctx, 4, -26, 2, 3, '#ef4444');
    px(ctx, -4, -25, 8, 2, '#f97316');
    // Arms (dynamic by state!)
    if (f.state === 'flurry') {
      const p1 = Math.round(Math.sin(time * 62) * 4);
      const p2 = -p1;
      px(ctx, 4 + p1, -14, 6, 3, '#e9d5ff');
      px(ctx, 5 + p2, -10, 6, 3, '#c084fc');
    } else if (f.state === 'charge' || f.state === 'beam') {
      px(ctx, 3, -14, 6, 3, '#312059');
      px(ctx, 8, -14, 2, 3, '#f0abfc');
    } else if (f.state === 'clash') {
      px(ctx, -6, -18, 3, 6, '#312059');
      px(ctx, 4, -17, 4, 3, '#e9d5ff');
    } else {
      px(ctx, -7, -14, 3, 6, '#271748');
      px(ctx, 4, -14, 3, 6, '#271748');
    }
  } else {
    // === BẠCH LONG (Pearl Ice-White Robe · Flowing Cyan Ribbons · Ice Dragon Crown) ===
    // Flowing celestial white-cyan trailing ribbons behind!
    const wave = Math.round(Math.sin(time * 8) * 2);
    px(ctx, -14, -18 + wave, 9, 2, '#bae6fd');
    px(ctx, -13, -10 - wave, 8, 2, '#7dd3fc');
    // Immortal white layered robe
    px(ctx, -7, -14, 14, 12, '#cbd5e1');
    px(ctx, -6, -13, 12, 11, '#f8fafc');
    px(ctx, -5, -12, 10, 2, '#38bdf8'); // azure sash
    px(ctx, -1, -10, 2, 8, '#0ea5e9');  // vertical ice tassel
    px(ctx, -2, -9, 4, 2, '#f43f5e');   // jade-ruby waist knot
    // Boots
    const stride = f.state === 'dash' ? 3 : 0;
    px(ctx, -4 - stride, -3, 3, 3, '#334155');
    px(ctx, 1 + stride, -3, 3, 3, '#334155');
    // Head + snowy white hair
    px(ctx, -5, -23, 10, 10, '#e0f2fe');
    px(ctx, -4, -22, 8, 8, '#fff7ed');
    px(ctx, -4, -23, 8, 3, '#bae6fd');
    // Cool azure eyes
    px(ctx, 0, -19, 2, 2, '#0f172a');
    px(ctx, 3, -19, 1, 2, '#0f172a');
    px(ctx, 1, -19, 1, 1, '#38bdf8');
    // Ice-Dragon Antler Crown!
    px(ctx, -5, -27, 2, 4, '#7dd3fc');
    px(ctx, -1, -28, 3, 5, '#e0f2fe');
    px(ctx, 3, -27, 2, 4, '#7dd3fc');
    px(ctx, -4, -24, 8, 2, '#38bdf8');
    // Arms
    if (f.state === 'flurry') {
      const p1 = Math.round(Math.sin(time * 62 + 1.5) * 4);
      const p2 = -p1;
      px(ctx, 4 + p1, -14, 6, 3, '#e0f2fe');
      px(ctx, 5 + p2, -10, 6, 3, '#38bdf8');
    } else if (f.state === 'charge' || f.state === 'beam') {
      px(ctx, 3, -14, 6, 3, '#e0f2fe');
      px(ctx, 8, -14, 2, 3, '#67e8f9');
    } else if (f.state === 'chained') {
      px(ctx, -6, -13, 3, 5, '#cbd5e1');
      px(ctx, 3, -13, 3, 5, '#cbd5e1');
    } else {
      px(ctx, -7, -14, 3, 6, '#e2e8f0');
      px(ctx, 4, -14, 3, 6, '#e2e8f0');
    }
  }

  // Hit flash overlay
  if (f.flash > 0.05) {
    ctx.globalAlpha = Math.min(0.85, f.flash);
    px(ctx, -7, -27, 14, 27, '#ffffff');
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

/**
 * Draws the floating rotating pixel Spirit Weapons!
 * - Lôi Long: Violet-Cyan Thunder Battleaxe/Halberd
 * - Bạch Long: Radiant Golden-Ice Celestial Broadsword
 */
export function drawFloatingWeapon(
  ctx: CanvasRenderingContext2D,
  f: FighterRenderState,
  isLoi: boolean,
  time: number,
): void {
  if (!f.weaponVisible || f.state === 'hidden') return;

  const hover = Math.sin(time * 5.2 + (isLoi ? 0 : 2)) * 2.2;
  const wx = Math.round(f.x + f.weaponOffsetX);
  const wy = Math.round(f.y + f.weaponOffsetY + hover);

  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(f.weaponAngle);

  if (isLoi) {
    // Thunder Sovereign Halberd / War-Hammer-Blade
    px(ctx, -1, -22, 2, 34, '#64748b'); // pole shaft
    px(ctx, -1, -22, 1, 34, '#e2e8f0'); // metallic highlight
    // Glowing cyan-violet twin axe-blade head
    px(ctx, -7, -20, 14, 9, '#1e3a8a');
    px(ctx, -6, -19, 12, 7, '#38bdf8');
    px(ctx, -3, -18, 6, 5, '#a855f7');
    px(ctx, -1, -25, 2, 6, '#e0f2fe'); // top spear spike
    px(ctx, -8, -17, 2, 5, '#f0f9ff'); // razor outer edge
    px(ctx, 6, -17, 2, 5, '#f0f9ff');
    px(ctx, -2, 10, 4, 3, '#f59e0b');  // pommel
  } else {
    // White Dragon Celestial Golden Broadsword!
    px(ctx, -2, -26, 4, 28, '#bae6fd'); // ice steel blade
    px(ctx, -1, -28, 2, 30, '#ffffff'); // razor white core
    px(ctx, -1, -24, 2, 18, '#38bdf8'); // inner spirit groove
    // Winged Golden Crossguard
    px(ctx, -7, 1, 14, 3, '#ca8a04');
    px(ctx, -6, 0, 12, 3, '#facc15');
    px(ctx, -2, 0, 4, 4, '#fef08a');
    px(ctx, -1, 1, 2, 2, '#38bdf8'); // sapphire gem
    // Hilt + Pommel
    px(ctx, -1, 4, 2, 7, '#475569');
    px(ctx, -2, 11, 4, 3, '#facc15');
  }

  ctx.restore();
}
