// 100% pixelfx Demonic Path (Ma Đạo) Character Studio — Main Runtime
// Uses official pixelfx/core/fx.js (createFrame, clearFrame, painterFor, composite)

import { createFrame, clearFrame, painterFor, composite } from "../pixelfx/core/fx.js";
import { hex } from "../pixelfx/core/color.js";
import {
  MADAO_SKINS,
  blitMaDaoToFrame,
  renderMaDaoPose,
  type MaDaoBodyMode,
  type MaDaoPose,
  type MaDaoSkinId,
  type MaDaoWeaponId,
} from "./madaoRig";
import { MADAO_ACTS, type MaDaoActId } from "./madaoActs";

const FW = 192;
const FH = 120;
const HERO_X = 92;
const HERO_Y = 96;

const canvas = document.getElementById("stage") as HTMLCanvasElement;
canvas.width = FW;
canvas.height = FH;
const ctx = canvas.getContext("2d")!;
ctx.imageSmoothingEnabled = false;

const frame = createFrame(FW, FH);
const imgData = ctx.createImageData(FW, FH);
const bgColor = new Uint32Array(FW * FH);

function bakeAbyssBackground(skinId: MaDaoSkinId) {
  const bgFrame = createFrame(FW, FH);
  const p = painterFor(bgFrame);
  const skyMap: Record<MaDaoSkinId, string[]> = {
    huyet_nguyet: ["#08030a", "#120614", "#1f091c", "#2d0c24", "#3d102a"],
    u_minh: ["#03090a", "#061414", "#0a2120", "#0f302c", "#154039"],
    hon_don: ["#070412", "#100824", "#1b0d38", "#27134d", "#341963"],
  };
  const sky = skyMap[skinId];
  for (let y = 0; y < FH; y++) {
    const band = Math.min(sky.length - 1, Math.floor((y / 84) * sky.length));
    const col = hex(y < 84 ? sky[band] : "#0d0712");
    for (let x = 0; x < FW; x++) bgFrame.color[y * FW + x] = col;
  }
  // Jagged Abyssal Demon Peaks
  for (let x = 0; x < FW; x++) {
    const h1 = 62 - Math.round(Math.abs(Math.sin(x * 0.045)) * 16 + Math.cos(x * 0.13) * 5);
    const h2 = 73 - Math.round(Math.abs(Math.sin(x * 0.08 + 1.2)) * 9 + Math.cos(x * 0.17) * 3);
    for (let y = h1; y < 84; y++) bgFrame.color[y * FW + x] = hex("#120917");
    for (let y = h2; y < 84; y++) bgFrame.color[y * FW + x] = hex("#1b0d21");
  }
  // Obsidian Altar Stone Floor
  p.rect(0, 84, FW, FH - 84, hex("#110917"));
  p.line(0, 84, FW, 84, hex("#4a2042"));
  p.line(0, 85, FW, 85, hex("#261026"));
  for (let y = 90; y < FH; y += 8) {
    p.line(0, y, FW, y, hex("#1a0e21"));
    for (let x = (y % 16 === 0 ? 12 : 0); x < FW; x += 24) {
      p.line(x, y, x, Math.min(FH - 1, y + 7), hex("#1a0e21"));
    }
  }
  bgColor.set(bgFrame.color);
}

const state = {
  bodyMode: "chibi" as MaDaoBodyMode,
  skin: "huyet_nguyet" as MaDaoSkinId,
  weapon: "scythe" as MaDaoWeaponId,
  act: "sin_idle" as MaDaoActId,
  t: 0,
  paused: false,
  showWave: true,
  manualYaw: null as number | null,
};

bakeAbyssBackground(state.skin);

const anglePill = document.getElementById("angle-pill")!;
const hudInfo = document.getElementById("hud-info")!;
const hudDesc = document.getElementById("hud-desc")!;
const yawSlider = document.getElementById("yaw-slider") as HTMLInputElement;
const yawVal = document.getElementById("yaw-val")!;

function setAct(actId: MaDaoActId) {
  state.act = actId;
  state.t = 0;
  state.manualYaw = null;
  yawSlider.value = "0";
  yawVal.textContent = "Tự động";
  syncButtons();
}

