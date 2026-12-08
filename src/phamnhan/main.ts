// Tiên Lộ — Phàm Nhân Khởi Nguyên (100% pixelfx Chibi Sinusoidal Hero Studio)
// Official locked hero architecture ready to plug into the Tiên Lộ World Map!

import { createFrame, clearFrame, painterFor, composite } from "../pixelfx/core/fx.js";
import { hex } from "../pixelfx/core/color.js";
import {
  MORTAL_OUTFITS,
  blitMortalToFrame,
  renderMortalPose,
  type MortalHatId,
  type MortalOutfitId,
  type MortalPose,
  type MortalWeaponId,
} from "./mortalRig";
import { MORTAL_ACTS, type MortalActId } from "./mortalActs";

const FW = 192;
const FH = 120;
const HERO_X = 94;
const HERO_Y = 96;

const canvas = document.getElementById("stage") as HTMLCanvasElement;
canvas.width = FW;
canvas.height = FH;
const ctx = canvas.getContext("2d")!;
ctx.imageSmoothingEnabled = false;

const frame = createFrame(FW, FH);
const imgData = ctx.createImageData(FW, FH);
const bgColor = new Uint32Array(FW * FH);

// Sunlit Thanh Khê Village Meadow pixel backdrop (100% pixelfx pixel art)
function bakeVillageBackground() {
  const bgFrame = createFrame(FW, FH);
  const p = painterFor(bgFrame);

  // Soft morning jade-blue sky bands
  const sky = ["#4c809e", "#639cb8", "#82bad1", "#a9d6e3", "#d4ede8"];
  for (let y = 0; y < 82; y++) {
    const band = Math.min(sky.length - 1, Math.floor((y / 82) * sky.length));
    const col = hex(sky[band]);
    for (let x = 0; x < FW; x++) bgFrame.color[y * FW + x] = col;
  }

  // Morning sun
  p.circle(154, 24, 10, hex("#fff5cc"));
  p.circle(154, 24, 7, hex("#ffffff"));

  // Misty Xianxia distant peaks (2 parallax layers)
  for (let x = 0; x < FW; x++) {
    const h1 = 56 - Math.round(Math.sin(x * 0.04) * 11 + Math.cos(x * 0.09) * 5);
    const h2 = 67 - Math.round(Math.sin(x * 0.065 + 1.5) * 7 + Math.cos(x * 0.13) * 3);
    for (let y = h1; y < 82; y++) bgFrame.color[y * FW + x] = hex("#58878a");
    for (let y = h2; y < 82; y++) bgFrame.color[y * FW + x] = hex("#3e6e65");
  }

  // Distant bamboo stalks on left & right edges
  for (const bx of [14, 21, 174, 181]) {
    p.beam(bx, 34, bx, 83, 2, hex("#2c5749"));
    for (let ny = 42; ny < 80; ny += 10) p.line(bx - 1, ny, bx + 1, ny, hex("#4a8268"));
    p.ellipse(bx + 3, 40, 5, 2, hex("#3d755a"), 0.9);
    p.ellipse(bx - 3, 50, 5, 2, hex("#3d755a"), 0.9);
  }

  // Lush pixel meadow grass + warm earthen village path
  p.rect(0, 82, FW, FH - 82, hex("#3c6e47"));
  p.line(0, 82, FW, 82, hex("#68a357"));
  p.line(0, 83, FW, 83, hex("#4f874b"));
  // Earthen village road band where Phàm Nhân stands
  p.rect(0, 89, FW, 16, hex("#8f7556"));
  p.line(0, 89, FW, 89, hex("#a88d68"));
  p.line(0, 105, FW, 105, hex("#6e573e"));
  // Pixel pebbles & grass tufts
  for (let x = 6; x < FW; x += 14) {
    p.dot(x, 85 + (x % 3), hex("#7ec265"), 1);
    p.dot(x + 5, 108 + (x % 4), hex("#528f4d"), 1);
    p.dot(x + 3, 94 + (x % 5), hex("#755d42"), 0.8);
  }

  bgColor.set(bgFrame.color);
}
bakeVillageBackground();

