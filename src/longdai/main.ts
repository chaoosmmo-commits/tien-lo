import '../longdai.css';
import { CINEMA_DURATION, HeroVisualStyle, LongDaiDirector, SandboxSkillId } from './director';
import { drawChibiFighter, HeroAnimState } from './heroes';
import { drawHeroShowcaseStrip, TienLoWeapon } from './masterHeroes';
import { LongDaiRenderer } from './renderer';

const canvas = document.getElementById('ld-canvas') as HTMLCanvasElement;
const hudCanvas = document.getElementById('ld-hud-canvas') as HTMLCanvasElement;
const showcaseCanvas = document.getElementById('ld-showcase-canvas') as HTMLCanvasElement;

const fpsEl = document.getElementById('ld-fps')!;
const beatEl = document.getElementById('ld-beat')!;
const techChipEl = document.getElementById('ld-tech-chip')!;
const sandboxHintEl = document.getElementById('ld-sandbox-hint')!;
const hintTextEl = document.getElementById('ld-hint-text')!;
const duelBarEl = document.getElementById('ld-duel-bar')!;
const cinemaBarEl = document.getElementById('ld-cinema-bar')!;
const sandboxBarEl = document.getElementById('ld-sandbox-bar')!;
const scrubEl = document.getElementById('ld-scrub') as HTMLInputElement;
const timeEl = document.getElementById('ld-time')!;

const btnDuel = document.getElementById('ld-mode-duel')!;
const btnCinema = document.getElementById('ld-mode-cinema')!;
const btnSandbox = document.getElementById('ld-mode-sandbox')!;
const btnHat = document.getElementById('ld-hat')!;
const btnL2 = document.getElementById('ld-l2')!;
const btnMirror = document.getElementById('ld-mirror')!;
const btnBloom = document.getElementById('ld-bloom')!;
const btnSlow = document.getElementById('ld-slow')!;
const btnSfx = document.getElementById('ld-sfx')!;
const btnPlayPause = document.getElementById('ld-play-pause')!;
const btnPushBeam = document.getElementById('ld-push-beam')!;

const director = new LongDaiDirector();
const renderer = new LongDaiRenderer(canvas, hudCanvas);

let paused = false;
let showcasePose: HeroAnimState = 'idle';
let showcaseWeapon: TienLoWeapon = 'sword';

