import '../tienlo.css';
import { TienLoOriginEngine } from './engine';
import {
  CLASS_META,
  drawMortalShowcaseStrip,
  MortalAnimState,
  MortalClassId,
  MortalOutfitTier,
} from './mortalHero';

const canvas = document.getElementById('tl-canvas') as HTMLCanvasElement;
const hudCanvas = document.getElementById('tl-hud-canvas') as HTMLCanvasElement;
const showcaseCanvas = document.getElementById('tl-showcase-canvas') as HTMLCanvasElement;
const engine = new TienLoOriginEngine(canvas, hudCanvas);

const fpsEl = document.getElementById('tl-fps')!;
const phaseTextEl = document.getElementById('tl-phase-text')!;
const statusBadgeEl = document.getElementById('tl-status-badge')!;
const pickHintEl = document.getElementById('tl-pick-hint')!;
const btnAttack = document.getElementById('tl-act-attack')!;
const btnUlt = document.getElementById('tl-act-ult')!;
const btnHat = document.getElementById('tl-hat')!;
const btnL2 = document.getElementById('tl-l2')!;
const btnMirror = document.getElementById('tl-mirror')!;
const btnBloom = document.getElementById('tl-bloom')!;
const btnSlow = document.getElementById('tl-slow')!;
const btnSfx = document.getElementById('tl-sfx')!;

let showcasePose: MortalAnimState = 'idle';

function syncUI(): void {
  // Update class cards selected highlight
  document.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((card) => {
    card.classList.toggle('selected', card.dataset.pick === engine.heroClass);
  });

  // Update outfit toggle active state
  document.querySelectorAll<HTMLButtonElement>('[data-outfit]').forEach((b) => {
    b.classList.toggle('active', b.dataset.outfit === engine.outfit);
  });

  // Update pose buttons
  document.querySelectorAll<HTMLButtonElement>('[data-pose]').forEach((b) => {
    b.classList.toggle('active', b.dataset.pose === showcasePose);
  });

  btnHat.classList.toggle('active', engine.useHat);
  btnHat.textContent = engine.useHat ? '🎋 Nón Lá: BẬT' : '🎋 Nón Lá: TẮT';
  btnL2.classList.toggle('active', engine.shaderL2);
  btnL2.textContent = engine.shaderL2 ? '✨ Đèn Mức 2: BẬT' : '✨ Đèn Mức 2: TẮT';
  btnMirror.classList.toggle('active', engine.showMirror);
  btnMirror.textContent = engine.showMirror ? 'Sàn Gương: BẬT' : 'Sàn Gương: TẮT';
  btnBloom.classList.toggle('active', engine.showBloom);
  btnBloom.textContent = engine.showBloom ? 'Bloom: BẬT' : 'Bloom: TẮT';
  btnSlow.classList.toggle('active', engine.slowMo);
  btnSlow.textContent = engine.slowMo ? 'Chậm 0.35×: BẬT' : 'Chậm 0.35×';

  if (engine.heroClass === 'unarmed') {
    statusBadgeEl.textContent = 'PHÀM NHÂN · TAY KHÔNG';
    statusBadgeEl.style.color = '#fde68a';
    phaseTextEl.textContent = 'BƯỚC 1 · CHỌN VŨ KHÍ ĐỊNH CLASS (CUNG · KIẾM · THƯƠNG)';
    pickHintEl.textContent = 'Đi tới 1 trong 3 Bệ Đá [A/D] rồi bấm [E], bấm [1/2/3], hoặc Click trực tiếp thẻ Class!';
    btnAttack.textContent = '[J / LMB] Quyền & Cước 3 Nhịp';
    btnUlt.textContent = '[U] ✦ Chọn Vũ Khí Để Mở Tuyệt Kỹ';
  } else {
    const meta = CLASS_META[engine.heroClass];
    statusBadgeEl.textContent = `CLASS: ${meta.name.toUpperCase()} (${meta.weaponName})`;
    statusBadgeEl.style.color = meta.color;
    phaseTextEl.textContent =
      engine.phase === 'awakening'
        ? `✦ ĐANG THỨC TỈNH ${meta.name.toUpperCase()}...`
        : `✦ THỬ THÁCH KHAI SƠN · ${meta.name.toUpperCase()} VS THỦ VỆ`;
    pickHintEl.textContent = `Đã định Class ${meta.name}! Có thể đổi ngay Class khác hoặc bấm [R] về lại Phàm Nhân Tay Không.`;
    btnAttack.textContent =
      engine.heroClass === 'bow'
        ? '[J / LMB] Kéo Cung Bắn 3 Nhịp'
        : (engine.heroClass === 'sword' ? '[J / LMB] Chém Kiếm 3 Nhịp' : '[J / LMB] Đâm Thương 3 Nhịp');
    btnUlt.textContent =
      engine.heroClass === 'bow'
        ? '[U] 🏹 Thất Tinh Liên Tiễn'
        : (engine.heroClass === 'sword' ? '[U] ⚔️ Vạn Kiếm 3D→2D' : '[U] 🔱 Phá Quân Pháp Tướng');
  }
}

