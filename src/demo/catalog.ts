export type Gender = 'male' | 'female';
export type WeaponKind = 'sword' | 'greatsword' | 'dual' | 'spear';

export interface Palette3 {
  id: string;
  name: string;
  hi: string;
  mid: string;
  sh: string;
}

export interface EyeColorOpt {
  id: string;
  name: string;
  col: string;
  hi: string;
}

export interface MarkOpt {
  id: string;
  name: string;
  col: string;
}

export interface HatItem {
  id: string;
  name: string;
  rarity: string;
  hi: string;
  mid: string;
  sh: string;
  trim: string;
  metal?: boolean;
}

export interface TopItem {
  id: string;
  name: string;
  rarity: string;
  hi: string;
  mid: string;
  sh: string;
  trim: string;
  sleeve: 'narrow' | 'wide' | 'armor';
  metal: boolean;
}

export interface BottomItem {
  id: string;
  name: string;
  rarity: string;
  hi: string;
  mid: string;
  sh: string;
  boot: string;
  skirt: boolean;
  metal: boolean;
}

export interface CapeItem {
  id: string;
  name: string;
  rarity: string;
  hi: string;
  mid: string;
  sh: string;
  trim: string;
  style: 'none' | 'cape' | 'tattered' | 'ribbon' | 'wings';
}

export interface WeaponItem {
  id: string;
  name: string;
  rarity: string;
  kind: WeaponKind;
  blade: string;
  edge: string;
  guard: string;
  hilt: string;
  glow: string;
}

export interface HeroConfig {
  gender: Gender;
  skin: string;
  eyeStyle: 'sharp' | 'phoenix' | 'calm' | 'fierce' | 'fox';
  eyeColor: string;
  mark: string;
  hairStyle: 'ponytail' | 'flowing' | 'topknot' | 'assassin' | 'twintails' | 'wild';
  hairColor: string;
  hat: string;
  hideHat: boolean;
  top: string;
  bottom: string;
  cape: string;
  weapon: string;
}

export const SKIN_TONES: Palette3[] = [
  { id: 'jade', name: 'Bạch Ngọc', hi: '#ffe9d8', mid: '#f3caa2', sh: '#c7936c' },
  { id: 'ivory', name: 'Ngà Sáng', hi: '#ffdfb8', mid: '#e5b384', sh: '#b47e53' },
  { id: 'warm', name: 'Tự Nhiên', hi: '#f2c295', mid: '#d49868', sh: '#9e663d' },
  { id: 'honey', name: 'Mật Ong', hi: '#dfa472', mid: '#ba7a4b', sh: '#854e2a' },
  { id: 'bronze', name: 'Đồng Cổ', hi: '#bc8458', mid: '#945d36', sh: '#64391c' },
];

export const EYE_STYLES: { id: HeroConfig['eyeStyle']; name: string }[] = [
  { id: 'sharp', name: 'Kiếm Mi' },
  { id: 'phoenix', name: 'Phượng Nhãn' },
  { id: 'calm', name: 'Đạo Tâm' },
  { id: 'fierce', name: 'Lôi Đồng' },
  { id: 'fox', name: 'Mị Hồ' },
];

export const EYE_COLORS: EyeColorOpt[] = [
  { id: 'ink', name: 'Đen Mực', col: '#182032', hi: '#94a3b8' },
  { id: 'jade', name: 'Ngọc Bích', col: '#0d9488', hi: '#5eead4' },
  { id: 'amber', name: 'Hổ Phách', col: '#d97706', hi: '#fde047' },
  { id: 'crimson', name: 'Đỏ Huyết', col: '#dc2626', hi: '#fca5a5' },
  { id: 'violet', name: 'Tím Lôi', col: '#7c3aed', hi: '#d8b4fe' },
  { id: 'ice', name: 'Lam Băng', col: '#0284c7', hi: '#7dd3fc' },
  { id: 'gold', name: 'Hoàng Kim', col: '#ca8a04', hi: '#fef08a' },
  { id: 'silver', name: 'Bạch Ngân', col: '#64748b', hi: '#f1f5f9' },
];

