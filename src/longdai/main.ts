import '../longdai.css';
import { CINEMA_DURATION, HeroVisualStyle, LongDaiDirector, SandboxSkillId } from './director';
import { drawChibiFighter, HeroAnimState } from './heroes';
import { drawHeroShowcaseStrip, TienLoWeapon } from './masterHeroes';
import { LongDaiRenderer } from './renderer';

const canvas = document.getElementById('ld-canvas') as HTMLCanvasElement;
const showcaseCanvas = document.getElementById('ld-showcase-canvas') as HTMLCanvasElement;
const fpsEl = document.getElementById('ld-fps')!;
const beatEl = document.getElementById('ld-beat')!;
const techChipEl = document.getElementById('ld-tech-chip')!;
const sandboxHintEl = document.getElementById('ld-sandbox-hint')!;
const cinemaBarEl = document.getElementById('ld-cinema-bar')!;
const scrubEl = document.getElementById('ld-scrub') as HTMLInputElement;
const timeEl = document.getElementById('ld-time')!;

const btnCinema = document.getElementById('ld-mode-cinema')!;
const btnSandbox = document.getElementById('ld-mode-sandbox')!;
const btnMirror = document.getElementById('ld-mirror')!;
const btnBloom = document.getElementById('ld-bloom')!;
const btnSlow = document.getElementById('ld-slow')!;
const btnSfx = document.getElementById('ld-sfx')!;
const btnPlayPause = document.getElementById('ld-play-pause')!;
const btnPushBeam = document.getElementById('ld-push-beam')!;

const director = new LongDaiDirector();
const renderer = new LongDaiRenderer(canvas);

let paused = false;
let showcasePose: HeroAnimState = 'idle';
let showcaseWeapon: TienLoWeapon = 'sword';

function syncUI(): void {
  btnCinema.classList.toggle('active', director.mode === 'cinema');
  btnSandbox.classList.toggle('active', director.mode === 'sandbox');
  cinemaBarEl.style.display = director.mode === 'cinema' ? 'flex' : 'none';
  sandboxHintEl.style.display = director.mode === 'sandbox' ? 'flex' : 'none';

  document.querySelectorAll<HTMLButtonElement>('[data-style]').forEach((b) => {
    b.classList.toggle('active', b.dataset.style === director.heroStyle);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-pose]').forEach((b) => {
    b.classList.toggle('active', b.dataset.pose === showcasePose);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-tlwpn]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tlwpn === showcaseWeapon);
  });

  btnMirror.textContent = `Sàn Gương: ${director.showMirror ? 'BẬT' : 'TẮT'}`;
  btnMirror.classList.toggle('active', director.showMirror);

  btnBloom.textContent = `HDR Bloom: ${director.showBloom ? 'BẬT' : 'TẮT'}`;
  btnBloom.classList.toggle('active', director.showBloom);

  btnSlow.classList.toggle('active', director.slowMo);
  btnSfx.textContent = `Âm Thanh: ${director.audio.enabled ? 'BẬT' : 'TẮT'}`;
  btnSfx.classList.toggle('active', director.audio.enabled);

  btnPlayPause.textContent = paused ? '▶ Tiếp Tục' : '⏸ Tạm Dừng';
  btnPushBeam.style.display = director.mode === 'sandbox' && director.activeSkill === 'beam' ? 'inline-block' : 'none';

  const styleTag = director.heroStyle === 'master'
    ? 'MASTER PIXEL 52PX'
    : (director.heroStyle === 'chibi' ? 'CHIBI VIDEO 32PX' : '3D→2D PIXEL');
  techChipEl.textContent = [
    `${styleTag} + RỒNG 3D→2D`,
    director.showMirror ? 'SÀN GƯƠNG' : 'TẮT GƯƠNG',
    director.showBloom ? 'HDR BLOOM' : 'TẮT BLOOM',
  ].join(' · ');

  document.querySelectorAll<HTMLButtonElement>('[data-skill]').forEach((b) => {
    b.classList.toggle('active', director.mode === 'sandbox' && b.dataset.skill === director.activeSkill);
  });
}

btnCinema.addEventListener('click', () => { director.mode = 'cinema'; paused = false; syncUI(); });
btnSandbox.addEventListener('click', () => { director.triggerSandboxSkill(director.activeSkill); paused = false; syncUI(); });
btnMirror.addEventListener('click', () => { director.showMirror = !director.showMirror; syncUI(); });
btnBloom.addEventListener('click', () => { director.showBloom = !director.showBloom; syncUI(); });
btnSlow.addEventListener('click', () => { director.slowMo = !director.slowMo; syncUI(); });
btnSfx.addEventListener('click', () => { director.audio.toggle(); syncUI(); });
btnPlayPause.addEventListener('click', () => { paused = !paused; syncUI(); });
btnPushBeam.addEventListener('click', () => { director.mashBeamPush(); });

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
    drawHeroShowcaseStrip(showcaseCanvas, director.totalTime, showcasePose, showcaseWeapon, drawChibiFighter);
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-tlwpn]').forEach((b) => {
  b.addEventListener('click', () => {
    showcaseWeapon = b.dataset.tlwpn as TienLoWeapon;
    syncUI();
    drawHeroShowcaseStrip(showcaseCanvas, director.totalTime, showcasePose, showcaseWeapon, drawChibiFighter);
  });
});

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

const SKILL_KEYS: Record<string, SandboxSkillId> = {
  '1': 'dragons', '2': 'clash', '3': 'flurry', '4': 'beam', '5': 'chains', '6': 'rift',
};

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  director.keysDown.add(k);
  if (SKILL_KEYS[k]) {
    director.triggerSandboxSkill(SKILL_KEYS[k]);
    paused = false;
    syncUI();
  } else if (e.code === 'Space') {
    e.preventDefault();
    if (director.mode === 'sandbox' && director.activeSkill === 'beam') {
      director.mashBeamPush();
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
  drawHeroShowcaseStrip(showcaseCanvas, director.totalTime, showcasePose, showcaseWeapon, drawChibiFighter);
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
  setShowcase: (pose: HeroAnimState, wpn: TienLoWeapon) => {
    showcasePose = pose;
    showcaseWeapon = wpn;
    syncUI();
    drawHeroShowcaseStrip(showcaseCanvas, director.totalTime, showcasePose, showcaseWeapon, drawChibiFighter);
  },
  snapAtCinema: (sec: number) => {
    director.jumpToCinemaTime(Math.max(0, sec - 0.14));
    syncUI();
    for (let i = 0; i < 9; i++) renderStep(0.016);
  },
  snapSandbox: (skill: SandboxSkillId, warmSteps = 22) => {
    director.triggerSandboxSkill(skill);
    syncUI();
    for (let i = 0; i < warmSteps; i++) renderStep(0.016);
  },
};

syncUI();
renderStep(0.016);

let lastTs = performance.now();
let fpsSmooth = 60;
let tick = 0;
function loop(now: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  if (!paused) {
    fpsSmooth = fpsSmooth * 0.9 + (1 / dt) * 0.1;
    renderStep(dt);
    tick++;
    if (tick % 8 === 0) fpsEl.textContent = `${Math.round(fpsSmooth)} FPS`;
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
