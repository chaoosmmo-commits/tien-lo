import '../code5.css';
import { computeMasterPose, resolveKataMove } from './choreography';
import { SharedThreeEngine } from './renderer3d';
import { Tier1PixelRenderer } from './tier1Pixel';
import { Tier2PainterlyRenderer } from './tier2Painterly';
import { CodeTier, MOVE_DURATIONS, MoveId, OUTFITS, OutfitId, TIER_SPECS, WEAPON_LABELS, WeaponKind } from './types';

const tier1 = new Tier1PixelRenderer();
const tier2 = new Tier2PainterlyRenderer();
const threeEng = new SharedThreeEngine();

const state = {
  layout: 'grid' as 'grid' | 'focus',
  focusTier: 5 as CodeTier,
  weapon: 'sword' as WeaponKind,
  outfit: 'mortal' as OutfitId,
  move: 'attack1' as MoveId,
  autoKata: true,
  slowMo: false,
  showSkeleton: false,
  isDay: false,
  tier5Morph: 0.45,
  orbitYaw: 0.28,
  orbitPitch: 0.12,
  totalTime: 0,
  moveTime: 0,
};

const cv1 = (document.getElementById('cv-t1') as HTMLCanvasElement).getContext('2d')!;
const cv2 = (document.getElementById('cv-t2') as HTMLCanvasElement).getContext('2d')!;
const cv3 = (document.getElementById('cv-t3') as HTMLCanvasElement).getContext('2d')!;
const cv4 = (document.getElementById('cv-t4') as HTMLCanvasElement).getContext('2d')!;
const cv5 = (document.getElementById('cv-t5') as HTMLCanvasElement).getContext('2d')!;
const cvFocusEl = document.getElementById('cv-focus') as HTMLCanvasElement;
const cvFocus = cvFocusEl.getContext('2d')!;

const gridView = document.getElementById('c5-grid-view')!;
const focusView = document.getElementById('c5-focus-view')!;
const verdictBox = document.getElementById('c5-verdict-box')!;
const orbitHint = document.getElementById('c5-orbit-hint')!;
const fpsEl = document.getElementById('c5-fps')!;
const phaseEl = document.getElementById('c5-phase')!;
const morphInput = document.getElementById('c5-morph') as HTMLInputElement;
const morphValEl = document.getElementById('c5-morph-val')!;

function renderVerdict(): void {
  const spec = TIER_SPECS.find((s) => s.tier === state.focusTier) ?? TIER_SPECS[4];
  verdictBox.innerHTML = `
    <div>
      <h2>${spec.name}</h2>
      <span class="c5-vbadge">${spec.badge} · Tham chiếu: ${spec.refStyle}</span>
    </div>
    <div class="c5-vsec jade">
      <h4>Công Nghệ Lõi (100% Code · 0 Ảnh Ngoài)</h4>
      <p>${spec.tech}</p>
    </div>
    <div class="c5-vsec">
      <h4>Điểm Ăn Tiền Mạnh Nhất</h4>
      <p>${spec.strength}</p>
    </div>
    <div class="c5-vsec warn">
      <h4>Giới Hạn Thật Sự (Không Chém Gió)</h4>
      <p>${spec.limit}</p>
    </div>
    <div class="c5-vsec">
      <h4>Những Gì Anh Phải Đánh Đổi</h4>
      <p>${spec.tradeoff}</p>
    </div>
    <div class="c5-vsec jade">
      <h4>Đang Chạy Trực Tiếp</h4>
      <p><b>${WEAPON_LABELS[state.weapon]}</b> · Trang bị: <b>${OUTFITS[state.outfit].title}</b>${spec.is3D ? ' · Kéo chuột lên sân khấu để xoay 360°!' : ''}</p>
    </div>
  `;
  orbitHint.textContent = spec.is3D
    ? 'Kéo chuột trực tiếp trên sân khấu để xoay camera 360° quanh nhân vật 3D 100% code!'
    : 'Cấp 1 & 2 là kiến trúc 2D mặt phẳng — chuyển sang Cấp 3 / 4 / 5 để xoay camera 3D 360°!';
}

