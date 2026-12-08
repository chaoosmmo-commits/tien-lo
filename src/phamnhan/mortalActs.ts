// 100% pixelfx Sinusoidal Animations & Martial VFX for Phàm Nhân (Mortal Cultivator)
// Grounded mortal animations: Front-Facing Sinusoidal Idle <-> 3/4 Side-Profile Run / Combat / Dodge + Qi Awakening

import { hex, ramp } from "../pixelfx/core/color.js";
import { Rng, clamp } from "../pixelfx/core/math.js";
import { MORTAL_FRONT_BASE, type MortalOutfit, type MortalPose, type MortalWeaponId } from "./mortalRig";

export type MortalActId = "idle" | "run" | "combo" | "dodge" | "meditate";

export interface MortalActDef {
  id: MortalActId;
  label: string;
  desc: string;
  duration: number;
  loop: boolean;
  evaluate: (t: number, weapon: MortalWeaponId) => {
    pose: MortalPose;
    shake: [number, number];
    ghosts: MortalPose[];
    isSideCombat: boolean;
  };
  drawVfx?: (p: any, t: number, outfit: MortalOutfit, weapon: MortalWeaponId, hx: number, hy: number) => void;
}

const DEG = Math.PI / 180;
const YAW_FRONT = 56 * DEG;
const YAW_SIDE = 0;

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const easeOut = (u: number) => 1 - (1 - u) * (1 - u);
const easeInOut = (u: number) => u * u * (3 - 2 * u);

type Keyframe = [number, MortalPose, ("smooth" | "out" | "in")?];

function lerpPose(a: MortalPose, b: MortalPose, u: number): MortalPose {
  const A = { ...MORTAL_FRONT_BASE, ...a };
  const B = { ...MORTAL_FRONT_BASE, ...b };
  const out: MortalPose = { ...A };
  const keys: (keyof MortalPose)[] = [
    "x", "y", "lean", "crouch", "yaw", "turn", "twist", "hx", "hy",
    "fx", "fy", "fz", "bx", "by", "bz", "ffx", "ffy", "fzz", "fbx", "fby", "bzz",
    "sa", "wl", "wz", "sinAmp", "qiGlow",
  ];
  for (const k of keys) {
    const va = A[k] as number | undefined;
    const vb = B[k] as number | undefined;
    if (typeof va === "number" && typeof vb === "number") (out as any)[k] = lerp(va, vb, u);
    else if (typeof vb === "number") (out as any)[k] = lerp(0, vb, u);
    else if (typeof va === "number") (out as any)[k] = lerp(va, 0, u);
  }
  out.two = u > 0.5 ? B.two : A.two;
  out.pull = u > 0.5 ? B.pull : A.pull;
  out.nocked = u > 0.5 ? B.nocked : A.nocked;
  return out;
}

function sampleTrack(track: Keyframe[], t: number, stepped = true): MortalPose {
  if (t <= track[0][0]) return { ...MORTAL_FRONT_BASE, ...track[0][1] };
  for (let i = 0; i < track.length - 1; i++) {
    const [t0, a] = track[i];
    const [t1, b, how] = track[i + 1];
    if (t >= t1) continue;
    const span = Math.max(0.001, t1 - t0);
    const tLimb = stepped ? t0 + Math.floor((t - t0) * 14 + 1e-6) / 14 : t;
    const uRaw = clamp((tLimb - t0) / span, 0, 1);
    const u = how === "out" ? easeOut(uRaw) : how === "in" ? uRaw * uRaw : easeInOut(uRaw);
    const out = lerpPose(a, b, u);
    const uPos = easeInOut(clamp((t - t0) / span, 0, 1));
    out.x = lerp(a.x ?? 0, b.x ?? 0, uPos);
    out.y = lerp(a.y ?? 0, b.y ?? 0, uPos);
    return out;
  }
  return { ...MORTAL_FRONT_BASE, ...track[track.length - 1][1] };
}