export const MARKS: MarkOpt[] = [
  { id: 'none', name: 'Không', col: '#000000' },
  { id: 'dot', name: 'Chu Sa', col: '#ef4444' },
  { id: 'lotus', name: 'Sen Ngọc', col: '#2dd4bf' },
  { id: 'bolt', name: 'Lôi Vân', col: '#a855f7' },
  { id: 'eye', name: 'Thiên Nhãn', col: '#facc15' },
];

export const HAIR_STYLES: { id: HeroConfig['hairStyle']; name: string }[] = [
  { id: 'ponytail', name: 'Buộc Cao' },
  { id: 'flowing', name: 'Tóc Dài' },
  { id: 'topknot', name: 'Búi Đạo' },
  { id: 'assassin', name: 'Mái Xéo' },
  { id: 'twintails', name: 'Song Vĩ' },
  { id: 'wild', name: 'Bờm Chiến' },
];

export const HAIR_COLORS: Palette3[] = [
  { id: 'black', name: 'Đen Huyền', hi: '#475569', mid: '#1e293b', sh: '#0b1120' },
  { id: 'white', name: 'Bạch Tuyết', hi: '#ffffff', mid: '#cbd5e1', sh: '#7c8ba1' },
  { id: 'azure', name: 'Ngân Lam', hi: '#7dd3fc', mid: '#2563eb', sh: '#172554' },
  { id: 'crimson', name: 'Chu Sa', hi: '#fca5a5', mid: '#dc2626', sh: '#7f1d1d' },
  { id: 'gold', name: 'Hoàng Kim', hi: '#fef08a', mid: '#ca8a04', sh: '#713f12' },
  { id: 'violet', name: 'Tím U Minh', hi: '#d8b4fe', mid: '#7c3aed', sh: '#3b0764' },
  { id: 'jade', name: 'Lục Ngọc', hi: '#99f6e4', mid: '#0d9488', sh: '#115e59' },
  { id: 'chestnut', name: 'Nâu Trầm', hi: '#d6a47c', mid: '#7c4a2d', sh: '#452414' },
];

export const HATS: HatItem[] = [
  { id: 'none', name: 'Không Mũ', rarity: '#94a3b8', hi: '#000', mid: '#000', sh: '#000', trim: '#000' },
  { id: 'crown_jade', name: 'Ngọc Quán', rarity: '#2dd4bf', hi: '#ccfbf1', mid: '#14b8a6', sh: '#0f766e', trim: '#fde047', metal: true },
  { id: 'bamboo', name: 'Nón Lá Kiếm', rarity: '#a3e635', hi: '#fef08a', mid: '#ca8a04', sh: '#713f12', trim: '#dc2626' },
  { id: 'crown_gold', name: 'Kim Quan', rarity: '#facc15', hi: '#fef9c3', mid: '#eab308', sh: '#a16207', trim: '#ef4444', metal: true },
  { id: 'headband', name: 'Băng Trán Ảnh', rarity: '#a855f7', hi: '#c084fc', mid: '#581c87', sh: '#2e1065', trim: '#38bdf8' },
  { id: 'helm', name: 'Chiến Khôi', rarity: '#fb7185', hi: '#e2e8f0', mid: '#64748b', sh: '#1e293b', trim: '#f59e0b', metal: true },
];

