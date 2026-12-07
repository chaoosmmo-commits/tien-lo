import { BONE_LEN } from './skeleton';
import type {
  CustomSlotKey,
  EquipLoadout,
  FaceExpr,
  HandGrip,
  PartAttachment,
  RealmTier,
  SlotId,
  WeaponType,
} from './types';

const INK = '#120d1a';
const DPR = 2.5; // Supersampled crisp offscreen parts (zero blur, sharp ink lines)

interface Palette {
  base: string;
  light: string;
  shade: string;
  deep: string;
  trim: string;
  trimHi: string;
  accent: string;
  glow: string;
}

const ARMOR_PAL: Record<RealmTier, Palette> = {
  pham: {
    base: '#8d7964',
    light: '#b59f87',
    shade: '#5e4f41',
    deep: '#392f28',
    trim: '#6e523a',
    trimHi: '#9b7b5c',
    accent: '#9f4a3b',
    glow: '#c7a98a',
  },
  luyen_khi: {
    base: '#e2ece9',
    light: '#f7fcfb',
    shade: '#a9c5c0',
    deep: '#537777',
    trim: '#2d9387',
    trimHi: '#6de0c8',
    accent: '#c8a962',
    glow: '#7cf5db',
  },
  ket_dan: {
    base: '#332d4f',
    light: '#574e82',
    shade: '#211c36',
    deep: '#120f21',
    trim: '#d9a441',
    trimHi: '#ffe38c',
    accent: '#9c5cff',
    glow: '#c997ff',
  },
  hoa_than: {
    base: '#f0ece1',
    light: '#fffdf7',
    shade: '#bfb5a1',
    deep: '#30263f',
    trim: '#e5b23a',
    trimHi: '#fff3ad',
    accent: '#27d9b5',
    glow: '#ffdf78',
  },
};

const PANTS_PAL: Record<RealmTier, Palette> = {
  pham: {
    base: '#5a4e45',
    light: '#7b6c60',
    shade: '#3c342e',
    deep: '#241e1a',
    trim: '#877058',
    trimHi: '#ad9479',
    accent: '#6a523e',
    glow: '#9c866e',
  },
  luyen_khi: {
    base: '#2b4754',
    light: '#456d7c',
    shade: '#1b2e39',
    deep: '#101d26',
    trim: '#dff2ee',
    trimHi: '#ffffff',
    accent: '#3cbda9',
    glow: '#7cf5db',
  },
  ket_dan: {
    base: '#25213b',
    light: '#433c68',
    shade: '#161326',
    deep: '#0c0a16',
    trim: '#d29c3a',
    trimHi: '#ffe082',
    accent: '#8a52f0',
    glow: '#c693ff',
  },
  hoa_than: {
    base: '#231c35',
    light: '#433560',
    shade: '#140f21',
    deep: '#0b0814',
    trim: '#ebba45',
    trimHi: '#fff5b8',
    accent: '#30e5c2',
    glow: '#ffe27a',
  },
};

function makePart(
  slot: SlotId,
  w: number,
  h: number,
  pivotX: number,
  pivotY: number,
  jointCapR: number,
  drawFn: (ctx: CanvasRenderingContext2D) => void,
): PartAttachment {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * DPR);
  canvas.height = Math.ceil(h * DPR);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(DPR, DPR);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  drawFn(ctx);
  return { slot, canvas, w, h, pivotX, pivotY, dpr: DPR, jointCapR };
}

/** Tapered rounded bone capsule oriented along +X from (px, py) to (px + len, py) */
function drawTaperCapsule(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  len: number,
  r1: number,
  r2: number,
  fill: string | CanvasGradient,
  stroke = INK,
  lineW = 1.4,
): void {
  ctx.beginPath();
  ctx.arc(px, py, r1, Math.PI * 0.5, Math.PI * 1.5);
  ctx.arc(px + len, py, r2, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (lineW > 0) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineW;
    ctx.stroke();
  }
}

/** Helper to draw Gray-Block technical mannequin block with pivot crosshair & joint cap ring */
function drawGrayBlockCapsule(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  len: number,
  r1: number,
  r2: number,
  dim = false,
): void {
  const g = ctx.createLinearGradient(px, py - r1, px, py + r1);
  if (dim) {
    g.addColorStop(0, '#788196');
    g.addColorStop(0.45, '#596173');
    g.addColorStop(1, '#3d4352');
  } else {
    g.addColorStop(0, '#adb7cb');
    g.addColorStop(0.42, '#858fa3');
    g.addColorStop(1, '#586072');
  }
  drawTaperCapsule(ctx, px, py, len, r1, r2, g, '#1a1f2b', 1.4);

  // Center bone alignment line
  ctx.strokeStyle = 'rgba(255,255,255,0.42)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + len, py);
  ctx.stroke();

  // Joint-cap overlap ring
  ctx.strokeStyle = 'rgba(102, 232, 255, 0.72)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(px, py, r1 * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  // Red pivot crosshair
  ctx.strokeStyle = '#ff4d6d';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(px - 2.6, py);
  ctx.lineTo(px + 2.6, py);
  ctx.moveTo(px, py - 2.6);
  ctx.lineTo(px, py + 2.6);
  ctx.stroke();
}

/* ============================================================================
 *  1. GRAY-BLOCK MANNEQUIN PARTS (Exact Master Frame — Proof of 0-Gap Rig!)
 * ============================================================================ */
