import {
  MASTER_GRID,
  type BakedSlot,
  type FootMode,
  type GridCellDef,
  type GridSlotId,
  type RigMetrics,
  type VisualMode,
  type WeaponMode,
} from './types';

export const CELL_SIZE = 256;
export const SHEET_W = CELL_SIZE * 4; // 1024
export const SHEET_H = CELL_SIZE * 3; // 768
const INK = '#161b26';

/** Draw a vertical tapered joint-cap capsule from (cx, py) downward to (cx, py + len) */
function drawVertCapsule(
  ctx: CanvasRenderingContext2D,
  cx: number,
  py: number,
  len: number,
  r1: number,
  r2: number,
  fill: string | CanvasGradient,
  stroke = INK,
  lineW = 2.6,
): void {
  ctx.beginPath();
  ctx.arc(cx, py, r1, Math.PI, 0);
  ctx.arc(cx, py + len, r2, 0, Math.PI);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineW;
  ctx.stroke();
}

function drawPivotMarks(ctx: CanvasRenderingContext2D, px: number, py: number, capR: number): void {
  // Cyan joint-cap overlap ring
  ctx.strokeStyle = 'rgba(72, 232, 255, 0.8)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(px, py, capR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Red pivot crosshair (+)
  ctx.strokeStyle = '#ff3b5c';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(px - 8, py);
  ctx.lineTo(px + 8, py);
  ctx.moveTo(px, py - 8);
  ctx.lineTo(px, py + 8);
  ctx.stroke();
}

/**
 * Draw ONE standardized part inside a 256×256 cell, ALWAYS upright (12h -> 6h)!
 * mode = 'gray' (Gray Block Mannequin) | 'color' (Color-Coded Slot Map) | 'skin' (Mock AI Xianxia Skin)
 */
