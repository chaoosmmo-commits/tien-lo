import '../pro2d3d.css';
import { GlbActionId, GlbViewChannel, Proposal1GlbEngine } from './proposal1Glb';
import { Proposal2SpineEngine, SpineOutputMode } from './proposal2Spine';

const p1Canvas = document.getElementById('p1-canvas') as HTMLCanvasElement;
const p2Canvas = document.getElementById('p2-canvas') as HTMLCanvasElement;
const diffSheet = document.getElementById('p1-bake-diff') as HTMLCanvasElement;
const normSheet = document.getElementById('p1-bake-norm') as HTMLCanvasElement;

const gridEl = document.getElementById('p-grid')!;
const cardP1 = document.getElementById('card-p1')!;
const cardP2 = document.getElementById('card-p2')!;

const p1MetaEl = document.getElementById('p1-meta')!;
const p1BonesEl = document.getElementById('p1-bones')!;
const p1ChTagEl = document.getElementById('p1-ch-tag')!;
const p1FpsEl = document.getElementById('p1-fps')!;
const p2FpsEl = document.getElementById('p2-fps')!;
const p2ModeTagEl = document.getElementById('p2-mode-tag')!;

const p1 = new Proposal1GlbEngine(p1Canvas);
const p2 = new Proposal2SpineEngine(p2Canvas);

let layout: 'both' | 'p1' | 'p2' = 'both';
let slowMo = false;
let paused = false;
let simTime = 0;

p1.onMetaChange = (meta) => {
  p1MetaEl.textContent = `${meta.name} · ${meta.boneCount} xương thật · ${meta.triangleCount.toLocaleString()} tam giác · Clips: ${meta.clipNames.join(', ') || 'Static'}`;
  p1BonesEl.textContent = `${meta.boneCount} XƯƠNG THẬT`;
};

function syncUI(): void {
  gridEl.classList.toggle('single', layout !== 'both');
  cardP1.style.display = layout === 'p2' ? 'none' : 'flex';
  cardP2.style.display = layout === 'p1' ? 'none' : 'flex';

  document.querySelectorAll<HTMLButtonElement>('[data-layout]').forEach((b) => {
    b.classList.toggle('active', b.dataset.layout === layout);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => {
    b.classList.toggle('active', b.dataset.act === p1.action);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-glb]').forEach((b) => {
    b.classList.toggle('active', b.dataset.glb === p1.preset);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-ch]').forEach((b) => {
    b.classList.toggle('active', b.dataset.ch === p1.channel);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-p1px]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.p1px) === p1.pixelH);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-p2mode]').forEach((b) => {
    b.classList.toggle('active', b.dataset.p2mode === p2.outputMode);
  });

  document.getElementById('p-slow')!.classList.toggle('active', slowMo);
  document.getElementById('p1-skel')!.classList.toggle('active', p1.showSkeleton);
  const gearBtn = document.getElementById('p1-gear')!;
  gearBtn.textContent = `Trang Bị Tiên Hiệp: ${p1.showXianxiaGear ? 'BẬT' : 'TẮT'}`;
  gearBtn.classList.toggle('active', p1.showXianxiaGear);
  document.getElementById('p1-hat')!.classList.toggle('active', p1.useBambooHat);

  document.getElementById('p2-skel')!.classList.toggle('active', p2.showSkeleton);
  document.getElementById('p2-wire')!.classList.toggle('active', p2.showMeshWire);
  document.getElementById('p2-hat')!.classList.toggle('active', p2.showHat);
  const pBtn = document.getElementById('p2-pauldron')!;
  pBtn.textContent = `Giáp Vai Rồng Đỏ: ${p2.showPauldron ? 'BẬT' : 'TẮT'}`;
  pBtn.classList.toggle('active', p2.showPauldron);
  const gBtn = document.getElementById('p2-gourd')!;
  gBtn.textContent = `Hồ Lô Linh Tửu: ${p2.showGourd ? 'BẬT' : 'TẮT'}`;
  gBtn.classList.toggle('active', p2.showGourd);
  const mBtn = document.getElementById('p2-mirror')!;
  mBtn.textContent = `Sàn Gương: ${p2.showMirror ? 'BẬT' : 'TẮT'}`;
  mBtn.classList.toggle('active', p2.showMirror);

  const chMap: Record<GlbViewChannel, string> = {
    split: `CHIA ĐÔI 3D ${p1.meta.boneCount} XƯƠNG ↔ PIXEL ${p1.pixelH}PX`,
    pixel: `100% PIXEL DEAD CELLS (${p1.pixelH}PX)`,
    hd: `FULL 3D HD (${p1.meta.boneCount} XƯƠNG)`,
    normal: 'KÊNH NORMAL MAP 3D TỰ SINH',
  };
  p1ChTagEl.textContent = chMap[p1.channel];
  p2ModeTagEl.textContent = p2.outputMode === 'hd2d'
    ? 'HD-2D MINH HỌA (ENDER LILIES) · SÀN GƯƠNG · BLOOM'
    : `ĐẨY VỀ PIXEL ART (${p2.pixelH}PX) · SÀN GƯƠNG · BLOOM`;
}

