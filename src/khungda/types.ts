export type WeaponType = 'sword' | 'spear' | 'bow' | 'unarmed';
export type RealmTier = 'pham' | 'luyen_khi' | 'ket_dan' | 'hoa_than';
export type ActionId = 'idle' | 'run' | 'combo' | 'ultimate' | 'parry' | 'hover';
export type ViewMode = 'skin' | 'gray' | 'split';
export type RenderStyle = 'hd2d' | 'pixel256' | 'pixel180';
export type HandGrip = 'open' | 'fist' | 'grip' | 'sword_seal' | 'bow_draw';
export type FaceExpr = 'calm' | 'focus' | 'fierce' | 'serene';
export type VfxEventType =
  | 'slash'
  | 'heavy_slash'
  | 'thrust'
  | 'arrow'
  | 'volley'
  | 'phoenix_arrow'
  | 'palm'
  | 'taiji_blast'
  | 'sword_rain'
  | 'dragon_slam'
  | 'parry_spark';

export type SlotId =
  | 'hair_back'
  | 'cape_back'
  | 'arm_far_upper'
  | 'arm_far_lower'
  | 'hand_far'
  | 'leg_far_thigh'
  | 'leg_far_shin'
  | 'foot_far'
  | 'torso'
  | 'hips'
  | 'neck'
  | 'head'
  | 'hair_front'
  | 'helmet'
  | 'leg_near_thigh'
  | 'leg_near_shin'
  | 'foot_near'
  | 'weapon_main'
  | 'arm_near_upper'
  | 'arm_near_lower'
  | 'pauldron_near'
  | 'hand_near';

export type CustomSlotKey = 'weapon_main' | 'helmet' | 'torso' | 'pauldron_near' | 'head';

export interface PartAttachment {
  slot: SlotId;
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  pivotX: number;
  pivotY: number;
  /** Supersampling ratio used when baking canvas (e.g. 2 = 2px per rig unit) */
  dpr: number;
  jointCapR: number;
  isCustom?: boolean;
  customScale?: number;
  customOx?: number;
  customOy?: number;
}

export interface EquipLoadout {
  headgear: RealmTier;
  armor: RealmTier;
  pants: RealmTier;
  weaponType: WeaponType;
  weaponTier: 0 | 1 | 2;
  realmAura: RealmTier;
}

export interface Pose {
  /** Root offset relative to home stance (+X right toward dummy, +Y down) */
  x: number;
  y: number;
  /** Pelvis/root tilt in degrees */
  pelvis: number;
  /** Spine bend (distributed across 6 Bézier vertebrae) in degrees */
  sp: number;
  /** Chest twist/tilt in degrees */
  ch: number;
  /** Neck bend in degrees */
  nk: number;
  /** Head tilt in degrees */
  hd: number;
  /** Near / far clavicle elevation & protraction offsets */
  clavN: [number, number];
  clavF: [number, number];
  /** Near arm [shoulderDeg, elbowDeg, wristDeg] (0 = down, + = forward/up toward +X) */
  aN: [number, number, number];
  /** Far arm [shoulderDeg, elbowDeg, wristDeg] */
  aF: [number, number, number];
  /** Near leg [hipDeg, kneeDeg, ankleDeg] (0 = straight down, + = forward) */
  lN: [number, number, number];
  /** Far leg [hipDeg, kneeDeg, ankleDeg] */
  lF: [number, number, number];
  /** Toe bend degrees */
  toeN: number;
  toeF: number;
  /** Weapon local angle relative to gripping hand in degrees */
  w: number;
  /** Bow draw tension 0..1 */
  bowPull: number;
  /** Hand grip styles */
  gripN: HandGrip;
  gripF: HandGrip;
  /** Facial expression */
  expr: FaceExpr;
  /** IK mode for off-hand or two-handed grip */
  ikMode: 'none' | 'spear_2h' | 'bow_draw' | 'sword_2h';
  /** Levitating on flying sword beneath feet */
  rideSword?: boolean;
  /** Sword halo behind back (0..7 visible spirit swords) */
  swordHalo?: number;
  /** Taiji seal in front */
  taijiSeal?: number;
}

