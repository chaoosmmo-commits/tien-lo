// 100% pixelfx Character Studio — Main Runtime
// Uses official pixelfx/core/fx.js (createFrame, clearFrame, painterFor, composite)
// + 3D Analytic Depth-Buffered Xianxia Rig (Front-Facing Idle <-> 3/4 Side-Profile Combat)

import { createFrame, clearFrame, painterFor, composite } from "../pixelfx/core/fx.js";
import { hex, ramp } from "../pixelfx/core/color.js";
import {
  SKINS,
  blitPosedToFrame,
  renderXianxiaExploded,
  renderXianxiaPose,
  xianxiaSkeleton,
  type SkinId,
  type WeaponId,
  type XianxiaPose,
} from "./xianxiaRig";
import { ACTS, type ActId } from "./xianxiaActs";

// Native pixelfx pixel resolution (192x120 -> displayed at crisp 4x = 768x480)
const FW = 192;
const FH = 120;
const HERO_X = 86;
const HERO_Y = 94;

const canvas = document.getElementById("stage") as HTMLCanvasElement;
canvas.width = FW;
canvas.height = FH;
const ctx = canvas.getContext("2d")!;
ctx.imageSmoothingEnabled = false;

const frame = createFrame(FW, FH);
const imgData = ctx.createImageData(FW, FH);
const bgColor = new Uint32Array(FW * FH);

// Pre-bake dark Xianxia stone sanctuary pixel background into bgColor (Uint32Array for pixelfx composite)
function bakeBackground() {
  const bgFrame = createFrame(FW, FH);
  const p = painterFor(bgFrame);
  // Night sky gradient bands (flat quantized pixel bands, zero vector gradient)
  const sky = ["#070a16", "#0b1024", "#101833", "#152142", "#1b2a52"];
  for (let y = 0; y < FH; y++) {
    const band = Math.min(sky.length - 1, Math.floor((y / 84) * sky.length));
    const col = hex(y < 84 ? sky[band] : "#0c101e");
    for (let x = 0; x < FW; x++) bgFrame.color[y * FW + x] = col;
  }
  // Distant mountain silhouettes
  for (let x = 0; x < FW; x++) {
    const h1 = 68 - Math.round(Math.sin(x * 0.045) * 9 + Math.cos(x * 0.11) * 4);
    const h2 = 75 - Math.round(Math.sin(x * 0.07 + 1.4) * 6 + Math.cos(x * 0.15) * 3);
    for (let y = h1; y < 84; y++) bgFrame.color[y * FW + x] = hex("#10182e");
    for (let y = h2; y < 84; y++) bgFrame.color[y * FW + x] = hex("#16213d");
  }
  // Distant moon & stars
  p.circle(154, 24, 9, hex("#2b3a63"));
  p.circle(153, 23, 7, hex("#cfe2ff"));
  const stars = [[22, 16], [48, 28], [76, 12], [112, 22], [134, 10], [176, 36], [34, 42], [95, 34]];
  for (const [sx, sy] of stars) p.dot(sx, sy, hex("#9ec2ff"), 0.8);

  // Stone platform floor
  p.rect(0, 84, FW, FH - 84, hex("#131a2e"));
  p.line(0, 84, FW, 84, hex("#364978"));
  p.line(0, 85, FW, 85, hex("#1e2947"));
  for (let y = 90; y < FH; y += 8) {
    p.line(0, y, FW, y, hex("#1a233d"));
    for (let x = (y % 16 === 0 ? 12 : 0); x < FW; x += 24) {
      p.line(x, y, x, Math.min(FH - 1, y + 7), hex("#1a233d"));
    }
  }
  // Subtle rune oval under hero
  p.ellipse(HERO_X, HERO_Y + 1, 24, 7, hex("#24355e"), 0.5);
  p.ellipse(HERO_X, HERO_Y + 1, 14, 4, hex("#192442"), 0.7);

  bgColor.set(bgFrame.color);
}
bakeBackground();

// ---- Studio State
const state = {
  skin: "truc_co_loi" as SkinId,
  weapon: "sword" as WeaponId,
  act: "idle" as ActId,
  t: 0,
  paused: false,
  xray: false,
  exploded: false,
  manualYaw: null as number | null,
  speed: 1.0,
};

const anglePill = document.getElementById("angle-pill")!;
const hudInfo = document.getElementById("hud-info")!;
const hudAngle = document.getElementById("hud-angle")!;
const yawSlider = document.getElementById("yaw-slider") as HTMLInputElement;
const yawVal = document.getElementById("yaw-val")!;