// Layout & Global Sync Action Buttons
document.querySelectorAll<HTMLButtonElement>('[data-layout]').forEach((b) => {
  b.addEventListener('click', () => { layout = b.dataset.layout as typeof layout; syncUI(); });
});
document.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => {
  b.addEventListener('click', () => {
    const a = b.dataset.act as GlbActionId;
    p1.action = a;
    p2.action = a;
    syncUI();
  });
});
document.getElementById('p-slow')!.addEventListener('click', () => { slowMo = !slowMo; syncUI(); });

// Proposal 1 Controls
document.querySelectorAll<HTMLButtonElement>('[data-glb]').forEach((b) => {
  b.addEventListener('click', async () => {
    await p1.loadPreset(b.dataset.glb as 'xbot' | 'soldier');
    syncUI();
    p1.bake8Frames(diffSheet, normSheet);
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-ch]').forEach((b) => {
  b.addEventListener('click', () => { p1.channel = b.dataset.ch as GlbViewChannel; syncUI(); });
});
document.querySelectorAll<HTMLButtonElement>('[data-p1px]').forEach((b) => {
  b.addEventListener('click', () => { p1.pixelH = Number(b.dataset.p1px); syncUI(); });
});
document.getElementById('p1-skel')!.addEventListener('click', () => { p1.showSkeleton = !p1.showSkeleton; syncUI(); });
document.getElementById('p1-gear')!.addEventListener('click', () => { p1.showXianxiaGear = !p1.showXianxiaGear; syncUI(); });
document.getElementById('p1-hat')!.addEventListener('click', () => { p1.useBambooHat = !p1.useBambooHat; syncUI(); });
(document.getElementById('p1-split') as HTMLInputElement).addEventListener('input', (e) => {
  p1.splitPos = Number((e.target as HTMLInputElement).value) / 100;
});
document.getElementById('p1-bake')!.addEventListener('click', () => { p1.bake8Frames(diffSheet, normSheet); });
document.getElementById('p1-download')!.addEventListener('click', () => {
  const a = document.createElement('a');
  a.download = `tienlo_glb_${p1.preset}_${p1.action}_${p1.pixelH}px.png`;
  a.href = diffSheet.toDataURL('image/png');
  a.click();
});

// Live Drag-and-Drop / File Picker for User's Own .GLB Models!
const fileInput = document.getElementById('p1-file') as HTMLInputElement;
fileInput.addEventListener('change', async () => {
  const f = fileInput.files?.[0];
  if (f) {
    await p1.loadCustomFile(f);
    syncUI();
    p1.bake8Frames(diffSheet, normSheet);
  }
});
const dropZone = document.getElementById('p1-dropzone')!;
dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', async (e) => {
  e.preventDefault();
  dropZone.classList.remove('dragover');
  const f = e.dataTransfer?.files?.[0];
  if (f && /\.(glb|gltf)$/i.test(f.name)) {
    await p1.loadCustomFile(f);
    syncUI();
    p1.bake8Frames(diffSheet, normSheet);
  }
});

