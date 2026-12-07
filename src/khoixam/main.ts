import { KhoiXamEngine } from './engine';
import {
  ACTION_LABELS,
  MASTER_GRID,
  RIG_PRESETS,
  WEAPON_LABELS,
  type ActionMode,
  type FootMode,
  type GridSlotId,
  type RigPresetId,
  type StageLayout,
  type VisualMode,
  type WeaponMode,
} from './types';

const stageCanvas = document.getElementById('stage-canvas') as HTMLCanvasElement;
const previewCanvas = document.getElementById('sheet-preview') as HTMLCanvasElement;
const engine = new KhoiXamEngine(stageCanvas, previewCanvas);

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const elInfo = $('hud-info');
const elTagline = $('rig-tagline');
const elSheetStatus = $('sheet-status');
const selSlot = $<HTMLSelectElement>('sel-nudge-slot');
const rngOx = $<HTMLInputElement>('rng-ox');
const rngOy = $<HTMLInputElement>('rng-oy');
const rngScale = $<HTMLInputElement>('rng-scale');
const rngRot = $<HTMLInputElement>('rng-rot');
const valOx = $('val-ox');
const valOy = $('val-oy');
const valScale = $('val-scale');
const valRot = $('val-rot');
const inputSheet = $<HTMLInputElement>('input-sheet-png');

// Populate slot nudge selector
for (const c of MASTER_GRID) {
  const opt = document.createElement('option');
  opt.value = c.slot;
  opt.textContent = c.label;
  selSlot.appendChild(opt);
}
{
  const opt = document.createElement('option');
  opt.value = 'weapon';
  opt.textContent = '13 · Vũ Khí (weapon)';
  selSlot.appendChild(opt);
}

function syncNudgeSliders(): void {
  selSlot.value = engine.selectedSlot;
  const a = engine.adjusts[engine.selectedSlot];
  rngOx.value = String(a.ox);
  rngOy.value = String(a.oy);
  rngScale.value = String(Math.round(a.scale * 100));
  rngRot.value = String(a.rotDeg);
  valOx.textContent = `${a.ox}px`;
  valOy.textContent = `${a.oy}px`;
  valScale.textContent = `${Math.round(a.scale * 100)}%`;
  valRot.textContent = `${a.rotDeg}°`;
}

function syncUI(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-layout]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.layout === engine.layout);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-rig]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.rig === engine.rigId);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-foot]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.foot === engine.footMode);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-vmode]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.vmode === engine.visualMode);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-weapon]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.weapon === engine.weaponMode);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.action === engine.actionMode);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => {
    b.classList.toggle('is-active', Number(b.dataset.speed) === engine.speed);
  });

  $('btn-bones').classList.toggle('is-active', engine.showBones);
  $('btn-xray').classList.toggle('is-active', engine.xrayAlpha > 0);
  $('btn-pause').classList.toggle('is-active', engine.paused);
  $('btn-pause').textContent = engine.paused ? '▶ Tiếp' : '⏸ Dừng';

  const M = RIG_PRESETS[engine.rigId];
  elTagline.textContent = `${M.name} (${M.ratioLabel}) — ${M.tagline}`;
  elInfo.textContent = `${engine.layout === 'compare3' ? 'So Sánh 3 Tỷ Lệ' : `${M.name} ${M.ratioLabel}`} · ${engine.footMode === 'merged11' ? '11 Mảnh (Gộp Hài)' : '12 Mảnh (Tách Hài)'} · ${WEAPON_LABELS[engine.weaponMode]} · ${ACTION_LABELS[engine.actionMode]}`;
  elSheetStatus.textContent = engine.customSourceName || 'Chưa nạp ảnh ngoài — bấm "Thử Tự Cắt Sheet Mẫu" hoặc tải Khuôn 1024×768!';

  syncNudgeSliders();
  engine.refreshSheetPreview();
}

// Button listeners
document.querySelectorAll<HTMLButtonElement>('[data-layout]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.layout = b.dataset.layout as StageLayout;
    syncUI();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-rig]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.rigId = b.dataset.rig as RigPresetId;
    syncUI();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-foot]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.footMode = b.dataset.foot as FootMode;
    syncUI();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-vmode]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.visualMode = b.dataset.vmode as VisualMode;
    syncUI();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-weapon]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.weaponMode = b.dataset.weapon as WeaponMode;
    engine.kfIdx = 0;
    engine.kfTimer = 0;
    syncUI();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.paused = false;
    engine.actionMode = b.dataset.action as ActionMode;
    engine.kfIdx = 0;
    engine.kfTimer = 0;
    syncUI();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.speed = Number(b.dataset.speed);
    syncUI();
  });
});