const state = {
  outfit: "vai_gai" as MortalOutfitId,
  weapon: "unarmed" as MortalWeaponId,
  hat: "none" as MortalHatId,
  act: "idle" as MortalActId,
  t: 0,
  paused: false,
  manualYaw: null as number | null,
};

const anglePill = document.getElementById("angle-pill")!;
const hudInfo = document.getElementById("hud-info")!;
const hudDesc = document.getElementById("hud-desc")!;
const yawSlider = document.getElementById("yaw-slider") as HTMLInputElement;
const yawVal = document.getElementById("yaw-val")!;

function setAct(actId: MortalActId) {
  state.act = actId;
  state.t = 0;
  state.manualYaw = null;
  yawSlider.value = "0";
  yawVal.textContent = "Tự động";
  syncButtons();
}

function renderOneFrame() {
  const def = MORTAL_ACTS[state.act];
  const outfit = MORTAL_OUTFITS[state.outfit];
  const ev = def.evaluate(state.t, state.weapon);
  const pose: MortalPose = { ...ev.pose, weapon: state.weapon, hat: state.hat };
  if (state.manualYaw !== null) pose.yaw = state.manualYaw;

  clearFrame(frame);
  const p = painterFor(frame);
  const hx = HERO_X + (pose.x ?? 0) + ev.shake[0];
  const hy = HERO_Y + (pose.y ?? 0) + ev.shake[1];

  // Soft sunlit glow from morning sun
  p.glow(154, 24, 22, hex("#ffe8a6"), 0.25);

  // Ground contact shadow
  const airScale = Math.max(0.45, 1 + (pose.y ?? 0) / 45);
  p.ellipse(HERO_X + (pose.x ?? 0), HERO_Y + 1, 10 * airScale, 3.2 * airScale, hex("#3b2d1f"), 0.58);

  // Ghost after-images on dodge / combo finisher
  if (ev.ghosts.length) {
    const gCol = hex(outfit.fxPalette[3]);
    ev.ghosts.forEach((gp, idx) => {
      const gPose: MortalPose = { ...gp, weapon: state.weapon, hat: state.hat };
      if (state.manualYaw !== null) gPose.yaw = state.manualYaw;
      const gRes = renderMortalPose(gPose, state.outfit);
      blitMortalToFrame(frame, gRes, HERO_X + (gPose.x ?? 0), HERO_Y + (gPose.y ?? 0), {
        tint: gCol,
        alpha: Math.max(0.22, 0.45 - idx * 0.14),
      });
    });
  }

  // Main 100% pixelfx Chibi Phàm Nhân Render
  const res = renderMortalPose(pose, state.outfit);
  blitMortalToFrame(frame, res, hx, hy);

  // Live pixelfx Martial / Qi VFX
  if (def.drawVfx) def.drawVfx(p, state.t, outfit, state.weapon, hx, hy);

  composite(frame, imgData.data, bgColor, 1.0);
  ctx.putImageData(imgData, 0, 0);

  const isSide = state.manualYaw !== null
    ? Math.abs(Math.sin(state.manualYaw - (56 * Math.PI) / 180)) > 0.35
    : ev.isSideCombat;
  anglePill.textContent = isSide
    ? "⚔️ CHẠY / ĐÁNH · GÓC NGHIÊNG (3/4 SIDE)"
    : "🌿 ĐỨNG IM · ĐỐI DIỆN MÀN HÌNH (FRONT)";
  anglePill.classList.toggle("side", isSide);
  hudInfo.textContent = `Phàm Nhân Chibi pixelfx · ${outfit.name}`;
  hudDesc.textContent = def.desc;
}

