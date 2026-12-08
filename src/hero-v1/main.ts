// Tiên Lộ — Hero Standard v1.0 Playable 2D Side-Scrolling Sandbox
// Runs all 3 compiled 15s-video barehanded heroes (pham_nhan_vai, pham_nhan_non, ngu_kiem)
// + Dynamic Weapon Socket System + 100% pixelfx Dual-Buffer (color + light) VFX!

import { createFrame, clearFrame, painterFor, composite } from "../pixelfx/core/fx.js";
import { hex, ramp } from "../pixelfx/core/color.js";

type HeroId = "pham_nhan_vai" | "pham_nhan_non" | "ngu_kiem";
type AnimName = "idle" | "run" | "jump" | "combat" | "skills";
type WeaponId = "unarmed" | "iron_sword" | "jade_sword" | "greatsword" | "spear" | "demon_scythe";

interface HeroDef {
  id: HeroId;
  name: string;
  realm: string;
  fxPalette: string[];
}

const HEROES: Record<HeroId, HeroDef> = {
  pham_nhan_vai: {
    id: "pham_nhan_vai",
    name: "Phàm Nhân · Áo Vải Gai",
    realm: "Phàm Nhân (Cảnh Giới 0)",
    fxPalette: ["#5e4b36", "#a88f64", "#e8d7ab", "#fff8de", "#ffffff"],
  },
  pham_nhan_non: {
    id: "pham_nhan_non",
    name: "Phàm Nhân · Nón Lá Trúc",
    realm: "Phàm Nhân · Du Hiệp",
    fxPalette: ["#2e4f66", "#5891b3", "#9bd6ed", "#dcf8ff", "#ffffff"],
  },
  ngu_kiem: {
    id: "ngu_kiem",
    name: "Ngự Kiếm Tu · Thanh Vân",
    realm: "Luyện Khí Kỳ · Class 1",
    fxPalette: ["#0f4240", "#1e8f80", "#45e6c8", "#a8fff0", "#ffffff"],
  },
};

const ANIM_META: Record<AnimName, { frames: number; fps: number }> = {
  idle:   { frames: 4, fps: 6 },
  run:    { frames: 6, fps: 12 },
  jump:   { frames: 3, fps: 8 },
  combat: { frames: 4, fps: 12 },
  skills: { frames: 4, fps: 6 },
};

// Measured handSocket coordinates inside 128x128 cell (FOOT_Y = 114, facing RIGHT)
// Each entry: [x, y, angleRad] relative to cell top-left
const HAND_SOCKETS: Record<AnimName, [number, number, number][]> = {
  idle: [
    [76, 78, -0.35],
    [76, 77, -0.32],
    [76, 78, -0.35],
    [76, 79, -0.38],
  ],
  run: [
    [75, 73, -2.35],
    [78, 72, -2.25],
    [74, 74, -2.45],
    [76, 73, -2.35],
    [78, 72, -2.20],
    [75, 74, -2.40],
  ],
  jump: [
    [77, 68, -1.85],
    [78, 66, -1.65],
    [77, 70, -1.95],
  ],
  combat: [
    [72, 71, -2.35], // Wind-up
    [88, 67,  0.08], // Strike 1 (forward thrust/slash)
    [66, 38, -1.55], // Strike 2 (overhead raise)
    [78, 76,  0.65], // Strike 3 (downward finisher)
  ],
  skills: [
    [71, 63, -1.35], // Guard
    [54, 74, -2.75], // Dash
    [82, 70, -0.25], // Cast
    [74, 98, -1.57], // Meditate (weapon floats vertically beside hero!)
  ],
};

// ---- Load all 3 compiled hero sprite sheets
const sprites: Record<string, HTMLImageElement> = {};
function loadHeroSheets(): Promise<void> {
  const jobs: Promise<void>[] = [];
  for (const hid of Object.keys(HEROES) as HeroId[]) {
    for (const anim of Object.keys(ANIM_META) as AnimName[]) {
      const key = `${hid}/${anim}`;
      jobs.push(new Promise((resolve) => {
        const img = new Image();
        img.onload = () => { sprites[key] = img; resolve(); };
        img.onerror = () => resolve();
        img.src = `./sprites/heroes/${hid}/${anim}.png`;
      }));
    }
  }
  return Promise.all(jobs).then(() => undefined);
}