export const TOPS: TopItem[] = [
  { id: 'novice', name: 'Áo Vải Tân Thủ', rarity: '#94a3b8', hi: '#cbd5e1', mid: '#8b9ab0', sh: '#475569', trim: '#854d0e', sleeve: 'narrow', metal: false },
  { id: 'qingyun', name: 'Thanh Vân Đạo Bào', rarity: '#2dd4bf', hi: '#f0fdfa', mid: '#a7f3d0', sh: '#0d9488', trim: '#eab308', sleeve: 'wide', metal: false },
  { id: 'flame', name: 'Xích Viêm Trọng Giáp', rarity: '#f97316', hi: '#fca5a5', mid: '#b91c1c', sh: '#5c0b0b', trim: '#facc15', sleeve: 'armor', metal: true },
  { id: 'shadow', name: 'U Minh Dạ Hành Y', rarity: '#a855f7', hi: '#475569', mid: '#1e1b4b', sh: '#09081b', trim: '#c084fc', sleeve: 'narrow', metal: false },
  { id: 'dragon', name: 'Kim Long Chiến Bào', rarity: '#facc15', hi: '#fef08a', mid: '#d97706', sh: '#78350f', trim: '#38bdf8', sleeve: 'armor', metal: true },
  { id: 'frost', name: 'Huyền Băng Tiên Y', rarity: '#38bdf8', hi: '#e0f2fe', mid: '#38bdf8', sh: '#0369a1', trim: '#f8fafc', sleeve: 'wide', metal: false },
];

export const BOTTOMS: BottomItem[] = [
  { id: 'cloth', name: 'Quần Vải & Hài Cỏ', rarity: '#94a3b8', hi: '#94a3b8', mid: '#475569', sh: '#1e293b', boot: '#78350f', skirt: false, metal: false },
  { id: 'robe_white', name: 'Hạ Bào Bạch Vân', rarity: '#2dd4bf', hi: '#f8fafc', mid: '#cbd5e1', sh: '#64748b', boot: '#0f766e', skirt: true, metal: false },
  { id: 'iron', name: 'Giáp Chân Thiết Viêm', rarity: '#f97316', hi: '#cbd5e1', mid: '#475569', sh: '#0f172a', boot: '#b91c1c', skirt: false, metal: true },
  { id: 'stealth', name: 'Quần Bó U Minh', rarity: '#a855f7', hi: '#312e81', mid: '#1e1b4b', sh: '#09091a', boot: '#6d28d9', skirt: false, metal: false },
  { id: 'jade_skirt', name: 'Chiến Váy Băng Ngọc', rarity: '#38bdf8', hi: '#bae6fd', mid: '#0284c7', sh: '#0c4a6e', boot: '#e2e8f0', skirt: true, metal: false },
  { id: 'gold_greave', name: 'Giáp Hài Kim Long', rarity: '#facc15', hi: '#fef08a', mid: '#b45309', sh: '#451a03', boot: '#eab308', skirt: true, metal: true },
];

export const CAPES: CapeItem[] = [
  { id: 'none', name: 'Không Phi Phong', rarity: '#94a3b8', hi: '#000', mid: '#000', sh: '#000', trim: '#000', style: 'none' },
  { id: 'crimson', name: 'Phi Phong Chu Sa', rarity: '#f43f5e', hi: '#f87171', mid: '#b91c1c', sh: '#7f1d1d', trim: '#fde047', style: 'cape' },
  { id: 'cloud', name: 'Choàng Bạch Vân', rarity: '#2dd4bf', hi: '#f8fafc', mid: '#cbd5e1', sh: '#64748b', trim: '#2dd4bf', style: 'cape' },
  { id: 'tattered', name: 'Choàng Hắc Ám Rách', rarity: '#a855f7', hi: '#6d28d9', mid: '#1e1b4b', sh: '#09071a', trim: '#c084fc', style: 'tattered' },
  { id: 'ribbon', name: 'Dải Lụa Tiên Khí', rarity: '#38bdf8', hi: '#ccfbf1', mid: '#2dd4bf', sh: '#0f766e', trim: '#fef08a', style: 'ribbon' },
  { id: 'wings', name: 'Linh Vũ Hóa Thần', rarity: '#facc15', hi: '#fef08a', mid: '#38bdf8', sh: '#1d4ed8', trim: '#ffffff', style: 'wings' },
];