function setAct(actId: ActId) {
  state.act = actId;
  state.t = 0;
  state.manualYaw = null;
  yawSlider.value = "0";
  yawVal.textContent = "Tự động";
  const def = ACTS[actId];
  if (def.defaultWeapon) {
    state.weapon = def.defaultWeapon;
    syncButtons();
  } else {
    syncButtons();
  }
}

function renderOneFrame() {
  const def = ACTS[state.act];
  const skin = SKINS[state.skin];
  const evalRes = def.evaluate(state.t, state.weapon);
  const pose: XianxiaPose = { ...evalRes.pose, weapon: state.weapon };
  if (state.manualYaw !== null) {
    pose.yaw = state.manualYaw;
  }

  clearFrame(frame);
  const p = painterFor(frame);
  const hx = HERO_X + (pose.x ?? 0) + evalRes.shake[0];
  const hy = HERO_Y + (pose.y ?? 0) + evalRes.shake[1];

  // Ground contact shadow (pixel ellipse)
  const airScale = Math.max(0.45, 1 + (pose.y ?? 0) / 55);
  p.ellipse(HERO_X + (pose.x ?? 0), HERO_Y + 1, 11 * airScale, 3.6 * airScale, hex("#05070f"), 0.72);

  // Ghost after-images (Bayer dithered tinted silhouettes)
  if (evalRes.ghosts.length && !state.exploded) {
    const gCol = hex(skin.fxPalette[2] ?? "#6ceeff");
    evalRes.ghosts.forEach((gp, idx) => {
      const gPose: XianxiaPose = { ...gp, weapon: state.weapon };
      if (state.manualYaw !== null) gPose.yaw = state.manualYaw;
      const gRes = renderXianxiaPose(gPose, state.skin);
      blitPosedToFrame(frame, gRes, HERO_X + (gPose.x ?? 0), HERO_Y + (gPose.y ?? 0), {
        tint: gCol,
        alpha: idx === 0 ? 0.45 : 0.25,
        glowScale: 0,
      });
    });
  }

  // Main 100% pixelfx Character Render
  let tipX = hx + 16, tipY = hy - 20;
  if (state.exploded) {
    const parts = renderXianxiaExploded(pose, state.skin);
    parts.sort((a, b) => a.res.z - b.res.z);
    for (const part of parts) {
      const ex = hx + (part.cx - 0) * 0.72;
      const ey = hy + (part.cy + 20) * 0.72 - 20;
      blitPosedToFrame(frame, part.res, ex, ey, { glowScale: 0.55 });
    }
  } else {
    const res = renderXianxiaPose(pose, state.skin);
    blitPosedToFrame(frame, res, hx, hy, { glowScale: 0.6 });
    tipX = hx + res.weaponTip[0];
    tipY = hy + res.weaponTip[1];
  }

  // Live 100% pixelfx Dual-Buffer VFX (color + additive light)
  if (def.drawVfx && !state.exploded) {
    def.drawVfx(p, state.t, skin, hx, hy, tipX, tipY);
  }

  // Optional X-Ray 3D Skeleton overlay
  if (state.xray) {
    const sk = xianxiaSkeleton(pose);
    const boneCol = hex("#5eeeff");
    const jointCol = hex("#ffe066");
    for (const [a, b] of sk.bones) {
      const ja = sk.joints[a], jb = sk.joints[b];
      if (!ja || !jb) continue;
      p.line(hx + ja[0], hy + ja[1], hx + jb[0], hy + jb[1], boneCol);
    }
    for (const j of Object.values(sk.joints)) {
      p.circle(hx + j[0], hy + j[1], 1.2, jointCol);
    }
  }

  p.glow(153, 23, 18, hex("#5e8fff"), 0.22);
  composite(frame, imgData.data, bgColor, 1.15);
  ctx.putImageData(imgData, 0, 0);

  // Update orientation HUD badge
  const isSide = state.manualYaw !== null
    ? Math.abs(Math.sin(state.manualYaw - (56 * Math.PI) / 180)) > 0.35
    : evalRes.isSideCombat;
  anglePill.textContent = isSide
    ? "⚔️ ĐANG ĐÁNH · GÓC NGHIÊNG (3/4 SIDE)"
    : "🧘 ĐỨNG IM · ĐỐI DIỆN MÀN HÌNH (FRONT)";
  anglePill.classList.toggle("side", isSide);
  hudInfo.textContent = `100% pixelfx · ${FW}×${FH}px · ${skin.name} · ${def.label}`;
  hudAngle.textContent = state.manualYaw !== null
    ? `Xoay tay: ${Math.round((state.manualYaw * 180) / Math.PI)}°`
    : def.angleNote;
}