export interface Keyframe {
  d: number;
  ease: 'io' | 'snap' | 'out' | 'back' | 'lin';
  pose: Pose;
  hit?: boolean;
  dmgMul?: number;
  trail?: boolean;
  vfx?: VfxEventType;
  hitStop?: number;
  shake?: number;
  smear?: boolean;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface RigJoints {
  // Root & Spine (8 joints: pelvis + 6 Bézier spine + chest)
  pelvis: Vec2;
  spine: Vec2[]; // 6 segments -> 7 points including pelvis..chest
  chest: Vec2;
  // Neck & Head (4 joints: neckBase, neckMid, headBase, headCenter, headTop)
  neckBase: Vec2;
  neckMid: Vec2;
  headBase: Vec2;
  headCenter: Vec2;
  headTop: Vec2;
  // Dual Clavicles (2 joints)
  clavN: Vec2;
  clavF: Vec2;
  // Near Arm (6 joints: sh, el, wr, palm, fingerTip, thumbTip)
  shN: Vec2;
  elN: Vec2;
  wrN: Vec2;
  hdN: Vec2;
  fgN: Vec2;
  thN: Vec2;
  // Far Arm (6 joints)
  shF: Vec2;
  elF: Vec2;
  wrF: Vec2;
  hdF: Vec2;
  fgF: Vec2;
  thF: Vec2;
  // Near Leg (6 joints: hip, knee, ankle, heel, ball, toe)
  hipN: Vec2;
  knN: Vec2;
  anN: Vec2;
  hlN: Vec2;
  blN: Vec2;
  toN: Vec2;
  // Far Leg (6 joints)
  hipF: Vec2;
  knF: Vec2;
  anF: Vec2;
  hlF: Vec2;
  blF: Vec2;
  toF: Vec2;
  // Weapon (3 joints: grip, mid, tip + pommel)
  wGrip: Vec2;
  wMid: Vec2;
  wTip: Vec2;
  wPommel: Vec2;
  wAngle: number;
  // Bow string points when weaponType === 'bow'
  bowTop?: Vec2;
  bowBot?: Vec2;
  bowNock?: Vec2;
  // Key angles (radians, Canvas +X=0, +Y=PI/2)
  pelvisRad: number;
  torsoRad: number;
  neckRad: number;
  headRad: number;
  // Active poses metadata
  gripN: HandGrip;
  gripF: HandGrip;
  expr: FaceExpr;
  bowPull: number;
  rideSword: boolean;
  swordHalo: number;
  taijiSeal: number;
}

export const REALM_LABELS: Record<RealmTier, string> = {
  pham: 'Phàm Nhân',
  luyen_khi: 'Luyện Khí',
  ket_dan: 'Kết Đan',
  hoa_than: 'Hóa Thần',
};

export const WEAPON_TYPE_LABELS: Record<WeaponType, string> = {
  sword: 'Kiếm Tu',
  spear: 'Thương Tu',
  bow: 'Cung Tu',
  unarmed: 'Tay Không',
};

export const WEAPON_TIER_NAMES: Record<WeaponType, [string, string, string]> = {
  sword: ['Thiết Kiếm (Phàm)', 'Thanh Phong Linh Kiếm', 'Hiên Viên Tiên Kiếm'],
  spear: ['Mộc Thương Đầu Sắt', 'Hàn Băng Ngân Thương', 'Phần Thiên Long Thương'],
  bow: ['Cung Sừng Thợ Săn', 'Lưu Quang Linh Cung', 'Xạ Nhật Phượng Cung'],
  unarmed: ['Quyền Bọc Vải (Phàm)', 'Hộ Uyển Hàn Thiết', 'Cửu Dương Tiên Thủ'],
};

export const CUSTOM_SLOT_LABELS: Record<CustomSlotKey, string> = {
  weapon_main: 'Vũ Khí (weapon_main)',
  helmet: 'Mũ / Quan (helmet)',
  torso: 'Giáp Thân (torso)',
  pauldron_near: 'Cầu Vai (pauldron_near)',
  head: 'Khuôn Mặt / Đầu (head)',
};