// ---- Canvas Setup (416x234 native 16:9 side-scrolling pixel art -> displayed crisp 2x = 832x468)
const VW = 416;
const VH = 234;
const GROUND_Y = 192;

const canvas = document.getElementById("stage") as HTMLCanvasElement;
canvas.width = VW;
canvas.height = VH;
const ctx = canvas.getContext("2d")!;
ctx.imageSmoothingEnabled = false;

// pixelfx Dual-Buffer VFX layer (100% pixelfx!)
const fxFrame = createFrame(VW, VH);
const fxCanvas = document.createElement("canvas");
fxCanvas.width = VW;
fxCanvas.height = VH;
const fxCtx = fxCanvas.getContext("2d")!;
const fxImgData = fxCtx.createImageData(VW, VH);

// ---- Active pixelfx VFX pool
interface ActiveFx {
  kind: "slash1" | "slash2" | "slash3" | "cast" | "dust";
  x: number;
  y: number;
  dir: 1 | -1;
  t: number;
  dur: number;
  pal: string[];
}
const activeFx: ActiveFx[] = [];

// ---- Player Side-Scrolling State
const player = {
  hero: "pham_nhan_vai" as HeroId,
  weapon: "iron_sword" as WeaponId,
  x: 208,
  y: GROUND_Y,
  vx: 0,
  vy: 0,
  dir: 1 as 1 | -1,
  state: "idle" as "idle" | "run" | "jump" | "combat" | "guard" | "dash" | "cast" | "meditate",
  stateT: 0,
  comboStep: 0,
  camX: 0,
  shake: 0,
  ghosts: [] as { x: number; y: number; dir: 1 | -1; anim: AnimName; frame: number; alpha: number }[],
};

const keys = new Set<string>();
const statusPill = document.getElementById("status-pill")!;
const hudLeft = document.getElementById("hud-left")!;
const hudRight = document.getElementById("hud-right")!;

function triggerAction(act: "combo" | "jump" | "dash" | "guard" | "cast" | "meditate" | "idle") {
  const pal = HEROES[player.hero].fxPalette;
  if (act === "idle") {
    player.state = "idle";
    player.stateT = 0;
    return;
  }
  if (act === "jump") {
    if (player.y >= GROUND_Y - 1) {
      player.vy = -235;
      player.state = "jump";
      player.stateT = 0;
      activeFx.push({ kind: "dust", x: player.x, y: GROUND_Y, dir: player.dir, t: 0, dur: 0.35, pal });
    }
    return;
  }
  if (act === "combo") {
    player.state = "combat";
    player.stateT = 0;
    player.comboStep = (player.comboStep + 1) % 3;
    player.vx = player.dir * 85;
    player.shake = player.comboStep === 2 ? 3.5 : 1.8;
    activeFx.push({
      kind: player.comboStep === 0 ? "slash1" : player.comboStep === 1 ? "slash2" : "slash3",
      x: player.x + player.dir * 24,
      y: player.y - 40,
      dir: player.dir,
      t: 0,
      dur: 0.34,
      pal,
    });
    return;
  }
  if (act === "dash") {
    player.state = "dash";
    player.stateT = 0;
    player.vx = player.dir * 260;
    activeFx.push({ kind: "dust", x: player.x, y: player.y, dir: player.dir, t: 0, dur: 0.35, pal });
    return;
  }
  if (act === "cast") {
    player.state = "cast";
    player.stateT = 0;
    player.shake = 2.8;
    activeFx.push({ kind: "cast", x: player.x + player.dir * 34, y: player.y - 38, dir: player.dir, t: 0, dur: 0.55, pal });
    return;
  }
  player.state = act;
  player.stateT = 0;
}

