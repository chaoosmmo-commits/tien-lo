export type GearSetId = 'mortal' | 'qingyun' | 'flame' | 'shadow';
export type WeaponClass = 'sword' | 'bow' | 'spear';
export type WeaponId = 'none' | 'iron' | 'jade' | 'flame' | 'bow_wood' | 'bow_jade' | 'spear';

export interface SkinTone {
  id: string;
  name: string;
  rgb: [number, number, number];
  swatch: string;
}

export interface HairColor {
  id: string;
  name: string;
  hi: [number, number, number];
  mid: [number, number, number];
  sh: [number, number, number];
  swatch: string;
}

export interface EyeColor {
  id: string;
  name: string;
  col: string;
  hi: string;
}

export interface ForeheadMark {
  id: string;
  name: string;
  col: string;
  glow: string;
}

export interface CapeDef {
  id: string;
  name: string;
  rarity: string;
  style: 'none' | 'cape' | 'tattered' | 'ribbon';
  mid: string;
  hi: string;
  sh: string;
  trim: string;
}

export interface GearDef {
  id: GearSetId;
  name: string;
  rarity: string;
  desc: string;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  rarity: string;
  glow: string;
  scale: number;
  kind: 'bare' | 'sword' | 'greatsword' | 'bow' | 'spear';
  weaponClass: WeaponClass;
}

export interface HeroConfig {
  skin: string;
  eyeStyle: 'default' | 'sharp' | 'phoenix' | 'fierce' | 'calm';
  eyeColor: string;
  mark: string;
  hairStyle: 'bun' | 'ponytail' | 'flowing' | 'wild';
  hairColor: string;
  hat: 'none' | GearSetId;
  hideHat: boolean;
  top: GearSetId;
  bottom: GearSetId;
  cape: string;
  weapon: WeaponId;
}

export const SKIN_TONES: SkinTone[] = [
  { id: 'natural', name: 'Tự Nhiên (Gốc)', rgb: [226, 166, 128], swatch: '#e2a680' },
  { id: 'jade', name: 'Bạch Ngọc', rgb: [248, 206, 178], swatch: '#f8ceb2' },
  { id: 'ivory', name: 'Ngà Ấm', rgb: [236, 186, 146], swatch: '#ecba92' },
  { id: 'honey', name: 'Mật Ong', rgb: [204, 140, 96], swatch: '#cc8c60' },
  { id: 'bronze', name: 'Đồng Nắng', rgb: [174, 112, 74], swatch: '#ae704a' },
];

export const EYE_STYLES: { id: HeroConfig['eyeStyle']; name: string }[] = [
  { id: 'default', name: 'Mặc Định' },
  { id: 'sharp', name: 'Kiếm Mi' },
  { id: 'phoenix', name: 'Phượng Nhãn' },
  { id: 'fierce', name: 'Lôi Đồng' },
  { id: 'calm', name: 'Đạo Tâm' },
];

export const EYE_COLORS: EyeColor[] = [
  { id: 'ink', name: 'Đen Mực (Gốc)', col: '#182438', hi: '#94a3b8' },
  { id: 'jade', name: 'Ngọc Linh Căn', col: '#10b981', hi: '#a7f3d0' },
  { id: 'amber', name: 'Hổ Phách', col: '#f59e0b', hi: '#fef08a' },
  { id: 'crimson', name: 'Đỏ Huyết', col: '#ef4444', hi: '#fecaca' },
  { id: 'violet', name: 'Tím Lôi', col: '#8b5cf6', hi: '#ddd6fe' },
  { id: 'ice', name: 'Lam Băng', col: '#0ea5e9', hi: '#bae6fd' },
  { id: 'gold', name: 'Hoàng Kim', col: '#eab308', hi: '#fef9c3' },
  { id: 'silver', name: 'Bạch Ngân', col: '#94a3b8', hi: '#ffffff' },
];

export const MARKS: ForeheadMark[] = [
  { id: 'none', name: 'Không', col: '#000', glow: '#000' },
  { id: 'dot', name: 'Chu Sa', col: '#ef4444', glow: '#fca5a5' },
  { id: 'lotus', name: 'Sen Ngọc', col: '#14b8a6', glow: '#99f6e4' },
  { id: 'bolt', name: 'Ấn Lôi Vân', col: '#a855f7', glow: '#e9d5ff' },
  { id: 'eye', name: 'Thiên Nhãn', col: '#eab308', glow: '#fef08a' },
];

export const HAIR_STYLES: { id: HeroConfig['hairStyle']; name: string }[] = [
  { id: 'bun', name: 'Búi Phàm Nhân' },
  { id: 'ponytail', name: 'Đuôi Ngựa Bay' },
  { id: 'flowing', name: 'Tóc Dài Tiên' },
  { id: 'wild', name: 'Bờm Chiến Thần' },
];

