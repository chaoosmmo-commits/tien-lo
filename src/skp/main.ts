import { SkpEngine } from './engine';
import {
  ACTION_LABELS,
  BODY_LABELS,
  HAT_LABELS,
  WEAPON_LABELS,
  WEAPON_NAMES,
  type SkpAction,
  type SkpStyleId,
  type SkpViewMode,
  type SkpWeaponType,
} from './types';

const canvas = document.getElementById('skp-canvas') as HTMLCanvasElement;
const previewCv = document.getElementById('skp-sheet-preview') as HTMLCanvasElement | null;
const engine = new SkpEngine(canvas, previewCv);

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const elHud = $('hud-status');
const elWpn = $('weapon-name');
const elSheetStatus = $('sheet-status');
const inpSheet = $<HTMLInputElement>('inp-sheet');

function sync(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.view === engine.viewMode);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.action === engine.action);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-hat]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.hat === engine.loadout.hat);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-body]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.body === engine.loadout.body);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-wtype]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.wtype === engine.loadout.weaponType);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-wtier]').forEach((b) => {
    b.classList.toggle('is-active', Number(b.dataset.wtier) === engine.loadout.weaponTier);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => {
    b.classList.toggle('is-active', Number(b.dataset.speed) === engine.speed);
  });

  $('btn-anchors').classList.toggle('is-active', engine.showAnchors);
  $('btn-xray').classList.toggle('is-active', engine.xrayMode);
  $('btn-pause').classList.toggle('is-active', engine.paused);
  $('btn-pause').textContent = engine.paused ? '▶ Tiếp' : '⏸ Dừng';

  elWpn.textContent = WEAPON_NAMES[engine.loadout.weaponType][engine.loadout.weaponTier];
  elSheetStatus.textContent = engine.sheetStatus;
  elHud.textContent = `6 Mảnh SKP (0 Bung Khớp) · Mũ: ${HAT_LABELS[engine.loadout.hat]} · Thân: ${BODY_LABELS[engine.loadout.body]} · ${WEAPON_LABELS[engine.loadout.weaponType]} · ${ACTION_LABELS[engine.action]}`;
}

document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.viewMode = b.dataset.view as SkpViewMode;
    sync();
  });
});
$('btn-ai-thunder').addEventListener('click', () => {
  $('btn-ai-thunder').classList.add('is-active');
  $('btn-ai-mortal').classList.remove('is-active');
  void engine.loadBuiltInSixPartSheet('truc_co_loi');
});
$('btn-ai-mortal').addEventListener('click', () => {
  $('btn-ai-mortal').classList.add('is-active');
  $('btn-ai-thunder').classList.remove('is-active');
  void engine.loadBuiltInSixPartSheet('pham');
});
document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((b) => {
  b.addEventListener('click', () => {
    const st = b.dataset.preset as SkpStyleId;
    $('btn-ai-thunder').classList.remove('is-active');
    $('btn-ai-mortal').classList.remove('is-active');
    engine.sheetParts = null;
    engine.sheetImg = null;
    engine.applyFullStyle(st);
    engine.refreshPreview();
    sync();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-hat]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.customHat = null;
    if (engine.sheetParts) delete engine.sheetParts.hat;
    engine.setLoadout({ hat: b.dataset.hat as SkpStyleId });
    sync();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-body]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.customBody = null;
    if (engine.sheetParts) delete engine.sheetParts.body;
    engine.setLoadout({ body: b.dataset.body as SkpStyleId });
    sync();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-wtype]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.customWeapon = null;
    if (engine.sheetParts) delete engine.sheetParts.weapon;
    engine.setLoadout({ weaponType: b.dataset.wtype as SkpWeaponType });
    sync();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-wtier]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.customWeapon = null;
    if (engine.sheetParts) delete engine.sheetParts.weapon;
    engine.setLoadout({ weaponTier: Number(b.dataset.wtier) as 0 | 1 | 2 });
    sync();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.paused = false;
    engine.setAction(b.dataset.action as SkpAction);
    sync();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.speed = Number(b.dataset.speed);
    sync();
  });
});

$('btn-anchors').addEventListener('click', () => {
  engine.showAnchors = !engine.showAnchors;
  sync();
});
$('btn-xray').addEventListener('click', () => {
  engine.xrayMode = !engine.xrayMode;
  sync();
});
$('btn-pause').addEventListener('click', () => {
  engine.paused = !engine.paused;
  sync();
});
$('btn-dl-template').addEventListener('click', () => {
  const wk = engine.loadout.weaponType === 'spear' ? 'spear' : engine.loadout.weaponType === 'bow' ? 'bow' : 'sword';
  const a = document.createElement('a');
  a.href = `./sprites/skp/v2_frame_${wk}.png`;
  a.download = `skp_v2_khuon_5_manh_${wk}_960x640_FF00FF.png`;
  a.click();
});
$('btn-upload-sheet').addEventListener('click', () => inpSheet.click());
inpSheet.addEventListener('change', async () => {
  const f = inpSheet.files?.[0];
  if (!f) return;
  await engine.importSixPartSheet(f);
  inpSheet.value = '';
  sync();
});
$('btn-clear-sheet').addEventListener('click', () => {
  engine.clearSixPartSheet();
  sync();
});

engine.onChange = sync;
sync();
engine.start();

declare global {
  interface Window {
    __skp: {
      engine: SkpEngine;
      setState: (o: {
        hat?: SkpStyleId;
        body?: SkpStyleId;
        weaponType?: SkpWeaponType;
        weaponTier?: 0 | 1 | 2;
        action?: SkpAction;
        viewMode?: SkpViewMode;
        showAnchors?: boolean;
        advanceSec?: number;
      }) => void;
    };
  }
}

window.__skp = {
  engine,
  setState(o) {
    engine.paused = true;
    if (o.viewMode) engine.viewMode = o.viewMode;
    if (o.showAnchors !== undefined) engine.showAnchors = o.showAnchors;
    engine.setLoadout({
      ...(o.hat ? { hat: o.hat } : {}),
      ...(o.body ? { body: o.body } : {}),
      ...(o.weaponType ? { weaponType: o.weaponType } : {}),
      ...(o.weaponTier !== undefined ? { weaponTier: o.weaponTier } : {}),
    });
    if (o.action) engine.setAction(o.action);
    const steps = Math.max(1, Math.round((o.advanceSec ?? 0.25) / (1 / 60)));
    for (let i = 0; i < steps; i++) engine.step(1 / 60);
    engine.render();
    sync();
  },
};