// ---- Crisp Pixel-Art Weapon Renderer (attached dynamically to handSocket!)
function drawEquippedWeapon(
  c: CanvasRenderingContext2D,
  wId: WeaponId,
  sx: number,
  sy: number,
  angle: number,
  dir: 1 | -1
) {
  if (wId === "unarmed") return;
  c.save();
  c.translate(Math.round(sx), Math.round(sy));
  c.scale(dir, 1);
  c.rotate(angle);

  if (wId === "iron_sword" || wId === "jade_sword") {
    const isJade = wId === "jade_sword";
    // Grip & crossguard
    c.fillStyle = "#4d2b1c";
    c.fillRect(-7, -1, 7, 3);
    c.fillStyle = isJade ? "#f5d27a" : "#8c99a8";
    c.fillRect(0, -5, 2, 11);
    // Blade pointing along +X
    c.fillStyle = isJade ? "#99ffee" : "#e3ebf5";
    c.fillRect(2, -2, 26, 2);
    c.fillStyle = isJade ? "#30c9ad" : "#9aa8ba";
    c.fillRect(2, 0, 24, 2);
    c.fillStyle = "#ffffff";
    c.fillRect(26, -1, 4, 2);
  } else if (wId === "greatsword") {
    c.fillStyle = "#3d2219";
    c.fillRect(-10, -2, 10, 4);
    c.fillStyle = "#e8b443";
    c.fillRect(0, -7, 3, 15);
    c.fillStyle = "#d9e2ec";
    c.fillRect(3, -4, 34, 4);
    c.fillStyle = "#6c7a8c";
    c.fillRect(3, 0, 32, 4);
    c.fillStyle = "#ffcf5c";
    c.fillRect(6, -1, 22, 2);
  } else if (wId === "spear") {
    c.fillStyle = "#7a4e2c";
    c.fillRect(-24, -1, 56, 2);
    c.fillStyle = "#e03a4b";
    c.fillRect(28, 1, 5, 3);
    c.fillStyle = "#edf4fa";
    c.fillRect(32, -2, 13, 2);
    c.fillStyle = "#91a3b8";
    c.fillRect(32, 0, 11, 2);
  } else if (wId === "demon_scythe") {
    c.fillStyle = "#2b1d2e";
    c.fillRect(-20, -1, 52, 2);
    c.fillStyle = "#ff3b62";
    c.fillRect(30, -3, 4, 6);
    // Curved crimson blade
    c.fillStyle = "#8a0e29";
    c.fillRect(24, 2, 10, 14);
    c.fillStyle = "#ff476c";
    c.fillRect(19, 12, 10, 10);
    c.fillStyle = "#fff0f5";
    c.fillRect(28, 3, 4, 15);
  }
  c.restore();
}

// ---- Side-Scrolling Parallax Xianxia Meadow Background
function drawBackground(camX: number) {
  // Sky gradient bands
  const bands = ["#2e5673", "#3e6e8a", "#578ea6", "#7eb3c4", "#a9d6d8", "#d4ede8"];
  const bh = Math.ceil(GROUND_Y / bands.length);
  for (let i = 0; i < bands.length; i++) {
    ctx.fillStyle = bands[i];
    ctx.fillRect(0, i * bh, VW, bh + 1);
  }
  // Morning sun
  ctx.fillStyle = "#fff4cc";
  ctx.fillRect(334, 28, 22, 22);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(338, 32, 14, 14);

  // Far parallax mountains
  ctx.fillStyle = "#48757a";
  for (let x = 0; x < VW; x += 2) {
    const wx = x + camX * 0.15;
    const h = 58 + Math.round(Math.sin(wx * 0.018) * 24 + Math.cos(wx * 0.041) * 10);
    ctx.fillRect(x, GROUND_Y - h, 2, h);
  }
  // Mid parallax pine/bamboo hills
  ctx.fillStyle = "#2f5c55";
  for (let x = 0; x < VW; x += 2) {
    const wx = x + camX * 0.35;
    const h = 34 + Math.round(Math.sin(wx * 0.03 + 1.1) * 14 + Math.cos(wx * 0.07) * 6);
    ctx.fillRect(x, GROUND_Y - h, 2, h);
  }
  // Bamboo pillars scrolling in mid-ground
  for (let i = -2; i < 16; i++) {
    const bx = Math.round(i * 68 - ((camX * 0.6) % 68));
    ctx.fillStyle = "#234a3e";
    ctx.fillRect(bx, 72, 4, GROUND_Y - 72);
    ctx.fillStyle = "#3f7a62";
    for (let ny = 86; ny < GROUND_Y; ny += 18) ctx.fillRect(bx - 1, ny, 6, 1);
    ctx.fillRect(bx + 4, 82, 10, 3);
    ctx.fillRect(bx - 10, 96, 10, 3);
  }

  // Side-Scrolling Ground Platform (Grass rim + Earthen village road)
  ctx.fillStyle = "#5c9e52";
  ctx.fillRect(0, GROUND_Y, VW, 4);
  ctx.fillStyle = "#3d7341";
  ctx.fillRect(0, GROUND_Y + 4, VW, 5);
  ctx.fillStyle = "#7a6248";
  ctx.fillRect(0, GROUND_Y + 9, VW, VH - GROUND_Y - 9);
  // Scrolling pebbles & grass tufts
  const off = Math.round(camX % 32);
  for (let x = -32; x < VW + 32; x += 32) {
    const gx = x - off;
    ctx.fillStyle = "#7cc767";
    ctx.fillRect(gx + 6, GROUND_Y - 2, 2, 2);
    ctx.fillRect(gx + 18, GROUND_Y - 3, 2, 3);
    ctx.fillStyle = "#5c4834";
    ctx.fillRect(gx + 10, GROUND_Y + 15, 6, 2);
    ctx.fillRect(gx + 24, GROUND_Y + 24, 4, 2);
  }
}

