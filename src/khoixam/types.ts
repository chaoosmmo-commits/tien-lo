export type RigPresetId = 'chibi30' | 'semi43' | 'hero60';
export type FootMode = 'merged11' | 'split12';
export type StageLayout = 'single' | 'compare3';
export type VisualMode = 'gray' | 'color' | 'skin';
export type WeaponMode = 'sword' | 'spear' | 'bow' | 'unarmed';
export type ActionMode = 'idle' | 'run' | 'combo' | 'ultimate' | 'hover';

export type GridSlotId =
  | 'head'
  | 'helmet'
  | 'hair_back'
  | 'torso'
  | 'pauldron'
  | 'upper_arm'
  | 'forearm'
  | 'hand'
  | 'skirt'
  | 'thigh'
  | 'shin'
  | 'foot'
  | 'weapon';

export interface RigMetrics {
  id: RigPresetId;
  name: string;
  ratioLabel: string;
  tagline: string;
  // Anatomical lengths in rig units (ground = 0, upward = -Y)
  headW: number;
  headH: number;
  neckLen: number;
  torsoLen: number;
  torsoTopW: number;
  torsoBotW: number;
  hipHalfW: number;
  shHalfW: number;
  upperArmLen: number;
  upperArmR1: number;
  upperArmR2: number;
  forearmLen: number;
  forearmR1: number;
  forearmR2: number;
  handLen: number;
  handR: number;
  thighLen: number;
  thighR1: number;
  thighR2: number;
  shinLen: number;
  shinR1: number;
  shinR2: number;
  footLen: number;
  footH: number;
  pauldronR: number;
  skirtLen: number;
  skirtW: number;
  hairLen: number;
  hairW: number;
  weaponScale: number;
}

export interface SlotAdjust {
  ox: number; // pixel offset X in rig units
  oy: number; // pixel offset Y in rig units
  scale: number; // 0.5 .. 1.6
  rotDeg: number; // -45 .. 45
}

export interface GridCellDef {
  slot: GridSlotId;
  col: number; // 0..3
  row: number; // 0..2
  label: string;
  color: string;
  /** Pivot position inside the 256×256 cell (0..1 normalized) */
  pivotNx: number;
  pivotNy: number;
  /** How many pixels in the 256×256 cell equal 1 rig unit */
  pxPerUnit: number;
}

export interface BakedSlot {
  slot: GridSlotId;
  canvas: HTMLCanvasElement;
  w: number; // rig units
  h: number; // rig units
  pivotX: number; // rig units
  pivotY: number; // rig units
}

export const RIG_PRESETS: Record<RigPresetId, RigMetrics> = {
  chibi30: {
    id: 'chibi30',
    name: 'Chibi Gọn',
    ratioLabel: '1 : 3.0',
    tagline: 'Đầu lớn dễ thương, siêu gọn cho bản đồ HD-2D zoom nhỏ',
    headW: 34,
    headH: 35,
    neckLen: 4,
    torsoLen: 26,
    torsoTopW: 25,
    torsoBotW: 21,
    hipHalfW: 5.8,
    shHalfW: 11.5,
    upperArmLen: 15,
    upperArmR1: 5.5,
    upperArmR2: 4.8,
    forearmLen: 14,
    forearmR1: 4.8,
    forearmR2: 4.1,
    handLen: 8,
    handR: 4.2,
    thighLen: 17,
    thighR1: 6.4,
    thighR2: 5.4,
    shinLen: 17,
    shinR1: 5.4,
    shinR2: 4.6,
    footLen: 15,
    footH: 7.5,
    pauldronR: 8.2,
    skirtLen: 24,
    skirtW: 24,
    hairLen: 44,
    hairW: 16,
    weaponScale: 0.84,
  },
  semi43: {
    id: 'semi43',
    name: 'Bán-Chibi Tu Tiên',
    ratioLabel: '1 : 4.3',
    tagline: 'KHUYÊN DÙNG · Cân bằng hoàn hảo giữa mặt/mũ rõ nét & dáng tiên hiệp',
    headW: 26,
    headH: 29,
    neckLen: 6,
    torsoLen: 34,
    torsoTopW: 26,
    torsoBotW: 19,
    hipHalfW: 5.8,
    shHalfW: 11.2,
    upperArmLen: 21,
    upperArmR1: 5.8,
    upperArmR2: 4.8,
    forearmLen: 20,
    forearmR1: 4.8,
    forearmR2: 3.9,
    handLen: 8.5,
    handR: 3.9,
    thighLen: 26,
    thighR1: 6.9,
    thighR2: 5.5,
    shinLen: 26,
    shinR1: 5.5,
    shinR2: 4.4,
    footLen: 16.5,
    footH: 7.2,
    pauldronR: 8.6,
    skirtLen: 34,
    skirtW: 22,
    hairLen: 56,
    hairW: 15,
    weaponScale: 1.0,
  },
  hero60: {
    id: 'hero60',
    name: 'Tu Tiên Cổ Trang',
    ratioLabel: '1 : 6.0',
    tagline: 'Dáng kiếm khách cao thanh thoát kiểu Donghua, chiêu thức vươn dài',
    headW: 20,
    headH: 24,
    neckLen: 7.5,
    torsoLen: 39,
    torsoTopW: 25,
    torsoBotW: 17,
    hipHalfW: 5.4,
    shHalfW: 10.6,
    upperArmLen: 26,
    upperArmR1: 5.6,
    upperArmR2: 4.5,
    forearmLen: 24,
    forearmR1: 4.5,
    forearmR2: 3.5,
    handLen: 9,
    handR: 3.5,
    thighLen: 34,
    thighR1: 6.8,
    thighR2: 5.3,
    shinLen: 34,
    shinR1: 5.3,
    shinR2: 4.0,
    footLen: 17.5,
    footH: 6.8,
    pauldronR: 8.4,
    skirtLen: 44,
    skirtW: 21,
    hairLen: 68,
    hairW: 14,
    weaponScale: 1.12,
  },
};

