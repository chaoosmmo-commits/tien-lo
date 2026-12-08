// PIXELFX NEON v2.0 CORE PRIMITIVES ("Tứ Tượng Quang Phổ")
// 0% viền đen — 100% lõi color + light cộng sáng chuẩn src/pixelfx/core/ (lõi trắng nhiệt 1–2px + dải Neon bão hòa + hào quang glow/glowLine + tan đuôi Bayer 4x4).

import { clamp, TAU } from "./math.js";
import { hex, WHITE } from "./color.js";
import { sparkle } from "./sim.js";

/**
 * 5 bảng màu NEON chuẩn Ngự Phi Kiếm theo 5 Cảnh Giới (GIỮ LÕI NGỌC BÍCH xuyên suốt 5 cảnh giới,
 * tuyệt đối không dùng màu đen bùn làm viền ngoài!).
 */
export const NEON_NGU_PAL = [
  // 0: Luyện Khí Kỳ — Thanh Vân Ngọc Bích
  ["#0d9488", "#14b8a6", "#2dd4bf", "#5eead4", "#ccfbf1", "#ffffff"],
  // 1: Trúc Cơ Kỳ — Băng Ngọc Tam Tài (Ngọc Bích + Lam Băng điện)
  ["#0284c7", "#06b6d4", "#14b8a6", "#38bdf8", "#a5f3fc", "#ffffff"],
  // 2: Kết Đan Kỳ — Kim Ngọc Cửu Cung (Ngọc Bích + Hoàng Kim tôn quý)
  ["#0f766e", "#14b8a6", "#2dd4bf", "#f59e0b", "#fde047", "#ffffff"],
  // 3: Nguyên Anh Kỳ — Tử Ngọc Kiếm Vực (Tử Hà điện quang + lõi Thanh Ngọc)
  ["#6d28d9", "#0d9488", "#2dd4bf", "#c084fc", "#e9d5ff", "#ffffff"],
  // 4: Hóa Thần Kỳ — Tinh Ngọc Phá Giới (Tinh Không Lam Chàm + lõi Ngọc Bích + Sao Hoàng Kim)
  ["#2563eb", "#0d9488", "#22d3ee", "#818cf8", "#fde68a", "#ffffff"],
];

/**
 * 5 bảng màu NEON chuẩn Trọng Kiếm Tu ("Liệt Hỏa Trấn Càn Khôn") — GIỮ LÕI LIỆT HỎA–HOÀNG KIM xuyên suốt 5 cảnh giới, 0% bước bùn đen!
 */
export const NEON_HEAVY_PAL = [
  // 0: Luyện Khí — Đồng Hổ Phách Neon
  ["#c2410c", "#ea580c", "#f59e0b", "#fde047", "#fef9c3", "#ffffff"],
  // 1: Trúc Cơ — Địa Mạch Dung Nham Neon
  ["#b91c1c", "#ef4444", "#f97316", "#fbbf24", "#fef08a", "#ffffff"],
  // 2: Kết Đan — Kim Chung Hoàng Kim Neon
  ["#b45309", "#d97706", "#f59e0b", "#fde047", "#fef9c3", "#ffffff"],
  // 3: Nguyên Anh — Chiến Hồn Lôi Hỏa Neon (tử lôi bọc lõi hỏa kim!)
  ["#7c3aed", "#ea580c", "#f59e0b", "#c084fc", "#fde047", "#ffffff"],
  // 4: Hóa Thần — Khai Thiên Thái Dương Neon (lam tinh không xé toạc bởi nhật quang hoàng kim!)
  ["#2563eb", "#ea580c", "#f59e0b", "#fde047", "#fefce8", "#ffffff"],
];

/**
 * 5 bảng màu NEON chuẩn Khoái Kiếm Tu ("Ngân Nguyệt Đoạn Thời Không") — sắc mảnh như dao cạo, 0% bước bùn đen!
 */