function syncUI(): void {
  gridView.classList.toggle('hidden', state.layout !== 'grid');
  focusView.classList.toggle('hidden', state.layout !== 'focus');
  document.querySelectorAll<HTMLButtonElement>('[data-layout]').forEach((b) =>
    b.classList.toggle('active', b.dataset.layout === state.layout),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-focus-tier]').forEach((b) =>
    b.classList.toggle('active', Number(b.dataset.focusTier) === state.focusTier),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-wpn]').forEach((b) =>
    b.classList.toggle('active', b.dataset.wpn === state.weapon),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-outfit]').forEach((b) =>
    b.classList.toggle('active', b.dataset.outfit === state.outfit),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-move]').forEach((b) =>
    b.classList.toggle('active', !state.autoKata && b.dataset.move === state.move),
  );
  (document.getElementById('c5-auto')!).classList.toggle('active', state.autoKata);
  (document.getElementById('c5-auto')!).textContent = state.autoKata ? 'Tự Đánh Liên Hoàn: BẬT' : 'Tự Đánh Liên Hoàn: TẮT';
  (document.getElementById('c5-slow')!).classList.toggle('active', state.slowMo);
  (document.getElementById('c5-skel')!).classList.toggle('active', state.showSkeleton);
  (document.getElementById('c5-day')!).textContent = state.isDay ? 'Ngày Lam Điền' : 'Đêm Hang Ngọc';
  morphValEl.textContent = `${Math.round(state.tier5Morph * 100)}%`;
  morphInput.value = String(Math.round(state.tier5Morph * 100));
  renderVerdict();
}

// Button Bindings
document.querySelectorAll<HTMLButtonElement>('[data-layout]').forEach((b) => {
  b.onclick = () => { state.layout = b.dataset.layout as 'grid' | 'focus'; syncUI(); };
});
document.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach((b) => {
  b.onclick = () => { state.focusTier = Number(b.dataset.zoom) as CodeTier; state.layout = 'focus'; syncUI(); };
});
document.querySelectorAll<HTMLButtonElement>('[data-focus-tier]').forEach((b) => {
  b.onclick = () => { state.focusTier = Number(b.dataset.focusTier) as CodeTier; syncUI(); };
});
document.querySelectorAll<HTMLButtonElement>('[data-wpn]').forEach((b) => {
  b.onclick = () => { state.weapon = b.dataset.wpn as WeaponKind; syncUI(); };
});
document.querySelectorAll<HTMLButtonElement>('[data-outfit]').forEach((b) => {
  b.onclick = () => { state.outfit = b.dataset.outfit as OutfitId; syncUI(); };
});
document.querySelectorAll<HTMLButtonElement>('[data-move]').forEach((b) => {
  b.onclick = () => {
    state.autoKata = false;
    state.move = b.dataset.move as MoveId;
    state.moveTime = 0;
    syncUI();
  };
});

document.getElementById('c5-auto')!.onclick = () => { state.autoKata = !state.autoKata; syncUI(); };
document.getElementById('c5-slow')!.onclick = () => { state.slowMo = !state.slowMo; syncUI(); };
document.getElementById('c5-skel')!.onclick = () => { state.showSkeleton = !state.showSkeleton; syncUI(); };
document.getElementById('c5-day')!.onclick = () => { state.isDay = !state.isDay; syncUI(); };
document.getElementById('c5-cam-reset')!.onclick = () => { state.orbitYaw = 0.28; state.orbitPitch = 0.12; };
morphInput.oninput = () => {
  state.tier5Morph = Number(morphInput.value) / 100;
  morphValEl.textContent = `${morphInput.value}%`;
};