engine.onStateChange = syncUI;

// === BUTTON HANDLERS ===
document.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((card) => {
  card.addEventListener('click', () => {
    const pick = card.dataset.pick as Exclude<MortalClassId, 'unarmed'>;
    engine.selectClass(pick);
  });
});

document.getElementById('tl-reset-mortal')!.addEventListener('click', () => {
  engine.resetToBarehanded();
});

document.querySelectorAll<HTMLButtonElement>('[data-outfit]').forEach((btn) => {
  btn.addEventListener('click', () => {
    engine.outfit = btn.dataset.outfit as MortalOutfitTier;
    syncUI();
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-pose]').forEach((btn) => {
  btn.addEventListener('click', () => {
    showcasePose = btn.dataset.pose as MortalAnimState;
    syncUI();
  });
});

btnHat.addEventListener('click', () => { engine.useHat = !engine.useHat; syncUI(); });
btnL2.addEventListener('click', () => { engine.shaderL2 = !engine.shaderL2; syncUI(); });
btnMirror.addEventListener('click', () => { engine.showMirror = !engine.showMirror; syncUI(); });
btnBloom.addEventListener('click', () => { engine.showBloom = !engine.showBloom; syncUI(); });
btnSlow.addEventListener('click', () => { engine.slowMo = !engine.slowMo; syncUI(); });
btnSfx.addEventListener('click', () => {
  const on = engine.audio.toggle();
  btnSfx.classList.toggle('active', on);
  btnSfx.textContent = on ? 'Âm Thanh: BẬT' : 'Âm Thanh: TẮT';
});

btnAttack.addEventListener('click', () => engine.actionAttack());
document.getElementById('tl-act-parry')!.addEventListener('click', () => engine.actionParry());
document.getElementById('tl-act-dash')!.addEventListener('click', () => engine.actionDash());
btnUlt.addEventListener('click', () => engine.actionClassUltimate());

// === CANVAS DIRECT MOUSE INTERACTION (Click Pedestal in choose_weapon OR LMB Attack / RMB Parry!) ===
canvas.addEventListener('mousedown', (ev) => {
  if (ev.button === 2) {
    ev.preventDefault();
    engine.actionParry();
    return;
  }
  if (ev.button === 0) {
    if (engine.phase === 'choose_weapon') {
      const rect = canvas.getBoundingClientRect();
      const px = ((ev.clientX - rect.left) / rect.width) * engine.W;
      const py = ((ev.clientY - rect.top) / rect.height) * engine.H;
      if (py >= 52 && py <= 198) {
        const peds: { kind: Exclude<MortalClassId, 'unarmed'>; x: number }[] = [
          { kind: 'bow', x: 192 },
          { kind: 'sword', x: 294 },
          { kind: 'spear', x: 396 },
        ];
        for (const ped of peds) {
          if (Math.abs(px - ped.x) <= 44) {
            engine.selectClass(ped.kind);
            return;
          }
        }
      }
    }
    engine.actionAttack();
  }
});
canvas.addEventListener('contextmenu', (ev) => ev.preventDefault());

// === KEYBOARD CONTROLS ===
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  engine.keysDown.add(k);

  if (k === '1') { engine.selectClass('bow'); return; }
  if (k === '2') { engine.selectClass('sword'); return; }
  if (k === '3') { engine.selectClass('spear'); return; }
  if (k === 'e') { engine.interactNearestPedestal(); return; }
  if (k === 'r') { engine.resetToBarehanded(); return; }
  if (k === 'h') { engine.useHat = !engine.useHat; syncUI(); return; }

  if (k === 'j') { engine.actionAttack(); return; }
  if (k === 'k') { engine.actionParry(); return; }
  if (k === 'shift' || k === ' ') {
    e.preventDefault();
    engine.actionDash();
    return;
  }
  if (k === 'u') { engine.actionClassUltimate(); return; }
});