function renderOneFrame() {
  const def = MADAO_ACTS[state.act];
  const skin = MADAO_SKINS[state.skin];
  const ev = def.evaluate(state.t, state.weapon);
  const pose: MaDaoPose = { ...ev.pose, weapon: state.weapon, bodyMode: state.bodyMode };
  if (state.manualYaw !== null) pose.yaw = state.manualYaw;

  clearFrame(frame);
  const p = painterFor(frame);
  const hx = HERO_X + (pose.x ?? 0) + ev.shake[0];
  const hy = HERO_Y + (pose.y ?? 0) + ev.shake[1];

  // Background ambient demon moon & mist
  p.circle(156, 22, 10, hex(skin.fxPalette[1]));
  p.circle(156, 22, 8, hex(skin.fxPalette[3]));
  p.glow(156, 22, 22, hex(skin.fxPalette[2]), 0.35);

  // Back VFX (Blood Moon Eclipse, Ground Demon Array)
  if (def.drawBackVfx) def.drawBackVfx(p, state.t, skin, hx, hy);

  // Floating shadow under levitating Demon Sovereign
  const airScale = Math.max(0.4, 1 + (pose.y ?? 0) / 55);
  p.ellipse(HERO_X + (pose.x ?? 0), HERO_Y + 1, 12 * airScale, 3.8 * airScale, hex("#040107"), 0.78);

  // Sinusoidal Phantom Ghosts (Bayer dithered tinted after-images)
  if (ev.ghosts.length) {
    const gCol = hex(skin.fxPalette[2]);
    ev.ghosts.forEach((gp, idx) => {
      const gPose: MaDaoPose = { ...gp, weapon: state.weapon, bodyMode: state.bodyMode };
      if (state.manualYaw !== null) gPose.yaw = state.manualYaw;
      const gRes = renderMaDaoPose(gPose, state.skin);
      blitMaDaoToFrame(frame, gRes, HERO_X + (gPose.x ?? 0), HERO_Y + (gPose.y ?? 0), {
        tint: gCol,
        alpha: Math.max(0.16, 0.5 - idx * 0.1),
        glowScale: 0,
      });
    });
  }

  // Main 100% pixelfx Ma Đạo Character Render
  const res = renderMaDaoPose(pose, state.skin);
  blitMaDaoToFrame(frame, res, hx, hy, { glowScale: 0.78 });

  // Front VFX (Crimson Crescent Slashes, Double-Helix Flame Pillar, Sin Ribbons)
  if (def.drawFrontVfx) def.drawFrontVfx(p, state.t, skin, hx, hy);

  // Live Mini Sinusoidal Wave Visualizer in top-left corner of canvas
  if (state.showWave) {
    const wy0 = 14;
    for (let x = 8; x < 46; x++) {
      const y = wy0 + Math.round(Math.sin((x - 8) * 0.28 - state.t * 4.5) * 4.5);
      p.dot(x, y, hex(skin.fxPalette[3]), 0.85);
    }
    const dotY = wy0 + Math.round(Math.sin(-state.t * 4.5) * 4.5);
    p.circle(46, dotY, 1.5, hex(skin.fxPalette[4]));
    p.glow(46, dotY, 5, hex(skin.fxPalette[2]), 0.6);
  }

  // Impact white/crimson screen flash on Ultimate slam
  if (ev.flash > 0.01) {
    p.glow(hx + 30, hy - 20, 75, hex(skin.fxPalette[3]), ev.flash);
  }

  composite(frame, imgData.data, bgColor, 1.25);
  ctx.putImageData(imgData, 0, 0);

  const isSide = state.manualYaw !== null
    ? Math.abs(Math.sin(state.manualYaw - (56 * Math.PI) / 180)) > 0.35
    : ev.isSideCombat;
  anglePill.textContent = isSide
    ? "🔥 TUNG CHIÊU · GÓC NGHIÊNG (3/4 SIDE)"
    : "🌙 LƠ LỬNG SÓNG SIN · ĐỐI DIỆN MÀN HÌNH";
  anglePill.classList.toggle("side", isSide);
  hudInfo.textContent = `100% pixelfx Ma Đạo · ${skin.name} · ${def.label}`;
  hudDesc.textContent = def.desc;
}

