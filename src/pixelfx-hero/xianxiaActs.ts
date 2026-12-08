// 100% pixelfx Animation Acts & Dual-Buffer (color + light) VFX
// Strictly enforces user's direction:
//   - Standing IDLE = Front-facing toward screen (yaw = 56° -> chest & face dead-front)
//   - Attacking / Running = Dynamic 3/4 side-profile angle (yaw = 0°)
//   - Uses pixelfx Painter (painterFor(frame)) for pixel-art slash arcs, lightning, sparks & additive glow

import { hex, ramp } from "../pixelfx/core/color.js";
import { Rng, clamp } from "../pixelfx/core/math.js";
import { STAND_FRONT, type SkinPalette, type WeaponId, type XianxiaPose } from "./xianxiaRig";

export type ActId = "idle" | "combo" | "ult" | "run" | "spin" | "bow_shot" | "spear_thrust";

export interface ActDef {
  id: ActId;
  label: string;
  angleNote: string;
  duration: number;
  loop: boolean;
  defaultWeapon?: WeaponId;
  evaluate: (t: number, weapon: WeaponId) => {
    pose: XianxiaPose;
    shake: [number, number];
    ghosts: XianxiaPose[];
    isSideCombat: boolean;
  };
  drawVfx?: (p: any, t: number, skin: SkinPalette, heroX: number, heroY: number, tipX: number, tipY: number) => void;
}

const DEG = Math.PI / 180;
const YAW_FRONT = 56 * DEG;
const YAW_SIDE = 0;

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const easeOut = (u: number) => 1 - (1 - u) * (1 - u);
const easeInOut = (u: number) => u * u * (3 - 2 * u);

type Keyframe = [number, XianxiaPose, ("smooth" | "out" | "in" | "snap")?];

function lerpPose(a: XianxiaPose, b: XianxiaPose, u: number): XianxiaPose {
  const A = { ...STAND_FRONT, ...a };
  const B = { ...STAND_FRONT, ...b };
  const out: XianxiaPose = { ...A };
  const numKeys: (keyof XianxiaPose)[] = [
    "x", "y", "lean", "crouch", "yaw", "turn", "twist", "hx", "hy",
    "fx", "fy", "fz", "bx", "by", "bz", "ffx", "ffy", "fzz", "fbx", "fby", "bzz",
    "sa", "wl", "wz", "glow",
  ];
  for (const k of numKeys) {
    const va = A[k] as number | undefined;
    const vb = B[k] as number | undefined;
    if (typeof va === "number" && typeof vb === "number") {
      (out as any)[k] = lerp(va, vb, u);
    } else if (typeof vb === "number") {
      (out as any)[k] = lerp(0, vb, u);
    } else if (typeof va === "number") {
      (out as any)[k] = lerp(va, 0, u);
    }
  }
  out.two = u > 0.5 ? B.two : A.two;
  out.pull = u > 0.5 ? B.pull : A.pull;
  out.nocked = u > 0.5 ? B.nocked : A.nocked;
  out.toeF = u > 0.5 ? B.toeF : A.toeF;
  out.toeB = u > 0.5 ? B.toeB : A.toeB;
  out.armsFront = u > 0.5 ? B.armsFront : A.armsFront;
  out.front = Math.abs((out.yaw ?? YAW_FRONT) - YAW_FRONT) < 0.35;
  return out;
}