window.addEventListener('keyup', (e) => {
  engine.keysDown.delete(e.key.toLowerCase());
});

// === MAIN RAF LOOP ===
let lastTime = performance.now();
let fpsFrames = 0;
let fpsAccum = 0;

function tick(now: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  fpsFrames++;
  fpsAccum += dt;
  if (fpsAccum >= 0.45) {
    fpsEl.textContent = `${Math.round(fpsFrames / fpsAccum)} FPS`;
    fpsFrames = 0;
    fpsAccum = 0;
  }

  engine.step(dt);
  engine.render();
  drawMortalShowcaseStrip(
    showcaseCanvas,
    engine.totalTime,
    showcasePose,
    engine.outfit,
    engine.useHat,
    engine.heroClass,
  );
  requestAnimationFrame(tick);
}

syncUI();
engine.render();
drawMortalShowcaseStrip(showcaseCanvas, 0.25, showcasePose, engine.outfit, engine.useHat, engine.heroClass);
requestAnimationFrame(tick);

// === DETERMINISTIC AUDIT HOOK (SwiftShader fast-step: physics N-2 + render last 2 frames!) ===
const renderAll = (): void => {
  engine.render();
  drawMortalShowcaseStrip(
    showcaseCanvas,
    engine.totalTime,
    showcasePose,
    engine.outfit,
    engine.useHat,
    engine.heroClass,
  );
};

(window as unknown as Record<string, unknown>).__tienloApp = {
  engine,
  renderNow: renderAll,
  stepFrames(count = 15, dt = 0.016): void {
    for (let i = 0; i < count; i++) engine.step(dt);
    renderAll();
  },
  resetToBarehanded(): void {
    engine.resetToBarehanded();
    syncUI();
    renderAll();
  },
  selectClass(cls: Exclude<MortalClassId, 'unarmed'>, finishAwaken = true): void {
    engine.selectClass(cls);
    syncUI();
    if (finishAwaken) {
      for (let i = 0; i < 65; i++) engine.step(0.016);
    } else {
      for (let i = 0; i < 24; i++) engine.step(0.016);
    }
    syncUI();
    renderAll();
  },
  setOutfit(o: MortalOutfitTier): void {
    engine.outfit = o;
    syncUI();
    renderAll();
  },
  setHat(v: boolean): void {
    engine.useHat = v;
    syncUI();
    renderAll();
  },
  setShowcasePose(p: MortalAnimState, tVal = 0.44): void {
    showcasePose = p;
    engine.totalTime = tVal;
    syncUI();
    // Warm up Verlet cloth cleanly
    for (let i = 0; i < 8; i++) {
      drawMortalShowcaseStrip(
        showcaseCanvas,
        tVal + i * 0.015,
        showcasePose,
        engine.outfit,
        engine.useHat,
        engine.heroClass,
      );
    }
  },
  attackAndStep(frames = 12): void {
    engine.actionAttack();
    for (let i = 0; i < frames; i++) engine.step(0.016);
    engine.render();
  },
  ultimateAndStep(frames = 24): void {
    engine.actionClassUltimate();
    for (let i = 0; i < frames; i++) engine.step(0.016);
    engine.render();
  },
  triggerParryShot(): void {
    engine.pX = 205;
    engine.pFacing = 1;
    engine.actionParry();
    engine.triggerPerfectParry();
    engine.render();
  },
};