export const HAIR_COLORS: HairColor[] = [
  { id: 'black', name: 'Đen Huyền (Gốc)', hi: [96, 110, 134], mid: [44, 52, 68], sh: [20, 24, 34], swatch: '#283142' },
  { id: 'white', name: 'Bạch Phát', hi: [248, 250, 255], mid: [200, 212, 228], sh: [122, 136, 158], swatch: '#dce6f2' },
  { id: 'azure', name: 'Ngân Lam', hi: [130, 205, 252], mid: [46, 112, 214], sh: [24, 52, 118], swatch: '#3b82f6' },
  { id: 'crimson', name: 'Chu Sa', hi: [246, 128, 128], mid: [188, 38, 46], sh: [98, 18, 26], swatch: '#dc2626' },
  { id: 'gold', name: 'Hoàng Kim', hi: [252, 228, 128], mid: [198, 146, 26], sh: [108, 70, 14], swatch: '#d99b1a' },
  { id: 'violet', name: 'Tím U Minh', hi: [202, 156, 252], mid: [118, 52, 204], sh: [56, 22, 108], swatch: '#8b5cf6' },
  { id: 'jade', name: 'Lục Ngọc', hi: [132, 236, 214], mid: [20, 148, 134], sh: [12, 78, 76], swatch: '#14b8a6' },
  { id: 'chestnut', name: 'Nâu Trầm', hi: [188, 136, 98], mid: [118, 72, 46], sh: [64, 36, 22], swatch: '#7c4a2d' },
];

export const HAT_ITEMS: { id: HeroConfig['hat']; name: string; rarity: string }[] = [
  { id: 'none', name: 'Không Mũ', rarity: '#94a3b8' },
  { id: 'mortal', name: 'Băng Trán Vải', rarity: '#cbd5e1' },
  { id: 'qingyun', name: 'Ngọc Quán', rarity: '#2dd4bf' },
  { id: 'flame', name: 'Kim Thiết Quan', rarity: '#f97316' },
  { id: 'shadow', name: 'Nón Lá Kiếm', rarity: '#a855f7' },
];

export const TOP_ITEMS: GearDef[] = [
  { id: 'mortal', name: 'Áo Vải Phàm Nhân', rarity: '#cbd5e1', desc: 'Áo vải thô cổ chéo + hồ lô lắc vật lý' },
  { id: 'qingyun', name: 'Thanh Vân Đạo Bào', rarity: '#2dd4bf', desc: 'Tay áo rộng viền mây vàng + ngọc bội' },
  { id: 'flame', name: 'Xích Viêm Chiến Giáp', rarity: '#f97316', desc: 'Giáp vảy đỏ + cầu vai đầu sư tử' },
  { id: 'shadow', name: 'U Minh Dạ Hành Y', rarity: '#a855f7', desc: 'Dạ y tím đen + phi đao cài hông' },
];

export const BOTTOM_ITEMS: GearDef[] = [
  { id: 'mortal', name: 'Quần Vải & Dép Cói', rarity: '#cbd5e1', desc: 'Quần vải xám + xà cạp + dép cói' },
  { id: 'qingyun', name: 'Hạ Bào Bạch Vân', rarity: '#2dd4bf', desc: 'Tà bào trắng viền vàng + hài ngọc' },
  { id: 'flame', name: 'Giáp Chân Thiết Viêm', rarity: '#f97316', desc: 'Quần giáp đen + giáp ống chân đỏ vàng' },
  { id: 'shadow', name: 'Quần Bó U Minh', rarity: '#a855f7', desc: 'Quần bó đêm tối + ủng vải ẩn ảnh' },
];

export const CAPE_ITEMS: CapeDef[] = [
  { id: 'none', name: 'Không Phi Phong', rarity: '#94a3b8', style: 'none', mid: '#000', hi: '#000', sh: '#000', trim: '#000' },
  { id: 'crimson', name: 'Phi Phong Chu Sa', rarity: '#f43f5e', style: 'cape', mid: '#a81c22', hi: '#dc3545', sh: '#5e0d12', trim: '#eab308' },
  { id: 'cloud', name: 'Choàng Bạch Vân', rarity: '#2dd4bf', style: 'cape', mid: '#cbd5e1', hi: '#f8fafc', sh: '#64748b', trim: '#14b8a6' },
  { id: 'tattered', name: 'Choàng Hắc Ám', rarity: '#a855f7', style: 'tattered', mid: '#231942', hi: '#4c2a85', sh: '#110b24', trim: '#c084fc' },
  { id: 'ribbon', name: 'Dải Lụa Tiên Khí', rarity: '#38bdf8', style: 'ribbon', mid: '#2dd4bf', hi: '#ccfbf1', sh: '#0f766e', trim: '#fde047' },
];