// ---- Render 100% pixelfx Dual-Buffer VFX
function renderPixelFx(camX: number) {
  clearFrame(fxFrame);
  const p = painterFor(fxFrame);
  for (const fx of activeFx) {
    const u = Math.min(1, fx.t / fx.dur);
    const fade = 1 - u;
    const pal = ramp(fx.pal);
    const sx = fx.x - camX;
    const sy = fx.y;

    if (fx.kind === "dust") {
      p.disc(sx - fx.dir * u * 18, sy - 3 - u * 6, 5 * fade, hex("#e3d5ba"), 0.7 * fade);
      p.disc(sx - fx.dir * u * 26, sy - 1 - u * 4, 3 * fade, hex("#ffffff"), 0.5 * fade);
    } else if (fx.kind === "slash1" || fx.kind === "slash2" || fx.kind === "slash3") {
      const a0 = fx.kind === "slash1" ? -1.2 : fx.kind === "slash2" ? 1.1 : -1.9;
      const a1 = fx.kind === "slash1" ? 1.0 : fx.kind === "slash2" ? -1.4 : 0.85;
      const rx = fx.kind === "slash3" ? 36 : 28;
      const ry = fx.kind === "slash3" ? 28 : 16;
      for (let i = 0; i < 16; i++) {
        const t0 = i / 16, t1 = (i + 1) / 16;
        const ang0 = a0 + (a1 - a0) * Math.min(1, u * 1.4) * t0;
        const ang1 = a0 + (a1 - a0) * Math.min(1, u * 1.4) * t1;
        const x0 = sx + Math.cos(ang0) * rx * fx.dir, y0 = sy + Math.sin(ang0) * ry;
        const x1 = sx + Math.cos(ang1) * rx * fx.dir, y1 = sy + Math.sin(ang1) * ry;
        const w = Math.max(1, Math.round(Math.sin(t1 * Math.PI) * 5 * fade));
        p.beam(x0, y0, x1, y1, w, pal[2], fade);
        if (t1 > 0.5) p.beam(x0, y0, x1, y1, Math.max(1, w - 2), pal[4], fade);
        if (i % 4 === 0) p.glow(x1, y1, 8, pal[3], fade * 0.55);
      }
    } else if (fx.kind === "cast") {
      const r = 8 + u * 34;
      p.ring(sx, sy, r, 2, pal[3], fade);
      p.glow(sx, sy, 18, pal[2], fade * 0.8);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + u * 4;
        p.dot(sx + Math.cos(a) * r, sy + Math.sin(a) * r, pal[4], fade);
      }
    }
  }
  // Meditation rising qi motes
  if (player.state === "meditate") {
    const pal = ramp(HEROES[player.hero].fxPalette);
    const sx = player.x - camX;
    for (let i = 0; i < 6; i++) {
      const ph = (player.stateT * 0.6 + i / 6) % 1;
      const mx = sx + Math.cos(ph * 9 + i * 1.2) * (16 - ph * 6);
      const my = player.y - 6 - ph * 56;
      p.dot(mx, my, pal[4], Math.sin(ph * Math.PI));
      p.glow(mx, my, 5, pal[3], Math.sin(ph * Math.PI) * 0.5);
    }
  }

  composite(fxFrame, fxImgData.data, null, 1.1);
  fxCtx.putImageData(fxImgData, 0, 0);
}

