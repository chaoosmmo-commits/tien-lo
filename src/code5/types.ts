export type CodeTier = 1 | 2 | 3 | 4 | 5;
export type WeaponKind = 'sword' | 'bow' | 'spear';
export type OutfitId = 'mortal' | 'qingyun' | 'flame' | 'shadow';
export type MoveId =
  | 'idle'
  | 'run'
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'skill'
  | 'dodge'
  | 'parry'
  | 'jump';

export interface OutfitPalette {
  id: OutfitId;
  name: string;
  title: string;
  skin: string;
  skinSh: string;
  hair: string;
  hairHi: string;
  eye: string;
  eyeHi: string;
  robe: string;
  robeHi: string;
  robeSh: string;
  inner: string;
  trim: string;
  sash: string;
  pants: string;
  pantsSh: string;
  wrap: string;
  boot: string;
  cape: string;
  capeTrim: string;
  glow: string;
  glowCore: string;
  hatStyle: 'band' | 'crown' | 'helm' | 'bamboo';
  hasGourd: boolean;
  hasPauldrons: boolean;
}

export const OUTFITS: Record<OutfitId, OutfitPalette> = {
  mortal: {
    id: 'mortal',
    name: 'Phàm Nhân',
    title: 'Phàm Nhân Mới Thức Tỉnh Linh Căn',
    skin: '#e5a882',
    skinSh: '#b87654',
    hair: '#1f2636',
    hairHi: '#4a5a78',
    eye: '#10b981',
    eyeHi: '#a7f3d0',
    robe: '#d6ccb8',
    robeHi: '#efe9db',
    robeSh: '#9a8e79',
    inner: '#3a4a63',
    trim: '#4a5d7a',
    sash: '#4b6584',
    pants: '#3f4756',
    pantsSh: '#252b36',
    wrap: '#6e655a',
    boot: '#8c694a',
    cape: '#52657a',
    capeTrim: '#5eead4',
    glow: '#34d399',
    glowCore: '#ecfdf5',
    hatStyle: 'band',
    hasGourd: true,
    hasPauldrons: false,
  },
  qingyun: {
    id: 'qingyun',
    name: 'Thanh Vân',
    title: 'Trúc Cơ · Thanh Vân Đạo Bào',
    skin: '#f2c2a2',
    skinSh: '#c99070',
    hair: '#dce6f5',
    hairHi: '#ffffff',
    eye: '#14b8a6',
    eyeHi: '#ccfbf1',
    robe: '#e2f1ef',
    robeHi: '#ffffff',
    robeSh: '#8fb9b4',
    inner: '#115e59',
    trim: '#eab308',
    sash: '#0d9488',
    pants: '#1b3a4b',
    pantsSh: '#0f222e',
    wrap: '#cbd5e1',
    boot: '#1e3a5f',
    cape: '#2dd4bf',
    capeTrim: '#fde047',
    glow: '#2dd4bf',
    glowCore: '#f0fdfa',
    hatStyle: 'crown',
    hasGourd: false,
    hasPauldrons: false,
  },
  flame: {
    id: 'flame',
    name: 'Xích Viêm',
    title: 'Kết Đan · Xích Viêm Chiến Giáp',
    skin: '#d9966c',
    skinSh: '#a16341',
    hair: '#991b1b',
    hairHi: '#f87171',
    eye: '#f59e0b',
    eyeHi: '#fef08a',
    robe: '#9f1d24',
    robeHi: '#dc2626',
    robeSh: '#590d12',
    inner: '#1e1b24',
    trim: '#f59e0b',
    sash: '#d97706',
    pants: '#221d28',
    pantsSh: '#120f17',
    wrap: '#7f1d1d',
    boot: '#451a03',
    cape: '#b91c1c',
    capeTrim: '#fbbf24',
    glow: '#fb923c',
    glowCore: '#fef9c3',
    hatStyle: 'helm',
    hasGourd: false,
    hasPauldrons: true,
  },
  shadow: {
    id: 'shadow',
    name: 'U Minh',
    title: 'Nguyên Anh · U Minh Dạ Hành Y',
    skin: '#e8b99c',
    skinSh: '#b08066',
    hair: '#3b1d66',
    hairHi: '#a78bfa',
    eye: '#a855f7',
    eyeHi: '#f3e8ff',
    robe: '#221b38',
    robeHi: '#3d3066',
    robeSh: '#120d21',
    inner: '#0f172a',
    trim: '#c084fc',
    sash: '#6d28d9',
    pants: '#171326',
    pantsSh: '#0b0814',
    wrap: '#312e81',
    boot: '#1e1b4b',
    cape: '#2e1065',
    capeTrim: '#e879f9',
    glow: '#c084fc',
    glowCore: '#faf5ff',
    hatStyle: 'bamboo',
    hasGourd: false,
    hasPauldrons: true,
  },
};

export interface TierSpec {
  tier: CodeTier;
  shortName: string;
  name: string;
  badge: string;
  refStyle: string;
  tech: string;
  strength: string;
  limit: string;
  tradeoff: string;
  is3D: boolean;
}