export const WEAPON_ITEMS: WeaponDef[] = [
  { id: 'none', name: 'Tay Không (Linh Khí)', rarity: '#5eead4', glow: '#34d399', scale: 1, kind: 'bare', weaponClass: 'sword' },
  { id: 'iron', name: 'Phàm Thiết Kiếm', rarity: '#cbd5e1', glow: '#94a3b8', scale: 0.72, kind: 'sword', weaponClass: 'sword' },
  { id: 'jade', name: 'Thanh Trúc Phi Kiếm', rarity: '#2dd4bf', glow: '#5eead4', scale: 0.74, kind: 'sword', weaponClass: 'sword' },
  { id: 'flame', name: 'Liệt Hỏa Trọng Kiếm', rarity: '#f97316', glow: '#fb923c', scale: 0.82, kind: 'greatsword', weaponClass: 'sword' },
  { id: 'bow_wood', name: 'Phàm Mộc Cung', rarity: '#cbd5e1', glow: '#5eead4', scale: 0.68, kind: 'bow', weaponClass: 'bow' },
  { id: 'bow_jade', name: 'Thanh Vân Linh Cung', rarity: '#2dd4bf', glow: '#38bdf8', scale: 0.70, kind: 'bow', weaponClass: 'bow' },
  { id: 'spear', name: 'Phá Thiên Long Thương', rarity: '#38bdf8', glow: '#38bdf8', scale: 0.92, kind: 'spear', weaponClass: 'spear' },
];

export const CLASS_META: Record<WeaponClass, { label: string; defaultWeapon: WeaponId; desc: string }> = {
  sword: { label: 'Kiếm Tu (Sword)', defaultWeapon: 'iron', desc: 'Combo 3 nhịp chém xoay cổ tay + Phản đòn + Xoay Kiếm Khí' },
  bow: { label: 'Cung Tu (Bow)', defaultWeapon: 'bow_wood', desc: 'Kéo dây cung co giãn thật + Quỳ gối bắn tỉa IK + Bắn 3 tên liên châu' },
  spear: { label: 'Giáo Tu (Spear)', defaultWeapon: 'spear', desc: '2 tay IK khóa chặt thân thương + Hạ gối 95° đâm sâu + Quay thương bát tự' },
};

export const PRESETS: Record<string, HeroConfig> = {
  mortalSword: {
    skin: 'natural', eyeStyle: 'sharp', eyeColor: 'jade', mark: 'none',
    hairStyle: 'bun', hairColor: 'black', hat: 'mortal', hideHat: false,
    top: 'mortal', bottom: 'mortal', cape: 'none', weapon: 'iron',
  },
  mortalBow: {
    skin: 'natural', eyeStyle: 'sharp', eyeColor: 'jade', mark: 'none',
    hairStyle: 'ponytail', hairColor: 'black', hat: 'mortal', hideHat: false,
    top: 'mortal', bottom: 'mortal', cape: 'none', weapon: 'bow_wood',
  },
  mortalSpear: {
    skin: 'natural', eyeStyle: 'fierce', eyeColor: 'amber', mark: 'none',
    hairStyle: 'bun', hairColor: 'black', hat: 'mortal', hideHat: false,
    top: 'mortal', bottom: 'mortal', cape: 'none', weapon: 'spear',
  },
  qingyun: {
    skin: 'jade', eyeStyle: 'phoenix', eyeColor: 'jade', mark: 'lotus',
    hairStyle: 'flowing', hairColor: 'white', hat: 'qingyun', hideHat: false,
    top: 'qingyun', bottom: 'qingyun', cape: 'ribbon', weapon: 'bow_jade',
  },
  flame: {
    skin: 'honey', eyeStyle: 'fierce', eyeColor: 'amber', mark: 'eye',
    hairStyle: 'wild', hairColor: 'crimson', hat: 'flame', hideHat: false,
    top: 'flame', bottom: 'flame', cape: 'crimson', weapon: 'flame',
  },
  shadow: {
    skin: 'ivory', eyeStyle: 'sharp', eyeColor: 'violet', mark: 'bolt',
    hairStyle: 'ponytail', hairColor: 'violet', hat: 'shadow', hideHat: false,
    top: 'shadow', bottom: 'shadow', cape: 'tattered', weapon: 'spear',
  },
};

export function getSkin(id: string): SkinTone {
  return SKIN_TONES.find((x) => x.id === id) ?? SKIN_TONES[0];
}
export function getHairColor(id: string): HairColor {
  return HAIR_COLORS.find((x) => x.id === id) ?? HAIR_COLORS[0];
}
export function getEyeColor(id: string): EyeColor {
  return EYE_COLORS.find((x) => x.id === id) ?? EYE_COLORS[0];
}
export function getMark(id: string): ForeheadMark {
  return MARKS.find((x) => x.id === id) ?? MARKS[0];
}
export function getCape(id: string): CapeDef {
  return CAPE_ITEMS.find((x) => x.id === id) ?? CAPE_ITEMS[0];
}
export function getWeapon(id: WeaponId): WeaponDef {
  return WEAPON_ITEMS.find((x) => x.id === id) ?? WEAPON_ITEMS[0];
}
