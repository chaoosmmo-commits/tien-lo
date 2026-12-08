// 100% pixelfx Demonic Path (Ma Đạo) Sinusoidal Acts & Apocalyptic Dual-Buffer VFX
// Pure sinusoidal motion (chuyển động hình sin) + Front-Facing Levitation <-> 3/4 Side-Profile Combat!

import { ramp } from "../pixelfx/core/color.js";
import { Rng, clamp } from "../pixelfx/core/math.js";
import { MADAO_FRONT_BASE, type MaDaoPose, type MaDaoSkin, type MaDaoWeaponId } from "./madaoRig";

export type MaDaoActId = "sin_idle" | "blood_combo" | "blood_moon_ult" | "sin_dash" | "soul_vortex";

export interface MaDaoActDef {
  id: MaDaoActId;
  label: string;
  desc: string;
  duration: number;
  loop: boolean;
  evaluate: (t: number, weapon: MaDaoWeaponId) => {
    pose: MaDaoPose;
    shake: [number, number];
    ghosts: MaDaoPose[];
    isSideCombat: boolean;
    flash: number;
  };
  drawBackVfx?: (p: any, t: number, skin: MaDaoSkin, hx: number, hy: number) => void;
  drawFrontVfx?: (p: any, t: number, skin: MaDaoSkin, hx: number, hy: number) => void;
}

const DEG = Math.PI / 180;
const YAW_FRONT = 56 * DEG;
const YAW_SIDE = 0;

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const easeOut = (u: number) => 1 - (1 - u) * (1 - u);
const easeInOut = (u: number) => u * u * (3 - 2 * u);

type Keyframe = [number, MaDaoPose, ("smooth" | "out" | "in")?];

function lerpPose(a: MaDaoPose, b: MaDaoPose, u: number): MaDaoPose {
  const A = { ...MADAO_FRONT_BASE, ...a };
  const B = { ...MADAO_FRONT_BASE, ...b };
  const out: MaDaoPose = { ...A };
  const keys: (keyof MaDaoPose)[] = [
    "x", "y", "lean", "crouch", "yaw", "turn", "twist", "hx", "hy",
    "fx", "fy", "fz", "bx", "by", "bz", "ffx", "ffy", "fzz", "fbx", "fby", "bzz",
    "sa", "wl", "wz", "glow", "sinAmp",
  ];
  for (const k of keys) {
    const va = A[k] as number | undefined;
    const vb = B[k] as number | undefined;
    if (typeof va === "number" && typeof vb === "number") (out as any)[k] = lerp(va, vb, u);
    else if (typeof vb === "number") (out as any)[k] = lerp(0, vb, u);
    else if (typeof va === "number") (out as any)[k] = lerp(va, 0, u);
  }
  out.two = u > 0.5 ? B.two : A.two;
  out.toeF = u > 0.5 ? B.toeF : A.toeF;
  out.toeB = u > 0.5 ? B.toeB : A.toeB;
  return out;
}

function sampleTrack(track: Keyframe[], t: number, stepped = true): MaDaoPose {
  if (t <= track[0][0]) return { ...MADAO_FRONT_BASE, ...track[0][1] };
  for (let i = 0; i < track.length - 1; i++) {
    const [t0, a] = track[i];
    const [t1, b, how] = track[i + 1];
    if (t >= t1) continue;
    const span = Math.max(0.001, t1 - t0);
    // 16fps fluid-crisp pixel stepping for ultra-smooth sinusoidal demonic flow
    const tLimb = stepped ? t0 + Math.floor((t - t0) * 16 + 1e-6) / 16 : t;
    const uRaw = clamp((tLimb - t0) / span, 0, 1);
    const u = how === "out" ? easeOut(uRaw) : how === "in" ? uRaw * uRaw : easeInOut(uRaw);
    const out = lerpPose(a, b, u);
    const uPos = easeInOut(clamp((t - t0) / span, 0, 1));
    out.x = lerp(a.x ?? 0, b.x ?? 0, uPos);
    out.y = lerp(a.y ?? 0, b.y ?? 0, uPos);
    return out;
  }
  return { ...MADAO_FRONT_BASE, ...track[track.length - 1][1] };
}