/** Fixed 4×3 = 12-Cell Master Blueprint Grid (1024×768 -> each cell is 256×256px!) */
export const MASTER_GRID: GridCellDef[] = [
  { slot: 'head', col: 0, row: 0, label: '01 · Đầu & Cổ (head)', color: '#7cc6fe', pivotNx: 0.5, pivotNy: 0.78, pxPerUnit: 4.2 },
  { slot: 'helmet', col: 1, row: 0, label: '02 · Mũ / Quan (helmet)', color: '#ffd166', pivotNx: 0.5, pivotNy: 0.78, pxPerUnit: 4.2 },
  { slot: 'hair_back', col: 2, row: 0, label: '03 · Tóc Sau (hair_back)', color: '#b388ff', pivotNx: 0.5, pivotNy: 0.14, pxPerUnit: 3.1 },
  { slot: 'torso', col: 3, row: 0, label: '04 · Giáp Thân (torso)', color: '#f4a261', pivotNx: 0.5, pivotNy: 0.84, pxPerUnit: 4.0 },
  { slot: 'pauldron', col: 0, row: 1, label: '05 · Cầu Vai (pauldron)', color: '#ff7aa2', pivotNx: 0.5, pivotNy: 0.5, pxPerUnit: 4.8 },
  { slot: 'upper_arm', col: 1, row: 1, label: '06 · Bắp Tay (upper_arm)', color: '#4ee6c0', pivotNx: 0.5, pivotNy: 0.22, pxPerUnit: 4.8 },
  { slot: 'forearm', col: 2, row: 1, label: '07 · Cẳng Tay (forearm)', color: '#2ec4b6', pivotNx: 0.5, pivotNy: 0.22, pxPerUnit: 4.8 },
  { slot: 'hand', col: 3, row: 1, label: '08 · Bàn Tay (hand)', color: '#ffbe86', pivotNx: 0.5, pivotNy: 0.32, pxPerUnit: 6.2 },
  { slot: 'skirt', col: 0, row: 2, label: '09 · Vạt Áo (skirt)', color: '#e9c46a', pivotNx: 0.5, pivotNy: 0.16, pxPerUnit: 3.6 },
  { slot: 'thigh', col: 1, row: 2, label: '10 · Đùi (thigh)', color: '#8ac926', pivotNx: 0.5, pivotNy: 0.2, pxPerUnit: 4.2 },
  { slot: 'shin', col: 2, row: 2, label: '11 · Ống Chân / Hài (shin)', color: '#52b788', pivotNx: 0.5, pivotNy: 0.18, pxPerUnit: 4.0 },
  { slot: 'foot', col: 3, row: 2, label: '12 · Hài Rời (foot · 12 mảnh)', color: '#ff9f1c', pivotNx: 0.34, pivotNy: 0.48, pxPerUnit: 5.5 },
];

export const WEAPON_LABELS: Record<WeaponMode, string> = {
  sword: 'Kiếm Tu',
  spear: 'Thương Tu (IK 2 Tay)',
  bow: 'Cung Tu (IK Kéo Dây)',
  unarmed: 'Tay Không',
};

export const ACTION_LABELS: Record<ActionMode, string> = {
  idle: 'Đứng Thế',
  run: 'Khinh Công',
  combo: 'Liên Chiêu',
  ultimate: 'Tuyệt Kỹ',
  hover: 'Đạp Kiếm / Lơ Lửng',
};