function syncUI(): void {
  btnDuel.classList.toggle('active', director.mode === 'duel');
  btnCinema.classList.toggle('active', director.mode === 'cinema');
  btnSandbox.classList.toggle('active', director.mode === 'sandbox');

  duelBarEl.style.display = director.mode === 'duel' ? 'flex' : 'none';
  cinemaBarEl.style.display = director.mode === 'cinema' ? 'flex' : 'none';
  sandboxBarEl.style.display = director.mode === 'sandbox' ? 'flex' : 'none';
  sandboxHintEl.style.display = director.mode !== 'cinema' ? 'flex' : 'none';

  if (director.mode === 'duel') {
    hintTextEl.innerHTML =
      '<b>[A/D]</b> Di chuyển · <b>[J / LMB]</b> Chém 3 Nhịp · <b>[K / RMB]</b> Phản Kiếm Parry · <b>[Shift]</b> Lướt Tàn Ảnh · <b>[1/2/3]</b> Đổi Kiếm/Cung/Thương · <b>[U/I/O]</b> Vạn Kiếm / Pháp Tướng / Beam';
  } else {
    hintTextEl.innerHTML =
      '<b>[A/D]</b> Di chuyển · <b>[1–8]</b> Kích hoạt tuyệt kỹ · Đang Đọ Chưởng hãy bấm <b>[SPACE]</b> liên tục để đẩy thắng Bạch Long!';
  }

  document.querySelectorAll<HTMLButtonElement>('[data-style]').forEach((b) => {
    b.classList.toggle('active', b.dataset.style === director.heroStyle);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-pose]').forEach((b) => {
    b.classList.toggle('active', b.dataset.pose === showcasePose);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-tlwpn]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tlwpn === showcaseWeapon);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-duelwpn]').forEach((b) => {
    b.classList.toggle('active', b.dataset.duelwpn === director.playerWeapon);
  });

  btnHat.textContent = `🎋 Nón Lá U Minh: ${director.useBambooHat ? 'BẬT' : 'TẮT'}`;
  btnHat.classList.toggle('active', director.useBambooHat);

  btnL2.textContent = `✨ Đèn Mức 2 + Gợn Nước: ${director.shaderL2 ? 'BẬT' : 'TẮT'}`;
  btnL2.classList.toggle('active', director.shaderL2);

  btnMirror.textContent = `Sàn Gương: ${director.showMirror ? 'BẬT' : 'TẮT'}`;
  btnMirror.classList.toggle('active', director.showMirror);

  btnBloom.textContent = `Bloom: ${director.showBloom ? 'BẬT' : 'TẮT'}`;
  btnBloom.classList.toggle('active', director.showBloom);

  btnSlow.classList.toggle('active', director.slowMo);
  btnSfx.textContent = `Âm Thanh: ${director.audio.enabled ? 'BẬT' : 'TẮT'}`;
  btnSfx.classList.toggle('active', director.audio.enabled);

  btnPlayPause.textContent = paused ? '▶ Tiếp Tục' : '⏸ Tạm Dừng';
  btnPushBeam.style.display = director.mode === 'sandbox' && director.activeSkill === 'beam' ? 'inline-block' : 'none';

  const styleTag = director.heroStyle === 'master'
    ? 'CAO 70PX CẦM TAY'
    : (director.heroStyle === 'chibi' ? 'CHIBI CŨ 32PX' : '3D→2D PIXEL');
  techChipEl.textContent = [
    styleTag,
    director.shaderL2 ? 'WEBGL2 ĐÈN MỨC 2 + GỢN NƯỚC' : '2D CƠ BẢN',
    director.showMirror ? 'SÀN GƯƠNG' : 'TẮT GƯƠNG',
  ].join(' · ');

  document.querySelectorAll<HTMLButtonElement>('[data-skill]').forEach((b) => {
    b.classList.toggle('active', director.mode === 'sandbox' && b.dataset.skill === director.activeSkill);
  });
}

// Mode Switches
btnDuel.addEventListener('click', () => { director.mode = 'duel'; paused = false; syncUI(); });
btnCinema.addEventListener('click', () => { director.mode = 'cinema'; paused = false; syncUI(); });
btnSandbox.addEventListener('click', () => { director.triggerSandboxSkill(director.activeSkill); paused = false; syncUI(); });

// Feature Toggles
btnHat.addEventListener('click', () => {
  director.useBambooHat = !director.useBambooHat;
  syncUI();
  renderStep(0.001);
});
btnL2.addEventListener('click', () => { director.shaderL2 = !director.shaderL2; syncUI(); renderStep(0.001); });
btnMirror.addEventListener('click', () => { director.showMirror = !director.showMirror; syncUI(); renderStep(0.001); });
btnBloom.addEventListener('click', () => { director.showBloom = !director.showBloom; syncUI(); renderStep(0.001); });
btnSlow.addEventListener('click', () => { director.slowMo = !director.slowMo; syncUI(); });
btnSfx.addEventListener('click', () => { director.audio.toggle(); syncUI(); });
btnPlayPause.addEventListener('click', () => { paused = !paused; syncUI(); });
btnPushBeam.addEventListener('click', () => { director.mashBeamPush(); });

