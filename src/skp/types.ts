export type SkpStyleId = 'pham' | 'luyen_khi' | 'ket_dan' | 'hoa_than' | 'knight';
export type SkpWeaponType = 'sword' | 'spear' | 'bow' | 'unarmed';
export type SkpAction = 'idle' | 'run' | 'combo' | 'ultimate' | 'hover';
export type SkpViewMode = 'pixel' | 'gray' | 'exploded';

export interface SkpLoadout {
  hat: SkpStyleId;
  body: SkpStyleId;
  weaponType: SkpWeaponType;
  weaponTier: 0 | 1 | 2;
}

export const STYLE_LABELS: Record<SkpStyleId, string> = {
  pham: 'Phàm Nhân',
  luyen_khi: 'Luyện Khí',
  ket_dan: 'Kết Đan',
  hoa_than: 'Hóa Thần',
  knight: 'Hiệp Sĩ (Mẫu SKP)',
};

export const HAT_LABELS: Record<SkpStyleId, string> = {
  pham: 'Tóc Băng Đỏ',
  luyen_khi: 'Ngọc Trâm',
  ket_dan: 'Tử Lôi Quan',
  hoa_than: 'Tiên Đế Miện',
  knight: 'Mũ Sắt SKP',
};

export const BODY_LABELS: Record<SkpStyleId, string> = {
  pham: 'Áo Bố Y',
  luyen_khi: 'Đạo Bào Ngọc',
  ket_dan: 'Lôi Giáp Tím',
  hoa_than: 'Tiên Đế Bào',
  knight: 'Giáp Khăn Đỏ',
};

export const WEAPON_LABELS: Record<SkpWeaponType, string> = {
  sword: 'Kiếm Tu',
  spear: 'Thương Tu',
  bow: 'Cung Tu',
  unarmed: 'Tay Không',
};

export const WEAPON_NAMES: Record<SkpWeaponType, [string, string, string]> = {
  sword: ['Thiết Kiếm', 'Thanh Phong Kiếm', 'Hiên Viên Tiên Kiếm'],
  spear: ['Mộc Thương', 'Hàn Băng Thương', 'Long Viêm Thương'],
  bow: ['Cung Sừng', 'Lưu Quang Cung', 'Phượng Hoàng Cung'],
  unarmed: ['Tay Trần', 'Hộ Uyển Sắt', 'Cửu Dương Thủ'],
};

export const ACTION_LABELS: Record<SkpAction, string> = {
  idle: 'Đứng Thở',
  run: 'Chạy Nhanh',
  combo: 'Liên Chiêu 3 Đòn',
  ultimate: 'Tuyệt Kỹ Tu Tiên',
  hover: 'Đạp Kiếm / Lơ Lửng',
};