export function buildGrayBlockParts(weaponType: WeaponType): Partial<Record<SlotId, PartAttachment>> {
  const parts: Partial<Record<SlotId, PartAttachment>> = {};

  const limb = (slot: SlotId, len: number, r1: number, r2: number, dim: boolean) => {
    const pad = Math.max(r1, r2) + 4;
    parts[slot] = makePart(slot, len + pad * 2, pad * 2, pad, pad, r1, (ctx) => {
      drawGrayBlockCapsule(ctx, pad, pad, len, r1, r2, dim);
    });
  };

  limb('arm_far_upper', BONE_LEN.upperArm, 5.2, 4.4, true);
  limb('arm_far_lower', BONE_LEN.forearm, 4.4, 3.3, true);
  limb('arm_near_upper', BONE_LEN.upperArm, 5.5, 4.6, false);
  limb('arm_near_lower', BONE_LEN.forearm, 4.6, 3.4, false);
  limb('leg_far_thigh', BONE_LEN.thigh, 6.6, 5.2, true);
  limb('leg_far_shin', BONE_LEN.shin, 5.1, 3.7, true);
  limb('leg_near_thigh', BONE_LEN.thigh, 7.0, 5.4, false);
  limb('leg_near_shin', BONE_LEN.shin, 5.3, 3.9, false);

  // Hands & feet gray blocks
  limb('hand_far', BONE_LEN.hand, 3.2, 2.6, true);
  limb('hand_near', BONE_LEN.hand, 3.4, 2.8, false);
  limb('foot_far', BONE_LEN.footBall + BONE_LEN.footToe, 4.0, 2.8, true);
  limb('foot_near', BONE_LEN.footBall + BONE_LEN.footToe, 4.2, 3.0, false);

  // Pelvis / Hips gray block (upright, pivot at pelvis center)
  parts.hips = makePart('hips', 30, 24, 15, 11, 7, (ctx) => {
    ctx.fillStyle = '#737c91';
    ctx.strokeStyle = '#1a1f2b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(6, 6);
    ctx.lineTo(24, 6);
    ctx.lineTo(22, 19);
    ctx.lineTo(8, 19);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.moveTo(12, 11);
    ctx.lineTo(18, 11);
    ctx.moveTo(15, 8);
    ctx.lineTo(15, 14);
    ctx.stroke();
  });

  // Torso gray block (upright, pivot at bottom = pelvis, extends up to chest)
  parts.torso = makePart('torso', 38, 52, 19, 44, 8, (ctx) => {
    const g = ctx.createLinearGradient(6, 0, 32, 0);
    g.addColorStop(0, '#5a6376');
    g.addColorStop(0.55, '#9aa5ba');
    g.addColorStop(1, '#798398');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#1a1f2b';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(11, 44);
    ctx.lineTo(6, 12);
    ctx.quadraticCurveTo(19, 4, 32, 12);
    ctx.lineTo(27, 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Sternum + ribcage axis lines
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(19, 8);
    ctx.lineTo(19, 44);
    ctx.moveTo(9, 20);
    ctx.lineTo(29, 20);
    ctx.stroke();
    ctx.strokeStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.moveTo(16, 44);
    ctx.lineTo(22, 44);
    ctx.moveTo(19, 41);
    ctx.lineTo(19, 47);
    ctx.stroke();
  });

  // Neck gray block
  parts.neck = makePart('neck', 14, 18, 7, 14, 3.6, (ctx) => {
    ctx.fillStyle = '#8690a4';
    ctx.strokeStyle = '#1a1f2b';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(4, 2, 6, 13, 2.5);
    ctx.fill();
    ctx.stroke();
  });

  // Heroic sculpted non-chibi Head gray block (1:7 ratio!)
  parts.head = makePart('head', 28, 30, 13, 25, 5, (ctx) => {
    const g = ctx.createLinearGradient(5, 4, 22, 24);
    g.addColorStop(0, '#b5bfd4');
    g.addColorStop(0.6, '#8791a6');
    g.addColorStop(1, '#5d6578');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#1a1f2b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(8, 22);
    ctx.quadraticCurveTo(5, 13, 8, 6);
    ctx.quadraticCurveTo(14, 2, 20, 6);
    ctx.lineTo(22, 16);
    ctx.lineTo(18, 24);
    ctx.quadraticCurveTo(13, 26, 8, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Eye & center axis guide lines
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(8, 13.5);
    ctx.lineTo(21.5, 13.5);
    ctx.moveTo(17, 4);
    ctx.lineTo(17, 24);
    ctx.stroke();
  });

  // Pauldron gray block
  parts.pauldron_near = makePart('pauldron_near', 22, 20, 11, 10, 6, (ctx) => {
    ctx.fillStyle = '#9aa4b9';
    ctx.strokeStyle = '#1a1f2b';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(11, 10, 7, Math.PI * 0.9, Math.PI * 2.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // Weapon gray block matching weapon class
  if (weaponType === 'sword') {
    parts.weapon_main = makePart('weapon_main', 92, 22, 18, 11, 4, (ctx) => {
      ctx.fillStyle = '#95a0b5';
      ctx.strokeStyle = '#1a1f2b';
      ctx.lineWidth = 1.35;
      // Pommel + grip
      ctx.fillRect(4, 9.2, 18, 3.6);
      ctx.strokeRect(4, 9.2, 18, 3.6);
      // Crossguard
      ctx.fillStyle = '#6f798e';
      ctx.fillRect(21, 5, 4, 12);
      ctx.strokeRect(21, 5, 4, 12);
      // Tapered blade
      ctx.fillStyle = '#bac4d8';
      ctx.beginPath();
      ctx.moveTo(25, 7.5);
      ctx.lineTo(78, 8.6);
      ctx.lineTo(86, 11);
      ctx.lineTo(78, 13.4);
      ctx.lineTo(25, 14.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.moveTo(15, 11);
      ctx.lineTo(21, 11);
      ctx.moveTo(18, 8);
      ctx.lineTo(18, 14);
      ctx.stroke();
    });
  } else if (weaponType === 'spear') {
    parts.weapon_main = makePart('weapon_main', 142, 20, 44, 10, 4, (ctx) => {
      ctx.fillStyle = '#7e889c';
      ctx.strokeStyle = '#1a1f2b';
      ctx.lineWidth = 1.3;
      ctx.fillRect(4, 8.3, 106, 3.4);
      ctx.strokeRect(4, 8.3, 106, 3.4);
      ctx.fillStyle = '#c0cae0';
      ctx.beginPath();
      ctx.moveTo(110, 6);
      ctx.lineTo(136, 10);
      ctx.lineTo(110, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.moveTo(41, 10);
      ctx.lineTo(47, 10);
      ctx.moveTo(44, 7);
      ctx.lineTo(44, 13);
      ctx.stroke();
    });
  } else if (weaponType === 'bow') {
    parts.weapon_main = makePart('weapon_main', 38, 80, 22, 40, 4, (ctx) => {
      ctx.strokeStyle = '#1a1f2b';
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(12, 6);
      ctx.quadraticCurveTo(30, 40, 12, 74);
      ctx.stroke();
      ctx.strokeStyle = '#a2adc4';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(12, 6);
      ctx.quadraticCurveTo(30, 40, 12, 74);
      ctx.stroke();
      ctx.strokeStyle = '#ff4d6d';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(19, 40);
      ctx.lineTo(25, 40);
      ctx.moveTo(22, 37);
      ctx.lineTo(22, 43);
      ctx.stroke();
    });
  } else {
    parts.weapon_main = makePart('weapon_main', 16, 16, 8, 8, 3, (ctx) => {
      ctx.strokeStyle = 'rgba(255,77,109,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(8, 8, 5, 0, Math.PI * 2);
      ctx.stroke();
    });
  }

  return parts;
}

/* ============================================================================
 *  2. HIGH-CRAFT XIANXIA SKIN ATTACHMENTS (4 Realms × 12 Modular Weapons!)
 * ============================================================================ */

function buildLimbSkin(
  slot: SlotId,
  len: number,
  r1: number,
  r2: number,
  pal: Palette,
  tier: RealmTier,
  isArm: boolean,
  isLower: boolean,
  isFar: boolean,
): PartAttachment {
  const pad = Math.max(r1, r2) + 7;
  return makePart(slot, len + pad * 2, pad * 2, pad, pad, r1, (ctx) => {
    const g = ctx.createLinearGradient(pad, pad - r1, pad, pad + r1);
    if (isFar) {
      g.addColorStop(0, pal.shade);
      g.addColorStop(0.5, pal.deep);
      g.addColorStop(1, '#120e1b');
    } else {
      g.addColorStop(0, pal.light);
      g.addColorStop(0.42, pal.base);
      g.addColorStop(1, pal.shade);
    }

    // Main capsule body with rounded overlapping joint caps
    drawTaperCapsule(ctx, pad, pad, len, r1, r2, g, INK, 1.45);

    // Subtle specular highlight along top edge
    if (!isFar) {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pad + 3, pad - r1 * 0.55);
      ctx.lineTo(pad + len - 3, pad - r2 * 0.52);
      ctx.stroke();
    }

    // Tier-specific Xianxia arm bracers / leg greaves / embroidered cuffs!
    if (isLower) {
      const cuffStart = pad + len * (isArm ? 0.36 : 0.34);
      const cuffLen = len * (isArm ? 0.62 : 0.64);
      const cg = ctx.createLinearGradient(cuffStart, pad - r1, cuffStart, pad + r1);
      if (tier === 'pham') {
        // Cloth wraps (băng quấn võ sư / xà cạp)
        cg.addColorStop(0, isFar ? '#5a493b' : '#8f775d');
        cg.addColorStop(1, isFar ? '#2e241d' : '#524234');
        drawTaperCapsule(ctx, cuffStart, pad, cuffLen, r1 * 0.94, r2 * 1.03, cg, INK, 1.2);
        ctx.strokeStyle = '#3a2d22';
        ctx.lineWidth = 1.0;
        for (let i = 1; i <= 3; i++) {
          const x = cuffStart + (cuffLen * i) / 4;
          ctx.beginPath();
          ctx.moveTo(x - 1.5, pad - r2 * 1.05);
          ctx.lineTo(x + 1.5, pad + r2 * 1.05);
          ctx.stroke();
        }
      } else if (tier === 'luyen_khi') {
        // Thanh Vân jade-trimmed bracer / cloud greave
        cg.addColorStop(0, isFar ? '#1e5854' : pal.trimHi);
        cg.addColorStop(0.5, isFar ? '#183f3d' : pal.trim);
        cg.addColorStop(1, '#122929');
        drawTaperCapsule(ctx, cuffStart, pad, cuffLen, r1 * 0.96, r2 * 1.08, cg, INK, 1.25);
        // Silver-gold trim ring
        ctx.strokeStyle = isFar ? '#7e6f48' : pal.accent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cuffStart + 2, pad - r1 * 0.9);
        ctx.lineTo(cuffStart + 2, pad + r1 * 0.9);
        ctx.stroke();
      } else if (tier === 'ket_dan') {
        // Huyền Thiết armored bracer/greave with gold edging & violet core gem
        cg.addColorStop(0, isFar ? '#302b47' : '#655c8d');
        cg.addColorStop(0.5, isFar ? '#1c1830' : '#322b4f');
        cg.addColorStop(1, '#120f20');
        drawTaperCapsule(ctx, cuffStart, pad, cuffLen, r1 * 1.05, r2 * 1.12, cg, INK, 1.3);
        ctx.strokeStyle = isFar ? '#8d6c2c' : pal.trimHi;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cuffStart + 1.5, pad - r1 * 0.95);
        ctx.lineTo(cuffStart + 1.5, pad + r1 * 0.95);
        ctx.moveTo(cuffStart + cuffLen - 1, pad - r2);
        ctx.lineTo(cuffStart + cuffLen - 1, pad + r2);
        ctx.stroke();
        if (!isFar) {
          ctx.fillStyle = pal.glow;
          ctx.beginPath();
          ctx.arc(cuffStart + cuffLen * 0.45, pad, 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Hóa Thần golden immortal bracer / greave with jade-gold filigree
        cg.addColorStop(0, isFar ? '#9d7a2b' : '#fff2a6');
        cg.addColorStop(0.45, isFar ? '#6d521a' : '#e5b23a');
        cg.addColorStop(1, '#5c3f11');
        drawTaperCapsule(ctx, cuffStart, pad, cuffLen, r1 * 1.08, r2 * 1.15, cg, INK, 1.3);
        if (!isFar) {
          ctx.fillStyle = pal.accent;
          ctx.beginPath();
          ctx.moveTo(cuffStart + cuffLen * 0.25, pad);
          ctx.lineTo(cuffStart + cuffLen * 0.5, pad - 2.4);
          ctx.lineTo(cuffStart + cuffLen * 0.75, pad);
          ctx.lineTo(cuffStart + cuffLen * 0.5, pad + 2.4);
          ctx.closePath();
          ctx.fill();
        }
      }
    } else if (!isArm && (tier === 'ket_dan' || tier === 'hoa_than')) {
      // Upper thigh armor plate (tasset overlay)
      ctx.fillStyle = tier === 'hoa_than' ? (isFar ? '#8a6b24' : '#e5b23a') : isFar ? '#2a2442' : '#4a4173';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.roundRect(pad + 2, pad - r1 * 0.9, len * 0.56, r1 * 1.78, 3.5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = pal.trimHi;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(pad + 5, pad - r1 * 0.55);
      ctx.lineTo(pad + len * 0.52, pad - r1 * 0.55);
      ctx.stroke();
    }
  });
}

function buildFootSkin(slot: SlotId, tier: RealmTier, isFar: boolean): PartAttachment {
  const pal = PANTS_PAL[tier];
  const len = BONE_LEN.footBall + BONE_LEN.footToe;
  return makePart(slot, len + 18, 18, 8, 9, 4.2, (ctx) => {
    const g = ctx.createLinearGradient(6, 4, 6, 14);
    if (tier === 'pham') {
      g.addColorStop(0, isFar ? '#5a4a3d' : '#7b6553');
      g.addColorStop(1, '#2f251e');
    } else if (tier === 'luyen_khi') {
      g.addColorStop(0, isFar ? '#9fb9b5' : '#edf8f6');
      g.addColorStop(1, isFar ? '#426060' : '#8fb3b0');
    } else if (tier === 'ket_dan') {
      g.addColorStop(0, isFar ? '#363052' : '#534a7d');
      g.addColorStop(1, '#151224');
    } else {
      g.addColorStop(0, isFar ? '#8f722e' : '#ffe899');
      g.addColorStop(1, isFar ? '#473612' : '#b88622');
    }
    ctx.fillStyle = g;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.35;
    // Sleek upturned Xianxia martial boot (Vân Lý Hài / Chiến Ủng)
    ctx.beginPath();
    ctx.moveTo(4, 7);
    ctx.lineTo(15, 5.5);
    ctx.quadraticCurveTo(22, 6, 25.5, 9.2);
    ctx.quadraticCurveTo(26.5, 12.2, 23, 13.2);
    ctx.lineTo(5, 13.2);
    ctx.quadraticCurveTo(2.5, 12.2, 4, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sole + toe trim
    ctx.fillStyle = tier === 'luyen_khi' ? '#2c7e74' : pal.trim;
    ctx.fillRect(5, 11.4, 18.5, 1.8);
    if (!isFar && (tier === 'ket_dan' || tier === 'hoa_than')) {
      ctx.strokeStyle = pal.trimHi;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(15, 6.2);
      ctx.lineTo(22.5, 8.8);
      ctx.stroke();
    }
  });
}

function buildHandSkin(
  slot: SlotId,
  grip: HandGrip,
  tier: RealmTier,
  weaponType: WeaponType,
  weaponTier: 0 | 1 | 2,
  isFar: boolean,
): PartAttachment {
  return makePart(slot, 22, 18, 6, 9, 3.2, (ctx) => {
    const skinHi = isFar ? '#cfa082' : '#f4ccb0';
    const skinSh = isFar ? '#9d725a' : '#d2a284';
    const isGauntlet = weaponType === 'unarmed' && weaponTier >= 1;
    const g = ctx.createLinearGradient(4, 4, 16, 14);
    if (isGauntlet && weaponTier === 2) {
      g.addColorStop(0, '#fff0a3');
      g.addColorStop(1, '#c98520');
    } else if (isGauntlet && weaponTier === 1) {
      g.addColorStop(0, '#8596b5');
      g.addColorStop(1, '#323c52');
    } else {
      g.addColorStop(0, skinHi);
      g.addColorStop(1, skinSh);
    }

    ctx.fillStyle = g;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.25;

    if (grip === 'sword_seal') {
      // Iconic Xianxia 2-finger Sword Seal (Kiếm Quyết!)
      ctx.beginPath();
      ctx.roundRect(4, 6.5, 7.5, 5.2, 2.2);
      ctx.fill();
      ctx.stroke();
      // Extended index + middle fingers pointing crisply!
      ctx.beginPath();
      ctx.moveTo(10.5, 6.6);
      ctx.lineTo(18.5, 6.4);
      ctx.lineTo(18.5, 8.9);
      ctx.lineTo(10.5, 9.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (grip === 'open') {
      ctx.beginPath();
      ctx.moveTo(4, 6.8);
      ctx.lineTo(16.5, 6.0);
      ctx.lineTo(17.5, 8.2);
      ctx.lineTo(16.5, 11.2);
      ctx.lineTo(11, 12.2);
      ctx.lineTo(4, 11.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Firm fist / weapon grip / bow draw (wraps OVER weapon handle!)
      ctx.beginPath();
      ctx.roundRect(4, 5.8, 8.5, 6.4, 2.8);
      ctx.fill();
      ctx.stroke();
      // Thumb clasp
      ctx.beginPath();
      ctx.roundRect(7.5, 5.0, 4.2, 3.0, 1.3);
      ctx.fill();
      ctx.stroke();
    }

    // Subtle qi glow knuckle for unarmed tier 2 or Hoa Than
    if (!isFar && (tier === 'hoa_than' || (weaponType === 'unarmed' && weaponTier === 2))) {
      ctx.fillStyle = 'rgba(255, 224, 122, 0.55)';
      ctx.beginPath();
      ctx.arc(11.5, 9, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function buildTorsoSkin(tier: RealmTier): PartAttachment {
  const pal = ARMOR_PAL[tier];
  return makePart('torso', 44, 54, 22, 46, 8, (ctx) => {
    const g = ctx.createLinearGradient(8, 8, 36, 44);
    g.addColorStop(0, pal.shade);
    g.addColorStop(0.45, pal.base);
    g.addColorStop(0.85, pal.light);
    g.addColorStop(1, pal.shade);

    // Tapered heroic Xianxia robe torso (broad shoulders -> narrow athletic waist)
    ctx.fillStyle = g;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(13, 46);
    ctx.lineTo(8.5, 14);
    ctx.quadraticCurveTo(14, 7, 22, 7.5);
    ctx.quadraticCurveTo(30, 7, 35.5, 14);
    ctx.lineTo(31, 46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Traditional Xianxia Y-shaped crossed collar (Giao Lĩnh Hữu Nhậm!)
    ctx.strokeStyle = pal.trim;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(15.5, 9.5);
    ctx.lineTo(27.5, 27);
    ctx.moveTo(28.5, 9.5);
    ctx.lineTo(20.5, 22);
    ctx.stroke();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(14.5, 10);
    ctx.lineTo(27, 28);
    ctx.moveTo(29.5, 10);
    ctx.lineTo(21, 22.5);
    ctx.stroke();

    // Inner undershirt V-collar
    ctx.fillStyle = tier === 'pham' ? '#cbbba5' : tier === 'ket_dan' ? '#1a162b' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(17, 8.5);
    ctx.lineTo(27, 8.5);
    ctx.lineTo(22.5, 18.5);
    ctx.closePath();
    ctx.fill();

    // Tier-specific chest detailing
    if (tier === 'pham') {
      // Rope sash & subtle cloth folds
      ctx.strokeStyle = '#6c5139';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(12, 41);
      ctx.lineTo(32, 41);
      ctx.stroke();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.strokeRect(12, 39.2, 20, 3.6);
    } else if (tier === 'luyen_khi') {
      // Cloud embroidery & Jade-Silver Waist Sash
      ctx.strokeStyle = pal.trimHi;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(16, 10);
      ctx.lineTo(26.5, 25.5);
      ctx.stroke();
      // Broad jade belt with jade pendant buckle
      ctx.fillStyle = pal.trim;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.25;
      ctx.fillRect(11.5, 37.5, 21, 7);
      ctx.strokeRect(11.5, 37.5, 21, 7);
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.roundRect(19.5, 38.2, 6, 5.5, 1.5);
      ctx.fill();
      ctx.stroke();
    } else if (tier === 'ket_dan') {
      // Armored breastplate + Heart-Guard Mirror (Hộ Tâm Kính) + Thunder sigil
      const pg = ctx.createLinearGradient(12, 14, 32, 36);
      pg.addColorStop(0, '#5a5086');
      pg.addColorStop(0.5, '#2b2447');
      pg.addColorStop(1, '#1a152e');
      ctx.fillStyle = pg;
      ctx.strokeStyle = pal.trim;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(12, 16);
      ctx.lineTo(32, 16);
      ctx.lineTo(30, 35);
      ctx.lineTo(22, 39);
      ctx.lineTo(14, 35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Glowing purple-gold Heart Mirror
      ctx.fillStyle = pal.trimHi;
      ctx.beginPath();
      ctx.arc(23.5, 24.5, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.arc(23.5, 24.5, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(22.7, 23.6, 0.9, 0, Math.PI * 2);
      ctx.fill();
      // Golden beast-face waist belt
      ctx.fillStyle = pal.trim;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.fillRect(11, 38, 22, 6.8);
      ctx.strokeRect(11, 38, 22, 6.8);
    } else {
      // Hóa Thần — Imperial Immortal Standing Collar + Golden Dragon Breastplate + Jade Core!
      // Tall regal standing collar behind neck
      ctx.fillStyle = pal.deep;
      ctx.strokeStyle = pal.trim;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(11, 13);
      ctx.lineTo(9, 4);
      ctx.lineTo(17, 7);
      ctx.moveTo(33, 13);
      ctx.lineTo(35, 4);
      ctx.lineTo(27, 7);
      ctx.fill();
      ctx.stroke();

      // Golden imperial chest filigree
      ctx.strokeStyle = pal.trim;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(12.5, 16);
      ctx.quadraticCurveTo(22, 23, 31.5, 16);
      ctx.moveTo(13.5, 26);
      ctx.quadraticCurveTo(22, 33, 30.5, 26);
      ctx.stroke();

      // Jade-Gold Celestial Core
      ctx.fillStyle = pal.trimHi;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(23.5, 17.5);
      ctx.lineTo(28, 24);
      ctx.lineTo(23.5, 30.5);
      ctx.lineTo(19, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.moveTo(23.5, 20);
      ctx.lineTo(26, 24);
      ctx.lineTo(23.5, 28);
      ctx.lineTo(21, 24);
      ctx.closePath();
      ctx.fill();

      // Imperial gold belt
      ctx.fillStyle = pal.trim;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.25;
      ctx.fillRect(11, 37.5, 22, 7.2);
      ctx.strokeRect(11, 37.5, 22, 7.2);
      ctx.fillStyle = pal.accent;
      ctx.fillRect(20, 38.8, 5.5, 4.6);
    }
  });
}

function buildHipsSkin(tier: RealmTier): PartAttachment {
  const pal = PANTS_PAL[tier];
  const apal = ARMOR_PAL[tier];
  return makePart('hips', 34, 26, 17, 9, 7, (ctx) => {
    ctx.fillStyle = pal.base;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(7, 5);
    ctx.lineTo(27, 5);
    ctx.lineTo(29, 20);
    ctx.lineTo(17, 23);
    ctx.lineTo(5, 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central embroidered front tabard / belt apron (Tiền Thùy)
    ctx.fillStyle = tier === 'pham' ? apal.shade : apal.trim;
    ctx.beginPath();
    ctx.moveTo(13, 6);
    ctx.lineTo(21, 6);
    ctx.lineTo(22.5, 22);
    ctx.lineTo(17, 24.5);
    ctx.lineTo(11.5, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (tier !== 'pham') {
      ctx.strokeStyle = apal.trimHi;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(17, 8);
      ctx.lineTo(17, 21.5);
      ctx.stroke();
    }
  });
}

function buildPauldronSkin(tier: RealmTier): PartAttachment {
  const pal = ARMOR_PAL[tier];
  return makePart('pauldron_near', 28, 24, 14, 12, 6, (ctx) => {
    if (tier === 'pham') {
      // Soft shoulder cloth seam
      ctx.fillStyle = pal.light;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(14, 12, 6.2, Math.PI * 0.85, Math.PI * 2.15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      return;
    }
    if (tier === 'luyen_khi') {
      // Graceful layered cloud-silk shoulder drape
      ctx.fillStyle = pal.light;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(5, 14);
      ctx.quadraticCurveTo(9, 4, 21, 7);
      ctx.quadraticCurveTo(23, 14, 17, 17);
      ctx.quadraticCurveTo(10, 17, 5, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = pal.trim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(6.5, 13.5);
      ctx.quadraticCurveTo(13, 15.5, 18.5, 14.5);
      ctx.stroke();
      return;
    }
    if (tier === 'ket_dan') {
      // Sharp layered thunder-scale metallic pauldron
      const g = ctx.createLinearGradient(4, 4, 22, 18);
      g.addColorStop(0, '#6a5fa0');
      g.addColorStop(0.5, '#2f284e');
      g.addColorStop(1, '#18132a');
      ctx.fillStyle = g;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(3, 13);
      ctx.lineTo(10, 4);
      ctx.lineTo(23, 6);
      ctx.lineTo(21, 15);
      ctx.lineTo(10, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = pal.trimHi;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(4.5, 12.5);
      ctx.lineTo(10.5, 5.2);
      ctx.lineTo(21.5, 7);
      ctx.stroke();
      return;
    }
    // Hóa Thần — Imperial golden dragon-wing pauldron with jade jewel!
    const g = ctx.createLinearGradient(2, 3, 24, 19);
    g.addColorStop(0, '#fff7bd');
    g.addColorStop(0.45, '#e8b339');
    g.addColorStop(1, '#7a5214');
    ctx.fillStyle = g;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(2, 11);
    ctx.lineTo(8, 2.5);
    ctx.lineTo(16, 5.5);
    ctx.lineTo(25, 5);
    ctx.lineTo(22, 15.5);
    ctx.lineTo(11, 18.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.arc(13, 11.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
  });
}

function buildNeckSkin(): PartAttachment {
  return makePart('neck', 14, 18, 7, 13, 3.6, (ctx) => {
    const g = ctx.createLinearGradient(4, 2, 10, 14);
    g.addColorStop(0, '#cfa084');
    g.addColorStop(0.55, '#f2cab0');
    g.addColorStop(1, '#c08d72');
    ctx.fillStyle = g;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(4.1, 2.5);
    ctx.lineTo(9.9, 2.5);
    ctx.lineTo(10.6, 13.8);
    ctx.lineTo(3.4, 13.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Subtle chin cast shadow under jaw
    ctx.fillStyle = 'rgba(105, 58, 48, 0.28)';
    ctx.beginPath();
    ctx.moveTo(4.4, 2.8);
    ctx.lineTo(9.6, 2.8);
    ctx.lineTo(9.6, 6.4);
    ctx.lineTo(4.4, 5.2);
    ctx.closePath();
    ctx.fill();
  });
}

/** Heroic Donghua Xianxia 3/4 face + sweeping layered hair (1:7.1 non-chibi!) */
function buildHeadSkin(expr: FaceExpr, blink: boolean, aura: RealmTier): PartAttachment {
  return makePart('head', 38, 36, 17, 29, 5, (ctx) => {
    // Lush back-of-head hair mass + tapered nape locks (creates rich Donghua silhouette)
    const bhg = ctx.createLinearGradient(6, 5, 24, 28);
    bhg.addColorStop(0, '#222138');
    bhg.addColorStop(0.55, '#161526');
    bhg.addColorStop(1, '#0e0d18');
    ctx.fillStyle = bhg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(7.2, 27.5);
    ctx.quadraticCurveTo(5.8, 17, 9.2, 8.2);
    ctx.quadraticCurveTo(16.5, 3.2, 24.8, 7.6);
    ctx.lineTo(25.2, 16.5);
    ctx.lineTo(12.2, 28.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sculpted noble Xianxia face (refined jawline, gentle nose bridge, zero chibi bloat)
    const fg = ctx.createLinearGradient(12, 9, 27, 27);
    fg.addColorStop(0, '#fae0c8');
    fg.addColorStop(0.58, '#f2cab0');
    fg.addColorStop(1, '#d7a588');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(12.8, 22.8);
    ctx.lineTo(12.2, 12.6);
    ctx.quadraticCurveTo(18.2, 8.2, 24.8, 11.2);
    ctx.lineTo(25.6, 15.2);
    ctx.lineTo(26.5, 17.5); // crisp noble nose tip
    ctx.lineTo(25.7, 19.6); // lips contour
    ctx.lineTo(24.0, 24.4); // defined heroic chin
    ctx.quadraticCurveTo(18.0, 27.2, 12.8, 22.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle warm cheek blush / cheekbone plane
    ctx.fillStyle = 'rgba(220, 128, 108, 0.16)';
    ctx.beginPath();
    ctx.ellipse(21.4, 19.2, 2.3, 1.1, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Refined ear peeking between side locks
    ctx.fillStyle = '#eabca0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(12.5, 18.2, 1.8, 2.5, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Sharp Phoenix-Almond Xianxia Eye (Đan Phượng Nhãn!)
    const eyeY = 16.2;
    const irisCol =
      aura === 'hoa_than' ? '#ffda59' : aura === 'ket_dan' ? '#c98cff' : aura === 'luyen_khi' ? '#3be3c4' : '#2a2438';
    if (blink || expr === 'serene') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.moveTo(18.0, eyeY + 0.5);
      ctx.quadraticCurveTo(21.0, eyeY + (expr === 'serene' ? 1.5 : 0.9), 23.8, eyeY + 0.1);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(18.0, eyeY + 0.2);
      ctx.quadraticCurveTo(21.1, eyeY - 1.5, 24.0, eyeY - 0.5);
      ctx.quadraticCurveTo(21.2, eyeY + 1.4, 18.0, eyeY + 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = irisCol;
      ctx.beginPath();
      ctx.arc(21.6, eyeY + 0.1, 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#120d1a';
      ctx.beginPath();
      ctx.arc(21.7, eyeY + 0.1, 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(21.1, eyeY - 0.45, 0.5, 0, Math.PI * 2);
      ctx.fill();
      // Swept upper eye-wing liner
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(17.6, eyeY + 0.1);
      ctx.quadraticCurveTo(21.0, eyeY - 1.8, 24.5, eyeY - 0.8);
      ctx.stroke();
    }

    // Sword-shaped eyebrows (Kiếm Mi)
    ctx.strokeStyle = '#161423';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    if (expr === 'fierce') {
      ctx.moveTo(17.6, 12.8);
      ctx.lineTo(24.0, 14.2);
    } else if (expr === 'focus') {
      ctx.moveTo(17.6, 13.4);
      ctx.lineTo(24.1, 13.8);
    } else {
      ctx.moveTo(17.5, 13.8);
      ctx.quadraticCurveTo(21.0, 12.6, 24.3, 13.3);
    }
    ctx.stroke();

    // Composed lips
    ctx.strokeStyle = '#995c4e';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    if (expr === 'fierce') {
      ctx.moveTo(21.8, 21.8);
      ctx.lineTo(24.9, 21.3);
    } else {
      ctx.moveTo(21.9, 21.6);
      ctx.quadraticCurveTo(23.5, 22.0, 24.8, 21.4);
    }
    ctx.stroke();

    // Lush layered Xianxia hair crown + sweeping forehead bangs & temple locks!
    const hg = ctx.createLinearGradient(8, 4, 27, 20);
    hg.addColorStop(0, '#181729');
    hg.addColorStop(0.45, '#302f4d');
    hg.addColorStop(1, '#141322');
    ctx.fillStyle = hg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(8.8, 19.5);
    ctx.quadraticCurveTo(8.2, 7.2, 17.2, 5.0);
    ctx.quadraticCurveTo(25.2, 5.2, 26.8, 12.2);
    ctx.lineTo(24.2, 13.2);
    ctx.lineTo(23.2, 10.2);
    ctx.lineTo(20.2, 14.0);
    ctx.lineTo(18.6, 10.5);
    ctx.lineTo(15.6, 16.5);
    ctx.lineTo(14.5, 12.6);
    ctx.lineTo(12.2, 21.5);
    ctx.lineTo(10.0, 20.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Silky indigo-silver hair sheen arc
    ctx.strokeStyle = 'rgba(176, 208, 255, 0.42)';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(12.2, 8.5);
    ctx.quadraticCurveTo(18.0, 6.4, 23.2, 8.6);
    ctx.stroke();
  });
}

/** 4 Xianxia Headgears / Hair Crowns mounted on the exact head crown pivot! */
function buildHelmetSkin(tier: RealmTier): PartAttachment {
  // Pivot (17, 29) locks cleanly to headBase -> crown sits flush atop headTop!
  return makePart('helmet', 38, 34, 17, 29, 4, (ctx) => {
    // High martial topknot (Búi tóc cổ trang)
    ctx.fillStyle = '#1b1a2a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(14.5, 6.8, 4.6, 3.8, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (tier === 'pham') {
      // Simple cloth headband & tie (Bố Đái)
      ctx.fillStyle = '#9b5241';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(10.5, 7.6, 8.2, 2.6, 1.1);
      ctx.fill();
      ctx.stroke();
      // Forehead cloth band
      ctx.strokeStyle = '#9b5241';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(10, 11.5);
      ctx.quadraticCurveTo(17, 9.8, 24.5, 11.5);
      ctx.stroke();
      return;
    }

    if (tier === 'luyen_khi') {
      // Thanh Vân Ngọc Trâm (Silver-Jade topknot clasp + glowing jade hairpin!)
      ctx.fillStyle = '#e5f7f3';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(10.2, 6.2, 8.4, 4.2, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#38d9bc';
      ctx.fillRect(11.4, 7.2, 6.0, 2.2);
      // Long sleek jade hairpin piercing the topknot
      ctx.strokeStyle = '#6cf7dc';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(6.5, 5.2);
      ctx.lineTo(22.5, 8.8);
      ctx.stroke();
      ctx.fillStyle = '#c8a962';
      ctx.beginPath();
      ctx.arc(6.5, 5.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (tier === 'ket_dan') {
      // Tử Lôi Kim Quan (Golden Daoist Crown with swept wing fins & violet spirit gem!)
      const g = ctx.createLinearGradient(8, 2, 22, 12);
      g.addColorStop(0, '#ffe896');
      g.addColorStop(0.55, '#d49a35');
      g.addColorStop(1, '#7a5116');
      ctx.fillStyle = g;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.25;
      // Swept crown wings
      ctx.beginPath();
      ctx.moveTo(10, 8.5);
      ctx.lineTo(3.5, 2.5);
      ctx.lineTo(12, 4.5);
      ctx.lineTo(14.8, 1.5);
      ctx.lineTo(18.5, 4.8);
      ctx.lineTo(23.5, 5.2);
      ctx.lineTo(20, 10.5);
      ctx.lineTo(10, 10.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Violet core crystal
      ctx.fillStyle = '#c98aff';
      ctx.beginPath();
      ctx.arc(15.6, 7.2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      // Metallic brow circlet
      ctx.strokeStyle = '#ffe285';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(10.5, 11.6);
      ctx.quadraticCurveTo(18, 9.6, 25, 11.4);
      ctx.stroke();
      return;
    }

    // Hóa Thần — Thái Hư Đế Miện (Imperial Immortal Crown with rising phoenix plumes & jade tassel!)
    const g = ctx.createLinearGradient(6, 1, 26, 12);
    g.addColorStop(0, '#fff9c4');
    g.addColorStop(0.45, '#f0b93c');
    g.addColorStop(1, '#8c5a12');
    ctx.fillStyle = g;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(9, 10);
    ctx.lineTo(2.5, 2);
    ctx.lineTo(9.5, 4.5);
    ctx.lineTo(14.5, 0.8);
    ctx.lineTo(19, 4.2);
    ctx.lineTo(25.5, 2.8);
    ctx.lineTo(21.5, 10.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Celestial emerald-jade core jewel
    ctx.fillStyle = '#33f0cb';
    ctx.beginPath();
    ctx.moveTo(15.2, 3.8);
    ctx.lineTo(17.5, 7.2);
    ctx.lineTo(15.2, 9.8);
    ctx.lineTo(12.9, 7.2);
    ctx.closePath();
    ctx.fill();
    // Regal forehead diadem + pearl drop
    ctx.strokeStyle = '#fff0a3';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(10, 11.5);
    ctx.quadraticCurveTo(18.5, 9.2, 25.5, 11.5);
    ctx.stroke();
    ctx.fillStyle = '#33f0cb';
    ctx.beginPath();
    ctx.arc(22.2, 11.2, 1.5, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** 12 Unique Xianxia Weapon Attachments (4 Weapon Types × 3 Tiers!) */
function buildWeaponSkin(type: WeaponType, tier: 0 | 1 | 2): PartAttachment {
  if (type === 'sword') {
    const len = tier === 2 ? 72 : tier === 1 ? 66 : 60;
    return makePart('weapon_main', len + 28, 28, 18, 14, 4, (ctx) => {
      // Grip & pommel (-X from pivot 18)
      ctx.fillStyle = tier === 0 ? '#5c4330' : tier === 1 ? '#1e5e56' : '#5e1a26';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(6, 12.1, 16, 3.8, 1.2);
      ctx.fill();
      ctx.stroke();
      // Pommel orb
      ctx.fillStyle = tier === 0 ? '#9c865e' : tier === 1 ? '#72f0d5' : '#ffdf70';
      ctx.beginPath();
      ctx.arc(5.5, 14, tier === 2 ? 3.2 : 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Blade
      const bg = ctx.createLinearGradient(22, 9, 22, 19);
      if (tier === 0) {
        bg.addColorStop(0, '#dde4ee');
        bg.addColorStop(0.5, '#9ea9b8');
        bg.addColorStop(1, '#5d6675');
      } else if (tier === 1) {
        bg.addColorStop(0, '#ecfffb');
        bg.addColorStop(0.45, '#7de6d2');
        bg.addColorStop(1, '#267872');
      } else {
        bg.addColorStop(0, '#fffce0');
        bg.addColorStop(0.42, '#ffd666');
        bg.addColorStop(0.75, '#e89b2d');
        bg.addColorStop(1, '#7a4512');
      }
      const bw = tier === 2 ? 4.3 : tier === 1 ? 3.5 : 3.2;
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(23, 14 - bw);
      ctx.lineTo(18 + len - 9, 14 - bw * 0.72);
      ctx.lineTo(18 + len, 14);
      ctx.lineTo(18 + len - 9, 14 + bw * 0.72);
      ctx.lineTo(23, 14 + bw);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Central ridge & Xianxia sword runes
      ctx.strokeStyle = tier === 2 ? '#ffffff' : tier === 1 ? '#e2fff8' : '#eef3fa';
      ctx.lineWidth = tier === 2 ? 1.5 : 1.0;
      ctx.beginPath();
      ctx.moveTo(25, 14);
      ctx.lineTo(18 + len - 6, 14);
      ctx.stroke();

      if (tier === 2) {
        // Golden celestial runes along blade
        ctx.strokeStyle = '#33f5d0';
        ctx.lineWidth = 1.2;
        for (let rx = 31; rx < 18 + len - 18; rx += 10) {
          ctx.beginPath();
          ctx.moveTo(rx, 12.2);
          ctx.lineTo(rx + 3.5, 14);
          ctx.lineTo(rx, 15.8);
          ctx.stroke();
        }
      }

      // Crossguard (Chắn kiếm)
      ctx.fillStyle = tier === 0 ? '#a88c58' : tier === 1 ? '#d7e6e4' : '#ffdd6b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      if (tier === 0) {
        ctx.roundRect(21, 7.5, 3.8, 13, 1.2);
      } else if (tier === 1) {
        // Crane-wing guard
        ctx.moveTo(21, 14);
        ctx.lineTo(19, 5.5);
        ctx.lineTo(25.5, 9.5);
        ctx.lineTo(27.5, 14);
        ctx.lineTo(25.5, 18.5);
        ctx.lineTo(19, 22.5);
        ctx.closePath();
      } else {
        // Dragon-crest imperial guard with jade core
        ctx.moveTo(19, 14);
        ctx.lineTo(18, 3.5);
        ctx.lineTo(25.5, 8.2);
        ctx.lineTo(29.5, 14);
        ctx.lineTo(25.5, 19.8);
        ctx.lineTo(18, 24.5);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();

      if (tier >= 1) {
        ctx.fillStyle = tier === 2 ? '#2bf2cb' : '#3ee6c8';
        ctx.beginPath();
        ctx.arc(23.5, 14, tier === 2 ? 2.5 : 1.9, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  if (type === 'spear') {
    return makePart('weapon_main', 148, 30, 44, 15, 4, (ctx) => {
      // Shaft
      const sg = ctx.createLinearGradient(4, 13, 4, 17);
      if (tier === 0) {
        sg.addColorStop(0, '#9c7149');
        sg.addColorStop(1, '#4f3520');
      } else if (tier === 1) {
        sg.addColorStop(0, '#c6deed');
        sg.addColorStop(1, '#3d5870');
      } else {
        sg.addColorStop(0, '#ffe385');
        sg.addColorStop(0.5, '#a83329');
        sg.addColorStop(1, '#421210');
      }
      ctx.fillStyle = sg;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(4, 13.2, 106, 3.6, 1.5);
      ctx.fill();
      ctx.stroke();

      // Butt cap
      ctx.fillStyle = tier === 2 ? '#ffdb66' : tier === 1 ? '#88c9f2' : '#737c8a';
      ctx.beginPath();
      ctx.moveTo(4, 12.6);
      ctx.lineTo(0.5, 15);
      ctx.lineTo(4, 17.4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Spearhead collar & blades
      const hg = ctx.createLinearGradient(108, 8, 108, 22);
      if (tier === 0) {
        hg.addColorStop(0, '#e3e8f0');
        hg.addColorStop(1, '#6a7485');
      } else if (tier === 1) {
        hg.addColorStop(0, '#f0ffff');
        hg.addColorStop(0.5, '#6cd9ff');
        hg.addColorStop(1, '#256091');
      } else {
        hg.addColorStop(0, '#fff7c2');
        hg.addColorStop(0.45, '#ffaa33');
        hg.addColorStop(1, '#b5281c');
      }
      ctx.fillStyle = hg;
      if (tier === 0) {
        ctx.beginPath();
        ctx.moveTo(108, 11.4);
        ctx.lineTo(136, 15);
        ctx.lineTo(108, 18.6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (tier === 1) {
        // Frost crescent halberd-spear
        ctx.beginPath();
        ctx.moveTo(106, 12);
        ctx.lineTo(114, 7);
        ctx.lineTo(140, 15);
        ctx.lineTo(114, 23);
        ctx.lineTo(106, 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Dragon-flame celestial spear with dual crescent wings!
        ctx.beginPath();
        ctx.moveTo(104, 12);
        ctx.lineTo(112, 3.5);
        ctx.lineTo(120, 10.5);
        ctx.lineTo(145, 15);
        ctx.lineTo(120, 19.5);
        ctx.lineTo(112, 26.5);
        ctx.lineTo(104, 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#33f5d0';
        ctx.beginPath();
        ctx.arc(114, 15, 2.7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Collar ring
      ctx.fillStyle = tier === 2 ? '#ffe073' : tier === 1 ? '#d4f2ff' : '#a8864f';
      ctx.fillRect(105, 11.5, 4.5, 7);
      ctx.strokeRect(105, 11.5, 4.5, 7);
    });
  }

  if (type === 'bow') {
    return makePart('weapon_main', 42, 84, 24, 42, 4, (ctx) => {
      // Recurve Xianxia Bow oriented facing +X, grip at (24, 42)
      const strokeBow = (w: number, col: string) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.moveTo(12, 7);
        ctx.bezierCurveTo(22, 10, 26, 26, 24.5, 42);
        ctx.bezierCurveTo(26, 58, 22, 74, 12, 77);
        ctx.stroke();
      };
      strokeBow(tier === 2 ? 7.6 : 6.4, INK);
      strokeBow(
        tier === 2 ? 4.8 : 4.0,
        tier === 0 ? '#9c6e44' : tier === 1 ? '#45c7b5' : '#f2b838',
      );
      strokeBow(
        tier === 2 ? 2.0 : 1.5,
        tier === 0 ? '#cfa06e' : tier === 1 ? '#c2fff3' : '#fff7bd',
      );

      // Ornate wing tips & grip wrap
      if (tier >= 1) {
        ctx.fillStyle = tier === 2 ? '#ff6938' : '#7efce4';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.1;
        // Upper & lower spirit feather tips
        for (const ty of [7, 77]) {
          ctx.beginPath();
          ctx.arc(12, ty, tier === 2 ? 3.2 : 2.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
      // Leather/gold center grip
      ctx.fillStyle = tier === 0 ? '#4d3523' : tier === 1 ? '#e2f7f4' : '#851e22';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(21.8, 36.5, 5.2, 11, 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  // Unarmed: subtle palm aura/band attachment
  return makePart('weapon_main', 18, 18, 9, 9, 3, (ctx) => {
    if (tier === 0) return;
    ctx.strokeStyle = tier === 2 ? 'rgba(255, 214, 92, 0.8)' : 'rgba(116, 232, 255, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(9, 9, 6.2, 0, Math.PI * 2);
    ctx.stroke();
  });
}

/* ============================================================================
 *  3. SKIN ATLAS CACHE + CUSTOM PNG SLOT MANAGER + BLUEPRINT SHEET EXPORTER
 * ============================================================================ */
export class SkinAtlasManager {
  private cache = new Map<string, PartAttachment>();
  private grayCache = new Map<WeaponType, Partial<Record<SlotId, PartAttachment>>>();
  customParts: Partial<Record<CustomSlotKey, PartAttachment>> = {};

  getGrayParts(weaponType: WeaponType): Partial<Record<SlotId, PartAttachment>> {
    let pack = this.grayCache.get(weaponType);
    if (!pack) {
      pack = buildGrayBlockParts(weaponType);
      this.grayCache.set(weaponType, pack);
    }
    return pack;
  }

  private cached(key: string, builder: () => PartAttachment): PartAttachment {
    let p = this.cache.get(key);
    if (!p) {
      p = builder();
      this.cache.set(key, p);
    }
    return p;
  }

  getSkinPart(
    slot: SlotId,
    loadout: EquipLoadout,
    expr: FaceExpr,
    blink: boolean,
    gripN: HandGrip,
    gripF: HandGrip,
  ): PartAttachment | null {
    // Allow user-uploaded custom PNG override on supported slots!
    if (slot in this.customParts) {
      const custom = this.customParts[slot as CustomSlotKey];
      if (custom) return custom;
    }

    const apal = ARMOR_PAL[loadout.armor];
    const ppal = PANTS_PAL[loadout.pants];

    switch (slot) {
      case 'arm_far_upper':
        return this.cached(`afu_${loadout.armor}`, () =>
          buildLimbSkin(slot, BONE_LEN.upperArm, 5.8, 4.8, apal, loadout.armor, true, false, true),
        );
      case 'arm_far_lower':
        return this.cached(`afl_${loadout.armor}`, () =>
          buildLimbSkin(slot, BONE_LEN.forearm, 4.8, 3.6, apal, loadout.armor, true, true, true),
        );
      case 'arm_near_upper':
        return this.cached(`anu_${loadout.armor}`, () =>
          buildLimbSkin(slot, BONE_LEN.upperArm, 6.2, 5.0, apal, loadout.armor, true, false, false),
        );
      case 'arm_near_lower':
        return this.cached(`anl_${loadout.armor}`, () =>
          buildLimbSkin(slot, BONE_LEN.forearm, 5.0, 3.7, apal, loadout.armor, true, true, false),
        );
      case 'leg_far_thigh':
        return this.cached(`lft_${loadout.pants}`, () =>
          buildLimbSkin(slot, BONE_LEN.thigh, 7.2, 5.6, ppal, loadout.pants, false, false, true),
        );
      case 'leg_far_shin':
        return this.cached(`lfs_${loadout.pants}`, () =>
          buildLimbSkin(slot, BONE_LEN.shin, 5.5, 4.0, ppal, loadout.pants, false, true, true),
        );
      case 'leg_near_thigh':
        return this.cached(`lnt_${loadout.pants}`, () =>
          buildLimbSkin(slot, BONE_LEN.thigh, 7.6, 5.8, ppal, loadout.pants, false, false, false),
        );
      case 'leg_near_shin':
        return this.cached(`lns_${loadout.pants}`, () =>
          buildLimbSkin(slot, BONE_LEN.shin, 5.7, 4.2, ppal, loadout.pants, false, true, false),
        );
      case 'foot_far':
        return this.cached(`ff_${loadout.pants}`, () => buildFootSkin(slot, loadout.pants, true));
      case 'foot_near':
        return this.cached(`fn_${loadout.pants}`, () => buildFootSkin(slot, loadout.pants, false));
      case 'hand_far':
        return this.cached(
          `hf_${gripF}_${loadout.armor}_${loadout.weaponType}_${loadout.weaponTier}`,
          () => buildHandSkin(slot, gripF, loadout.armor, loadout.weaponType, loadout.weaponTier, true),
        );
      case 'hand_near':
        return this.cached(
          `hn_${gripN}_${loadout.armor}_${loadout.weaponType}_${loadout.weaponTier}`,
          () => buildHandSkin(slot, gripN, loadout.armor, loadout.weaponType, loadout.weaponTier, false),
        );
      case 'torso':
        return this.cached(`torso_${loadout.armor}`, () => buildTorsoSkin(loadout.armor));
      case 'hips':
        return this.cached(`hips_${loadout.pants}_${loadout.armor}`, () =>
          buildHipsSkin(loadout.pants),
        );
      case 'pauldron_near':
        return this.cached(`paul_${loadout.armor}`, () => buildPauldronSkin(loadout.armor));
      case 'neck':
        return this.cached('neck', () => buildNeckSkin());
      case 'head':
        return this.cached(`head_${expr}_${blink ? 1 : 0}_${loadout.realmAura}`, () =>
          buildHeadSkin(expr, blink, loadout.realmAura),
        );
      case 'helmet':
        return this.cached(`helm_${loadout.headgear}`, () => buildHelmetSkin(loadout.headgear));
      case 'weapon_main':
        return this.cached(`wpn_${loadout.weaponType}_${loadout.weaponTier}`, () =>
          buildWeaponSkin(loadout.weaponType, loadout.weaponTier),
        );
      default:
        return null;
    }
  }

  /** Mount an external transparent PNG directly into a Spine-style Slot Placeholder! */
  setCustomPng(
    slot: CustomSlotKey,
    img: HTMLImageElement,
    weaponType: WeaponType,
  ): void {
    const refPart = this.getGrayParts(weaponType)[slot];
    const targetW = refPart ? refPart.w : 48;
    const targetH = refPart ? refPart.h : 48;
    const pivotX = refPart ? refPart.pivotX : targetW * 0.5;
    const pivotY = refPart ? refPart.pivotY : targetH * 0.5;

    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(targetW * DPR);
    canvas.height = Math.ceil(targetH * DPR);
    const ctx = canvas.getContext('2d')!;
    // Fit preserving aspect ratio centered inside template box
    const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, (canvas.width - dw) * 0.5, (canvas.height - dh) * 0.5, dw, dh);

    this.customParts[slot] = {
      slot,
      canvas,
      w: targetW,
      h: targetH,
      pivotX,
      pivotY,
      dpr: DPR,
      jointCapR: refPart?.jointCapR ?? 5,
      isCustom: true,
      customScale: 1,
      customOx: 0,
      customOy: 0,
    };
  }

  clearCustomSlot(slot?: CustomSlotKey): void {
    if (slot) {
      delete this.customParts[slot];
    } else {
      this.customParts = {};
    }
  }

  /** Export a crisp 1280×720 Gray-Block Part Blueprint PNG for ChatGPT/AI skin painting! */
  exportBlueprintDataUrl(weaponType: WeaponType): string {
    const out = document.createElement('canvas');
    out.width = 1280;
    out.height = 720;
    const ctx = out.getContext('2d')!;
    ctx.fillStyle = '#111622';
    ctx.fillRect(0, 0, out.width, out.height);

    // Subtle blueprint grid
    ctx.strokeStyle = 'rgba(84, 160, 210, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= out.width; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, out.height);
      ctx.stroke();
    }
    for (let y = 0; y <= out.height; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(out.width, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#e7f2ff';
    ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText(
      `TIÊN LỘ — KHUÔN BLUEPRINT KHỐI XÁM (TỶ LỆ 1:7.1 · KHÔNG CHIBI · DÒNG: ${weaponType.toUpperCase()})`,
      36,
      44,
    );
    ctx.fillStyle = '#92b3d1';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(
      'Vẽ từng mảnh giáp/mũ/quần/vũ khí đè khít lên Khối Xám; giữ đúng tâm xoay dấu (+) đỏ & bo tròn vòng xanh để 0% bung khớp.',
      36,
      68,
    );

    const gray = this.getGrayParts(weaponType);
    const items: { slot: SlotId; label: string; cx: number; cy: number; scale: number }[] = [
      { slot: 'head', label: 'head (Đầu 1:7)', cx: 140, cy: 190, scale: 3.4 },
      { slot: 'torso', label: 'torso (Giáp Thân)', cx: 340, cy: 230, scale: 3.2 },
      { slot: 'hips', label: 'hips (Đai & Hông)', cx: 340, cy: 400, scale: 3.2 },
      { slot: 'pauldron_near', label: 'pauldron_near (Cầu Vai)', cx: 540, cy: 190, scale: 3.6 },
      { slot: 'arm_near_upper', label: 'arm_upper (Bắp Tay)', cx: 560, cy: 310, scale: 3.2 },
      { slot: 'arm_near_lower', label: 'arm_lower (Cẳng Tay)', cx: 560, cy: 420, scale: 3.2 },
      { slot: 'hand_near', label: 'hand (Bàn Tay)', cx: 560, cy: 525, scale: 3.8 },
      { slot: 'leg_near_thigh', label: 'leg_thigh (Đùi)', cx: 820, cy: 220, scale: 3.1 },
      { slot: 'leg_near_shin', label: 'leg_shin (Ống Chân)', cx: 820, cy: 350, scale: 3.1 },
      { slot: 'foot_near', label: 'foot (Hài)', cx: 820, cy: 470, scale: 3.4 },
      { slot: 'weapon_main', label: `weapon_main (${weaponType})`, cx: 640, cy: 610, scale: 2.7 },
    ];

    for (const it of items) {
      const part = gray[it.slot];
      if (!part) continue;
      const dw = part.w * it.scale;
      const dh = part.h * it.scale;
      const dx = it.cx - dw * 0.5;
      const dy = it.cy - dh * 0.5;
      ctx.strokeStyle = 'rgba(116, 212, 255, 0.35)';
      ctx.strokeRect(dx - 6, dy - 6, dw + 12, dh + 12);
      ctx.drawImage(part.canvas, dx, dy, dw, dh);
      ctx.fillStyle = '#cde6ff';
      ctx.font = '600 13px monospace';
      ctx.fillText(it.label, dx - 4, dy - 12);
    }

    return out.toDataURL('image/png');
  }
}

export function getArmorPalette(tier: RealmTier): Palette {
  return ARMOR_PAL[tier];
}

export function getPantsPalette(tier: RealmTier): Palette {
  return PANTS_PAL[tier];
}