/** Smooth Sinusoidal Levitating Front-Facing Idle! */
function sinIdlePose(t: number, weapon: MaDaoWeaponId): MaDaoPose {
  const s1 = Math.sin(t * 2.5);
  const c1 = Math.cos(t * 2.5);
  const s2 = Math.sin(t * 5.0);
  const hoverY = -5.5 - s1 * 3.2 - s2 * 0.5;
  const swayX = Math.sin(t * 1.25) * 3.5;
  return {
    ...MADAO_FRONT_BASE,
    yaw: YAW_FRONT + Math.sin(t * 1.25) * 0.08,
    x: swayX,
    y: hoverY,
    crouch: 1.0 + s1 * 0.8,
    lean: Math.cos(t * 1.25) * 1.1,
    hx: Math.sin(t * 1.25 - 0.5) * 0.4,
    hy: s1 * 0.35,
    fx: -7.5 + c1 * 1.2,
    fy: -17.5 + s1 * 1.8,
    fz: 5.5,
    bx: 8.0 - c1 * 1.4,
    by: -19.5 - s1 * 1.6,
    bz: -4.2,
    ffx: -2.6,
    ffy: -5.5 + s1 * 1.2,
    fbx: 2.8,
    fby: -4.5 - s1 * 1.0,
    toeF: true,
    toeB: true,
    weapon,
    sa: weapon === "scythe" ? -1.42 + s1 * 0.06 : weapon === "demon_blade" ? -1.2 + s1 * 0.05 : -0.3 + s1 * 0.12,
    wl: 0.96,
    sinT: t,
    sinAmp: 1.15,
    glow: 1.1 + 0.3 * s2,
    front: true,
  };
}

// ---- Sinusoidal Demon Slash Arc (double-layered crimson-black crescent + crackling sparks)
function drawDemonSlash(
  p: any,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  a0: number,
  a1: number,
  progress: number,
  palHex: string[],
  seed: number
) {
  if (progress <= 0 || progress >= 1) return;
  const pal = ramp(palHex);
  const fade = 1 - progress;
  const headA = lerp(a0, a1, Math.min(1, progress * 1.55));
  const tailA = lerp(a0, a1, Math.max(0, progress * 1.15 - 0.62));
  const steps = 26;
  for (let i = 0; i < steps; i++) {
    const u0 = i / steps, u1 = (i + 1) / steps;
    const ang0 = lerp(tailA, headA, u0);
    const ang1 = lerp(tailA, headA, u1);
    const sinRipple = Math.sin(u1 * Math.PI * 3 + progress * 10) * 2.2 * fade;
    const thick = Math.max(1, Math.round(Math.sin(u1 * Math.PI) * 6.8 * fade));
    const x0 = cx + Math.cos(ang0) * (rx + sinRipple), y0 = cy + Math.sin(ang0) * (ry + sinRipple * 0.6);
    const x1 = cx + Math.cos(ang1) * (rx + sinRipple), y1 = cy + Math.sin(ang1) * (ry + sinRipple * 0.6);
    p.beam(x0, y0, x1, y1, thick + 2, pal[0], fade * 0.9);
    p.beam(x0, y0, x1, y1, thick, pal[2], Math.min(1, fade * 1.3));
    if (u1 > 0.45) {
      p.beam(x0, y0, x1, y1, Math.max(1, thick - 2), pal[4], fade);
    }
    if (i % 3 === 0) {
      p.glow(x1, y1, 7 + thick, pal[2], fade * 0.65);
    }
  }
  const rng = new Rng(seed);
  for (let s = 0; s < 14; s++) {
    const ang = lerp(tailA, headA, rng.next());
    const dist = 2 + progress * (8 + rng.next() * 20);
    const sx = cx + Math.cos(ang) * (rx + dist);
    const sy = cy + Math.sin(ang) * (ry + dist * 0.7) + Math.sin(progress * 9 + s) * 3;
    p.dot(sx, sy, s % 3 === 0 ? pal[4] : pal[3], fade);
    if (s % 2 === 0) p.glow(sx, sy, 4, pal[2], fade * 0.55);
  }
}

