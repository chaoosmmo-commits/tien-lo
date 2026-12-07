import { ACTION_LABELS, ANIM_SET_NAMES } from './animations';
import { KhungDaEngine } from './engine';
import {
  CUSTOM_SLOT_LABELS,
  REALM_LABELS,
  WEAPON_TIER_NAMES,
  WEAPON_TYPE_LABELS,
} from './types';
import type {
  ActionId,
  CustomSlotKey,
  RealmTier,
  RenderStyle,
  ViewMode,
  WeaponType,
} from './types';

const canvas = document.getElementById('stage-canvas') as HTMLCanvasElement;
const engine = new KhungDaEngine(canvas);

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const elTelemetry = $('hud-telemetry');
const elAnimBadge = $('hud-anim-badge');
const elWeaponName = $('weapon-tier-name');
const elCustomStatus = $('custom-slot-status');
const selCustomSlot = $<HTMLSelectElement>('sel-custom-slot');
const inputPng = $<HTMLInputElement>('input-custom-png');

function syncUI(): void {
  // Active buttons by data attributes
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.view === engine.viewMode);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-style]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.style === engine.renderStyle);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => {
    b.classList.toggle('is-active', Number(b.dataset.speed) === engine.speed);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.action === engine.action);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-wtype]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.wtype === engine.loadout.weaponType);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-wtier]').forEach((b) => {
    b.classList.toggle('is-active', Number(b.dataset.wtier) === engine.loadout.weaponTier);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-head]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.head === engine.loadout.headgear);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-armor]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.armor === engine.loadout.armor);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-pants]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.pants === engine.loadout.pants);
  });
  document.querySelectorAll<HTMLButtonElement>('[data-aura]').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.aura === engine.loadout.realmAura);
  });

  $('btn-bones').classList.toggle('is-active', engine.showBones);
  $('btn-pause').classList.toggle('is-active', engine.paused);
  $('btn-pause').textContent = engine.paused ? '▶ Tiếp' : '⏸ Dừng';

  const wpName = WEAPON_TIER_NAMES[engine.loadout.weaponType][engine.loadout.weaponTier];
  elWeaponName.textContent = wpName;

  const customCount = Object.keys(engine.atlas.customParts).length;
  elCustomStatus.textContent =
    customCount > 0
      ? `Đã gắn ${customCount} ảnh PNG tùy chỉnh lên Slot`
      : 'Đang dùng bộ Skin Tu Tiên dựng sẵn (19 Slot)';

  const modeTxt =
    engine.viewMode === 'gray'
      ? 'KHỐI XÁM (GRAY BLOCK)'
      : engine.viewMode === 'split'
        ? 'X-RAY KHỐI + DA'
        : 'LẮP DA THỰC CHIẾN';

  elTelemetry.textContent = `37 Khớp · Tỷ lệ 1:7.1 · ${modeTxt} · ${WEAPON_TYPE_LABELS[engine.loadout.weaponType]} · Mũ: ${REALM_LABELS[engine.loadout.headgear]} · Giáp: ${REALM_LABELS[engine.loadout.armor]}`;
  elAnimBadge.textContent = `${ANIM_SET_NAMES[engine.loadout.weaponType]}  ·  [${ACTION_LABELS[engine.action]}]`;
}

// View modes
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.viewMode = b.dataset.view as ViewMode;
    syncUI();
  });
});

// Render styles (HD-2D vs Pixel-Art)
document.querySelectorAll<HTMLButtonElement>('[data-style]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.renderStyle = b.dataset.style as RenderStyle;
    syncUI();
  });
});

// Speed
document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.speed = Number(b.dataset.speed);
    syncUI();
  });
});

// Presets (1 skeleton + 1 anim -> 4 realms!)
document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.applyPreset(b.dataset.preset as RealmTier);
    syncUI();
  });
});

// Actions
document.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.paused = false;
    engine.setAction(b.dataset.action as ActionId);
    syncUI();
  });
});

// Bones overlay, pause, step frame
$('btn-bones').addEventListener('click', () => {
  engine.showBones = !engine.showBones;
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

// Weapon type (switches dedicated Animation Set, keeps ALL equipped armor/helmet/pants!)
document.querySelectorAll<HTMLButtonElement>('[data-wtype]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.setLoadout({ weaponType: b.dataset.wtype as WeaponType });
    syncUI();
  });
});

// Weapon tier (Skin swap ONLY — zero animation reset!)
document.querySelectorAll<HTMLButtonElement>('[data-wtier]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.setLoadout({ weaponTier: Number(b.dataset.wtier) as 0 | 1 | 2 });
    syncUI();
  });
});