/** 12fps stepped keyframe evaluation (exact pixelfx/core/act.js feel) with smooth foot x/y. */
function sampleTrack(track: Keyframe[], t: number, stepped12fps = true): XianxiaPose {
  if (t <= track[0][0]) return { ...STAND_FRONT, ...track[0][1] };
  for (let i = 0; i < track.length - 1; i++) {
    const [t0, a] = track[i];
    const [t1, b, how] = track[i + 1];
    if (t >= t1) continue;
    if (how === "snap") return { ...STAND_FRONT, ...a };
    const span = Math.max(0.001, t1 - t0);
    const tLimb = stepped12fps ? t0 + Math.floor((t - t0) * 12 + 1e-6) / 12 : t;
    const uRaw = clamp((tLimb - t0) / span, 0, 1);
    const u = how === "out" ? easeOut(uRaw) : how === "in" ? uRaw * uRaw : easeInOut(uRaw);
    const out = lerpPose(a, b, u);
    const uPos = easeInOut(clamp((t - t0) / span, 0, 1));
    out.x = lerp(a.x ?? 0, b.x ?? 0, uPos);
    out.y = lerp(a.y ?? 0, b.y ?? 0, uPos);
    return out;
  }
  return { ...STAND_FRONT, ...track[track.length - 1][1] };
}

function frontIdlePose(t: number, weapon: WeaponId): XianxiaPose {
  const breath = Math.sin(t * 2.6);
  const wAngle = weapon === "spear" ? -1.42 : weapon === "bow" ? -0.15 : -1.08;
  return {
    ...STAND_FRONT,
    yaw: YAW_FRONT,
    crouch: breath * 0.65,
    lean: 0,
    fx: weapon === "bow" ? -5.5 : -6.2,
    fy: -16.5 + breath * 0.7,
    fz: 5.5,
    bx: weapon === "bow" ? 6.2 : 6.5,
    by: -15.5 + breath * 0.6,
    bz: -4.2,
    ffx: -2.2,
    ffy: -3.5,
    fzz: 3.4,
    fbx: 2.2,
    fby: -3.5,
    bzz: -3.4,
    weapon,
    sa: wAngle + breath * 0.04,
    wl: weapon === "bow" ? 0.92 : 0.96,
    wind: t,
    glow: 0.65 + 0.25 * Math.sin(t * 4.0),
    front: true,
  };
}

// ---- Pixel-Art Slash Arc helper (100% pixelfx Painter primitives)
function drawSlashArc(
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
  const headA = lerp(a0, a1, Math.min(1, progress * 1.45));
  const tailA = lerp(a0, a1, Math.max(0, progress * 1.15 - 0.55));
  const steps = 22;
  for (let i = 0; i < steps; i++) {
    const u0 = i / steps, u1 = (i + 1) / steps;
    const ang0 = lerp(tailA, headA, u0);
    const ang1 = lerp(tailA, headA, u1);
    const thick = Math.max(1, Math.round(Math.sin(u1 * Math.PI) * 5.2 * fade));
    const x0 = cx + Math.cos(ang0) * rx, y0 = cy + Math.sin(ang0) * ry;
    const x1 = cx + Math.cos(ang1) * rx, y1 = cy + Math.sin(ang1) * ry;
    const cIdx = clamp(Math.floor(u1 * pal.length), 0, pal.length - 1);
    p.beam(x0, y0, x1, y1, thick, pal[cIdx], Math.min(1, fade * 1.35));
    if (u1 > 0.55) {
      p.beam(x0, y0, x1, y1, Math.max(1, thick - 2), pal[pal.length - 1], fade * 0.9);
    }
    if (i % 3 === 0) {
      p.glow(x1, y1, 5 + thick, pal[Math.min(pal.length - 1, cIdx + 1)], fade * 0.55);
    }
  }
  // Crisp pixel sparks bursting along the arc
  const rng = new Rng(seed);
  for (let s = 0; s < 10; s++) {
    const ang = lerp(tailA, headA, rng.next());
    const dist = 1 + progress * (6 + rng.next() * 14);
    const sx = cx + Math.cos(ang) * (rx + dist);
    const sy = cy + Math.sin(ang) * (ry + dist * 0.7) + progress * progress * 8;
    p.dot(sx, sy, pal[pal.length - 1], fade);
    if (s % 2 === 0) p.glow(sx, sy, 3, pal[3] ?? pal[pal.length - 1], fade * 0.6);
  }
}