function exportSpriteSheet() {
  const def = MORTAL_ACTS[state.act];
  const count = Math.max(6, Math.min(20, Math.round(def.duration * 12)));
  const cw = 80, ch = 72;
  const cols = Math.min(8, count);
  const rows = Math.ceil(count / cols);
  const sheet = document.createElement("canvas");
  sheet.width = cols * cw;
  sheet.height = rows * ch;
  const sctx = sheet.getContext("2d")!;
  const f = createFrame(cw, ch);
  const idata = sctx.createImageData(cw, ch);
  const outfit = MORTAL_OUTFITS[state.outfit];

  for (let i = 0; i < count; i++) {
    const t = (i / count) * def.duration;
    const ev = def.evaluate(t, state.weapon);
    const pose: MortalPose = { ...ev.pose, weapon: state.weapon, hat: state.hat };
    clearFrame(f);
    const p = painterFor(f);
    const hx = Math.floor(cw / 2) + (pose.x ?? 0) * 0.4;
    const hy = ch - 10 + (pose.y ?? 0);
    const res = renderMortalPose(pose, state.outfit);
    blitMortalToFrame(f, res, hx, hy);
    if (def.drawVfx) def.drawVfx(p, t, outfit, state.weapon, hx, hy);
    composite(f, idata.data, null, 1.0);
    sctx.putImageData(idata, (i % cols) * cw, Math.floor(i / cols) * ch);
  }
  const a = document.createElement("a");
  a.download = `tienlo_phamnhan_${state.outfit}_${state.act}_${cols}x${rows}.png`;
  a.href = sheet.toDataURL("image/png");
  a.click();
}

function syncButtons() {
  document.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((b) =>
    b.classList.toggle("active", b.dataset.act === state.act)
  );
  document.querySelectorAll<HTMLButtonElement>("[data-outfit]").forEach((b) =>
    b.classList.toggle("active", b.dataset.outfit === state.outfit)
  );
  document.querySelectorAll<HTMLButtonElement>("[data-weapon]").forEach((b) =>
    b.classList.toggle("active", b.dataset.weapon === state.weapon)
  );
  document.querySelectorAll<HTMLButtonElement>("[data-hat]").forEach((b) =>
    b.classList.toggle("active", b.dataset.hat === state.hat)
  );
  document.getElementById("btn-pause")?.classList.toggle("active", state.paused);
}

document.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((b) =>
  b.addEventListener("click", () => setAct(b.dataset.act as MortalActId))
);
document.querySelectorAll<HTMLButtonElement>("[data-outfit]").forEach((b) =>
  b.addEventListener("click", () => { state.outfit = b.dataset.outfit as MortalOutfitId; syncButtons(); })
);
document.querySelectorAll<HTMLButtonElement>("[data-weapon]").forEach((b) =>
  b.addEventListener("click", () => { state.weapon = b.dataset.weapon as MortalWeaponId; syncButtons(); })
);
document.querySelectorAll<HTMLButtonElement>("[data-hat]").forEach((b) =>
  b.addEventListener("click", () => { state.hat = b.dataset.hat as MortalHatId; syncButtons(); })
);
document.getElementById("btn-pause")?.addEventListener("click", () => { state.paused = !state.paused; syncButtons(); });
document.getElementById("btn-export")?.addEventListener("click", exportSpriteSheet);

yawSlider.addEventListener("input", () => {
  const deg = Number(yawSlider.value);
  state.manualYaw = (deg * Math.PI) / 180;
  yawVal.textContent = `${deg}°`;
});

canvas.addEventListener("click", () => {
  setAct(state.act === "combo" ? "dodge" : "combo");
});

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === "j" || k === " ") { e.preventDefault(); setAct("combo"); }
  else if (k === "r") setAct("run");
  else if (k === "i") setAct("idle");
  else if (k === "d") setAct("dodge");
  else if (k === "n") setAct("meditate");
});

(window as any).__phamNhanStudio = {
  setState(patch: Partial<typeof state>) {
    Object.assign(state, patch);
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
    const def = MORTAL_ACTS[state.act];
    state.t += dt;
    if (state.t >= def.duration) state.t = def.loop ? state.t % def.duration : def.duration;
  }
  renderOneFrame();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