export const WEAPONS: WeaponItem[] = [
  { id: 'bamboo', name: 'Thanh Trúc Phi Kiếm', rarity: '#2dd4bf', kind: 'sword', blade: '#2dd4bf', edge: '#f0fdfa', guard: '#eab308', hilt: '#78350f', glow: '#5eead4' },
  { id: 'flame_great', name: 'Liệt Hỏa Trọng Kiếm', rarity: '#f97316', kind: 'greatsword', blade: '#f97316', edge: '#fef08a', guard: '#b91c1c', hilt: '#451a03', glow: '#fb923c' },
  { id: 'thunder', name: 'Huyền Lôi Song Đao', rarity: '#a855f7', kind: 'dual', blade: '#c084fc', edge: '#f5f3ff', guard: '#38bdf8', hilt: '#1e1b4b', glow: '#a855f7' },
  { id: 'spear', name: 'Phá Thiên Long Thương', rarity: '#facc15', kind: 'spear', blade: '#7dd3fc', edge: '#ffffff', guard: '#facc15', hilt: '#7c2d12', glow: '#38bdf8' },
];

export const PRESETS: Record<string, HeroConfig> = {
  novice: {
    gender: 'male', skin: 'warm', eyeStyle: 'sharp', eyeColor: 'ink', mark: 'none',
    hairStyle: 'topknot', hairColor: 'black', hat: 'none', hideHat: false,
    top: 'novice', bottom: 'cloth', cape: 'none', weapon: 'bamboo',
  },
  jade: {
    gender: 'female', skin: 'jade', eyeStyle: 'phoenix', eyeColor: 'jade', mark: 'lotus',
    hairStyle: 'flowing', hairColor: 'white', hat: 'crown_jade', hideHat: false,
    top: 'qingyun', bottom: 'robe_white', cape: 'ribbon', weapon: 'bamboo',
  },
  flame: {
    gender: 'male', skin: 'honey', eyeStyle: 'fierce', eyeColor: 'amber', mark: 'eye',
    hairStyle: 'wild', hairColor: 'crimson', hat: 'helm', hideHat: false,
    top: 'flame', bottom: 'iron', cape: 'crimson', weapon: 'flame_great',
  },
  shadow: {
    gender: 'male', skin: 'ivory', eyeStyle: 'fox', eyeColor: 'violet', mark: 'bolt',
    hairStyle: 'assassin', hairColor: 'violet', hat: 'bamboo', hideHat: false,
    top: 'shadow', bottom: 'stealth', cape: 'tattered', weapon: 'thunder',
  },
  dragon: {
    gender: 'female', skin: 'jade', eyeStyle: 'sharp', eyeColor: 'gold', mark: 'lotus',
    hairStyle: 'ponytail', hairColor: 'azure', hat: 'crown_gold', hideHat: false,
    top: 'dragon', bottom: 'gold_greave', cape: 'wings', weapon: 'spear',
  },
};

export interface ResolvedHero {
  cfg: HeroConfig;
  skin: Palette3;
  eyeCol: EyeColorOpt;
  mark: MarkOpt;
  hairCol: Palette3;
  hat: HatItem;
  top: TopItem;
  bottom: BottomItem;
  cape: CapeItem;
  weapon: WeaponItem;
}

export function resolveHero(cfg: HeroConfig): ResolvedHero {
  return {
    cfg,
    skin: SKIN_TONES.find((x) => x.id === cfg.skin) ?? SKIN_TONES[0],
    eyeCol: EYE_COLORS.find((x) => x.id === cfg.eyeColor) ?? EYE_COLORS[0],
    mark: MARKS.find((x) => x.id === cfg.mark) ?? MARKS[0],
    hairCol: HAIR_COLORS.find((x) => x.id === cfg.hairColor) ?? HAIR_COLORS[0],
    hat: cfg.hideHat ? HATS[0] : (HATS.find((x) => x.id === cfg.hat) ?? HATS[0]),
    top: TOPS.find((x) => x.id === cfg.top) ?? TOPS[0],
    bottom: BOTTOMS.find((x) => x.id === cfg.bottom) ?? BOTTOMS[0],
    cape: CAPES.find((x) => x.id === cfg.cape) ?? CAPES[0],
    weapon: WEAPONS.find((x) => x.id === cfg.weapon) ?? WEAPONS[0],
  };
}