// 360 Orbit Drag on Proposal 1 Canvas
let dragging = false, lx = 0, ly = 0;
p1Canvas.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; ly = e.clientY; p1Canvas.setPointerCapture(e.pointerId); });
p1Canvas.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  p1.orbitYaw -= (e.clientX - lx) * 0.011;
  p1.orbitPitch = Math.max(-0.20, Math.min(0.55, p1.orbitPitch + (e.clientY - ly) * 0.008));
  lx = e.clientX; ly = e.clientY;
});
p1Canvas.addEventListener('pointerup', () => { dragging = false; });

// Proposal 2 Controls
document.querySelectorAll<HTMLButtonElement>('[data-p2mode]').forEach((b) => {
  b.addEventListener('click', () => { p2.outputMode = b.dataset.p2mode as SpineOutputMode; syncUI(); });
});
document.getElementById('p2-skel')!.addEventListener('click', () => { p2.showSkeleton = !p2.showSkeleton; syncUI(); });
document.getElementById('p2-wire')!.addEventListener('click', () => { p2.showMeshWire = !p2.showMeshWire; syncUI(); });
document.getElementById('p2-hat')!.addEventListener('click', () => { p2.showHat = !p2.showHat; syncUI(); });
document.getElementById('p2-pauldron')!.addEventListener('click', () => { p2.showPauldron = !p2.showPauldron; syncUI(); });
document.getElementById('p2-gourd')!.addEventListener('click', () => { p2.showGourd = !p2.showGourd; syncUI(); });
document.getElementById('p2-mirror')!.addEventListener('click', () => { p2.showMirror = !p2.showMirror; syncUI(); });

function renderBoth(dt: number): void {
  simTime += dt;
  if (layout !== 'p2') p1.renderFrame(dt, simTime);
  if (layout !== 'p1') p2.renderFrame(dt, simTime);
}

// Boot both Proposal 1 (.GLB 67 bones) & Proposal 2 (15 Illustrated PNGs) in parallel!
let ready = false;
Promise.all([p1.loadPreset('xbot'), p2.loadAssets()]).then(() => {
  ready = true;
  syncUI();
  renderBoth(0.016);
  p1.bake8Frames(diffSheet, normSheet);
});

// Playwright Visual Audit Hook
(window as unknown as Record<string, unknown>).__pro2d3dApp = {
  isReady: () => ready,
  p1,
  p2,
  setLayout: (v: 'both' | 'p1' | 'p2') => { layout = v; syncUI(); },
  setPaused: (v: boolean) => { paused = v; },
  loadGlb: async (preset: 'xbot' | 'soldier') => {
    await p1.loadPreset(preset);
    syncUI();
  },
  stepTo: (t: number, steps = 8) => {
    simTime = Math.max(0, t - steps * 0.016);
    syncUI();
    for (let i = 0; i < steps; i++) renderBoth(0.016);
  },
  bake: () => p1.bake8Frames(diffSheet, normSheet),
};

let lastTs = performance.now();
let fpsSmooth = 60;
let tick = 0;
function loop(now: number): void {
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  if (ready && !paused) {
    fpsSmooth = fpsSmooth * 0.9 + (1 / rawDt) * 0.1;
    renderBoth(slowMo ? rawDt * 0.35 : rawDt);
    tick++;
    if (tick % 8 === 0) {
      const f = `${Math.round(fpsSmooth)} FPS`;
      p1FpsEl.textContent = f;
      p2FpsEl.textContent = f;
    }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