function exportSpriteSheet() {
  const def = MADAO_ACTS[state.act];
  const count = Math.max(6, Math.min(24, Math.round(def.duration * 12)));
  const cw = 112, ch = 96;
  const cols = Math.min(8, count);
  const rows = Math.ceil(count / cols);
  const sheet = document.createElement("canvas");
  sheet.width = cols * cw;
  sheet.height = rows * ch;
  const sctx = sheet.getContext("2d")!;
  const f = createFrame(cw, ch);
  const idata = sctx.createImageData(cw, ch);
  const skin = MADAO_SKINS[state.skin];

  for (let i = 0; i < count; i++) {
    const t = (i / count) * def.duration;
    const ev = def.evaluate(t, state.weapon);
    const pose: MaDaoPose = { ...ev.pose, weapon: state.weapon, bodyMode: state.bodyMode };
    clearFrame(f);
    const p = painterFor(f);
    const hx = Math.floor(cw / 2) - 4 + (pose.x ?? 0) * 0.45;
    const hy = ch - 12 + (pose.y ?? 0);
    const res = renderMaDaoPose(pose, state.skin);
    blitMaDaoToFrame(f, res, hx, hy, { glowScale: 0.8 });
    if (def.drawFrontVfx) def.drawFrontVfx(p, t, skin, hx, hy);
    composite(f, idata.data, null, 1.2);
    sctx.putImageData(idata, (i % cols) * cw, Math.floor(i / cols) * ch);
  }
  const a = document.createElement("a");
  a.download = `pixelfx_madao_${state.bodyMode}_${state.skin}_${state.act}_${cols}x${rows}.png`;
  a.href = sheet.toDataURL("image/png");
  a.click();
}

function syncButtons() {
  document.querySelectorAll<HTMLButtonElement>("[data-body]").forEach((b) =>
    b.classList.toggle("active", b.dataset.body === state.bodyMode)
  );
  document.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((b) =>
    b.classList.toggle("active", b.dataset.act === state.act)
  );
  document.querySelectorAll<HTMLButtonElement>("[data-skin]").forEach((b) =>
    b.classList.toggle("active", b.dataset.skin === state.skin)
  );
  document.querySelectorAll<HTMLButtonElement>("[data-weapon]").forEach((b) =>
    b.classList.toggle("active", b.dataset.weapon === state.weapon)
  );
  document.getElementById("btn-wave")?.classList.toggle("active", state.showWave);
  document.getElementById("btn-pause")?.classList.toggle("active", state.paused);
}

document.querySelectorAll<HTMLButtonElement>("[data-body]").forEach((b) =>
  b.addEventListener("click", () => {
    state.bodyMode = b.dataset.body as MaDaoBodyMode;
    syncButtons();
  })
);
document.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((b) =>
  b.addEventListener("click", () => setAct(b.dataset.act as MaDaoActId))
);
document.querySelectorAll<HTMLButtonElement>("[data-skin]").forEach((b) =>
  b.addEventListener("click", () => {
    state.skin = b.dataset.skin as MaDaoSkinId;
    bakeAbyssBackground(state.skin);
    syncButtons();
  })
);
document.querySelectorAll<HTMLButtonElement>("[data-weapon]").forEach((b) =>
  b.addEventListener("click", () => {
    state.weapon = b.dataset.weapon as MaDaoWeaponId;
    syncButtons();
  })
);
document.getElementById("btn-wave")?.addEventListener("click", () => { state.showWave = !state.showWave; syncButtons(); });
document.getElementById("btn-pause")?.addEventListener("click", () => { state.paused = !state.paused; syncButtons(); });
document.getElementById("btn-export")?.addEventListener("click", exportSpriteSheet);

yawSlider.addEventListener("input", () => {
  const deg = Number(yawSlider.value);
  state.manualYaw = (deg * Math.PI) / 180;
  yawVal.textContent = `${deg}°`;
});

canvas.addEventListener("click", () => {
  setAct(state.act === "blood_combo" ? "blood_moon_ult" : "blood_combo");
});

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === "j" || k === " ") { e.preventDefault(); setAct("blood_combo"); }
  else if (k === "k") setAct("blood_moon_ult");
  else if (k === "i") setAct("sin_idle");
  else if (k === "d") setAct("sin_dash");
  else if (k === "v") setAct("soul_vortex");
});

(window as any).__madaoStudio = {
  setState(patch: Partial<typeof state>) {
    const prevSkin = state.skin;
    Object.assign(state, patch);
    if (state.skin !== prevSkin) bakeAbyssBackground(state.skin);
    syncButtons();
    renderOneFrame();
  },
  renderNow: renderOneFrame,
};

syncButtons();

let last = performance.now();
function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.paused) {
    const def = MADAO_ACTS[state.act];
    state.t += dt;
    if (state.t >= def.duration) state.t = def.loop ? state.t % def.duration : def.duration;
  }
  renderOneFrame();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