/** Grounded Mortal Front-Facing Sinusoidal Idle */
function mortalIdlePose(t: number, weapon: MortalWeaponId): MortalPose {
  const s = Math.sin(t * 2.8);
  const c = Math.cos(t * 2.8);
  const sa = weapon === "wood_spear" ? -1.42 : weapon === "bamboo_bow" ? -0.15 : -1.15;
  return {
    ...MORTAL_FRONT_BASE,
    yaw: YAW_FRONT + Math.sin(t * 1.4) * 0.04,
    x: 0,
    y: 0,
    crouch: 0.6 + s * 0.75,
    lean: Math.sin(t * 1.4) * 0.4,
    hy: s * 0.25,
    fx: -7.5 + c * 0.5,
    fy: -12.0 + s * 1.0,
    fz: 5.5,
    bx: 7.5 - c * 0.5,
    by: -12.0 - s * 0.8,
    bz: -4.5,
    ffx: -2.4,
    ffy: -2.2,
    fzz: 2.9,
    fbx: 2.4,
    fby: -2.2,
    bzz: -2.9,
    weapon,
    sa: sa + s * 0.05,
    wl: 0.96,
    sinT: t,
    sinAmp: 1.0,
    front: true,
  };
}

function drawWindArc(p: any, cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, progress: number, palHex: string[], seed: number) {
  if (progress <= 0 || progress >= 1) return;
  const pal = ramp(palHex);
  const fade = 1 - progress;
  const headA = lerp(a0, a1, Math.min(1, progress * 1.5));
  const tailA = lerp(a0, a1, Math.max(0, progress * 1.15 - 0.55));
  const steps = 18;
  for (let i = 0; i < steps; i++) {
    const u0 = i / steps, u1 = (i + 1) / steps;
    const ang0 = lerp(tailA, headA, u0), ang1 = lerp(tailA, headA, u1);
    const thick = Math.max(1, Math.round(Math.sin(u1 * Math.PI) * 4.5 * fade));
    const x0 = cx + Math.cos(ang0) * rx, y0 = cy + Math.sin(ang0) * ry;
    const x1 = cx + Math.cos(ang1) * rx, y1 = cy + Math.sin(ang1) * ry;
    p.beam(x0, y0, x1, y1, thick, pal[2], fade * 0.95);
    if (u1 > 0.5) p.beam(x0, y0, x1, y1, Math.max(1, thick - 2), pal[4], fade);
    if (i % 4 === 0) p.glow(x1, y1, 5, pal[3], fade * 0.35);
  }
  const rng = new Rng(seed);
  for (let s = 0; s < 6; s++) {
    const ang = lerp(tailA, headA, rng.next());
    const d = 1 + progress * (5 + rng.next() * 10);
    p.dot(cx + Math.cos(ang) * (rx + d), cy + Math.sin(ang) * (ry + d * 0.6), pal[4], fade);
  }
}

