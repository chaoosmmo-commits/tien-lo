import './style.css';
import {
  BOTTOMS, CAPES, EYE_COLORS, EYE_STYLES, HAIR_COLORS, HAIR_STYLES, HATS,
  HeroConfig, MARKS, PRESETS, resolveHero, SKIN_TONES, TOPS, WEAPONS,
} from './demo/catalog';
import { createCombatWorld, InputFlags, stepCombatWorld, triggerAction } from './demo/physics';
import { renderPortrait64 } from './demo/level2Hd2d';
import { StageOptions, StageRenderer, ViewMode } from './demo/stageRenderer';

const world = createCombatWorld();
const stageRenderer = new StageRenderer();

let heroCfg: HeroConfig = { ...PRESETS.flame };
const opts: StageOptions = {
  viewMode: 'compare3',
  activeLevel: 3,
  isDay: false,
  orbitTorch: true,
};
let activeTab: 'face' | 'gear' = 'face';

const keysDown: Record<string, boolean> = {};
const queuedInput: InputFlags = {
  left: false, right: false, jumpPressed: false,
  attackPressed: false, rollPressed: false, parryPressed: false, skillPressed: false,
};

const stageCanvas = document.getElementById('stage-canvas') as HTMLCanvasElement;
const stageCtx = stageCanvas.getContext('2d')!;
const portraitCanvas = document.getElementById('portrait-canvas') as HTMLCanvasElement;
const customBody = document.getElementById('custom-body') as HTMLDivElement;

function updatePortraitAndSummary(): void {
  const hero = resolveHero(heroCfg);
  renderPortrait64(portraitCanvas, hero);
  (document.getElementById('hud-char-name')!).textContent =
    hero.cfg.gender === 'female' ? 'Nữ Đạo Hữu — Mặc Định' : 'Nam Đạo Hữu — Mặc Định';
  (document.getElementById('hud-gear-line')!).textContent =
    `${hero.top.name} · ${hero.weapon.name}`;
}

function renderCustomPanel(): void {
  const makeOpts = <T extends { id: string; name: string; rarity?: string }>(
    list: T[], cur: string, key: keyof HeroConfig, cols: 2 | 3 = 3,
  ): string => `
    <div class="opt-grid c${cols}">
      ${list.map((it) => `
        <button class="opt-btn ${cur === it.id ? 'active' : ''}" data-key="${String(key)}" data-val="${it.id}">
          <span>${it.name}</span>
          ${it.rarity ? `<i class="dot" style="background:${it.rarity}"></i>` : ''}
        </button>
      `).join('')}
    </div>`;

  const makeSwatches = <T extends { id: string; name: string }>(
    list: T[], cur: string, key: keyof HeroConfig, getCol: (it: T) => string,
  ): string => `
    <div class="swatch-row">
      ${list.map((it) => `
        <button class="swatch ${cur === it.id ? 'active' : ''}" title="${it.name}" data-key="${String(key)}" data-val="${it.id}" style="background:${getCol(it)}"></button>
      `).join('')}
    </div>`;

  if (activeTab === 'face') {
    customBody.innerHTML = `
      <div class="sec">
        <div class="sec-head"><span>Dáng &amp; Tông Da</span><em>Tạo nhân vật gốc</em></div>
        ${makeOpts([{ id: 'male', name: 'Nam Kiếm Tu' }, { id: 'female', name: 'Nữ Kiếm Tiên' }], heroCfg.gender, 'gender', 2)}
        ${makeSwatches(SKIN_TONES, heroCfg.skin, 'skin', (x) => x.mid)}
      </div>
      <div class="sec">
        <div class="sec-head"><span>Kiểu Mắt &amp; Màu Mắt</span><em>Đồng bộ Chân Dung 2D</em></div>
        ${makeOpts(EYE_STYLES, heroCfg.eyeStyle, 'eyeStyle', 3)}
        ${makeSwatches(EYE_COLORS, heroCfg.eyeColor, 'eyeColor', (x) => x.col)}
      </div>
      <div class="sec">
        <div class="sec-head"><span>Kiểu Tóc &amp; Màu Tóc</span><em>Mức 2 &amp; 3 bay theo gió</em></div>
        ${makeOpts(HAIR_STYLES, heroCfg.hairStyle, 'hairStyle', 3)}
        ${makeSwatches(HAIR_COLORS, heroCfg.hairColor, 'hairColor', (x) => x.mid)}
      </div>
      <div class="sec">
        <div class="sec-head"><span>Ấn Ký Trán Tiên Hiệp</span><em>Phát sáng đêm</em></div>
        ${makeOpts(MARKS, heroCfg.mark, 'mark', 3)}
      </div>
    `;
  } else {
    customBody.innerHTML = `
      <div class="sec">
        <div class="sec-head"><span>Áo / Đạo Bào / Chiến Giáp</span><em>Đổi thân &amp; cầu vai</em></div>
        ${makeOpts(TOPS, heroCfg.top, 'top', 2)}
      </div>
      <div class="sec">
        <div class="sec-head"><span>Quần / Hạ Bào / Giáp Chân</span><em>Đổi chân &amp; hài</em></div>
        ${makeOpts(BOTTOMS, heroCfg.bottom, 'bottom', 2)}
      </div>
      <div class="sec">
        <div class="sec-head">
          <span>Mũ / Ngọc Quán / Nón Lá</span>
          <button class="mini-toggle ${heroCfg.hideHat ? 'active' : ''}" id="btn-hide-hat">${heroCfg.hideHat ? 'Đang Ẩn Mũ' : 'Hiện Mũ'}</button>
        </div>
        ${makeOpts(HATS, heroCfg.hat, 'hat', 3)}
      </div>
      <div class="sec">
        <div class="sec-head"><span>Phi Phong / Dải Lụa / Linh Vũ</span><em>Vật lý bay mượt</em></div>
        ${makeOpts(CAPES, heroCfg.cape, 'cape', 2)}
      </div>
      <div class="sec">
        <div class="sec-head"><span>Vũ Khí Cầm Tay</span><em>4 loại: Kiếm · Trọng · Đao · Thương</em></div>
        ${makeOpts(WEAPONS, heroCfg.weapon, 'weapon', 2)}
      </div>
    `;
    const hideBtn = document.getElementById('btn-hide-hat');
    if (hideBtn) {
      hideBtn.onclick = () => {
        heroCfg.hideHat = !heroCfg.hideHat;
        updatePortraitAndSummary();
        renderCustomPanel();
      };
    }
  }

  customBody.querySelectorAll<HTMLButtonElement>('[data-key]').forEach((btn) => {
    btn.onclick = () => {
      const k = btn.dataset.key as keyof HeroConfig;
      (heroCfg as unknown as Record<string, unknown>)[k] = btn.dataset.val;
      updatePortraitAndSummary();
      renderCustomPanel();
    };
  });
}