export const NEON_FAST_PAL = [
  // 0: Luyện Khí — Tật Phong Ngân Lam Neon
  ["#0284c7", "#0ea5e9", "#38bdf8", "#bae6fd", "#f0f9ff", "#ffffff"],
  // 1: Trúc Cơ — Lưu Ảnh Bích Ngân Neon
  ["#0d9488", "#06b6d4", "#2dd4bf", "#99f6e4", "#f0fdfa", "#ffffff"],
  // 2: Kết Đan — Tử Lôi Kim Điện Neon
  ["#6d28d9", "#7c3aed", "#a855f7", "#e9d5ff", "#fde047", "#ffffff"],
  // 3: Nguyên Anh — Huyết Nguyệt Chu Sa Neon
  ["#be123c", "#e11d48", "#f43f5e", "#fda4af", "#fde047", "#ffffff"],
  // 4: Hóa Thần — Tinh Diệu Thời Không Neon
  ["#2563eb", "#38bdf8", "#a5f3fc", "#e0f2fe", "#fde047", "#ffffff"],
];

/** Băm tất định cực nhanh (0 Math.random) phục vụ kết cấu sao tinh vân trong lưỡi kiếm khí */
export function starHash(ix, iy, seed = 1) {
  const n = Math.sin(ix * 127.1 + iy * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Mũi kiếm tinh thể Neon thuôn nhọn 2 đầu (0% viền đen).
 * Dùng cho Ngự Kiếm Thứ, Xuyên Vân, Kiếm Ảnh, Khai Thiên Tinh Trảm (khi bật starfield).
 */
export function neonLance(p, x0, y0, x1, y1, hw, C, fade, opts = {}) {
  if (fade <= 0.02 || hw < 0.45) return;
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;
  const ux = dx / len, uy = dy / len;
  const nx = -uy, ny = ux;
  const n = C.length;
  const peak = opts.peak ?? 0.72;
  const starfield = Boolean(opts.starfield);
  const starSeed = opts.starSeed ?? 1;
  const glowK = opts.glowK ?? 0.46;
  const pad = hw + 2;

  if (glowK > 0.01) {
    p.glowLine(x0 + dx * 0.12, y0 + dy * 0.12, x1, y1, Math.max(4, hw * 2.2), C[Math.min(2, n - 1)], glowK * fade);
  }

  p.shade(
    Math.min(x0, x1) - pad,
    Math.min(y0, y1) - pad,
    Math.max(x0, x1) + pad,
    Math.max(y0, y1) + pad,
    (x, y, o) => {
      const rx = x - x0, ry = y - y0;
      const along = rx * ux + ry * uy;
      const u = along / len;
      if (u < 0 || u > 1) return;
      const prof = u < peak ? u / peak : (1 - u) / Math.max(0.05, 1 - peak);
      const w = hw * Math.pow(clamp(prof), 0.75);
      if (w < 0.35) return;
      const across = Math.abs(rx * nx + ry * ny);
      const v = across / w;
      if (v > 1) return;
      if (v < 0.28 && u > 0.14) {
        o.c = WHITE;
        o.l = C[n - 2];
        o.k = 0.34 * fade;
      } else if (starfield && v < 0.78 && starHash(Math.floor(x), Math.floor(y), starSeed) > 0.90) {
        o.c = WHITE;
        o.l = WHITE;
        o.k = 0.45 * fade;
      } else if (v < 0.62) {
        o.c = u > 0.5 ? C[n - 2] : C[Math.max(0, n - 3)];
      } else {
        o.c = C[Math.min(2, n - 2)];
      }
      o.a = fade * (u < 0.22 ? u / 0.22 : 1) * (1 - v * 0.18);
    }
  );

  if (opts.tipSparkle && opts.tipSparkle > 0.8) {
    sparkle(p, x1, y1, opts.tipSparkle, C[n - 2], C[Math.min(2, n - 1)], 0.72 * fade);
  }
}

/**
 * Đa giác rỗng tâm phát quang Neon trên mặt đất (0% viền đen, không bóng tối đục).
 */
export function neonPoly(p, cx, cy, sides, rx, ry, rot, C, fade, opts = {}) {
  if (fade <= 0.02 || rx < 2) return;
  const n = C.length;
  const col = opts.color ?? C[Math.max(0, n - 2)];
  const edgeCol = opts.edge ?? C[Math.min(2, n - 1)];
  const glowR = opts.glowR ?? 0;
  const glowK = opts.glowK ?? 0.28;
  const vertexSparkle = opts.vertexSparkle ?? 0;
  const sparkleEvery = opts.sparkleEvery ?? 2;

  for (let i = 0; i < sides; i++) {
    const a0 = rot + (i / sides) * TAU;
    const a1 = rot + ((i + 1) / sides) * TAU;
    const x0 = cx + Math.cos(a0) * rx, y0 = cy + Math.sin(a0) * ry;
    const x1 = cx + Math.cos(a1) * rx, y1 = cy + Math.sin(a1) * ry;
    if (glowR > 0) p.glowLine(x0, y0, x1, y1, glowR, edgeCol, glowK * fade);
    p.line(x0, y0, x1, y1, i % 2 === 0 ? col : edgeCol, fade);
    if (opts.hotLine) p.line(x0, y0 - 0.5, x1, y1 - 0.5, WHITE, fade * 0.45);
    if (vertexSparkle > 0 && i % sparkleEvery === 0) {
      sparkle(p, x0, y0, vertexSparkle * fade, col, edgeCol, 0.52 * fade);
    }
  }
}

/**
 * Vầng kiếm khí / cung năng lượng Neon cong không viền đen, tan đuôi Bayer mượt.
 */
export function neonArcBand(p, cx, cy, R, sy, rot, a0, a1, W, C, fade, opts = {}) {
  const span = a1 - a0;
  if (fade <= 0.02 || Math.abs(span) < 0.03 || W < 0.5 || R < 2) return;
  const dir = Math.sign(span);
  const absSpan = Math.abs(span);
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const n = C.length;
  const age = opts.age ?? 0;
  const starfield = Boolean(opts.starfield);
  const starSeed = opts.starSeed ?? 7;
  const maxR = R + 0.8;
  const minR = Math.max(0, R - W - 1.0);
  const maxR2 = maxR * maxR;
  const minR2 = minR * minR;
  const bx = Math.hypot(maxR * cs, maxR * sy * sn) + 2;
  const by = Math.hypot(maxR * sn, maxR * sy * cs) + 2;
  const invSy = 1 / Math.max(0.08, sy);

  p.shade(cx - bx, cy - by, cx + bx, cy + by, (x, y, o) => {
    const dx = x - cx, dy = y - cy;
    const lx = dx * cs + dy * sn;
    const ly = (-dx * sn + dy * cs) * invSy;
    const r2 = lx * lx + ly * ly;
    if (r2 > maxR2 || r2 < minR2) return;
    const r = Math.sqrt(r2);
    let u = (dir * (Math.atan2(ly, lx) - a0)) % TAU;
    if (u < 0) u += TAU;
    if (u > absSpan) return;
    const v = u / absSpan; // 0 tail -> 1 leading tip
    const w = W * Math.pow(Math.sin(Math.PI * Math.pow(v, 1.35)), 0.58);
    if (w < 0.4) return;
    const q = (R - r) / w; // 0 outer blazing rim -> 1 inner trailing edge
    if (q < 0 || q > 1) return;

    if (starfield && q > 0.22 && q < 0.86 && starHash(Math.floor(x), Math.floor(y), starSeed) > 0.88) {
      o.c = WHITE;
      o.l = WHITE;
      o.k = 0.42 * fade;
    } else if (q < 0.20 && v > 0.25) {
      o.c = WHITE;
      o.l = C[n - 2];
      o.k = 0.35 * fade;
    } else {
      const ci = clamp(Math.floor((1 - q) * (n - 1) - age * 1.6 + v * 0.6), 0, n - 1);
      o.c = C[ci];
    }
    o.a = fade * Math.min(1, v / 0.26) * (1 - q * 0.28);
  });

  const glowSteps = opts.glowSteps ?? 6;
  const glowK = opts.glowK ?? 0.30;
  if (glowSteps > 0 && glowK > 0.01) {
    for (let k = 1; k <= glowSteps; k++) {
      const f = k / glowSteps;
      const a = a0 + dir * absSpan * f;
      const lx = Math.cos(a) * (R - W * 0.28);
      const ly = Math.sin(a) * (R - W * 0.28) * sy;
      const gx = cx + lx * cs - ly * sn;
      const gy = cy + lx * sn + ly * cs;
      p.glow(gx, gy, Math.max(6, W * 0.85), C[Math.min(2, n - 1)], glowK * fade * f);
    }
  }
}

/**
 * Tia sét / hồ quang Neon 1px (0% viền đen) kèm hào quang glowLine.
 */
export function neonBolt(p, pts, C, fade, opts = {}) {
  if (fade <= 0.02 || pts.length < 2) return;
  const n = C.length;
  const midCol = opts.color ?? C[Math.min(3, n - 1)];
  const coreCol = opts.core ?? WHITE;
  const glowR = opts.glowR ?? 5;
  const glowK = opts.glowK ?? 0.34;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    if (glowR > 0) p.glowLine(x0, y0, x1, y1, glowR, midCol, glowK * fade);
    p.line(x0, y0, x1, y1, midCol, fade * 0.92);
    p.line(x0, y0, x1, y1, coreCol, fade * 0.72);
  }
}

/**
 * Nhát cắt hình thoi nhọn 2 đầu phát sáng Neon (0% viền đen).
 */
export function neonCrossBeam(p, cx, cy, len, hw, ang, C, fade, glowK = 0.40) {
  if (fade <= 0.02 || len < 2 || hw < 0.4) return;
  const cs = Math.cos(ang), sn = Math.sin(ang);
  const x0 = cx - cs * len, y0 = cy - sn * len;
  const x1 = cx + cs * len, y1 = cy + sn * len;
  neonLance(p, x0, y0, x1, y1, hw, C, fade, { peak: 0.5, glowK });
}

/**
 * Khe nứt hư không hình thoi chấm sao (Nguyên Anh / Hóa Thần — lõi vũ trụ bên trong, viền phát quang Neon bên ngoài, 0% viền đen!).
 */
export function neonRift(p, cx, cy, halfLen, halfW, ang, C, fade, opts = {}) {
  if (fade <= 0.02 || halfLen < 3 || halfW < 0.8) return;
  const cs = Math.cos(ang), sn = Math.sin(ang);
  const n = C.length;
  const voidCore = hex(opts.voidHex ?? "#1a0b3a");
  const bx = Math.abs(cs) * halfLen + Math.abs(sn) * halfW + 3;
  const by = Math.abs(sn) * halfLen + Math.abs(cs) * halfW + 3;
  const seed = opts.seed ?? 11;

  p.glowLine(
    cx - cs * halfLen * 0.85, cy - sn * halfLen * 0.85,
    cx + cs * halfLen * 0.85, cy + sn * halfLen * 0.85,
    Math.max(7, halfW * 2.1), C[Math.min(3, n - 1)], 0.5 * fade
  );

  p.shade(cx - bx, cy - by, cx + bx, cy + by, (x, y, o) => {
    const dx = x - cx, dy = y - cy;
    const lx = dx * cs + dy * sn;
    const ly = -dx * sn + dy * cs;
    const u = Math.abs(lx) / halfLen;
    if (u > 1) return;
    const w = halfW * Math.pow(1 - u * u, 1.15);
    if (w < 0.45) return;
    const v = Math.abs(ly) / w;
    if (v > 1.12) return;

    if (v > 0.72) {
      o.c = v < 0.90 ? WHITE : C[Math.min(3, n - 1)];
      o.l = C[n - 2];
      o.k = 0.36 * fade;
      o.a = fade * (1 - u * 0.25);
    } else {
      const sh = starHash(Math.floor(x), Math.floor(y), seed);
      if (sh > 0.90) {
        o.c = WHITE;
        o.l = C[n - 2];
        o.k = 0.45 * fade;
      } else if (sh > 0.78) {
        o.c = C[Math.min(2, n - 1)];
      } else {
        o.c = voidCore;
      }
      o.a = fade * 0.92;
    }
  });
}

/**
 * Đài sen hình học rỗng tâm phát sáng Neon (Thanh Liên Kết Đan · Liên Hoa Hóa Thần, 0% viền đen!).
 */
export function neonLotus(p, cx, cy, rx, ry, petals, rot, C, fade, opts = {}) {
  if (fade <= 0.02 || rx < 4) return;
  const n = C.length;
  const colOuter = opts.outer ?? C[Math.min(2, n - 1)];
  const colInner = opts.inner ?? C[Math.max(0, n - 2)];
  const innerR = opts.innerRatio ?? 0.46;

  for (let i = 0; i < petals; i++) {
    const a = rot + (i / petals) * TAU;
    const halfStep = (TAU / petals) * 0.44;
    const bx = cx + Math.cos(a) * rx * innerR;
    const by = cy + Math.sin(a) * ry * innerR;
    const tx = cx + Math.cos(a) * rx;
    const ty = cy + Math.sin(a) * ry;
    const lx = cx + Math.cos(a - halfStep) * rx * 0.76;
    const ly = cy + Math.sin(a - halfStep) * ry * 0.76;
    const rx2 = cx + Math.cos(a + halfStep) * rx * 0.76;
    const ry2 = cy + Math.sin(a + halfStep) * ry * 0.76;

    p.line(bx, by, lx, ly, colOuter, fade * 0.9);
    p.line(lx, ly, tx, ty, colInner, fade);
    p.line(bx, by, rx2, ry2, colOuter, fade * 0.9);
    p.line(rx2, ry2, tx, ty, colInner, fade);
    p.line(bx, by, tx, ty, WHITE, fade * 0.45);
    if (opts.tipGlow) {
      p.glow(tx, ty, 5, colOuter, 0.34 * fade);
      p.px(tx, ty, WHITE);
    }
  }
}

/**
 * Vòng sóng chấn / ấn trận hình elip rỗng tâm NEON siêu nhanh (squared-radius rejection, 0% viền đen).
 */
export function neonRing(p, cx, cy, rx, ry, thick, C, fade, opts = {}) {
  if (fade <= 0.02 || rx < 2 || ry < 1 || thick < 0.5) return;
  const n = C.length;
  const invRx = 1 / rx, invRy = 1 / ry;
  const innerN = Math.max(0, 1 - thick / Math.max(1, rx));
  const minR2 = innerN * innerN;
  const maxR2 = 1.04;
  const rimCol = opts.color ?? C[Math.min(2, n - 1)];
  const hotCol = opts.hot ?? C[Math.max(0, n - 2)];
  const dashN = opts.dashes ?? 0;
  const rot = opts.rot ?? 0;

  p.shade(cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, (x, y, o) => {
    const nx = (x - cx) * invRx;
    const ny = (y - cy) * invRy;
    const r2 = nx * nx + ny * ny;
    if (r2 > maxR2 || r2 < minR2) return;
    if (dashN > 0) {
      let ang = Math.atan2(ny, nx) - rot;
      if (ang < 0) ang += TAU;
      if (((ang * dashN) / TAU) % 1 > 0.62) return;
    }
    const r = Math.sqrt(r2);
    const q = clamp((1 - r) / Math.max(0.05, 1 - innerN));
    if (q < 0.30) {
      o.c = WHITE;
      o.l = hotCol;
      o.k = 0.32 * fade;
    } else if (q < 0.68) {
      o.c = hotCol;
    } else {
      o.c = rimCol;
    }
    o.a = fade * (1 - q * 0.25);
  });

  const glowNodes = opts.glowNodes ?? 6;
  const glowK = opts.glowK ?? 0.26;
  if (glowNodes > 0 && glowK > 0.01) {
    for (let i = 0; i < glowNodes; i++) {
      const a = rot + (i / glowNodes) * TAU;
      p.glow(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, Math.max(5, thick * 1.8), rimCol, glowK * fade);
    }
  }
}

/**
 * Cột năng lượng thẳng đứng NEON (Thiên Kiếp, Cửu Đỉnh, Nham Thạch Phun, Khai Thiên) — đầu thuôn mềm 0 phẳng đỉnh!
 */
export function neonPillar(p, cx, yTop, yBot, hw, C, fade, opts = {}) {
  if (fade <= 0.02 || hw < 0.8 || yBot - yTop < 4) return;
  const n = C.length;
  const h = yBot - yTop;
  const topTaper = opts.topTaper ?? 0.20;
  const botTaper = opts.botTaper ?? 0.14;
  const phase = opts.phase ?? 0;
  const spiral = Boolean(opts.spiral);
  const glowK = opts.glowK ?? 0.42;

  if (glowK > 0.01) {
    p.glowLine(cx, yTop + h * 0.16, cx, yBot - h * 0.10, Math.max(6, hw * 2.1), C[Math.min(2, n - 1)], glowK * fade);
  }

  p.shade(cx - hw - 2, yTop - 1, cx + hw + 2, yBot + 1, (x, y, o) => {
    const u = (y - yTop) / h; // 0 top -> 1 bottom
    if (u < 0 || u > 1) return;
    let taper = 1;
    if (u < topTaper) taper = Math.pow(u / topTaper, 0.72);
    else if (u > 1 - botTaper) taper = Math.pow((1 - u) / botTaper, 0.65);
    const w = hw * taper;
    if (w < 0.35) return;
    const v = Math.abs(x - cx) / w;
    if (v > 1) return;
    const sp = spiral ? Math.sin(u * 14 + phase + (x - cx) * 0.3) : 0;
    if (v < 0.28 || (spiral && sp > 0.72 && v < 0.78)) {
      o.c = WHITE;
      o.l = C[n - 2];
      o.k = 0.36 * fade;
    } else if (v < 0.64) {
      o.c = C[Math.max(0, n - 2)];
    } else {
      o.c = C[Math.min(2, n - 1)];
    }
    o.a = fade * taper * (1 - v * 0.22);
  });
}

/**
 * Mạng khe nứt địa mạch phát quang Neon tỏa từ tâm chấn (Dung Nham / Lôi / Tinh Hà — 0% viền đen).
 */
export function neonCrack(p, cx, cy, count, maxLen, sy, C, fade, opts = {}) {
  if (fade <= 0.02 || maxLen < 4) return;
  const n = C.length;
  const seed = opts.seed ?? 3;
  const rot = opts.rot ?? 0;
  const outerCol = opts.outer ?? C[Math.min(2, n - 1)];
  const innerCol = opts.inner ?? C[Math.max(0, n - 2)];
  const glowR = opts.glowR ?? 5;

  for (let i = 0; i < count; i++) {
    const h1 = starHash(i, seed, 1);
    const h2 = starHash(i, seed, 2);
    const a = rot + (i / count) * TAU + (h1 - 0.5) * 0.35;
    const len = maxLen * (0.68 + h2 * 0.32);
    const bend = (h1 - 0.5) * 0.38;
    const x1 = cx + Math.cos(a + bend) * len * 0.52;
    const y1 = cy + Math.sin(a + bend) * len * 0.52 * sy;
    const x2 = cx + Math.cos(a) * len;
    const y2 = cy + Math.sin(a) * len * sy;
    if (glowR > 0) {
      p.glowLine(cx, cy, x1, y1, glowR, outerCol, 0.32 * fade);
      p.glowLine(x1, y1, x2, y2, glowR * 0.75, outerCol, 0.22 * fade);
    }
    p.line(cx, cy, x1, y1, innerCol, fade);
    p.line(x1, y1, x2, y2, outerCol, fade * 0.85);
    p.line(cx, cy, x1, y1, WHITE, fade * 0.52);
  }
}

/**
 * Mảnh tinh thể / kính vỡ thời không hình thoi sắc cạnh phát quang Neon (0% viền đen).
 */
export function neonShard(p, cx, cy, len, hw, ang, C, fade, opts = {}) {
  if (fade <= 0.02 || len < 2 || hw < 0.5) return;
  const cs = Math.cos(ang), sn = Math.sin(ang);
  const n = C.length;
  const col = opts.color ?? C[Math.max(0, n - 2)];
  const edge = opts.edge ?? C[Math.min(2, n - 1)];
  const tx = cx + cs * len, ty = cy + sn * len;
  const bx = cx - cs * len * 0.7, by = cy - sn * len * 0.7;
  const lx = cx - sn * hw, ly = cy + cs * hw;
  const rx = cx + sn * hw, ry = cy - cs * hw;
  if (opts.glow !== false) p.glow(cx, cy, Math.max(4, hw * 2.2), edge, 0.36 * fade);
  p.line(tx, ty, lx, ly, col, fade);
  p.line(lx, ly, bx, by, edge, fade * 0.9);
  p.line(bx, by, rx, ry, edge, fade * 0.9);
  p.line(rx, ry, tx, ty, col, fade);
  p.line(bx, by, tx, ty, WHITE, fade * 0.85);
}

/**
 * Hư ảnh Đại Hồng Chung / Cửu Đỉnh hình học NEON rỗng tâm (Trọng Kiếm & Pháp Bảo & Cổ Kình — 0% viền đen!).
 */
export function neonBell(p, cx, cy, w, h, C, fade, opts = {}) {
  if (fade <= 0.02 || w < 6 || h < 6) return;
  const n = C.length;
  const col = opts.color ?? C[Math.max(0, n - 2)];
  const edge = opts.edge ?? C[Math.min(2, n - 1)];
  const topY = cy - h * 0.55;
  const botY = cy + h * 0.45;
  const topW = w * 0.28;
  const midW = w * 0.46;
  const botW = w * 0.56;

  // Quai chuông trên đỉnh
  p.line(cx - 3, topY - 4, cx + 3, topY - 4, WHITE, fade * 0.9);
  p.line(cx - 3, topY - 4, cx - 3, topY, col, fade);
  p.line(cx + 3, topY - 4, cx + 3, topY, col, fade);
  // 2 thành chuông cong đối xứng
  const leftPts = [[cx - topW, topY], [cx - midW, cy - h * 0.05], [cx - botW, botY]];
  const rightPts = [[cx + topW, topY], [cx + midW, cy - h * 0.05], [cx + botW, botY]];
  for (let i = 1; i < leftPts.length; i++) {
    p.glowLine(leftPts[i - 1][0], leftPts[i - 1][1], leftPts[i][0], leftPts[i][1], 5, edge, 0.35 * fade);
    p.glowLine(rightPts[i - 1][0], rightPts[i - 1][1], rightPts[i][0], rightPts[i][1], 5, edge, 0.35 * fade);
    p.line(leftPts[i - 1][0], leftPts[i - 1][1], leftPts[i][0], leftPts[i][1], col, fade);
    p.line(rightPts[i - 1][0], rightPts[i - 1][1], rightPts[i][0], rightPts[i][1], col, fade);
    p.line(leftPts[i - 1][0] + 1, leftPts[i - 1][1], leftPts[i][0] + 1, leftPts[i][1], WHITE, fade * 0.55);
    p.line(rightPts[i - 1][0] - 1, rightPts[i - 1][1], rightPts[i][0] - 1, rightPts[i][1], WHITE, fade * 0.55);
  }
  // Nóc & vành đáy elip phát sáng
  p.line(cx - topW, topY, cx + topW, topY, col, fade);
  p.line(cx - midW, cy, cx + midW, cy, edge, fade * 0.72);
  neonRing(p, cx, botY, botW, Math.max(3, botW * 0.28), 2.2, C, fade, { glowNodes: 4, glowK: 0.28 });
}

/**
 * Dải sóng uốn lượn NEON (Kim Long, Song Long, Sóng Thủy, Cực Quang — 0% viền đen).
 */
export function neonWave(p, x0, y0, x1, y1, amp, freq, phase, C, fade, opts = {}) {
  if (fade <= 0.02) return;
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 4) return;
  const ux = dx / len, uy = dy / len;
  const nx = -uy, ny = ux;
  const steps = opts.steps ?? 14;
  const n = C.length;
  const edge = opts.edge ?? C[Math.min(2, n - 1)];
  const col = opts.color ?? C[Math.max(0, n - 2)];
  const glowR = opts.glowR ?? 5;
  let px = x0, py = y0;
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const env = Math.sin(u * Math.PI);
    const off = Math.sin(u * freq * TAU + phase) * amp * env;
    const qx = x0 + ux * (u * len) + nx * off;
    const qy = y0 + uy * (u * len) + ny * off;
    if (glowR > 0) p.glowLine(px, py, qx, qy, glowR, edge, 0.34 * fade);
    p.line(px, py, qx, qy, col, fade * (0.4 + 0.6 * env));
    p.line(px, py, qx, qy, WHITE, fade * 0.55 * env);
    px = qx;
    py = qy;
  }
}