// ---- Double-Helix Sinusoidal Demon Flame Pillar (Bá Cháy Ultimate!)
function drawSinDoubleHelixPillar(p: any, cx: number, groundY: number, progress: number, palHex: string[], seed: number) {
  if (progress <= 0 || progress >= 1) return;
  const pal = ramp(palHex);
  const fade = 1 - progress;
  const topY = groundY - 110;
  const rng = new Rng(seed + Math.floor(progress * 20));

  // Core beam
  const coreW = Math.max(1, Math.round(16 * fade));
  p.beam(cx, topY, cx, groundY, coreW + 6, pal[0], fade * 0.75);
  p.beam(cx, topY, cx, groundY, coreW, pal[2], fade * 0.95);
  p.beam(cx, topY, cx, groundY, Math.max(1, Math.round(coreW * 0.45)), pal[4], fade);

  // Twin counter-rotating SINUSOIDAL energy ribbons wrapping the pillar!
  for (const phase of [0, Math.PI]) {
    let px = cx, py = groundY;
    for (let k = 1; k <= 24; k++) {
      const u = k / 24;
      const ny = lerp(groundY, topY, u);
      const amp = (14 + (1 - u) * 12) * fade;
      const nx = cx + Math.sin(u * Math.PI * 5 - progress * 16 + phase) * amp;
      p.beam(px, py, nx, ny, Math.max(1, Math.round(3.5 * fade)), phase === 0 ? pal[3] : pal[4], fade);
      if (k % 3 === 0) p.glow(nx, ny, 10, pal[2], fade * 0.55);
      px = nx; py = ny;
    }
  }

  // Twin ground shockwave ellipses + rising sinusoidal soul embers
  p.ellipse(cx, groundY - 2, 12 + progress * 62, 4 + progress * 16, pal[2], fade * 0.55);
  p.ellipse(cx, groundY - 2, 6 + progress * 38, 2 + progress * 10, pal[4], fade * 0.65);
  p.glow(cx, groundY - 4, 28, pal[2], fade * 0.9);

  for (let i = 0; i < 24; i++) {
    const a = rng.next() * Math.PI * 2;
    const d = 6 + progress * (18 + rng.next() * 42);
    const sx = cx + Math.cos(a) * d;
    const sy = groundY - 4 - progress * (16 + rng.next() * 55) + Math.sin(progress * 12 + i) * 4;
    p.dot(sx, sy, i % 3 === 0 ? pal[4] : pal[3], fade);
    if (i % 4 === 0) p.glow(sx, sy, 5, pal[2], fade * 0.5);
  }
}

// ---- Sinusoidal Ribbons orbiting character in Idle / Vortex
function drawSinRibbons(p: any, t: number, hx: number, hy: number, palHex: string[], count = 2, radius = 20) {
  const pal = ramp(palHex);
  for (let r = 0; r < count; r++) {
    const ph = (r / count) * Math.PI * 2;
    let px = 0, py = 0;
    for (let i = 0; i <= 14; i++) {
      const u = i / 14;
      const ang = t * 2.8 + ph - u * 1.4;
      const nx = hx + Math.cos(ang) * radius;
      const ny = hy - 22 + Math.sin(ang * 2 + u * 2) * 9 + Math.sin(ang) * 4;
      if (i > 0) {
        p.beam(px, py, nx, ny, i < 4 ? 2 : 1, i < 5 ? pal[4] : pal[2], (1 - u) * 0.85);
      }
      if (i === 1) p.glow(nx, ny, 7, pal[2], 0.65);
      px = nx; py = ny;
    }
  }
}