function syncToolbar(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.classList.toggle('active', b.dataset.view === opts.viewMode),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-level]').forEach((b) =>
    b.classList.toggle('active', Number(b.dataset.level) === opts.activeLevel),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) =>
    b.classList.toggle('active', b.dataset.tab === activeTab),
  );
  (document.getElementById('btn-auto')!).classList.toggle('active', world.autoShowcase);
  (document.getElementById('btn-auto')!).textContent = world.autoShowcase ? 'Tự Biểu Diễn: BẬT' : 'Tự Biểu Diễn: TẮT';
  (document.getElementById('btn-day')!).textContent = opts.isDay ? 'Ngày Lam Điền' : 'Đêm Hang Ngọc';
  (document.getElementById('btn-torch')!).classList.toggle('active', opts.orbitTorch);
  (document.getElementById('level-picker')!).style.display = opts.viewMode === 'play' ? 'flex' : 'none';
}

// Bind Top Controls
document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => {
  b.onclick = () => {
    opts.viewMode = b.dataset.view as ViewMode;
    syncToolbar();
  };
});
document.querySelectorAll<HTMLButtonElement>('[data-level]').forEach((b) => {
  b.onclick = () => {
    opts.activeLevel = Number(b.dataset.level) as 1 | 2 | 3;
    syncToolbar();
  };
});
document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => {
  b.onclick = () => {
    activeTab = b.dataset.tab as 'face' | 'gear';
    syncToolbar();
    renderCustomPanel();
  };
});
document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((b) => {
  b.onclick = () => {
    const p = PRESETS[b.dataset.preset!];
    if (!p) return;
    heroCfg = { ...p };
    updatePortraitAndSummary();
    renderCustomPanel();
  };
});
document.querySelectorAll<HTMLButtonElement>('[data-act]').forEach((b) => {
  b.onclick = () => {
    const a = b.dataset.act!;
    const glow = resolveHero(heroCfg).weapon.glow;
    world.autoShowcase = false;
    if (a === 'combo') {
      triggerAction(world, world.comboStep === 1 ? 'attack2' : (world.comboStep === 2 ? 'attack3' : 'attack1'), glow);
    } else if (a === 'roll') triggerAction(world, 'roll', glow);
    else if (a === 'jump') queuedInput.jumpPressed = true;
    else if (a === 'parry') triggerAction(world, 'parry', glow);
    else if (a === 'skill') triggerAction(world, 'skill', glow);
    syncToolbar();
  };
});