// Independent Skin Placeholder slots
document.querySelectorAll<HTMLButtonElement>('[data-head]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.setLoadout({ headgear: b.dataset.head as RealmTier });
    syncUI();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-armor]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.setLoadout({ armor: b.dataset.armor as RealmTier });
    syncUI();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-pants]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.setLoadout({ pants: b.dataset.pants as RealmTier });
    syncUI();
  });
});
document.querySelectorAll<HTMLButtonElement>('[data-aura]').forEach((b) => {
  b.addEventListener('click', () => {
    engine.setLoadout({ realmAura: b.dataset.aura as RealmTier });
    syncUI();
  });
});

// Populate custom PNG slot selector
(Object.keys(CUSTOM_SLOT_LABELS) as CustomSlotKey[]).forEach((k) => {
  const opt = document.createElement('option');
  opt.value = k;
  opt.textContent = CUSTOM_SLOT_LABELS[k];
  selCustomSlot.appendChild(opt);
});

// Blueprint PNG Exporter
$('btn-export-bp').addEventListener('click', () => {
  const url = engine.atlas.exportBlueprintDataUrl(engine.loadout.weaponType);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tienlo_blueprint_khoixam_${engine.loadout.weaponType}.png`;
  a.click();
});

// Custom PNG Skin Importer
$('btn-upload-png').addEventListener('click', () => inputPng.click());
inputPng.addEventListener('change', async () => {
  const f = inputPng.files?.[0];
  if (!f) return;
  const slot = selCustomSlot.value as CustomSlotKey;
  await engine.loadCustomPng(slot, f);
  inputPng.value = '';
  syncUI();
});
$('btn-clear-png').addEventListener('click', () => {
  engine.atlas.clearCustomSlot();
  syncUI();
});

// Keyboard shortcuts (1..6 actions, G gray-block toggle, B bones toggle, Space pause)
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
  const k = e.key.toLowerCase();
  const map: Record<string, ActionId> = {
    '1': 'idle',
    '2': 'run',
    '3': 'combo',
    '4': 'ultimate',
    '5': 'parry',
    '6': 'hover',
  };
  if (map[k]) {
    engine.paused = false;
    engine.setAction(map[k]);
    syncUI();
  } else if (k === 'g') {
    engine.viewMode = engine.viewMode === 'gray' ? 'skin' : 'gray';
    syncUI();
  } else if (k === 'b') {
    engine.showBones = !engine.showBones;
    syncUI();
  } else if (k === ' ') {
    e.preventDefault();
    engine.paused = !engine.paused;
    syncUI();
  }
});

engine.onStateChange = syncUI;
syncUI();
engine.start();

// Audit hook for automated Playwright multi-pose visual inspection
declare global {
  interface Window {
    __khungda: {
      engine: KhungDaEngine;
      setState: (opts: {
        weaponType?: WeaponType;
        weaponTier?: 0 | 1 | 2;
        headgear?: RealmTier;
        armor?: RealmTier;
        pants?: RealmTier;
        realmAura?: RealmTier;
        action?: ActionId;
        viewMode?: ViewMode;
        renderStyle?: RenderStyle;
        showBones?: boolean;
        advanceSec?: number;
      }) => void;
      getBlueprintDataUrl: () => string;
    };
  }
}

window.__khungda = {
  engine,
  setState(opts) {
    engine.paused = true;
    if (opts.viewMode) engine.viewMode = opts.viewMode;
    if (opts.renderStyle) engine.renderStyle = opts.renderStyle;
    if (opts.showBones !== undefined) engine.showBones = opts.showBones;
    engine.setLoadout({
      ...(opts.weaponType ? { weaponType: opts.weaponType } : {}),
      ...(opts.weaponTier !== undefined ? { weaponTier: opts.weaponTier } : {}),
      ...(opts.headgear ? { headgear: opts.headgear } : {}),
      ...(opts.armor ? { armor: opts.armor } : {}),
      ...(opts.pants ? { pants: opts.pants } : {}),
      ...(opts.realmAura ? { realmAura: opts.realmAura } : {}),
    });
    if (opts.action) engine.setAction(opts.action);
    const total = opts.advanceSec ?? 0.2;
    const steps = Math.max(1, Math.round(total / (1 / 60)));
    for (let i = 0; i < steps; i++) engine.step(1 / 60);
    engine.render();
    syncUI();
  },
  getBlueprintDataUrl() {
    return engine.atlas.exportBlueprintDataUrl(engine.loadout.weaponType);
  },
};