export const MADAO_ACTS: Record<MaDaoActId, MaDaoActDef> = {
  sin_idle: {
    id: "sin_idle",
    label: "Lơ Lửng Hình Sin (Đối Diện)",
    desc: "Đứng đối diện màn hình · bay lượn sóng sin · dải ma khí quấn thân",
    duration: 2.513, // 2*pi / 2.5 exact seamless sine loop!
    loop: true,
    evaluate(t, weapon) {
      return {
        pose: sinIdlePose(t, weapon),
        shake: [0, 0],
        ghosts: [],
        isSideCombat: false,
        flash: 0,
      };
    },
    drawBackVfx(p, t, skin, hx, _hy) {
      const pal = ramp(skin.fxPalette);
      // Pulsing Blood-Rune Circle on the ground
      const pulse = 0.55 + 0.25 * Math.sin(t * 2.5);
      p.ellipse(hx, 96, 26, 7.5, pal[1], 0.45 * pulse);
      p.ellipse(hx, 96, 17, 5, pal[2], 0.55 * pulse);
      p.glow(hx, 96, 18, pal[2], 0.28 * pulse);
    },
    drawFrontVfx(p, t, skin, hx, hy) {
      drawSinRibbons(p, t, hx, hy, skin.fxPalette, 2, 21);
    },
  },

  blood_combo: {
    id: "blood_combo",
    label: "Huyết Nguyệt Liên Trảm",
    desc: "Đối diện → Lướt sóng sin xoay Góc Nghiêng 3/4 chém 3 nhát → Về đối diện",
    duration: 2.0,
    loop: true,
    evaluate(t, weapon) {
      const track: Keyframe[] = [
        [0.0, sinIdlePose(0, weapon)],
        // Sinusoidal swoop into 3/4 side wind-up
        [0.18, {
          yaw: YAW_SIDE, crouch: 4, lean: -3, x: -10, y: -4,
          fx: -10, fy: -31, fz: 4, bx: 9, by: -22, bz: -4,
          ffx: 7, ffy: -4, fbx: -9, fby: -4, toeB: true,
          weapon, sa: -2.55, wl: 0.96, two: true, glow: 1.4, sinAmp: 1.8,
        }, "out"],
        // HIT 1: Wide horizontal Crimson Crescent
        [0.36, {
          yaw: YAW_SIDE, crouch: 5, lean: 7, x: 14, y: -2,
          fx: 16, fy: -20, fz: 5, bx: -6, by: -20, bz: -5,
          ffx: 11, ffy: -4, fbx: -10, fby: -4, toeB: true,
          weapon, sa: 0.25, wl: 1.0, two: false, glow: 1.8, sinAmp: 2.0,
        }, "out"],
        // Sinusoidal dip & reverse sweep
        [0.58, {
          yaw: YAW_SIDE, crouch: 7, lean: 5, x: 18, y: 0,
          fx: -7, fy: -12, fz: 4.5, bx: 11, by: -26, bz: -4,
          ffx: 10, ffy: -3.5, fbx: -9, fby: -3.5,
          weapon, sa: 2.35, wl: 0.96, two: false, glow: 1.5, sinAmp: 1.9,
        }, "smooth"],
        // HIT 2: Rising S-Curve Soul Uppercut
        [0.74, {
          yaw: YAW_SIDE, crouch: 0, lean: -3, x: 24, y: -12,
          fx: 12, fy: -36, fz: 4, bx: -6, by: -18, bz: -4,
          ffx: 8, ffy: -7, fbx: -8, fby: -5, toeF: true, toeB: true,
          weapon, sa: -1.15, wl: 1.0, two: false, glow: 1.9, sinAmp: 2.1,
        }, "out"],
        // Apex hover wind-up
        [0.98, {
          yaw: YAW_SIDE, crouch: 0, lean: -5, x: 22, y: -22,
          fx: -7, fy: -38, fz: 3.5, bx: -4, by: -37, bz: -3,
          ffx: 5, ffy: -9, fbx: -8, fby: -6, toeF: true, toeB: true,
          weapon, sa: -2.4, wl: 1.0, two: true, glow: 2.0, sinAmp: 2.2,
        }, "out"],
        // HIT 3: Cataclysmic Overhead Demon Slam!
        [1.16, {
          yaw: YAW_SIDE, crouch: 8, lean: 9, x: 30, y: 0,
          fx: 16, fy: -12, fz: 4.5, bx: 11, by: -16, bz: -2,
          ffx: 13, ffy: -3.5, fbx: -11, fby: -3.5, toeB: true,
          weapon, sa: 0.52, wl: 1.0, two: true, glow: 2.0, sinAmp: 2.2,
        }, "out"],
        [1.54, {
          yaw: YAW_SIDE, crouch: 4, lean: 3, x: 20, y: -2,
          fx: 10, fy: -18, fz: 4.5, bx: 6, by: -20, bz: -4,
          ffx: 8, ffy: -4, fbx: -7, fby: -4,
          weapon, sa: 0.15, wl: 0.98, glow: 1.2, sinAmp: 1.4,
        }, "smooth"],
        [1.92, sinIdlePose(1.92, weapon), "smooth"],
        [2.0, sinIdlePose(2.0, weapon), "smooth"],
      ];

      let tf = t;
      let shake: [number, number] = [0, 0];
      let flash = 0;
      if (t >= 0.36 && t < 0.42) { tf = 0.36; shake = [Math.sin(t * 280) * 1.8, Math.cos(t * 240) * 1.4]; }
      else if (t >= 0.74 && t < 0.80) { tf = 0.74; shake = [Math.sin(t * 300) * 2.0, -1.5]; }
      else if (t >= 1.16 && t < 1.27) { tf = 1.16; shake = [Math.sin(t * 360) * 3.4, Math.cos(t * 310) * 2.8]; flash = 0.25; }

      const pose = sampleTrack(track, tf);
      // Add subtle sinusoidal bobbing on top of combo travel!
      pose.y = (pose.y ?? 0) + Math.sin(t * 9.0) * 1.4;
      pose.sinT = t * 1.9;
      const ghosts: MaDaoPose[] = [];
      if ((t > 0.28 && t < 0.48) || (t > 0.96 && t < 1.32)) {
        ghosts.push({ ...sampleTrack(track, Math.max(0, tf - 0.06), false), sinT: (t - 0.06) * 1.9 });
        ghosts.push({ ...sampleTrack(track, Math.max(0, tf - 0.12), false), sinT: (t - 0.12) * 1.9 });
        ghosts.push({ ...sampleTrack(track, Math.max(0, tf - 0.18), false), sinT: (t - 0.18) * 1.9 });
      }
      return { pose, shake, ghosts, isSideCombat: Math.abs((pose.yaw ?? 0) - YAW_SIDE) < 0.45, flash };
    },
    drawFrontVfx(p, t, skin, hx, hy) {
      if (t >= 0.33 && t <= 0.66) {
        drawDemonSlash(p, hx + 16, hy - 20, 38, 16, -1.35, 1.05, (t - 0.33) / 0.33, skin.fxPalette, 701);
      }
      if (t >= 0.71 && t <= 1.04) {
        drawDemonSlash(p, hx + 18, hy - 22, 34, 26, 1.15, -1.55, (t - 0.71) / 0.33, skin.fxPalette, 702);
      }
      if (t >= 1.13 && t <= 1.62) {
        const u = (t - 1.13) / 0.49;
        drawDemonSlash(p, hx + 18, hy - 22, 44, 34, -1.95, 0.78, u, skin.fxPalette, 703);
        const pal = ramp(skin.fxPalette);
        const fade = 1 - u;
        p.ellipse(hx + 30, 96, 8 + u * 44, 3 + u * 12, pal[2], fade * 0.55);
        p.glow(hx + 30, 94, 24, pal[2], fade * 0.85);
      }
    },
  },

  blood_moon_ult: {
    id: "blood_moon_ult",
    label: "🔥 Thôn Thiên Ma Trận (ULT)",
    desc: "Triệu hồi Huyết Nguyệt + Cột Ma Hỏa Xoắn Sóng Sin Kép xé nát chiến trường!",
    duration: 2.4,
    loop: true,
    evaluate(t, weapon) {
      const track: Keyframe[] = [
        [0.0, sinIdlePose(0, weapon)],
        // Levitate up front-facing, arms spread summoning Blood Moon!
        [0.34, {
          yaw: YAW_FRONT, crouch: 0, lean: -2, x: 0, y: -18,
          fx: -13, fy: -28, fz: 4, bx: 13, by: -28, bz: -4,
          ffx: -3, ffy: -8, fbx: 3, fby: -6, toeF: true, toeB: true,
          weapon, sa: -1.57, wl: 1.0, glow: 1.8, sinAmp: 2.2,
        }, "out"],
        // Pivot to 3/4 Side zenith charge
        [0.72, {
          yaw: YAW_SIDE, crouch: 0, lean: -5, x: -6, y: -28,
          fx: -8, fy: -40, fz: 3, bx: -4, by: -39, bz: -3,
          ffx: 6, ffy: -10, fbx: -8, fby: -7, toeF: true, toeB: true,
          weapon, sa: -2.45, wl: 1.0, two: true, glow: 2.2, sinAmp: 2.5,
        }, "smooth"],
        // UNLEASH! Plunge slam triggering Double-Helix Sinusoidal Flame Pillar!
        [0.92, {
          yaw: YAW_SIDE, crouch: 8.5, lean: 10, x: 16, y: 0,
          fx: 17, fy: -12, fz: 4.5, bx: 12, by: -15, bz: -2,
          ffx: 13, ffy: -3.5, fbx: -12, fby: -3.5, toeB: true,
          weapon, sa: 0.45, wl: 1.0, two: true, glow: 2.4, sinAmp: 2.6,
        }, "out"],
        [1.75, {
          yaw: YAW_SIDE, crouch: 5, lean: 4, x: 14, y: -2,
          fx: 14, fy: -15, fz: 4, bx: 8, by: -18, bz: -3,
          ffx: 10, ffy: -4, fbx: -9, fby: -4,
          weapon, sa: 0.35, wl: 1.0, glow: 1.5, sinAmp: 1.8,
        }, "smooth"],
        [2.28, sinIdlePose(2.28, weapon), "smooth"],
        [2.4, sinIdlePose(2.4, weapon), "smooth"],
      ];
      let tf = t;
      let shake: [number, number] = [0, 0];
      let flash = 0;
      if (t >= 0.92 && t < 1.12) {
        tf = 0.92;
        shake = [Math.sin(t * 420) * 4.2, Math.cos(t * 360) * 3.5];
        flash = (1 - (t - 0.92) / 0.2) * 0.42;
      }
      const pose = sampleTrack(track, tf);
      pose.sinT = t * 2.6;
      const ghosts: MaDaoPose[] = [];
      if (t >= 0.72 && t <= 1.2) {
        ghosts.push({ ...sampleTrack(track, Math.max(0, tf - 0.05), false), sinT: (t - 0.05) * 2.6 });
        ghosts.push({ ...sampleTrack(track, Math.max(0, tf - 0.10), false), sinT: (t - 0.10) * 2.6 });
        ghosts.push({ ...sampleTrack(track, Math.max(0, tf - 0.16), false), sinT: (t - 0.16) * 2.6 });
      }
      return { pose, shake, ghosts, isSideCombat: Math.abs((pose.yaw ?? 0) - YAW_SIDE) < 0.45, flash };
    },
    drawBackVfx(p, t, skin, hx, _hy) {
      const pal = ramp(skin.fxPalette);
      // Giant Blood Moon eclipse swelling in the sky behind character!
      if (t >= 0.15 && t <= 2.15) {
        const grow = t < 0.85 ? (t - 0.15) / 0.7 : Math.max(0, 1 - (t - 1.5) / 0.65);
        const r = 8 + grow * 20;
        p.circle(110, 34, r, pal[1], 0.85 * grow);
        p.circle(110, 34, r * 0.78, pal[0], 0.9 * grow);
        p.ring(110, 34, r, 2, pal[3], grow);
        p.glow(110, 34, r + 14, pal[2], 0.65 * grow);
      }
      // Gathering Demon Array under feet
      if (t >= 0.2 && t <= 1.8) {
        const u = Math.min(1, (t - 0.2) / 0.5);
        p.ellipse(hx + 20, 96, 36 * u, 10 * u, pal[1], 0.5);
        p.ellipse(hx + 20, 96, 22 * u, 6 * u, pal[3], 0.7);
      }
    },
    drawFrontVfx(p, t, skin, hx, hy) {
      const pal = ramp(skin.fxPalette);
      if (t >= 0.25 && t < 0.90) {
        const u = (t - 0.25) / 0.65;
        p.ring(hx, hy - 22, 28 - u * 20, 2, pal[3], 0.9);
        p.glow(hx, hy - 22, 22, pal[2], 0.65);
      }
      if (t >= 0.90 && t <= 1.95) {
        const u = (t - 0.90) / 1.05;
        drawDemonSlash(p, hx + 16, hy - 24, 50, 40, -2.5, 0.85, Math.min(1, u * 1.6), skin.fxPalette, 801);
        drawSinDoubleHelixPillar(p, hx + 38, 96, u, skin.fxPalette, 802);
      }
    },
  },

  sin_dash: {
    id: "sin_dash",
    label: "Ma Ảnh Quỷ Bộ (Sóng Sin)",
    desc: "Lướt hình sin siêu tốc góc nghiêng 3/4 để lại 5 tàn ảnh Ma Tôn & vệt ma hỏa",
    duration: 1.256,
    loop: true,
    evaluate(t, weapon) {
      const w = (t / 1.256) * Math.PI * 2;
      const sx = Math.sin(w) * 34;
      const sy = -10 - Math.sin(w * 2) * 11;
      const dir = Math.cos(w) >= 0 ? 1 : -1;
      const makeDashPose = (tt: number): MaDaoPose => {
        const ww = (tt / 1.256) * Math.PI * 2;
        const dd: 1 | -1 = Math.cos(ww) >= 0 ? 1 : -1;
        return {
          yaw: YAW_SIDE,
          face: dd,
          x: Math.sin(ww) * 34,
          y: -10 - Math.sin(ww * 2) * 11,
          lean: 9.5,
          crouch: 3,
          fx: -10,
          fy: -16,
          fz: 4,
          bx: 11,
          by: -22,
          bz: -4,
          ffx: 8,
          ffy: -6,
          fbx: -11,
          fby: -4,
          toeF: true,
          toeB: true,
          weapon,
          sa: -2.75,
          wl: 1.0,
          sinT: tt * 3.5,
          sinAmp: 2.3,
          glow: 1.6,
        };
      };
      const pose = makeDashPose(t);
      const ghosts = [0.05, 0.10, 0.15, 0.20].map((dt) => makeDashPose((t - dt + 1.256) % 1.256));
      void sx; void sy; void dir;
      return { pose, shake: [0, 0], ghosts, isSideCombat: true, flash: 0 };
    },
    drawFrontVfx(p, t, skin, hx, hy) {
      const pal = ramp(skin.fxPalette);
      // Pure mathematical sinusoidal trail curve behind the dashing Demon Sovereign!
      let px = 0, py = 0;
      for (let i = 0; i <= 18; i++) {
        const tt = t - i * 0.025;
        const ww = (tt / 1.256) * Math.PI * 2;
        const nx = 96 + Math.sin(ww) * 34;
        const ny = 96 - 24 - 10 - Math.sin(ww * 2) * 11;
        if (i > 0) {
          p.beam(px, py, nx, ny, Math.max(1, 4 - (i >> 2)), i < 5 ? pal[4] : pal[2], (1 - i / 18) * 0.85);
        }
        if (i % 4 === 0) p.glow(nx, ny, 7, pal[2], (1 - i / 18) * 0.5);
        px = nx; py = ny;
      }
      void hx; void hy;
    },
  },

  soul_vortex: {
    id: "soul_vortex",
    label: "Vạn Quỷ Phệ Hồn (Xoay 360°)",
    desc: "Xoay 360° trong Z-buffer 3D triệu hồi 6 luồng Ma Hồn quỹ đạo hình sin",
    duration: 2.2,
    loop: true,
    evaluate(t, weapon) {
      const u = t / 2.2;
      return {
        pose: {
          ...sinIdlePose(t * 1.4, weapon),
          yaw: YAW_FRONT + u * Math.PI * 2,
          y: -10 - Math.sin(u * Math.PI * 4) * 4.5,
          fx: 12,
          fy: -22,
          bx: -10,
          by: -22,
          sa: -0.35,
          sinT: t * 2.5,
          sinAmp: 2.0,
          glow: 1.7,
        },
        shake: [0, 0],
        ghosts: [],
        isSideCombat: false,
        flash: 0,
      };
    },
    drawFrontVfx(p, t, skin, hx, hy) {
      drawSinRibbons(p, t * 1.6, hx, hy, skin.fxPalette, 4, 28);
    },
  },
};