export const MORTAL_ACTS: Record<MortalActId, MortalActDef> = {
  idle: {
    id: "idle",
    label: "Đứng Im (Đối Diện)",
    desc: "Phàm Nhân đứng đối diện màn hình · nhịp thở & dải tóc sóng hình sin nhẹ nhàng",
    duration: 2.244,
    loop: true,
    evaluate(t, weapon) {
      return { pose: mortalIdlePose(t, weapon), shake: [0, 0], ghosts: [], isSideCombat: false };
    },
  },

  run: {
    id: "run",
    label: "Chạy (Góc Nghiêng)",
    desc: "Chạy nhún nhảy sóng sin góc nghiêng 3/4 kèm bụi đất chân thực",
    duration: 0.56,
    loop: true,
    evaluate(t, weapon) {
      const ph = (t / 0.56) * Math.PI * 2;
      const s = Math.sin(ph), c = Math.cos(ph);
      const bob = Math.abs(c) * 2.4;
      return {
        pose: {
          yaw: YAW_SIDE,
          lean: 5.0 + s * 0.8,
          crouch: 1.5 + bob * 0.4,
          y: -bob,
          fx: -2 + s * 8.5,
          fy: -11.5 - c * 2.5,
          fz: 4.5,
          bx: 2 - s * 8.5,
          by: -11.5 + c * 2.5,
          bz: -4.5,
          ffx: s * 7.5,
          ffy: -2.2 - Math.max(0, c) * 3.8,
          fbx: -s * 7.5,
          fby: -2.2 - Math.max(0, -c) * 3.8,
          weapon,
          sa: weapon === "bamboo_bow" ? -0.2 : -2.55 + s * 0.16,
          wl: 0.98,
          sinT: t * 3.5,
          sinAmp: 1.6,
          front: false,
        },
        shake: [0, 0],
        ghosts: [],
        isSideCombat: true,
      };
    },
    drawVfx(p, t, _outfit, _w, hx, hy) {
      const step = (t / 0.28) % 1;
      p.disc(hx - 8 - step * 12, hy - 2 - step * 3, 3.2 * (1 - step), hex("#d4c5a9"), 0.65 * (1 - step));
      p.disc(hx - 12 - step * 15, hy - 1 - step * 2, 2.0 * (1 - step), hex("#f0e6d2"), 0.5 * (1 - step));
    },
  },

  combo: {
    id: "combo",
    label: "Liên Kích 3 Chiêu",
    desc: "Đối diện → Xoay góc nghiêng 3/4 tung 3 chiêu Quyền / Kiếm / Cung / Thương → Về đối diện",
    duration: 1.8,
    loop: true,
    evaluate(t, weapon) {
      const isBow = weapon === "bamboo_bow";
      const track: Keyframe[] = isBow
        ? [
            [0.0, mortalIdlePose(0, weapon)],
            [0.24, {
              yaw: YAW_SIDE, crouch: 2.0, lean: -1.5, x: -2,
              fx: 10, fy: -15, fz: 3.5, bx: -2, by: -15, bz: -3.5,
              ffx: 5, ffy: -2.2, fbx: -5, fby: -2.2,
              weapon, sa: 0, wl: 1, pull: true, nocked: true, sinAmp: 1.4,
            }, "out"],
            [0.75, {
              yaw: YAW_SIDE, crouch: 2.5, lean: -2.5, x: -3,
              fx: 11, fy: -15, fz: 3.5, bx: -5, by: -15, bz: -3.5,
              ffx: 6, ffy: -2.2, fbx: -6, fby: -2.2,
              weapon, sa: 0, wl: 1, pull: true, nocked: true, sinAmp: 1.6,
            }, "smooth"],
            [0.88, {
              yaw: YAW_SIDE, crouch: 1.5, lean: -3.5, x: -6,
              fx: 10, fy: -16, fz: 3.5, bx: -9, by: -13, bz: -3.5,
              ffx: 5, ffy: -2.2, fbx: -6, fby: -2.2,
              weapon, sa: -0.1, wl: 1, pull: false, nocked: false, sinAmp: 1.8,
            }, "out"],
            [1.68, mortalIdlePose(1.68, weapon), "smooth"],
            [1.8, mortalIdlePose(1.8, weapon), "smooth"],
          ]
        : [
            [0.0, mortalIdlePose(0, weapon)],
            // Pivot 3/4 side wind-up
            [0.16, {
              yaw: YAW_SIDE, crouch: 2.5, lean: -2, x: -4,
              fx: -8, fy: -16, fz: 4.5, bx: 7, by: -12, bz: -4.5,
              ffx: 5, ffy: -2.2, fbx: -6, fby: -2.2,
              weapon, sa: -2.4, wl: 0.96, sinAmp: 1.5,
            }, "out"],
            // HIT 1: Quick Jab / Horizontal Slash
            [0.32, {
              yaw: YAW_SIDE, crouch: 3.0, lean: 5.5, x: 9,
              fx: 13, fy: -13, fz: 4.5, bx: -4, by: -12, bz: -4.5,
              ffx: 8, ffy: -2.2, fbx: -7, fby: -2.2,
              weapon, sa: 0.2, wl: 1.0, sinAmp: 1.8,
            }, "out"],
            // Wind-up Hit 2
            [0.54, {
              yaw: YAW_SIDE, crouch: 3.8, lean: 2.5, x: 11,
              fx: -5, fy: -9, fz: 4.5, bx: 9, by: -15, bz: -4.5,
              ffx: 7, ffy: -2.2, fbx: -6, fby: -2.2,
              weapon, sa: 2.2, wl: 0.96, sinAmp: 1.7,
            }, "smooth"],
            // HIT 2: Rising Cross / Uppercut
            [0.70, {
              yaw: YAW_SIDE, crouch: 0.5, lean: -2.0, x: 16, y: -5,
              fx: 11, fy: -21, fz: 4.5, bx: -6, by: -11, bz: -4.5,
              ffx: 6, ffy: -4, fbx: -6, fby: -3,
              weapon, sa: -1.1, wl: 1.0, sinAmp: 1.9,
            }, "out"],
            // Hop wind-up Hit 3
            [0.94, {
              yaw: YAW_SIDE, crouch: 0, lean: -3.5, x: 18, y: -12,
              fx: -6, fy: -23, fz: 4.0, bx: -3, by: -22, bz: -3.5,
              ffx: 4, ffy: -6, fbx: -6, fby: -4,
              weapon, sa: -2.35, wl: 1.0, two: weapon !== "unarmed", sinAmp: 2.0,
            }, "out"],
            // HIT 3: Finisher Palm / Cleave / Thrust
            [1.12, {
              yaw: YAW_SIDE, crouch: 4.5, lean: 7.5, x: 24, y: 0,
              fx: 14, fy: -11, fz: 4.5, bx: 9, by: -12, bz: -3.0,
              ffx: 9, ffy: -2.2, fbx: -8, fby: -2.2,
              weapon, sa: 0.42, wl: 1.0, two: weapon !== "unarmed", sinAmp: 2.0,
            }, "out"],
            [1.45, {
              yaw: YAW_SIDE, crouch: 2.0, lean: 2.0, x: 14, y: 0,
              fx: 8, fy: -12, fz: 4.5, bx: 4, by: -12, bz: -4.0,
              ffx: 6, ffy: -2.2, fbx: -5, fby: -2.2,
              weapon, sa: 0.1, wl: 0.98, sinAmp: 1.3,
            }, "smooth"],
            [1.72, mortalIdlePose(1.72, weapon), "smooth"],
            [1.8, mortalIdlePose(1.8, weapon), "smooth"],
          ];

      let tf = t;
      let shake: [number, number] = [0, 0];
      if (!isBow) {
        if (t >= 0.32 && t < 0.37) { tf = 0.32; shake = [1.2, 0.8]; }
        else if (t >= 0.70 && t < 0.75) { tf = 0.70; shake = [1.4, -0.9]; }
        else if (t >= 1.12 && t < 1.20) { tf = 1.12; shake = [2.2, 1.5]; }
      }
      const pose = sampleTrack(track, tf);
      pose.sinT = t * 2.2;
      const ghosts = !isBow && t >= 0.98 && t <= 1.24
        ? [{ ...sampleTrack(track, Math.max(0, tf - 0.07), false), sinT: (t - 0.07) * 2.2 }]
        : [];
      return { pose, shake, ghosts, isSideCombat: Math.abs((pose.yaw ?? 0) - YAW_SIDE) < 0.45 };
    },
    drawVfx(p, t, outfit, weapon, hx, hy) {
      const pal = ramp(outfit.fxPalette);
      if (weapon === "bamboo_bow") {
        if (t >= 0.80 && t <= 1.28) {
          const u = (t - 0.80) / 0.48;
          const ax = hx + 18 + u * 84;
          p.beam(ax - 18, hy - 15, ax, hy - 15, 2, pal[2], 1 - u * 0.5);
          p.line(ax - 12, hy - 15, ax + 3, hy - 15, pal[4], 1 - u * 0.3);
          p.glow(ax, hy - 15, 6, pal[3], (1 - u) * 0.5);
        }
        return;
      }
      if (t >= 0.29 && t <= 0.58) {
        drawWindArc(p, hx + 14, hy - 14, weapon === "unarmed" ? 18 : 28, 11, -1.1, 0.9, (t - 0.29) / 0.29, outfit.fxPalette, 11);
      }
      if (t >= 0.67 && t <= 0.96) {
        drawWindArc(p, hx + 15, hy - 16, weapon === "unarmed" ? 19 : 27, 18, 1.0, -1.3, (t - 0.67) / 0.29, outfit.fxPalette, 22);
      }
      if (t >= 1.09 && t <= 1.48) {
        const u = (t - 1.09) / 0.39;
        drawWindArc(p, hx + 16, hy - 15, weapon === "unarmed" ? 24 : 33, 22, -1.65, 0.72, u, outfit.fxPalette, 33);
        const fade = 1 - u;
        p.ellipse(hx + 22, hy - 1, 5 + u * 24, 2 + u * 7, pal[2], fade * 0.45);
        p.glow(hx + 22, hy - 4, 12, pal[3], fade * 0.5);
      }
    },
  },

  dodge: {
    id: "dodge",
    label: "Lướt Né Sóng Sin",
    desc: "Khinh công phàm nhân nhảy lướt sóng hình sin kèm tàn ảnh & bụi gió",
    duration: 1.1,
    loop: true,
    evaluate(t, weapon) {
      const makePose = (tt: number): MortalPose => {
        const ww = (tt / 1.1) * Math.PI * 2;
        const dd: 1 | -1 = Math.cos(ww) >= 0 ? 1 : -1;
        return {
          yaw: YAW_SIDE,
          face: dd,
          x: Math.sin(ww) * 28,
          y: -Math.abs(Math.sin(ww * 2)) * 9,
          lean: 7.5,
          crouch: 2.0,
          fx: -7, fy: -11, fz: 4.5,
          bx: 8, by: -14, bz: -4.5,
          ffx: 6, ffy: -4, fbx: -8, fby: -3,
          weapon,
          sa: -2.6,
          wl: 1,
          sinT: tt * 3.4,
          sinAmp: 2.0,
        };
      };
      const pose = makePose(t);
      const ghosts = [0.05, 0.11].map((dt) => makePose((t - dt + 1.1) % 1.1));
      return { pose, shake: [0, 0], ghosts, isSideCombat: true };
    },
    drawVfx(p, t, outfit) {
      const pal = ramp(outfit.fxPalette);
      let px = 0, py = 0;
      for (let i = 0; i <= 14; i++) {
        const tt = t - i * 0.025;
        const ww = (tt / 1.1) * Math.PI * 2;
        const nx = 96 + Math.sin(ww) * 28;
        const ny = 96 - 14 - Math.abs(Math.sin(ww * 2)) * 9;
        if (i > 0) p.beam(px, py, nx, ny, Math.max(1, 3 - (i >> 2)), pal[3], (1 - i / 14) * 0.7);
        px = nx; py = ny;
      }
    },
  },

  meditate: {
    id: "meditate",
    label: "Tụ Khí Dẫn Linh",
    desc: "Phàm Nhân tĩnh tâm đối diện màn hình · những tia linh khí đầu tiên xoáy sóng sin!",
    duration: 2.4,
    loop: true,
    evaluate(t, weapon) {
      const s = Math.sin(t * 2.618);
      return {
        pose: {
          ...MORTAL_FRONT_BASE,
          yaw: YAW_FRONT,
          crouch: 3.5 + s * 0.5,
          lean: 0,
          fx: -4.5, fy: -12.5 + s * 0.6, fz: 6.2,
          bx: 4.5, by: -12.5 + s * 0.6, bz: -5.2,
          ffx: -3.2, ffy: -1.8, fbx: 3.2, fby: -1.8,
          weapon,
          sa: -1.57,
          sinT: t * 1.4,
          sinAmp: 1.25,
          qiGlow: 1,
          front: true,
        },
        shake: [0, 0],
        ghosts: [],
        isSideCombat: false,
      };
    },
    drawVfx(p, t, _outfit, _w, hx, hy) {
      const qiPal = ramp(["#15594c", "#2eb899", "#78f5d6", "#d9fff5", "#ffffff"]);
      const pulse = 0.6 + 0.3 * Math.sin(t * 2.618);
      p.ellipse(hx, hy + 1, 20, 6, qiPal[1], 0.4 * pulse);
      p.glow(hx, hy - 10, 18, qiPal[2], 0.32 * pulse);
      // Rising sinusoidal jade spiritual qi motes (foreshadowing breakthrough to Luyện Khí!)
      for (let i = 0; i < 6; i++) {
        const phase = (t * 0.45 + i / 6) % 1;
        const ang = phase * Math.PI * 3 + i * 1.1;
        const mx = hx + Math.cos(ang) * (13 - phase * 6);
        const my = hy - 2 - phase * 34;
        const a = Math.sin(phase * Math.PI);
        p.dot(mx, my, qiPal[3], a);
        p.glow(mx, my, 4, qiPal[2], a * 0.45);
      }
    },
  },
};