document.getElementById('btn-auto')!.onclick = () => {
  world.autoShowcase = !world.autoShowcase;
  syncToolbar();
};
document.getElementById('btn-day')!.onclick = () => {
  opts.isDay = !opts.isDay;
  syncToolbar();
};
document.getElementById('btn-torch')!.onclick = () => {
  opts.orbitTorch = !opts.orbitTorch;
  syncToolbar();
};
document.getElementById('btn-loot-roll')!.onclick = () => {
  const pick = <T extends { id: string }>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)].id;
  heroCfg = {
    ...heroCfg,
    hat: pick(HATS),
    hideHat: false,
    top: pick(TOPS),
    bottom: pick(BOTTOMS),
    cape: pick(CAPES),
    weapon: pick(WEAPONS),
  };
  updatePortraitAndSummary();
  renderCustomPanel();
};

// Keyboard Combat Controls (Dead Cells snappy response!)
window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
  const manualKeys = ['KeyA', 'KeyD', 'KeyW', 'Space', 'KeyJ', 'KeyK', 'ShiftLeft', 'KeyQ', 'KeyE', 'ArrowLeft', 'ArrowRight', 'ArrowUp'];
  if (manualKeys.includes(e.code)) {
    world.autoShowcase = false;
    syncToolbar();
  }
  if (!keysDown[e.code]) {
    if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') queuedInput.jumpPressed = true;
    if (e.code === 'KeyJ') queuedInput.attackPressed = true;
    if (e.code === 'KeyK' || e.code === 'ShiftLeft') queuedInput.rollPressed = true;
    if (e.code === 'KeyQ') queuedInput.parryPressed = true;
    if (e.code === 'KeyE') queuedInput.skillPressed = true;
  }
  keysDown[e.code] = true;
});
window.addEventListener('keyup', (e) => { keysDown[e.code] = false; });

// Click canvas in Play mode to slash immediately!
stageCanvas.addEventListener('pointerdown', (e) => {
  if (opts.viewMode !== 'play') return;
  const rect = stageCanvas.getBoundingClientRect();
  const nx = ((e.clientX - rect.left) / rect.width) * world.w;
  world.facing = nx >= world.x ? 1 : -1;
  world.autoShowcase = false;
  queuedInput.attackPressed = true;
  syncToolbar();
});

// Expose hook for automated Playwright visual contact sheet verification
(window as unknown as Record<string, unknown>).__tienLoDemo = {
  world,
  opts,
  setHero: (presetKey: string) => {
    heroCfg = { ...PRESETS[presetKey] };
    updatePortraitAndSummary();
    renderCustomPanel();
  },
  setTab: (t: 'face' | 'gear') => {
    activeTab = t;
    syncToolbar();
    renderCustomPanel();
  },
  syncToolbar,
  trigger: (act: 'roll' | 'attack1' | 'attack2' | 'attack3' | 'parry' | 'skill') => {
    world.autoShowcase = false;
    triggerAction(world, act, resolveHero(heroCfg).weapon.glow);
  },
};

updatePortraitAndSummary();
renderCustomPanel();
syncToolbar();

const statFps = document.getElementById('stat-fps')!;
const statAct = document.getElementById('stat-act')!;
let fpsSmooth = 60;
let lastTs = performance.now();
let tickCount = 0;

function frame(now: number): void {
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  fpsSmooth = fpsSmooth * 0.9 + (1 / rawDt) * 0.1;

  const hero = resolveHero(heroCfg);
  const inp: InputFlags = {
    left: Boolean(keysDown['KeyA'] || keysDown['ArrowLeft']),
    right: Boolean(keysDown['KeyD'] || keysDown['ArrowRight']),
    jumpPressed: queuedInput.jumpPressed,
    attackPressed: queuedInput.attackPressed,
    rollPressed: queuedInput.rollPressed,
    parryPressed: queuedInput.parryPressed,
    skillPressed: queuedInput.skillPressed,
  };
  queuedInput.jumpPressed = false;
  queuedInput.attackPressed = false;
  queuedInput.rollPressed = false;
  queuedInput.parryPressed = false;
  queuedInput.skillPressed = false;

  stepCombatWorld(world, rawDt, inp, hero.weapon.glow, opts.viewMode !== 'loupe' || world.autoShowcase);
  stageRenderer.render(stageCtx, stageCanvas.width, stageCanvas.height, hero, world, opts);

  tickCount++;
  if (tickCount % 8 === 0) {
    statFps.textContent = `${Math.round(fpsSmooth)} FPS`;
    statAct.textContent = world.action.toUpperCase();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