// ---- Export 12fps Sprite Sheet PNG directly from pixelfx
function exportSpriteSheet() {
  const def = ACTS[state.act];
  const count = Math.max(4, Math.min(24, Math.round(def.duration * 12)));
  const cw = 96, ch = 80;
  const cols = Math.min(8, count);
  const rows = Math.ceil(count / cols);
  const sheet = document.createElement("canvas");
  sheet.width = cols * cw;
  sheet.height = rows * ch;
  const sctx = sheet.getContext("2d")!;
  const f = createFrame(cw, ch);
  const idata = sctx.createImageData(cw, ch);
  const skin = SKINS[state.skin];

  for (let i = 0; i < count; i++) {
    const t = (i / count) * def.duration;
    const ev = def.evaluate(t, state.weapon);
    const pose: XianxiaPose = { ...ev.pose, weapon: state.weapon };
    clearFrame(f);
    const p = painterFor(f);
    const hx = Math.floor(cw / 2) - 4 + (pose.x ?? 0) * 0.5;
    const hy = ch - 12 + (pose.y ?? 0);
    const res = renderXianxiaPose(pose, state.skin);
    blitPosedToFrame(f, res, hx, hy, { glowScale: 0.65 });
    if (def.drawVfx) def.drawVfx(p, t, skin, hx, hy, hx + res.weaponTip[0], hy + res.weaponTip[1]);
    composite(f, idata.data, null, 1.1);
    sctx.putImageData(idata, (i % cols) * cw, Math.floor(i / cols) * ch);
  }
  const a = document.createElement("a");
  a.download = `pixelfx_${state.skin}_${state.act}_${cols}x${rows}.png`;
  a.href = sheet.toDataURL("image/png");
  a.click();
}

// ---- UI Wiring
function syncButtons() {
  document.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((b) =>
    b.classList.toggle("active", b.dataset.act === state.act)
  );
  document.querySelectorAll<HTMLButtonElement>("[data-skin]").forEach((b) =>
    b.classList.toggle("active", b.dataset.skin === state.skin)
  );
  document.querySelectorAll<HTMLButtonElement>("[data-weapon]").forEach((b) =>
    b.classList.toggle("active", b.dataset.weapon === state.weapon)
  );
  document.getElementById("btn-xray")?.classList.toggle("active", state.xray);
  document.getElementById("btn-exploded")?.classList.toggle("active", state.exploded);
  document.getElementById("btn-pause")?.classList.toggle("active", state.paused);
}

document.querySelectorAll<HTMLButtonElement>("[data-act]").forEach((b) => {
  b.addEventListener("click", () => setAct(b.dataset.act as ActId));
});
document.querySelectorAll<HTMLButtonElement>("[data-skin]").forEach((b) => {
  b.addEventListener("click", () => {
    state.skin = b.dataset.skin as SkinId;
    syncButtons();
  });
});
document.querySelectorAll<HTMLButtonElement>("[data-weapon]").forEach((b) => {
  b.addEventListener("click", () => {
    state.weapon = b.dataset.weapon as WeaponId;
    syncButtons();
  });
});

document.getElementById("btn-xray")?.addEventListener("click", () => {
  state.xray = !state.xray;
  syncButtons();
});
document.getElementById("btn-exploded")?.addEventListener("click", () => {
  state.exploded = !state.exploded;
  syncButtons();
});
document.getElementById("btn-pause")?.addEventListener("click", () => {
  state.paused = !state.paused;
  syncButtons();
});
document.getElementById("btn-export")?.addEventListener("click", exportSpriteSheet);

yawSlider.addEventListener("input", () => {
  const deg = Number(yawSlider.value);
  state.manualYaw = (deg * Math.PI) / 180;
  yawVal.textContent = `${deg}°`;
});

canvas.addEventListener("click", () => {
  setAct(state.act === "combo" ? "ult" : "combo");
});

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k === "j" || k === " ") { e.preventDefault(); setAct("combo"); }
  else if (k === "k") setAct("ult");
  else if (k === "i") setAct("idle");
  else if (k === "r") setAct("run");
  else if (k === "s") setAct("spin");
  else if (k === "x") { state.xray = !state.xray; syncButtons(); }
  else if (k === "e") { state.exploded = !state.exploded; syncButtons(); }
});

// Expose clean debug hook for Playwright visual audit
(window as any).__pixelfxHero = {
  setState(patch: Partial<typeof state>) {
    Object.assign(state, patch);
    syncButtons();
    renderOneFrame();
  },
  getState: () => ({ ...state }),
  renderNow: renderOneFrame,
};

syncButtons();

// ---- Animation Loop
let last = performance.now();
function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.paused) {
    const def = ACTS[state.act];
    state.t += dt * state.speed;
    if (state.t >= def.duration) {
      state.t = def.loop ? state.t % def.duration : def.duration;
    }
  }
  renderOneFrame();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Unused import guard for ramp
void ramp;