function drawCellPart(
  ctx: CanvasRenderingContext2D,
  cell: GridCellDef,
  M: RigMetrics,
  footMode: FootMode,
  mode: VisualMode,
  showGuides: boolean,
): void {
  const px = cell.pivotNx * CELL_SIZE;
  const py = cell.pivotNy * CELL_SIZE;
  const s = cell.pxPerUnit;

  const makeGrad = (x1: number, x2: number, cLight: string, cMid: string, cDark: string) => {
    const g = ctx.createLinearGradient(x1, 0, x2, 0);
    g.addColorStop(0, cDark);
    g.addColorStop(0.45, cLight);
    g.addColorStop(1, cMid);
    return g;
  };

  const grayFill = (x1: number, x2: number) =>
    mode === 'color'
      ? cell.color
      : makeGrad(x1, x2, '#bcc7da', '#8e99ad', '#626b7e');

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (cell.slot) {
    case 'head': {
      const hw = M.headW * s;
      const hh = M.headH * s;
      const nh = M.neckLen * s;
      // Neck below pivot
      ctx.fillStyle = mode === 'skin' ? '#f2c8ac' : grayFill(px - hw * 0.2, px + hw * 0.2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(px - hw * 0.17, py - 4, hw * 0.34, nh + 10, 6);
      ctx.fill();
      ctx.stroke();

      // Head silhouette (scales naturally from Chibi 1:3 to Semi-Chibi 1:4.3 to Heroic 1:6!)
      ctx.fillStyle = mode === 'skin' ? '#f7d5bc' : grayFill(px - hw * 0.5, px + hw * 0.5);
      ctx.beginPath();
      ctx.moveTo(px - hw * 0.42, py - hh * 0.16);
      ctx.quadraticCurveTo(px - hw * 0.52, py - hh * 0.56, px - hw * 0.38, py - hh * 0.86);
      ctx.quadraticCurveTo(px, py - hh * 1.06, px + hw * 0.42, py - hh * 0.82);
      ctx.quadraticCurveTo(px + hw * 0.52, py - hh * 0.48, px + hw * 0.44, py - hh * 0.16);
      ctx.quadraticCurveTo(px + hw * 0.16, py + hh * 0.04, px, py + hh * 0.03);
      ctx.quadraticCurveTo(px - hw * 0.22, py + hh * 0.01, px - hw * 0.42, py - hh * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (mode === 'skin') {
        // Handsome Xianxia bangs + eyes + brows baked right into the auto-cutter test sheet!
        const eyeY = py - hh * 0.44;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.ellipse(px + hw * 0.18, eyeY, hw * 0.13, hh * 0.065, -0.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2ad9ba';
        ctx.beginPath();
        ctx.arc(px + hw * 0.2, eyeY, hh * 0.055, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#120d1a';
        ctx.beginPath();
        ctx.arc(px + hw * 0.21, eyeY, hh * 0.028, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.moveTo(px + hw * 0.05, eyeY - hh * 0.02);
        ctx.quadraticCurveTo(px + hw * 0.2, eyeY - hh * 0.09, px + hw * 0.34, eyeY - hh * 0.04);
        ctx.stroke();

        // Sweeping dark-indigo hair bangs
        ctx.fillStyle = '#201e34';
        ctx.beginPath();
        ctx.moveTo(px - hw * 0.48, py - hh * 0.42);
        ctx.quadraticCurveTo(px - hw * 0.5, py - hh * 1.02, px + hw * 0.06, py - hh * 1.04);
        ctx.quadraticCurveTo(px + hw * 0.48, py - hh * 0.98, px + hw * 0.48, py - hh * 0.56);
        ctx.lineTo(px + hw * 0.26, py - hh * 0.62);
        ctx.lineTo(px + hw * 0.12, py - hh * 0.48);
        ctx.lineTo(px - hw * 0.05, py - hh * 0.64);
        ctx.lineTo(px - hw * 0.26, py - hh * 0.36);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        // Technical eye-line & centerline cross
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px - hw * 0.44, py - hh * 0.44);
        ctx.lineTo(px + hw * 0.44, py - hh * 0.44);
        ctx.moveTo(px + hw * 0.14, py - hh * 0.96);
        ctx.lineTo(px + hw * 0.14, py);
        ctx.stroke();
      }
      if (showGuides) drawPivotMarks(ctx, px, py, hw * 0.2);
      break;
    }

    case 'helmet': {
      const hw = M.headW * s;
      const hh = M.headH * s;
      const topY = py - hh * 0.96;
      if (mode === 'skin') {
        // Golden Jade Daoist Crown (Kim Quan Tiên Đế) + hairpin
        ctx.fillStyle = '#1b1a2d';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(px - hw * 0.04, topY - 12, hw * 0.22, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f2c14e';
        ctx.beginPath();
        ctx.moveTo(px - hw * 0.34, topY + 2);
        ctx.lineTo(px - hw * 0.52, topY - 26);
        ctx.lineTo(px - hw * 0.18, topY - 16);
        ctx.lineTo(px, topY - 34);
        ctx.lineTo(px + hw * 0.2, topY - 16);
        ctx.lineTo(px + hw * 0.46, topY - 22);
        ctx.lineTo(px + hw * 0.34, topY + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#38e8c6';
        ctx.beginPath();
        ctx.arc(px, topY - 12, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Gray-block crown / helmet placeholder cap
        ctx.fillStyle = grayFill(px - hw * 0.4, px + hw * 0.4);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(px - hw * 0.42, topY + 8);
        ctx.lineTo(px - hw * 0.32, topY - 24);
        ctx.lineTo(px, topY - 32);
        ctx.lineTo(px + hw * 0.32, topY - 24);
        ctx.lineTo(px + hw * 0.42, topY + 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      if (showGuides) drawPivotMarks(ctx, px, py, 14);
      break;
    }

    case 'hair_back': {
      const len = M.hairLen * s;
      const w = M.hairW * s;
      ctx.fillStyle = mode === 'skin' ? '#1c1b30' : grayFill(px - w * 0.5, px + w * 0.5);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(px - w * 0.48, py);
      ctx.quadraticCurveTo(px - w * 0.72, py + len * 0.55, px - w * 0.12, py + len);
      ctx.quadraticCurveTo(px + w * 0.16, py + len * 0.78, px + w * 0.48, py + len * 0.62);
      ctx.quadraticCurveTo(px + w * 0.56, py + len * 0.25, px + w * 0.42, py);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (showGuides) drawPivotMarks(ctx, px, py, w * 0.35);
      break;
    }

    case 'torso': {
      const th = M.torsoLen * s;
      const tw1 = M.torsoTopW * s;
      const tw2 = M.torsoBotW * s;
      ctx.fillStyle = mode === 'skin' ? '#eef7f5' : grayFill(px - tw1 * 0.5, px + tw1 * 0.5);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(px - tw2 * 0.52, py + 12);
      ctx.lineTo(px - tw1 * 0.52, py - th * 0.9);
      ctx.quadraticCurveTo(px, py - th * 1.08, px + tw1 * 0.52, py - th * 0.9);
      ctx.lineTo(px + tw2 * 0.52, py + 12);
      ctx.quadraticCurveTo(px, py + 22, px - tw2 * 0.52, py + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (mode === 'skin') {
        // Xianxia crossed Y-collar + jade belt + golden chest gem
        ctx.strokeStyle = '#258f83';
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(px - tw1 * 0.24, py - th * 0.96);
        ctx.lineTo(px + tw2 * 0.26, py - th * 0.3);
        ctx.moveTo(px + tw1 * 0.24, py - th * 0.96);
        ctx.lineTo(px - tw2 * 0.05, py - th * 0.54);
        ctx.stroke();
        // Waist jade-gold belt
        ctx.fillStyle = '#258f83';
        ctx.fillRect(px - tw2 * 0.52, py - 12, tw2 * 1.04, 22);
        ctx.strokeRect(px - tw2 * 0.52, py - 12, tw2 * 1.04, 22);
        ctx.fillStyle = '#f2c14e';
        ctx.beginPath();
        ctx.roundRect(px - 14, py - 10, 28, 18, 5);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.55)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px, py - th);
        ctx.lineTo(px, py + 14);
        ctx.moveTo(px - tw1 * 0.45, py - th * 0.58);
        ctx.lineTo(px + tw1 * 0.45, py - th * 0.58);
        ctx.stroke();
      }
      if (showGuides) drawPivotMarks(ctx, px, py, tw2 * 0.35);
      break;
    }

    case 'pauldron': {
      const r = M.pauldronR * s;
      ctx.fillStyle = mode === 'skin' ? '#f2c14e' : grayFill(px - r, px + r);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(px, py, r, Math.PI * 0.88, Math.PI * 2.12);
      ctx.quadraticCurveTo(px, py + r * 0.35, px - r * 0.92, py + r * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (mode === 'skin') {
        ctx.fillStyle = '#38e8c6';
        ctx.beginPath();
        ctx.arc(px, py - r * 0.15, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      if (showGuides) drawPivotMarks(ctx, px, py, r * 0.72);
      break;
    }

    case 'upper_arm': {
      const len = M.upperArmLen * s;
      const r1 = M.upperArmR1 * s;
      const r2 = M.upperArmR2 * s;
      const fill = mode === 'skin' ? makeGrad(px - r1, px + r1, '#f7fcfb', '#cce0dd', '#8aa8a6') : grayFill(px - r1, px + r1);
      drawVertCapsule(ctx, px, py, len, r1, r2, fill);
      if (showGuides) drawPivotMarks(ctx, px, py, r1 * 0.85);
      break;
    }

    case 'forearm': {
      const len = M.forearmLen * s;
      const r1 = M.forearmR1 * s;
      const r2 = M.forearmR2 * s;
      const fill = mode === 'skin' ? makeGrad(px - r1, px + r1, '#58dfca', '#268a7e', '#144d48') : grayFill(px - r1, px + r1);
      drawVertCapsule(ctx, px, py, len, r1, r2, fill);
      if (mode === 'skin') {
        ctx.strokeStyle = '#f2c14e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(px - r1 * 0.9, py + len * 0.25);
        ctx.lineTo(px + r1 * 0.9, py + len * 0.25);
        ctx.stroke();
      }
      if (showGuides) drawPivotMarks(ctx, px, py, r1 * 0.85);
      break;
    }

    case 'hand': {
      const len = M.handLen * s;
      const r = M.handR * s;
      const fill = mode === 'skin' ? '#f4ccb0' : grayFill(px - r, px + r);
      drawVertCapsule(ctx, px, py, len * 0.7, r, r * 0.9, fill);
      if (showGuides) drawPivotMarks(ctx, px, py, r * 0.85);
      break;
    }

    case 'skirt': {
      const len = M.skirtLen * s;
      const w = M.skirtW * s;
      ctx.fillStyle = mode === 'skin' ? '#e7f5f2' : grayFill(px - w * 0.5, px + w * 0.5);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(px - w * 0.44, py);
      ctx.lineTo(px + w * 0.44, py);
      ctx.lineTo(px + w * 0.62, py + len * 0.86);
      ctx.lineTo(px, py + len);
      ctx.lineTo(px - w * 0.62, py + len * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (mode === 'skin') {
        ctx.strokeStyle = '#258f83';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(px - w * 0.54, py + len * 0.82);
        ctx.lineTo(px, py + len * 0.94);
        ctx.lineTo(px + w * 0.54, py + len * 0.82);
        ctx.stroke();
      }
      if (showGuides) drawPivotMarks(ctx, px, py, w * 0.35);
      break;
    }

    case 'thigh': {
      const len = M.thighLen * s;
      const r1 = M.thighR1 * s;
      const r2 = M.thighR2 * s;
      const fill = mode === 'skin' ? makeGrad(px - r1, px + r1, '#3d6373', '#24414f', '#152833') : grayFill(px - r1, px + r1);
      drawVertCapsule(ctx, px, py, len, r1, r2, fill);
      if (showGuides) drawPivotMarks(ctx, px, py, r1 * 0.85);
      break;
    }

    case 'shin': {
      const len = M.shinLen * s;
      const r1 = M.shinR1 * s;
      const r2 = M.shinR2 * s;
      const fill = mode === 'skin' ? makeGrad(px - r1, px + r1, '#f0f8f7', '#b2ccc9', '#678786') : grayFill(px - r1, px + r1);
      drawVertCapsule(ctx, px, py, len, r1, r2, fill);
      // If merged11 mode, bake the martial boot directly at bottom of shin!
      if (footMode === 'merged11') {
        const fl = M.footLen * s;
        const fh = M.footH * s;
        ctx.fillStyle = mode === 'skin' ? '#257c73' : grayFill(px - r2, px + fl);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(px - r2 * 1.05, py + len - fh * 0.25, fl + r2 * 0.65, fh * 1.15, 10);
        ctx.fill();
        ctx.stroke();
      }
      if (showGuides) drawPivotMarks(ctx, px, py, r1 * 0.85);
      break;
    }

    case 'foot': {
      const fl = M.footLen * s;
      const fh = M.footH * s;
      ctx.fillStyle = mode === 'skin' ? '#257c73' : grayFill(px - fl * 0.3, px + fl);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(px - fl * 0.28, py - fh * 0.2);
      ctx.lineTo(px + fl * 0.48, py - fh * 0.38);
      ctx.quadraticCurveTo(px + fl * 0.95, py - fh * 0.1, px + fl * 0.9, py + fh * 0.65);
      ctx.lineTo(px - fl * 0.3, py + fh * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (mode === 'skin') {
        ctx.fillStyle = '#f2c14e';
        ctx.fillRect(px - fl * 0.25, py + fh * 0.38, fl * 1.1, fh * 0.24);
      }
      if (showGuides) drawPivotMarks(ctx, px, py, fh * 0.65);
      break;
    }
  }
  ctx.restore();
}

/**
 * Generate the full 1024×768 4×3 Blueprint / Mock-Skin Sheet!
 * When bg = 'magenta', outputs exact #FF00FF chroma-key background ready for ChatGPT/AI or Auto-Cutter!
 */
export function buildMasterSheetCanvas(
  M: RigMetrics,
  footMode: FootMode,
  mode: VisualMode,
  bg: 'blueprint' | 'magenta' | 'transparent',
  showGuides: boolean,
): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = SHEET_W;
  cv.height = SHEET_H;
  const ctx = cv.getContext('2d')!;

  if (bg === 'magenta') {
    ctx.fillStyle = '#ff00ff';
    ctx.fillRect(0, 0, SHEET_W, SHEET_H);
  } else if (bg === 'blueprint') {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, SHEET_W, SHEET_H);
    ctx.strokeStyle = 'rgba(102, 180, 230, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= SHEET_W; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, SHEET_H);
      ctx.stroke();
    }
    for (let y = 0; y <= SHEET_H; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(SHEET_W, y);
      ctx.stroke();
    }
  }

  for (const cell of MASTER_GRID) {
    const ox = cell.col * CELL_SIZE;
    const oy = cell.row * CELL_SIZE;
    const isUnusedFoot = cell.slot === 'foot' && footMode === 'merged11';

    ctx.save();
    ctx.translate(ox, oy);
    if (bg === 'blueprint') {
      ctx.strokeStyle = isUnusedFoot ? 'rgba(255,255,255,0.12)' : 'rgba(92, 224, 198, 0.42)';
      ctx.lineWidth = 2;
      ctx.strokeRect(2, 2, CELL_SIZE - 4, CELL_SIZE - 4);
      ctx.fillStyle = isUnusedFoot ? '#5d6b7d' : '#d6f7ee';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.fillText(isUnusedFoot ? '12 · (Đã gộp vào Ô 11)' : cell.label, 10, 22);
    }
    if (!isUnusedFoot) {
      drawCellPart(ctx, cell, M, footMode, mode, showGuides);
    }
    ctx.restore();
  }

  return cv;
}

/**
 * AUTO-CUTTER: Takes ANY 1024×768 (4×3) image (user PNG or AI-generated sheet on #FF00FF),
 * strips magenta chroma-key cleanly, slices all 12 slots at locked pivot coordinates,
 * and returns ready-to-mount BakedSlots!
 */
export function sliceSheetToSlots(
  source: HTMLImageElement | HTMLCanvasElement,
  stripMagenta = true,
): Partial<Record<GridSlotId, BakedSlot>> {
  const work = document.createElement('canvas');
  work.width = SHEET_W;
  work.height = SHEET_H;
  const wctx = work.getContext('2d')!;
  wctx.drawImage(source, 0, 0, SHEET_W, SHEET_H);

  if (stripMagenta) {
    const imgData = wctx.getImageData(0, 0, SHEET_W, SHEET_H);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      // Clean magenta chroma-key (#FF00FF tolerance + anti-halo fringe suppression)
      if (r > 170 && b > 170 && g < 115 && Math.abs(r - b) < 70) {
        d[i + 3] = 0;
      } else if (r > 150 && b > 150 && g < 130 && r - g > 65 && b - g > 65) {
        // Despill semi-transparent magenta edge pixels
        d[i] = Math.min(r, g + 25);
        d[i + 2] = Math.min(b, g + 25);
      }
    }
    wctx.putImageData(imgData, 0, 0);
  }

  const out: Partial<Record<GridSlotId, BakedSlot>> = {};
  for (const cell of MASTER_GRID) {
    const partCv = document.createElement('canvas');
    partCv.width = CELL_SIZE;
    partCv.height = CELL_SIZE;
    const pctx = partCv.getContext('2d')!;
    pctx.drawImage(
      work,
      cell.col * CELL_SIZE,
      cell.row * CELL_SIZE,
      CELL_SIZE,
      CELL_SIZE,
      0,
      0,
      CELL_SIZE,
      CELL_SIZE,
    );
    const rigW = CELL_SIZE / cell.pxPerUnit;
    const rigH = CELL_SIZE / cell.pxPerUnit;
    out[cell.slot] = {
      slot: cell.slot,
      canvas: partCv,
      w: rigW,
      h: rigH,
      pivotX: cell.pivotNx * rigW,
      pivotY: cell.pivotNy * rigH,
    };
  }
  return out;
}

/** Bake weapon attachment cleanly aligned along +X (grip at pivot) */
export function buildWeaponPart(
  weapon: WeaponMode,
  M: RigMetrics,
  mode: VisualMode,
): BakedSlot {
  const s = 3;
  const sc = M.weaponScale;
  const cv = document.createElement('canvas');
  let w = 86 * sc;
  let h = 24 * sc;
  let px = 16 * sc;
  let py = 12 * sc;

  if (weapon === 'spear') {
    w = 132 * sc;
    h = 22 * sc;
    px = 40 * sc;
    py = 11 * sc;
  } else if (weapon === 'bow') {
    w = 34 * sc;
    h = 72 * sc;
    px = 20 * sc;
    py = 36 * sc;
  } else if (weapon === 'unarmed') {
    w = 14;
    h = 14;
    px = 7;
    py = 7;
  }

  cv.width = Math.ceil(w * s);
  cv.height = Math.ceil(h * s);
  const ctx = cv.getContext('2d')!;
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const bodyCol = mode === 'color' ? '#ef476f' : mode === 'skin' ? '#9cf7e4' : '#b2bdd1';
  const guardCol = mode === 'color' ? '#ffd166' : mode === 'skin' ? '#f2c14e' : '#717c91';

  if (weapon === 'sword') {
    ctx.fillStyle = '#5f4632';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.fillRect(3 * sc, py - 1.8 * sc, 16 * sc, 3.6 * sc);
    ctx.strokeRect(3 * sc, py - 1.8 * sc, 16 * sc, 3.6 * sc);
    ctx.fillStyle = guardCol;
    ctx.fillRect(19 * sc, py - 6 * sc, 4 * sc, 12 * sc);
    ctx.strokeRect(19 * sc, py - 6 * sc, 4 * sc, 12 * sc);
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.moveTo(23 * sc, py - 3.6 * sc);
    ctx.lineTo(74 * sc, py - 2.4 * sc);
    ctx.lineTo(82 * sc, py);
    ctx.lineTo(74 * sc, py + 2.4 * sc);
    ctx.lineTo(23 * sc, py + 3.6 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (weapon === 'spear') {
    ctx.fillStyle = mode === 'skin' ? '#8c5a32' : '#7b8599';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.3;
    ctx.fillRect(2 * sc, py - 1.7 * sc, 98 * sc, 3.4 * sc);
    ctx.strokeRect(2 * sc, py - 1.7 * sc, 98 * sc, 3.4 * sc);
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.moveTo(100 * sc, py - 4.5 * sc);
    ctx.lineTo(128 * sc, py);
    ctx.lineTo(100 * sc, py + 4.5 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (weapon === 'bow') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.8 * sc;
    ctx.beginPath();
    ctx.moveTo(10 * sc, 6 * sc);
    ctx.quadraticCurveTo(28 * sc, py, 10 * sc, h - 6 * sc);
    ctx.stroke();
    ctx.strokeStyle = bodyCol;
    ctx.lineWidth = 3.2 * sc;
    ctx.beginPath();
    ctx.moveTo(10 * sc, 6 * sc);
    ctx.quadraticCurveTo(28 * sc, py, 10 * sc, h - 6 * sc);
    ctx.stroke();
  }

  return { slot: 'weapon', canvas: cv, w, h, pivotX: px, pivotY: py };
}