function drawLightningPillar(p: any, cx: number, groundY: number, progress: number, palHex: string[], seed: number) {
  if (progress <= 0 || progress >= 1) return;
  const pal = ramp(palHex);
  const fade = 1 - progress;
  const rng = new Rng(seed + Math.floor(progress * 18));
  const topY = groundY - 98;
  const wOuter = Math.max(1, Math.round(13 * fade));
  const wCore = Math.max(1, Math.round(5 * fade));

  // Main jagged lightning column
  let px = cx, py = topY;
  for (let k = 1; k <= 8; k++) {
    const ny = lerp(topY, groundY, k / 8);
    const nx = k === 8 ? cx : cx + (rng.next() - 0.5) * 10 * fade;
    p.beam(px, py, nx, ny, wOuter, pal[1], fade * 0.9);
    p.beam(px, py, nx, ny, Math.max(1, Math.round(wOuter * 0.6)), pal[3], fade);
    p.beam(px, py, nx, ny, wCore, pal[4] ?? pal[3], fade);
    p.glow(nx, ny, 14, pal[3], fade * 0.5);
    px = nx; py = ny;
  }

  // Ground impact shockwave ellipse + rising sparks
  const rX = 8 + progress * 44, rY = 3 + progress * 12;
  p.ellipse(cx, groundY - 2, rX, rY, pal[2], fade * 0.35);
  p.glow(cx, groundY - 3, 22, pal[3], fade * 0.75);
  for (let i = 0; i < 16; i++) {
    const a = rng.next() * Math.PI * 2;
    const d = 4 + progress * (14 + rng.next() * 26);
    const sx = cx + Math.cos(a) * d;
    const sy = groundY - 2 - Math.abs(Math.sin(a)) * d * 0.65 - progress * 12;
    p.dot(sx, sy, pal[4] ?? pal[3], fade);
  }
}