export const TIER_SPECS: TierSpec[] = [
  {
    tier: 1,
    shortName: 'Cấp 1 · Code Pixel',
    name: 'Cấp 1 — Procedural Pixel Art + Normal Rim-Light',
    badge: '160×210 Pixel · 1px Outline',
    refStyle: 'Katana ZERO · Blasphemous',
    tech: 'Rasterizer 100% code, 20 khớp 2D IK, tự động viền mực 1px & chiếu đèn động theo cạnh',
    strength: 'Siêu nhẹ (~30 KB), 60 FPS mọi điện thoại, đổi màu & giáp vô hạn tức thì',
    limit: 'Zoom sát mặt vẫn thấy tính hình học; xoay thân nằm trên mặt phẳng 2D',
    tradeoff: 'Đổi độ chi tiết cận cảnh lấy tốc độ tối đa và đúng chất pixel cổ điển',
    is3D: false,
  },
  {
    tier: 2,
    shortName: 'Cấp 2 · Ink Vector',
    name: 'Cấp 2 — HD-2D Painterly Vector + Uốn Lưới Lụa',
    badge: '4K Sắc Nét · Mesh Deform',
    refStyle: 'Nine Sols · Hollow Knight',
    tech: 'Đường cong Bezier thanh-đậm, tay áo & tà bào uốn cong liền mạch, mặt chớp mắt & nhíu mày',
    strength: 'Siêu sắc nét kể cả 4K, 0 hở khớp, biểu cảm mặt có hồn, lụa & tóc Verlet cực mượt',
    limit: 'Mang chất hoạt hình/thủy mặc 2D (không phải pixel), mỗi kiểu giáp mới tốn công vẽ code',
    tradeoff: 'Cực đẹp khi cận cảnh nhưng không xoay chiều sâu 3D thật như Cấp 3–5',
    is3D: false,
  },
  {
    tier: 3,
    shortName: 'Cấp 3 · Dead Cells 3D',
    name: 'Cấp 3 — Công Nghệ Dead Cells (3D Code → Pixel GLSL)',
    badge: '26 Khớp 3D · Sobel 1px',
    refStyle: 'Dead Cells (3D-to-Pixel)',
    tech: 'Xương 3D thật 26 khớp (Three.js 100% code) → GLSL Depth/Normal Outline 1px + 4-Step Cel Pixel',
    strength: 'Animation ĐỈNH NHẤT hệ Pixel: xoay vai, vặn hông 360°, 2 tay khóa giáo/cung có chiều sâu 3D thật!',
    limit: 'Zoom sát khuôn mặt 3D code nhìn tối giản kiểu Dead Cells (không tả thực từng nét cọ)',
    tradeoff: 'Tốn GPU hơn Cấp 1–2 một chút (vẫn 60 FPS) nhưng nâng tầm chuyển động gấp 3 lần',
    is3D: true,
  },
  {
    tier: 4,
    shortName: 'Cấp 4 · 3D Cel HD',
    name: 'Cấp 4 — Stylized 3D Cel-Shaded Tiên Hiệp (Full HD)',
    badge: '26 Khớp 3D · Cloth Vật Lý',
    refStyle: 'Hades · Tunic · Absolver',
    tech: 'Model 3D 100% code + Tà áo Cloth Verlet 3D + Inverse-Hull Ink Outline + Rim-Light Full HD',
    strength: 'Xoay camera 360° mượt 60–120 FPS, ánh sáng & kim loại lấp lánh thật, vải bay mềm 3D',
    limit: 'Hình khối cách điệu (không thể điêu khắc mặt rồng 50k đa giác như ZBrush/Blender)',
    tradeoff: 'Nặng GPU nhất trên máy yếu nếu vẽ đông quái; cần LOD thông minh khi vào game thật',
    is3D: true,
  },
  {
    tier: 5,
    shortName: 'Cấp 5 · Hybrid Trần',
    name: 'Cấp 5 — TRẦN TỐI ĐA: Hybrid 2.5D (3D + Face Shader + Morph)',
    badge: 'Pixel 1px ↔ Ink HD Morph',
    refStyle: 'Dead Cells × Nine Sols',
    tech: '26 Khớp 3D + Cloth + Texture Mặt Hoạt Hình (chớp mắt/cau mày) + Hoa Văn Ngọc Phát Sáng + Thanh Trượt Pixel↔HD',
    strength: 'Khắc phục nhược điểm mặt cứng của Cấp 3/4, chuyển mượt giữa Pixel Art & Ink HD chỉ bằng 1 thanh trượt!',
    limit: 'Đây là trần kỹ thuật cao nhất của 100% Code (muốn tả thực hơn nữa buộc phải dùng artist vẽ tay/Blender)',
    tradeoff: 'Công sức kiến trúc ban đầu cao nhất, nhưng xây xong 1 lần dùng cho toàn bộ nhân vật & Boss',
    is3D: true,
  },
];

export const WEAPON_LABELS: Record<WeaponKind, string> = {
  sword: 'Kiếm Tu (Sword)',
  bow: 'Cung Tu (Bow)',
  spear: 'Giáo Tu (Spear)',
};

export const MOVE_DURATIONS: Record<MoveId, number> = {
  idle: 2.0,
  run: 0.72,
  attack1: 0.52,
  attack2: 0.56,
  attack3: 0.78,
  skill: 1.05,
  dodge: 0.56,
  parry: 0.54,
  jump: 0.80,
};