$('btn-bones').addEventListener('click', () => {
  engine.showBones = !engine.showBones;
  syncUI();
});
$('btn-xray').addEventListener('click', () => {
  engine.xrayAlpha = engine.xrayAlpha > 0 ? 0 : 0.7;
  syncUI();
});
$('btn-pause').addEventListener('click', () => {
  engine.paused = !engine.paused;
  syncUI();
});
$('btn-step').addEventListener('click', () => {
  engine.paused = true;
  engine.step(1 / 30);
  engine.render();
  syncUI();
});

// Blueprint export & 1-Sheet Auto-Cutter controls
$('btn-dl-bp').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = engine.exportBlueprintDataUrl(false);
  a.download = `khuon_khoixam_${engine.rigId}_${engine.footMode}_1024x768.png`;
  a.click();
});
$('btn-dl-magenta').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = engine.exportBlueprintDataUrl(true);
  a.download = `khuon_AI_FF00FF_${engine.rigId}_${engine.footMode}_1024x768.png`;
  a.click();
});
$('btn-mock-cut').addEventListener('click', () => {
  engine.runMockAutoCutTest();
  syncUI();
});
$('btn-upload-sheet').addEventListener('click', () => inputSheet.click());
inputSheet.addEventListener('change', async () => {
  const f = inputSheet.files?.[0];
  if (!f) return;
  await engine.importUserSheet(f);
  inputSheet.value = '';
  syncUI();
});
$('btn-clear-sheet').addEventListener('click', () => {
  engine.clearCustomSheet();
  syncUI();
});

// Click directly on a cell in the 4×3 Blueprint preview to select it for 2-second nudge!
previewCanvas.addEventListener('click', (e) => {
  const rect = previewCanvas.getBoundingClientRect();
  const col = Math.min(3, Math.floor(((e.clientX - rect.left) / rect.width) * 4));
  const row = Math.min(2, Math.floor(((e.clientY - rect.top) / rect.height) * 3));
  const cell = MASTER_GRID.find((c) => c.col === col && c.row === row);
  if (cell) {
    engine.selectedSlot = cell.slot;
    syncUI();
  }
});

// 2-Second Nudge Sliders
selSlot.addEventListener('change', () => {
  engine.selectedSlot = selSlot.value as GridSlotId;
  syncUI();
});
const updateNudge = () => {
  engine.adjusts[engine.selectedSlot] = {
    ox: Number(rngOx.value),
    oy: Number(rngOy.value),
    scale: Number(rngScale.value) / 100,
    rotDeg: Number(rngRot.value),
  };
  syncNudgeSliders();
};
rngOx.addEventListener('input', updateNudge);
rngOy.addEventListener('input', updateNudge);
rngScale.addEventListener('input', updateNudge);
rngRot.addEventListener('input', updateNudge);

$('btn-reset-nudge').addEventListener('click', () => {
  engine.resetAdjusts();
  syncUI();
});
$('btn-copy-json').addEventListener('click', async () => {
  const payload = JSON.stringify(
    { rigId: engine.rigId, footMode: engine.footMode, adjusts: engine.adjusts },
    null,
    2,
  );
  try {
    await navigator.clipboard.writeText(payload);
    elSheetStatus.textContent = '✓ Đã sao chép JSON cấu hình căn khớp vào Clipboard!';
  } catch {
    elSheetStatus.textContent = '✓ Đã tạo JSON căn khớp (mở console để xem).';
    console.log(payload);
  }
});

engine.onChange = syncUI;
syncUI();
engine.start();

// Playwright visual audit hook
declare global {
  interface Window {
    __khoixam: {
      engine: KhoiXamEngine;
      setState: (o: {
        layout?: StageLayout;
        rigId?: RigPresetId;
        footMode?: FootMode;
        visualMode?: VisualMode;
        weaponMode?: WeaponMode;
        actionMode?: ActionMode;
        showBones?: boolean;
        xrayAlpha?: number;
        mockCut?: boolean;
        advanceSec?: number;
      }) => void;
    };
  }
}

window.__khoixam = {
  engine,
  setState(o) {
    engine.paused = true;
    if (o.layout) engine.layout = o.layout;
    if (o.rigId) engine.rigId = o.rigId;
    if (o.footMode) engine.footMode = o.footMode;
    if (o.visualMode) engine.visualMode = o.visualMode;
    if (o.weaponMode) engine.weaponMode = o.weaponMode;
    if (o.actionMode) engine.actionMode = o.actionMode;
    if (o.showBones !== undefined) engine.showBones = o.showBones;
    if (o.xrayAlpha !== undefined) engine.xrayAlpha = o.xrayAlpha;
    if (o.mockCut) engine.runMockAutoCutTest();
    engine.kfIdx = 0;
    engine.kfTimer = 0;
    const steps = Math.max(1, Math.round((o.advanceSec ?? 0.25) / (1 / 60)));
    for (let i = 0; i < steps; i++) engine.step(1 / 60);
    engine.render();
    syncUI();
  },
};