function getCurrentAnimFrame(): { anim: AnimName; frameIdx: number } {
  if (player.state === "idle") {
    return { anim: "idle", frameIdx: Math.floor(player.stateT * ANIM_META.idle.fps) % 4 };
  }
  if (player.state === "run") {
    return { anim: "run", frameIdx: Math.floor(player.stateT * ANIM_META.run.fps) % 6 };
  }
  if (player.state === "jump") {
    const idx = player.vy < -40 ? 0 : Math.abs(player.vy) <= 40 ? 1 : 2;
    return { anim: "jump", frameIdx: idx };
  }
  if (player.state === "combat") {
    const idx = Math.min(3, Math.floor(player.stateT * 11));
    return { anim: "combat", frameIdx: idx };
  }
  if (player.state === "guard") return { anim: "skills", frameIdx: 0 };
  if (player.state === "dash") return { anim: "skills", frameIdx: 1 };
  if (player.state === "cast") return { anim: "skills", frameIdx: 2 };
  return { anim: "skills", frameIdx: 3 }; // meditate
}

function update(dt: number) {
  player.stateT += dt;
  if (player.shake > 0) player.shake = Math.max(0, player.shake - dt * 14);

  // Horizontal input
  const left = keys.has("a") || keys.has("arrowleft");
  const right = keys.has("d") || keys.has("arrowright");

  if (player.state === "idle" || player.state === "run" || player.state === "jump" || player.state === "meditate") {
    if (left || right) {
      player.dir = right ? 1 : -1;
      player.vx = player.dir * 130;
      if (player.y >= GROUND_Y - 1) player.state = "run";
    } else {
      player.vx *= 0.72;
      if (player.state === "run") { player.state = "idle"; player.stateT = 0; }
    }
  } else if (player.state === "combat") {
    player.vx *= 0.85;
    if (player.stateT > 0.38) { player.state = "idle"; player.stateT = 0; }
  } else if (player.state === "dash") {
    player.vx *= 0.9;
    if (Math.floor(player.stateT * 30) % 2 === 0) {
      player.ghosts.push({ x: player.x, y: player.y, dir: player.dir, anim: "skills", frame: 1, alpha: 0.45 });
    }
    if (player.stateT > 0.28) { player.state = "idle"; player.stateT = 0; }
  } else if (player.state === "cast") {
    player.vx *= 0.8;
    if (player.stateT > 0.46) { player.state = "idle"; player.stateT = 0; }
  }

  // Gravity & Grounding
  player.x += player.vx * dt;
  player.vy += 680 * dt;
  player.y += player.vy * dt;
  if (player.y >= GROUND_Y) {
    player.y = GROUND_Y;
    player.vy = 0;
    if (player.state === "jump") {
      player.state = Math.abs(player.vx) > 20 ? "run" : "idle";
      player.stateT = 0;
    }
  }

  // Smooth side-scrolling camera follow
  player.camX += (player.x - VW * 0.5 - player.camX) * Math.min(1, dt * 8);

  // Update VFX & Ghosts
  for (let i = activeFx.length - 1; i >= 0; i--) {
    activeFx[i].t += dt;
    if (activeFx[i].t >= activeFx[i].dur) activeFx.splice(i, 1);
  }
  for (let i = player.ghosts.length - 1; i >= 0; i--) {
    player.ghosts[i].alpha -= dt * 2.2;
    if (player.ghosts[i].alpha <= 0) player.ghosts.splice(i, 1);
  }
}