// Boss Duel On-Screen Action Buttons
document.querySelectorAll<HTMLButtonElement>('[data-duelwpn]').forEach((b) => {
  b.addEventListener('click', () => {
    const w = b.dataset.duelwpn as TienLoWeapon;
    director.playerWeapon = w;
    showcaseWeapon = w;
    syncUI();
    renderStep(0.001);
  });
});
document.getElementById('ld-act-slash')!.addEventListener('click', () => { director.duelSlash(); syncUI(); });
document.getElementById('ld-act-parry')!.addEventListener('click', () => { director.duelParry(); syncUI(); });
document.getElementById('ld-act-dash')!.addEventListener('click', () => { director.duelDash(); syncUI(); });
document.getElementById('ld-act-swords')!.addEventListener('click', () => { director.duelCastSwords3D(); syncUI(); });
document.getElementById('ld-act-avatar')!.addEventListener('click', () => { director.duelCastAvatar3D(); syncUI(); });
document.getElementById('ld-act-beam')!.addEventListener('click', () => { director.duelCastBeam(); syncUI(); });
document.getElementById('ld-act-reset')!.addEventListener('click', () => { director.resetDuel(); syncUI(); });

// Mouse click on Arena Canvas in Boss Duel: Left Click = Slash, Right Click = Parry!
canvas.addEventListener('mousedown', (e) => {
  if (director.mode !== 'duel') return;
  if (e.button === 0) director.duelSlash();
  else if (e.button === 2) director.duelParry();
});
canvas.addEventListener('contextmenu', (e) => {
  if (director.mode === 'duel') e.preventDefault();
});