// Interactive 360° 3D Orbit Camera Drag on Focus Canvas & Cấp 3/4/5 Grid Cards!
let dragging = false;
let lastX = 0, lastY = 0;
const attachOrbit = (el: HTMLElement) => {
  el.addEventListener('pointerdown', (e) => {
    dragging = true; lastX = e.clientX; lastY = e.clientY;
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    state.orbitYaw -= (e.clientX - lastX) * 0.011;
    state.orbitPitch = Math.max(-0.22, Math.min(0.60, state.orbitPitch + (e.clientY - lastY) * 0.008));
    lastX = e.clientX; lastY = e.clientY;
  });
  el.addEventListener('pointerup', () => { dragging = false; });
};
attachOrbit(cvFocusEl);
['cv-t3', 'cv-t4', 'cv-t5'].forEach((id) => attachOrbit(document.getElementById(id)!));

let paused = false;

function renderFrame(dt: number): void {
  state.totalTime += dt;
  let activeMove = state.move;
  let activeMoveTime = state.moveTime;
  if (state.autoKata) {
    const k = resolveKataMove(state.totalTime);
    activeMove = k.move;
    activeMoveTime = k.localTime;
  } else {
    state.moveTime += dt;
    const dur = MOVE_DURATIONS[state.move];
    if (state.moveTime >= dur) state.moveTime %= dur;
    activeMoveTime = state.moveTime;
  }

  const outfit = OUTFITS[state.outfit];
  const pose = computeMasterPose(state.weapon, activeMove, activeMoveTime, state.totalTime);

  // Update shared 26-joint 3D rig ONCE per frame!
  threeEng.updateRig(pose, outfit, state.weapon, state.totalTime);

  if (state.layout === 'grid') {
    tier1.render(cv1, 540, 270, pose, outfit, state.weapon, state.totalTime, state.isDay, state.showSkeleton);
    tier2.render(cv2, 540, 270, pose, outfit, state.weapon, state.totalTime, state.isDay, state.showSkeleton);
    threeEng.renderTierToCanvas(cv3, 440, 270, 3, pose, outfit, state.totalTime, state.isDay, state.showSkeleton, state.orbitYaw, state.orbitPitch, 0);
    threeEng.renderTierToCanvas(cv4, 440, 270, 4, pose, outfit, state.totalTime, state.isDay, state.showSkeleton, state.orbitYaw, state.orbitPitch, 1);
    threeEng.renderTierToCanvas(cv5, 440, 270, 5, pose, outfit, state.totalTime, state.isDay, state.showSkeleton, state.orbitYaw, state.orbitPitch, state.tier5Morph);
  } else {
    const fw = cvFocusEl.width, fh = cvFocusEl.height;
    if (state.focusTier === 1) {
      tier1.render(cvFocus, fw, fh, pose, outfit, state.weapon, state.totalTime, state.isDay, state.showSkeleton);
    } else if (state.focusTier === 2) {
      tier2.render(cvFocus, fw, fh, pose, outfit, state.weapon, state.totalTime, state.isDay, state.showSkeleton);
    } else {
      threeEng.renderTierToCanvas(
        cvFocus, fw, fh, state.focusTier, pose, outfit, state.totalTime, state.isDay,
        state.showSkeleton, state.orbitYaw, state.orbitPitch, state.tier5Morph,
      );
    }
  }
  phaseEl.textContent = pose.phaseLabel;
}

// Playwright Visual Audit Hook
(window as unknown as Record<string, unknown>).__code5App = {
  state,
  syncUI,
  setPaused: (v: boolean) => { paused = v; },
  renderNow: () => { renderFrame(0); },
  setMoveFreeze: (move: MoveId, frac: number) => {
    state.autoKata = false;
    state.move = move;
    state.moveTime = MOVE_DURATIONS[move] * frac;
    syncUI();
    renderFrame(0);
  },
};

syncUI();
let lastTs = performance.now();
let fpsSmooth = 60;
let tick = 0;

function frame(now: number): void {
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  if (!paused) {
    fpsSmooth = fpsSmooth * 0.9 + (1 / rawDt) * 0.1;
    const dt = state.slowMo ? rawDt * 0.30 : rawDt;
    renderFrame(dt);
    tick++;
    if (tick % 8 === 0) fpsEl.textContent = `${Math.round(fpsSmooth)} FPS`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