function render() {
  const sxShake = player.shake ? (Math.random() - 0.5) * player.shake * 2 : 0;
  const syShake = player.shake ? (Math.random() - 0.5) * player.shake * 2 : 0;
  const camX = player.camX + sxShake;

  ctx.save();
  ctx.translate(0, Math.round(syShake));
  drawBackground(camX);

  // Ground shadow under hero
  const airRatio = Math.max(0.4, 1 - (GROUND_Y - player.y) / 95);
  ctx.fillStyle = "rgba(18, 28, 20, 0.45)";
  ctx.fillRect(Math.round(player.x - camX - 18 * airRatio), GROUND_Y - 1, Math.round(36 * airRatio), 4);

  // Dash ghosts
  for (const g of player.ghosts) {
    const img = sprites[`${player.hero}/${g.anim}`];
    if (!img) continue;
    ctx.save();
    ctx.globalAlpha = g.alpha;
    ctx.translate(Math.round(g.x - camX), Math.round(g.y));
    ctx.scale(g.dir, 1);
    ctx.drawImage(img, g.frame * 128, 0, 128, 128, -64, -114, 128, 128);
    ctx.restore();
  }

  // Main Hero Sprite (100% Barehanded from 15s Video!)
  const { anim, frameIdx } = getCurrentAnimFrame();
  const img = sprites[`${player.hero}/${anim}`];
  const heroScreenX = Math.round(player.x - camX);
  const heroScreenY = Math.round(player.y);

  if (img) {
    ctx.save();
    ctx.translate(heroScreenX, heroScreenY);
    ctx.scale(player.dir, 1);
    ctx.drawImage(img, frameIdx * 128, 0, 128, 128, -64, -114, 128, 128);
    ctx.restore();
  }

  // Dynamic Weapon attached to Hand Socket!
  const sock = HAND_SOCKETS[anim][frameIdx] ?? [76, 78, -0.35];
  const wx = heroScreenX + (sock[0] - 64) * player.dir;
  const wy = heroScreenY + (sock[1] - 114);
  drawEquippedWeapon(ctx, player.weapon, wx, wy, sock[2], player.dir);

  // Overlay 100% pixelfx Dual-Buffer VFX
  renderPixelFx(camX);
  ctx.drawImage(fxCanvas, 0, 0);
  ctx.restore();

  const hDef = HEROES[player.hero];
  statusPill.textContent = `${hDef.name} · [${player.state.toUpperCase()}]`;
  hudLeft.textContent = `Hero Standard v1.0 · 128×128 (0 halo, 0 clip)`;
  hudRight.textContent = `A/D Chạy · W/Space Nhảy · J Đánh · L Lướt · K Chiêu · Q Đỡ · N Thiền`;
}

// ---- UI Wiring
function syncButtons() {
  document.querySelectorAll<HTMLButtonElement>("[data-hero]").forEach((b) =>
    b.classList.toggle("active", b.dataset.hero === player.hero)
  );
  document.querySelectorAll<HTMLButtonElement>("[data-weapon]").forEach((b) =>
    b.classList.toggle("active", b.dataset.weapon === player.weapon)
  );
}

document.querySelectorAll<HTMLButtonElement>("[data-hero]").forEach((b) =>
  b.addEventListener("click", () => { player.hero = b.dataset.hero as HeroId; syncButtons(); })
);
document.querySelectorAll<HTMLButtonElement>("[data-weapon]").forEach((b) =>
  b.addEventListener("click", () => { player.weapon = b.dataset.weapon as WeaponId; syncButtons(); })
);
document.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((b) =>
  b.addEventListener("click", () => triggerAction(b.dataset.act as any))
);

canvas.addEventListener("click", () => triggerAction("combo"));

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === " " || k === "w" || k === "arrowup") { e.preventDefault(); triggerAction("jump"); }
  else if (k === "j") triggerAction("combo");
  else if (k === "l" || k === "shift") triggerAction("dash");
  else if (k === "q") triggerAction("guard");
  else if (k === "k") triggerAction("cast");
  else if (k === "n") triggerAction("meditate");
});
window.addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  keys.delete(k);
  if (k === "q" && player.state === "guard") { player.state = "idle"; player.stateT = 0; }
});

(window as any).__heroV1 = {
  setState(patch: { hero?: HeroId; weapon?: WeaponId; state?: typeof player.state; stateT?: number; dir?: 1 | -1; y?: number; vy?: number }) {
    if (patch.hero) player.hero = patch.hero;
    if (patch.weapon) player.weapon = patch.weapon;
    if (patch.dir) player.dir = patch.dir;
    if (patch.state) player.state = patch.state;
    if (patch.stateT !== undefined) player.stateT = patch.stateT;
    if (patch.y !== undefined) player.y = patch.y;
    if (patch.vy !== undefined) player.vy = patch.vy;
    syncButtons();
    render();
  },
  trigger: triggerAction,
};

loadHeroSheets().then(() => {
  syncButtons();
  let last = performance.now();
  function loop(now: number) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
});