export const ACTS: Record<ActId, ActDef> = {
  idle: {
    id: "idle",
    label: "Đứng Im (Đối Diện)",
    angleNote: "Đứng đối diện màn hình (0° Front)",
    duration: 2.4,
    loop: true,
    evaluate(t, weapon) {
      return {
        pose: frontIdlePose(t, weapon),
        shake: [0, 0],
        ghosts: [],
        isSideCombat: false,
      };
    },
    drawVfx(p, t, skin, hx, hy) {
      if (skin.isDummy) return;
      const pal = ramp(skin.fxPalette);
      // Gentle qi mist particles rising around feet
      for (let i = 0; i < 4; i++) {
        const phase = (t * 0.55 + i * 0.25) % 1;
        const ang = i * 1.65 + t * 1.4;
        const px = hx + Math.cos(ang) * (10 + phase * 4);
        const py = hy - 3 - phase * 26;
        const a = Math.sin(phase * Math.PI) * 0.75;
        p.dot(px, py, pal[3], a);
        p.glow(px, py, 3, pal[2], a * 0.35);
      }
    },
  },

  combo: {
    id: "combo",
    label: "Liên Kích 3 Chiêu",
    angleNote: "Đối diện → Xoay góc nghiêng 3/4 đánh 3 nhát → Về đối diện",
    duration: 1.95,
    loop: true,
    evaluate(t, weapon) {
      const track: Keyframe[] = [
        // 0.00: Front-facing idle
        [0.0, frontIdlePose(0, weapon)],
        // 0.18: Pivot into 3/4 Side-Profile windup!
        [0.18, {
          yaw: YAW_SIDE, crouch: 4, lean: -2, x: -4, y: 0,
          fx: -9, fy: -29, fz: 4, bx: 9, by: -21, bz: -4,
          ffx: 7, ffy: -3.5, fbx: -8, fby: -3.5,
          weapon, sa: -2.45, wl: 0.95, two: true, glow: 1.0,
        }, "out"],
        // 0.34: HIT 1 — Horizontal cleave (3/4 Side)
        [0.34, {
          yaw: YAW_SIDE, crouch: 5, lean: 6, x: 10, y: 0,
          fx: 14, fy: -19, fz: 5, bx: -4, by: -20, bz: -5,
          ffx: 11, ffy: -3.5, fbx: -9, fby: -3.5, toeB: true,
          weapon, sa: 0.25, wl: 1.0, two: false, glow: 1.35,
        }, "out"],
        // 0.56: Hold & windup Hit 2 (low crouch, blade drawn back)
        [0.56, {
          yaw: YAW_SIDE, crouch: 6.5, lean: 4, x: 12, y: 0,
          fx: -6, fy: -12, fz: 4.5, bx: 10, by: -24, bz: -4,
          ffx: 10, ffy: -3.5, fbx: -8, fby: -3.5,
          weapon, sa: 2.35, wl: 0.95, two: false, glow: 1.1,
        }, "smooth"],
        // 0.72: HIT 2 — Rising uppercut slash (3/4 Side)
        [0.72, {
          yaw: YAW_SIDE, crouch: 1, lean: -2.5, x: 18, y: -3,
          fx: 11, fy: -34, fz: 4, bx: -5, by: -17, bz: -4,
          ffx: 8, ffy: -4, fbx: -7, fby: -3.5, toeF: true,
          weapon, sa: -1.15, wl: 1.0, two: false, glow: 1.4,
        }, "out"],
        // 0.96: Jump & windup Hit 3 (overhead two-hand)
        [0.96, {
          yaw: YAW_SIDE, crouch: 0, lean: -4, x: 20, y: -15,
          fx: -6, fy: -36, fz: 3.5, bx: -4, by: -35, bz: -3,
          ffx: 5, ffy: -7, fbx: -7, fby: -5, toeF: true, toeB: true,
          weapon, sa: -2.35, wl: 1.0, two: true, glow: 1.5,
        }, "out"],
        // 1.14: HIT 3 — Overhead thunder cleave slam!
        [1.14, {
          yaw: YAW_SIDE, crouch: 7.5, lean: 8, x: 26, y: 0,
          fx: 15, fy: -13, fz: 4.5, bx: 11, by: -16, bz: -2,
          ffx: 12, ffy: -3.5, fbx: -10, fby: -3.5, toeB: true,
          weapon, sa: 0.55, wl: 1.0, two: true, glow: 1.6,
        }, "out"],
        // 1.48: Recovery hold in 3/4 side
        [1.48, {
          yaw: YAW_SIDE, crouch: 3, lean: 2, x: 18, y: 0,
          fx: 10, fy: -18, fz: 4.5, bx: 5, by: -19, bz: -4,
          ffx: 7, ffy: -3.5, fbx: -6, fby: -3.5,
          weapon, sa: 0.15, wl: 0.98, glow: 0.9,
        }, "smooth"],
        // 1.85: Turn smoothly back to Front-Facing Idle!
        [1.85, { ...frontIdlePose(1.85, weapon), x: 0, y: 0 }, "smooth"],
        [1.95, { ...frontIdlePose(1.95, weapon), x: 0, y: 0 }, "smooth"],
      ];

      // Hit-stop freeze windows on Hit 1 (0.34..0.40), Hit 2 (0.72..0.78), Hit 3 (1.14..1.23)
      let tf = t;
      let shake: [number, number] = [0, 0];
      if (t >= 0.34 && t < 0.40) { tf = 0.34; shake = [Math.sin(t * 240) * 1.5, Math.cos(t * 210) * 1.2]; }
      else if (t >= 0.72 && t < 0.78) { tf = 0.72; shake = [Math.sin(t * 260) * 1.8, -1.2]; }
      else if (t >= 1.14 && t < 1.24) { tf = 1.14; shake = [Math.sin(t * 310) * 2.8, Math.cos(t * 270) * 2.4]; }

      const pose = sampleTrack(track, tf);
      pose.wind = t * 1.8;
      const ghosts: XianxiaPose[] = [];
      if (t > 0.98 && t < 1.28) {
        ghosts.push(sampleTrack(track, Math.max(0, tf - 0.08), false));
        ghosts.push(sampleTrack(track, Math.max(0, tf - 0.15), false));
      }
      return { pose, shake, ghosts, isSideCombat: Math.abs((pose.yaw ?? 0) - YAW_SIDE) < 0.45 };
    },
    drawVfx(p, t, skin, hx, hy) {
      // Slash 1 (wide horizontal forward crescent)
      if (t >= 0.31 && t <= 0.62) {
        drawSlashArc(p, hx + 16, hy - 20, 32, 13, -1.25, 0.95, (t - 0.31) / 0.31, skin.fxPalette, 101);
      }
      // Slash 2 (rising diagonal forward slash)
      if (t >= 0.69 && t <= 1.00) {
        drawSlashArc(p, hx + 18, hy - 22, 30, 22, 1.05, -1.35, (t - 0.69) / 0.31, skin.fxPalette, 202);
      }
      // Slash 3 (huge overhead forward cleave + ground shockwave)
      if (t >= 1.11 && t <= 1.54) {
        const u = (t - 1.11) / 0.43;
        drawSlashArc(p, hx + 16, hy - 22, 36, 28, -1.75, 0.72, u, skin.fxPalette, 303);
        const pal = ramp(skin.fxPalette);
        const fade = 1 - u;
        p.ellipse(hx + 28, hy - 2, 6 + u * 30, 2 + u * 9, pal[2], fade * 0.45);
        p.glow(hx + 28, hy - 4, 18, pal[3], fade * 0.75);
      }
    },
  },

  ult: {
    id: "ult",
    label: "Tuyệt Kỹ Lôi Trảm",
    angleNote: "Tụ khí Đối diện → Bật nhảy Góc nghiêng 3/4 giáng Lôi Trụ",
    duration: 2.1,
    loop: true,
    evaluate(t, weapon) {
      const track: Keyframe[] = [
        [0.0, frontIdlePose(0, weapon)],
        // Gather qi facing viewer
        [0.24, {
          ...frontIdlePose(0.24, weapon),
          crouch: 5, fx: -5, fy: -21, bx: 5, by: -21, sa: -1.57, glow: 1.5,
        }, "smooth"],
        // Pivot to 3/4 Side & leap into air
        [0.52, {
          yaw: YAW_SIDE, crouch: 0, lean: -3, x: 4, y: -22,
          fx: -3, fy: -38, fz: 3, bx: 0, by: -37, bz: -3,
          ffx: 5, ffy: -9, fbx: -7, fby: -6, toeF: true, toeB: true,
          weapon, sa: -1.95, wl: 1.0, two: true, glow: 1.8,
        }, "out"],
        // Hold zenith charge
        [0.76, {
          yaw: YAW_SIDE, crouch: 0, lean: -5, x: 6, y: -25,
          fx: -7, fy: -39, fz: 3, bx: -4, by: -38, bz: -3,
          ffx: 6, ffy: -10, fbx: -8, fby: -6, toeF: true, toeB: true,
          weapon, sa: -2.45, wl: 1.0, two: true, glow: 2.0,
        }, "smooth"],
        // Plunge & unleash Thunder Pillar!
        [0.92, {
          yaw: YAW_SIDE, crouch: 8, lean: 9, x: 18, y: 0,
          fx: 15, fy: -12, fz: 4, bx: 11, by: -15, bz: -2,
          ffx: 12, ffy: -3.5, fbx: -11, fby: -3.5, toeB: true,
          weapon, sa: 0.45, wl: 1.0, two: true, glow: 2.0,
        }, "out"],
        [1.50, {
          yaw: YAW_SIDE, crouch: 5, lean: 4, x: 16, y: 0,
          fx: 13, fy: -15, fz: 4, bx: 8, by: -18, bz: -3,
          ffx: 10, ffy: -3.5, fbx: -9, fby: -3.5,
          weapon, sa: 0.35, wl: 1.0, glow: 1.2,
        }, "smooth"],
        [1.95, { ...frontIdlePose(1.95, weapon), x: 0, y: 0 }, "smooth"],
        [2.10, { ...frontIdlePose(2.10, weapon), x: 0, y: 0 }, "smooth"],
      ];
      let tf = t;
      let shake: [number, number] = [0, 0];
      if (t >= 0.92 && t < 1.08) {
        tf = 0.92;
        shake = [Math.sin(t * 360) * 3.5, Math.cos(t * 290) * 3.0];
      }
      const pose = sampleTrack(track, tf);
      pose.wind = t * 2.5;
      const ghosts: XianxiaPose[] = [];
      if (t >= 0.78 && t <= 1.10) {
        ghosts.push(sampleTrack(track, Math.max(0, tf - 0.06), false));
        ghosts.push(sampleTrack(track, Math.max(0, tf - 0.12), false));
      }
      return { pose, shake, ghosts, isSideCombat: Math.abs((pose.yaw ?? 0) - YAW_SIDE) < 0.45 };
    },
    drawVfx(p, t, skin, hx, hy) {
      const pal = ramp(skin.fxPalette);
      // Charge aura in air
      if (t >= 0.20 && t <= 0.88) {
        const u = (t - 0.20) / 0.68;
        p.glow(hx, hy - 22, 16 + u * 16, pal[2], 0.4 + u * 0.4);
        p.ring(hx, hy - 22, 24 - u * 16, 1.5, pal[3], 0.85);
      }
      // Massive Lightning Pillar + Cleave on impact!
      if (t >= 0.90 && t <= 1.65) {
        const u = (t - 0.90) / 0.75;
        drawSlashArc(p, hx + 12, hy - 24, 46, 38, -2.55, 0.8, Math.min(1, u * 1.4), skin.fxPalette, 404);
        drawLightningPillar(p, hx + 30, hy, u, skin.fxPalette, 505);
      }
    },
  },

  run: {
    id: "run",
    label: "Chạy (Góc Nghiêng)",
    angleNote: "Chạy tốc độ cao góc nghiêng 3/4",
    duration: 0.64,
    loop: true,
    evaluate(t, weapon) {
      const ph = (t / 0.64) * Math.PI * 2;
      const s = Math.sin(ph), c = Math.cos(ph);
      const bob = Math.abs(c) * 2.2;
      return {
        pose: {
          yaw: YAW_SIDE,
          lean: 5.5 + s * 0.8,
          crouch: 3.5 + bob * 0.5,
          y: -bob,
          fx: -4 + s * 8,
          fy: -17 - c * 3,
          fz: 4.5,
          bx: 3 - s * 9,
          by: -18 + c * 3,
          bz: -4.5,
          ffx: s * 10,
          ffy: -3.5 - Math.max(0, c) * 4.5,
          fbx: -s * 10,
          fby: -3.5 - Math.max(0, -c) * 4.5,
          toeF: s < -0.2,
          toeB: s > 0.2,
          weapon,
          sa: weapon === "bow" ? -0.2 : -2.65 + s * 0.15,
          wl: 0.98,
          wind: t * 4.0,
          glow: 0.75,
          front: false,
        },
        shake: [0, 0],
        ghosts: [],
        isSideCombat: true,
      };
    },
    drawVfx(p, t, skin, hx, hy) {
      const pal = ramp(skin.fxPalette);
      const step = (t / 0.32) % 1;
      p.disc(hx - 10 - step * 14, hy - 2 - step * 4, 3.5 * (1 - step), hex("#9aa6bd"), 0.55 * (1 - step));
      p.dot(hx - 14 - step * 18, hy - 6 - step * 8, pal[3], 0.7 * (1 - step));
    },
  },

  spin: {
    id: "spin",
    label: "Xoay 360° (3D Rig)",
    angleNote: "Xoay tròn 360° chứng minh xương 3D pixelfx thật",
    duration: 2.2,
    loop: true,
    evaluate(t, weapon) {
      const u = t / 2.2;
      const yaw = YAW_FRONT + u * Math.PI * 2;
      return {
        pose: {
          ...frontIdlePose(t, weapon),
          yaw,
          fx: 10,
          fy: -20,
          fz: 4,
          bx: -6,
          by: -19,
          bz: -4,
          weapon,
          sa: -0.25,
          wl: 1.0,
          wind: t * 2.5,
          glow: 1.1,
          front: Math.abs(Math.sin(u * Math.PI)) < 0.2,
        },
        shake: [0, 0],
        ghosts: [],
        isSideCombat: false,
      };
    },
    drawVfx(p, t, skin, hx, hy) {
      const pal = ramp(skin.fxPalette);
      const a = (t / 2.2) * Math.PI * 2;
      const sx = hx + Math.cos(a) * 24, sy = hy - 18 + Math.sin(a) * 7;
      p.glow(sx, sy, 8, pal[3], 0.55);
      p.ellipse(hx, hy - 2, 18, 5.5, pal[2], 0.25);
    },
  },

  bow_shot: {
    id: "bow_shot",
    label: "Bắn Cung (Góc Nghiêng)",
    angleNote: "Đối diện → Nghiêng 3/4 giương cung bắn tiễn linh lực",
    duration: 1.6,
    loop: true,
    defaultWeapon: "bow",
    evaluate(t) {
      const track: Keyframe[] = [
        [0.0, frontIdlePose(0, "bow")],
        [0.24, {
          yaw: YAW_SIDE, crouch: 3.5, lean: -1.5,
          fx: 12, fy: -25, fz: 3, bx: -1, by: -25, bz: -3,
          ffx: 8, ffy: -3.5, fbx: -8, fby: -3.5,
          weapon: "bow", sa: 0, wl: 1, pull: true, nocked: true, glow: 1.3,
        }, "out"],
        [0.72, {
          yaw: YAW_SIDE, crouch: 4.0, lean: -2.5,
          fx: 13, fy: -25, fz: 3, bx: -4, by: -25, bz: -3,
          ffx: 9, ffy: -3.5, fbx: -9, fby: -3.5,
          weapon: "bow", sa: 0, wl: 1, pull: true, nocked: true, glow: 1.8,
        }, "smooth"],
        // Release arrow!
        [0.82, {
          yaw: YAW_SIDE, crouch: 3.0, lean: -4.0, x: -3,
          fx: 12, fy: -26, fz: 3, bx: -9, by: -23, bz: -3,
          ffx: 8, ffy: -3.5, fbx: -9, fby: -3.5,
          weapon: "bow", sa: -0.1, wl: 1, pull: false, nocked: false, glow: 1.0,
        }, "out"],
        [1.18, {
          yaw: YAW_SIDE, crouch: 2, lean: -1, x: -2,
          fx: 9, fy: -22, fz: 3, bx: -4, by: -20, bz: -3,
          ffx: 6, ffy: -3.5, fbx: -7, fby: -3.5,
          weapon: "bow", sa: -0.15, wl: 1, glow: 0.7,
        }, "smooth"],
        [1.52, frontIdlePose(1.52, "bow"), "smooth"],
        [1.60, frontIdlePose(1.60, "bow"), "smooth"],
      ];
      const pose = sampleTrack(track, t);
      pose.wind = t * 1.6;
      const shake: [number, number] = t >= 0.78 && t <= 0.88 ? [-1.8, 0.6] : [0, 0];
      return { pose, shake, ghosts: [], isSideCombat: Math.abs((pose.yaw ?? 0) - YAW_SIDE) < 0.45 };
    },
    drawVfx(p, t, skin, hx, hy) {
      const pal = ramp(skin.fxPalette);
      if (t >= 0.30 && t < 0.78) {
        const u = (t - 0.30) / 0.48;
        p.glow(hx + 22, hy - 25, 6 + u * 10, pal[3], 0.5 + u * 0.4);
        p.ring(hx + 22, hy - 25, 14 - u * 10, 1.2, pal[4] ?? pal[3], 0.8);
      }
      if (t >= 0.78 && t <= 1.25) {
        const u = (t - 0.78) / 0.47;
        const ax = hx + 22 + u * 88;
        p.beam(ax - 24, hy - 25, ax, hy - 25, 3, pal[2], 1 - u * 0.6);
        p.line(ax - 16, hy - 25, ax + 4, hy - 25, pal[4] ?? pal[3], 1 - u * 0.4);
        p.glow(ax, hy - 25, 10, pal[3], (1 - u) * 0.9);
      }
    },
  },

  spear_thrust: {
    id: "spear_thrust",
    label: "Đâm Thương (Góc Nghiêng)",
    angleNote: "Đối diện → Nghiêng 3/4 đột kích Long Thương",
    duration: 1.5,
    loop: true,
    defaultWeapon: "spear",
    evaluate(t) {
      const track: Keyframe[] = [
        [0.0, frontIdlePose(0, "spear")],
        [0.24, {
          yaw: YAW_SIDE, crouch: 5, lean: -3, x: -6,
          fx: -7, fy: -19, fz: 4, bx: -14, by: -20, bz: -3,
          ffx: 8, ffy: -3.5, fbx: -10, fby: -3.5,
          weapon: "spear", sa: -0.04, wl: 1, two: true, glow: 1.2,
        }, "out"],
        [0.44, {
          yaw: YAW_SIDE, crouch: 6, lean: 7.5, x: 20,
          fx: 15, fy: -21, fz: 4, bx: 4, by: -21, bz: -3,
          ffx: 13, ffy: -3.5, fbx: -11, fby: -3.5, toeB: true,
          weapon: "spear", sa: 0, wl: 1, two: true, glow: 1.8,
        }, "out"],
        [0.95, {
          yaw: YAW_SIDE, crouch: 4, lean: 4, x: 14,
          fx: 11, fy: -20, fz: 4, bx: 1, by: -20, bz: -3,
          ffx: 9, ffy: -3.5, fbx: -8, fby: -3.5,
          weapon: "spear", sa: -0.05, wl: 1, two: true, glow: 1.0,
        }, "smooth"],
        [1.40, frontIdlePose(1.40, "spear"), "smooth"],
        [1.50, frontIdlePose(1.50, "spear"), "smooth"],
      ];
      let tf = t;
      let shake: [number, number] = [0, 0];
      if (t >= 0.44 && t < 0.54) { tf = 0.44; shake = [2.4, Math.sin(t * 260) * 1.2]; }
      const pose = sampleTrack(track, tf);
      pose.wind = t * 2.0;
      const ghosts = t >= 0.36 && t <= 0.62 ? [sampleTrack(track, Math.max(0, tf - 0.08), false)] : [];
      return { pose, shake, ghosts, isSideCombat: Math.abs((pose.yaw ?? 0) - YAW_SIDE) < 0.45 };
    },
    drawVfx(p, t, skin, hx, hy) {
      if (t < 0.40 || t > 0.88) return;
      const u = (t - 0.40) / 0.48;
      const fade = 1 - u;
      const pal = ramp(skin.fxPalette);
      const sx = hx + 24, sy = hy - 21;
      const ex = sx + 48 + u * 22;
      p.beam(sx, sy, ex, sy, Math.max(1, Math.round(7 * fade)), pal[1], fade * 0.85);
      p.beam(sx + 6, sy, ex + 4, sy, Math.max(1, Math.round(3 * fade)), pal[4] ?? pal[3], fade);
      p.ring(sx + 28, sy, 4 + u * 16, 2, pal[3], fade);
      p.glow(ex, sy, 14, pal[3], fade * 0.8);
    },
  },
};