// Style & 3x Showcase Controls
document.querySelectorAll<HTMLButtonElement>('[data-style]').forEach((b) => {
  b.addEventListener('click', () => {
    director.heroStyle = b.dataset.style as HeroVisualStyle;
    syncUI();
    renderStep(0.001);
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-pose]').forEach((b) => {
  b.addEventListener('click', () => {
    showcasePose = b.dataset.pose as HeroAnimState;
    syncUI();
    drawHeroShowcaseStrip(showcaseCanvas, director.totalTime, showcasePose, showcaseWeapon, director.useBambooHat, drawChibiFighter);
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-tlwpn]').forEach((b) => {
  b.addEventListener('click', () => {
    const w = b.dataset.tlwpn as TienLoWeapon;
    showcaseWeapon = w;
    director.playerWeapon = w;
    syncUI();
    drawHeroShowcaseStrip(showcaseCanvas, director.totalTime, showcasePose, showcaseWeapon, director.useBambooHat, drawChibiFighter);
  });
});

// Cinema Scrubber & Jumps
scrubEl.addEventListener('input', () => {
  director.jumpToCinemaTime(Number(scrubEl.value));
  renderStep(0.001);
});
document.querySelectorAll<HTMLButtonElement>('[data-jump]').forEach((b) => {
  b.addEventListener('click', () => {
    director.jumpToCinemaTime(Number(b.dataset.jump || '0'));
    paused = false;
    syncUI();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-skill]').forEach((b) => {
  b.addEventListener('click', () => {
    director.triggerSandboxSkill(b.dataset.skill as SandboxSkillId);
    paused = false;
    syncUI();
  });
});

const SANDBOX_KEYS: Record<string, SandboxSkillId> = {
  '1': 'dragons', '2': 'clash', '3': 'flurry', '4': 'beam', '5': 'chains', '6': 'rift', '7': 'swords3d', '8': 'avatar3d',
};

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  director.keysDown.add(k);

  if (director.mode === 'duel') {
    if (k === 'j') { director.duelSlash(); return; }
    if (k === 'k') { director.duelParry(); return; }
    if (k === 'shift' || k === 'l') { director.duelDash(); return; }
    if (k === '1') { director.playerWeapon = 'sword'; showcaseWeapon = 'sword'; syncUI(); return; }
    if (k === '2') { director.playerWeapon = 'bow'; showcaseWeapon = 'bow'; syncUI(); return; }
    if (k === '3') { director.playerWeapon = 'spear'; showcaseWeapon = 'spear'; syncUI(); return; }
    if (k === 'u') { director.duelCastSwords3D(); return; }
    if (k === 'i') { director.duelCastAvatar3D(); return; }
    if (k === 'o') { director.duelCastBeam(); return; }
    if (k === 'h') { director.useBambooHat = !director.useBambooHat; syncUI(); return; }
  } else if (SANDBOX_KEYS[k]) {
    director.triggerSandboxSkill(SANDBOX_KEYS[k]);
    paused = false;
    syncUI();
    return;
  }

  if (e.code === 'Space') {
    e.preventDefault();
    if (director.mode === 'sandbox' && director.activeSkill === 'beam') {
      director.mashBeamPush();
    } else if (director.mode === 'duel') {
      director.duelDash();
    } else {
      paused = !paused;
      syncUI();
    }
  } else if (k === 'q') {
    const order: HeroVisualStyle[] = ['master', 'chibi', 'hero3d'];
    director.heroStyle = order[(order.indexOf(director.heroStyle) + 1) % order.length];
    syncUI();
  } else if (k === 'r') {
    director.showMirror = !director.showMirror;
    syncUI();
  } else if (k === 'b') {
    director.showBloom = !director.showBloom;
    syncUI();
  }
});

window.addEventListener('keyup', (e) => {
  director.keysDown.delete(e.key.toLowerCase());
});

function renderStep(dt: number): void {
  const snap = director.step(dt);
  renderer.render(director, snap);
  drawHeroShowcaseStrip(showcaseCanvas, director.totalTime, showcasePose, showcaseWeapon, director.useBambooHat, drawChibiFighter);
  beatEl.textContent = snap.beatName;
  if (director.mode === 'cinema') {
    scrubEl.value = director.timelineT.toFixed(2);
    timeEl.textContent = `${director.timelineT.toFixed(1).padStart(4, '0')}s / ${CINEMA_DURATION.toFixed(1)}s`;
  }
}

// Deterministic Playwright Visual Audit Hook
(window as unknown as Record<string, unknown>).__longdaiApp = {
  director,
  syncUI,
  setPaused: (v: boolean) => { paused = v; syncUI(); },
  setShowcase: (pose: HeroAnimState, wpn: TienLoWeapon, hat = true) => {
    showcasePose = pose;
    showcaseWeapon = wpn;
    director.playerWeapon = wpn;
    director.useBambooHat = hat;
    syncUI();
    for (let i = 0; i < 6; i++) renderStep(0.016);
  },
  stepWarm: (steps = 12) => {
    syncUI();
    for (let i = 0; i < Math.max(0, steps - 2); i++) director.step(0.016);
    renderStep(0.016);
    renderStep(0.016);
  },
  snapAtCinema: (sec: number) => {
    director.jumpToCinemaTime(Math.max(0, sec - 0.14));
    syncUI();
    for (let i = 0; i < 8; i++) director.step(0.016);
    renderStep(0.016);
    renderStep(0.016);
  },
  snapSandbox: (skill: SandboxSkillId, warmSteps = 22) => {
    director.triggerSandboxSkill(skill);
    syncUI();
    for (let i = 0; i < Math.max(0, warmSteps - 2); i++) director.step(0.016);
    renderStep(0.016);
    renderStep(0.016);
  },
};

syncUI();
for (let i = 0; i < 6; i++) renderStep(0.016);

let lastTs = performance.now();
let fpsSmooth = 60;
let tick = 0;
function loop(now: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  if (!paused) {
    fpsSmooth = fpsSmooth * 0.9 + (1 / rawDtSafe(dt)) * 0.1;
    renderStep(dt);
    tick++;
    if (tick % 8 === 0) fpsEl.textContent = `${Math.round(fpsSmooth)} FPS`;
  }
  requestAnimationFrame(loop);
}
function rawDtSafe(v: number): number { return Math.max(0.001, v); }
requestAnimationFrame(loop);
