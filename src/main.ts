import './style.css';
import {
  BOTTOM_ITEMS, CAPE_ITEMS, CLASS_META, EYE_COLORS, EYE_STYLES, getWeapon, HAIR_COLORS,
  HAIR_STYLES, HAT_ITEMS, HeroConfig, MARKS, PRESETS, SKIN_TONES, TOP_ITEMS, WEAPON_ITEMS, WeaponClass,
} from './game/catalog';
import {
  ActionState, createCombatWorld, InputFlags, spawnBowVolley, spawnSparks, stepArrows, stepCombatWorld, triggerAction,
} from './game/physics';
import { Hd2dPuppetRenderer } from './game/puppetRenderer';
import { ArenaOpts, ArenaRenderer, ArenaViewMode } from './game/arenaRenderer';

const world = createCombatWorld();
const puppet = new Hd2dPuppetRenderer();
const arena = new ArenaRenderer();

// Default starts as Mortal Swordsman so the 18-joint rig + weapon swap shines right away!
let heroCfg: HeroConfig = { ...PRESETS.mortalSword };
const opts: ArenaOpts = {
  viewMode: 'studio',
  isDay: false,
  orbitTorch: true,
  showSkeleton: false,
  slowMo: false,
};
let activeTab: 'face' | 'gear' = 'gear';

const keysDown: Record<string, boolean> = {};
const queuedInput: InputFlags = {
  left: false, right: false, jumpPressed: false,
  attackPressed: false, rollPressed: false, parryPressed: false, skillPressed: false,
};

const stageCanvas = document.getElementById('stage-canvas') as HTMLCanvasElement;
const stageCtx = stageCanvas.getContext('2d')!;
const portraitCanvas = document.getElementById('portrait-canvas') as HTMLCanvasElement;
const customBody = document.getElementById('custom-body') as HTMLDivElement;

function activeClass(): WeaponClass {
  return getWeapon(heroCfg.weapon).weaponClass;
}

function updatePortraitAndSummary(): void {
  puppet.renderPortrait(portraitCanvas, heroCfg);
  const topName = TOP_ITEMS.find((x) => x.id === heroCfg.top)?.name ?? '';
  const wDef = getWeapon(heroCfg.weapon);
  const realmTitle =
    heroCfg.top === 'flame' ? 'Kết Đan Chiến Giáp'
      : heroCfg.top === 'qingyun' ? 'Trúc Cơ Thanh Vân'
        : heroCfg.top === 'shadow' ? 'U Minh Dạ Hành'
          : 'Phàm Nhân — Mới Thức Tỉnh Linh Căn';
  (document.getElementById('hud-char-name')!).textContent = realmTitle;
  (document.getElementById('hud-gear-line')!).textContent = `${topName} · ${wDef.name}`;
  syncToolbar();
}

function renderCustomPanel(): void {
  const makeOpts = <T extends { id: string; name: string; rarity?: string }>(
    list: T[], cur: string, key: keyof HeroConfig, cols: 2 | 3 = 2,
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
        <div class="sec-head"><span>Tông Da (Bảo vệ mắt &amp; viền mực)</span><em>5 sắc độ</em></div>
        ${makeSwatches(SKIN_TONES, heroCfg.skin, 'skin', (x) => x.swatch)}
      </div>
      <div class="sec">
        <div class="sec-head"><span>Kiểu Mắt &amp; Màu Mắt</span><em>Vẽ trực tiếp lên mặt Ảnh 2</em></div>
        ${makeOpts(EYE_STYLES, heroCfg.eyeStyle, 'eyeStyle', 3)}
        ${makeSwatches(EYE_COLORS, heroCfg.eyeColor, 'eyeColor', (x) => x.col)}
      </div>
      <div class="sec">
        <div class="sec-head"><span>Kiểu Tóc &amp; Nhuộm Màu Tóc</span><em>Đuôi tóc Verlet 60 FPS</em></div>
        ${makeOpts(HAIR_STYLES, heroCfg.hairStyle, 'hairStyle', 2)}
        ${makeSwatches(HAIR_COLORS, heroCfg.hairColor, 'hairColor', (x) => x.swatch)}
      </div>
      <div class="sec">
        <div class="sec-head"><span>Ấn Ký Trán Tiên Hiệp</span><em>Mở khóa Linh Căn</em></div>
        ${makeOpts(MARKS, heroCfg.mark, 'mark', 3)}
      </div>
    `;
  } else {
    customBody.innerHTML = `
      <div class="sec">
        <div class="sec-head"><span>Vũ Khí 3 Hệ (Kiếm · Cung · Giáo)</span><em>Tự đổi bộ chiêu 18 khớp IK</em></div>
        ${makeOpts(WEAPON_ITEMS, heroCfg.weapon, 'weapon', 2)}
      </div>
      <div class="sec">
        <div class="sec-head"><span>Áo / Đạo Bào / Chiến Giáp</span><em>Tách Ngực + Hông + 4 Khớp Tay</em></div>
        ${makeOpts(TOP_ITEMS, heroCfg.top, 'top', 2)}
      </div>
      <div class="sec">
        <div class="sec-head"><span>Quần / Hạ Bào / Giáp Chân</span><em>Tách Đùi + Ống Chân + Bàn Chân</em></div>
        ${makeOpts(BOTTOM_ITEMS, heroCfg.bottom, 'bottom', 2)}
      </div>
      <div class="sec">
        <div class="sec-head">
          <span>Mũ / Băng Trán / Nón Lá</span>
          <button class="mini-toggle ${heroCfg.hideHat ? 'active' : ''}" id="btn-hide-hat">${heroCfg.hideHat ? 'Đang Ẩn Mũ' : 'Hiện Mũ'}</button>
        </div>
        ${makeOpts(HAT_ITEMS, heroCfg.hat, 'hat', 3)}
      </div>
      <div class="sec">
        <div class="sec-head"><span>Phi Phong / Dải Lụa Tiên Khí</span><em>Vật lý dây Verlet</em></div>
        ${makeOpts(CAPE_ITEMS, heroCfg.cape, 'cape', 2)}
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
  const cls = activeClass();
  document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) =>
    b.classList.toggle('active', b.dataset.view === opts.viewMode),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-class]').forEach((b) =>
    b.classList.toggle('active', b.dataset.class === cls),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) =>
    b.classList.toggle('active', b.dataset.tab === activeTab),
  );
  (document.getElementById('btn-skel')!).classList.toggle('active', opts.showSkeleton);
  (document.getElementById('btn-skel')!).textContent = opts.showSkeleton ? 'Soi 18 Khớp Xương: BẬT' : 'Soi 18 Khớp Xương';
  (document.getElementById('btn-slow')!).classList.toggle('active', opts.slowMo);
  (document.getElementById('btn-slow')!).textContent = opts.slowMo ? 'Quay Chậm 0.35×: BẬT' : 'Quay Chậm 0.35×';
  (document.getElementById('btn-auto')!).classList.toggle('active', world.autoShowcase);
  (document.getElementById('btn-auto')!).textContent = world.autoShowcase ? 'Tự Biểu Diễn: BẬT' : 'Tự Biểu Diễn: TẮT';
  (document.getElementById('btn-day')!).textContent = opts.isDay ? 'Ngày Lam Điền' : 'Đêm Hang Ngọc';

  // Context-aware move label for Finishers!
  const finBtn = document.getElementById('btn-act-finisher');
  if (finBtn) {
    finBtn.textContent = cls === 'bow' ? 'Quỳ Bắn Tỉa [3]' : (cls === 'spear' ? 'Hạ Gối Đâm [3]' : 'Đâm Lướt [3]');
  }
}

document.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => {
  b.onclick = () => {
    opts.viewMode = b.dataset.view as ArenaViewMode;
    if (opts.viewMode === 'studio') {
      world.autoShowcase = false; world.action = 'idle'; world.vx = 0; world.facing = 1;
    } else {
      world.autoShowcase = true;
    }
    syncToolbar();
  };
});

document.querySelectorAll<HTMLButtonElement>('[data-class]').forEach((b) => {
  b.onclick = () => {
    const cls = b.dataset.class as WeaponClass;
    heroCfg.weapon = CLASS_META[cls].defaultWeapon;
    world.comboStep = 0;
    updatePortraitAndSummary();
    renderCustomPanel();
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
    const wDef = getWeapon(heroCfg.weapon);
    world.autoShowcase = false;
    if (a === 'idle') {
      world.action = 'idle'; world.vx = 0;
    } else if (a === 'run') {
      world.action = 'run'; world.vx = 250 * world.facing;
    } else if (a === 'combo') {
      if (heroCfg.weapon === 'none') { heroCfg.weapon = 'iron'; updatePortraitAndSummary(); renderCustomPanel(); }
      const next: ActionState = world.comboStep === 1 ? 'attack2' : (world.comboStep === 2 ? 'attack3' : 'attack1');
      triggerAction(world, next, getWeapon(heroCfg.weapon).glow, activeClass());
    } else if (a === 'finisher') {
      if (heroCfg.weapon === 'none') { heroCfg.weapon = 'iron'; updatePortraitAndSummary(); renderCustomPanel(); }
      triggerAction(world, 'attack3', getWeapon(heroCfg.weapon).glow, activeClass());
    } else if (a === 'roll') triggerAction(world, 'roll', wDef.glow, activeClass());
    else if (a === 'parry') triggerAction(world, 'parry', wDef.glow, activeClass());
    else if (a === 'skill') triggerAction(world, 'skill', wDef.glow, activeClass());
    syncToolbar();
  };
});

document.getElementById('btn-skel')!.onclick = () => { opts.showSkeleton = !opts.showSkeleton; syncToolbar(); };
document.getElementById('btn-slow')!.onclick = () => { opts.slowMo = !opts.slowMo; syncToolbar(); };
document.getElementById('btn-auto')!.onclick = () => { world.autoShowcase = !world.autoShowcase; syncToolbar(); };
document.getElementById('btn-day')!.onclick = () => { opts.isDay = !opts.isDay; syncToolbar(); };
document.getElementById('btn-loot-roll')!.onclick = () => {
  const pick = <T extends { id: string }>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)].id;
  heroCfg = {
    ...heroCfg,
    hat: pick(HAT_ITEMS) as HeroConfig['hat'],
    hideHat: false,
    top: pick(TOP_ITEMS) as HeroConfig['top'],
    bottom: pick(BOTTOM_ITEMS) as HeroConfig['bottom'],
    cape: pick(CAPE_ITEMS),
    weapon: pick(WEAPON_ITEMS.filter((w) => w.id !== 'none')) as HeroConfig['weapon'],
  };
  spawnSparks(world, world.x, world.y - 60, 18, '#fde047', 220, -100);
  updatePortraitAndSummary();
  renderCustomPanel();
};

window.addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  const manualKeys = ['KeyA', 'KeyD', 'KeyW', 'Space', 'KeyJ', 'KeyK', 'ShiftLeft', 'KeyQ', 'KeyE', 'ArrowLeft', 'ArrowRight', 'ArrowUp'];
  if (manualKeys.includes(e.code)) {
    if (opts.viewMode === 'studio' && (e.code === 'KeyA' || e.code === 'KeyD' || e.code === 'Space')) {
      opts.viewMode = 'play';
    }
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

stageCanvas.addEventListener('pointerdown', (e) => {
  if (opts.viewMode !== 'play') return;
  const rect = stageCanvas.getBoundingClientRect();
  const nx = ((e.clientX - rect.left) / rect.width) * world.w;
  world.facing = nx >= world.x ? 1 : -1;
  world.autoShowcase = false;
  queuedInput.attackPressed = true;
  syncToolbar();
});

// Inspection hook for Playwright 3x3 Contact Sheet audit
(window as unknown as Record<string, unknown>).__tienLoApp = {
  world,
  opts,
  puppet,
  getConfig: () => heroCfg,
  setConfig: (patch: Partial<HeroConfig>) => {
    heroCfg = { ...heroCfg, ...patch };
    updatePortraitAndSummary();
    renderCustomPanel();
  },
  setPreset: (key: string) => {
    if (PRESETS[key]) {
      heroCfg = { ...PRESETS[key] };
      updatePortraitAndSummary();
      renderCustomPanel();
    }
  },
  setTab: (t: 'face' | 'gear') => {
    activeTab = t;
    syncToolbar();
    renderCustomPanel();
  },
  syncToolbar,
  trigger: (act: ActionState, freezeAt?: number) => {
    world.autoShowcase = false;
    triggerAction(world, act, getWeapon(heroCfg.weapon).glow, activeClass());
    if (typeof freezeAt === 'number') {
      world.actionTime = freezeAt;
    }
  },
};

const statFps = document.getElementById('stat-fps')!;
const statAct = document.getElementById('stat-act')!;
let fpsSmooth = 60;
let lastTs = performance.now();
let tickCount = 0;

puppet.init().then(() => {
  world.autoShowcase = false;
  world.action = 'run';
  world.vx = 220;
  updatePortraitAndSummary();
  renderCustomPanel();

  function loop(now: number): void {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    fpsSmooth = fpsSmooth * 0.9 + (1 / rawDt) * 0.1;
    const simDt = opts.slowMo ? rawDt * 0.35 : rawDt;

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

    const wDef = getWeapon(heroCfg.weapon);
    if (opts.viewMode === 'studio' && !world.autoShowcase) {
      world.time += simDt;
      world.flashLight = Math.max(0, world.flashLight - simDt * 3.5);
      const isAtk = world.action === 'attack1' || world.action === 'attack2' || world.action === 'attack3' || world.action === 'skill';
      if (isAtk || world.action === 'roll' || world.action === 'parry') {
        world.actionTime += simDt;
        // Fire live studio arrows when testing Bow in Studio Zoom!
        if (isAtk && wDef.weaponClass === 'bow') {
          const fireFrac = world.action === 'skill' ? 0.44 : (world.action === 'attack3' ? 0.56 : 0.52);
          if (!world.arrowFiredInAction && world.actionTime >= world.actionDur * fireFrac) {
            world.arrowFiredInAction = true;
            const floorY = Math.round(stageCanvas.height * 0.88);
            const yOff = world.action === 'attack3' ? -156 : -262;
            spawnBowVolley(world, stageCanvas.width * 0.5 + world.facing * 95, floorY + yOff, wDef.glow, world.action, true);
          }
        }
        if (world.actionTime >= world.actionDur) {
          world.action = 'idle';
          world.actionTime = 0;
        }
      } else {
        world.actionTime += simDt;
      }
      stepArrows(world, simDt, false);
      for (let i = world.trails.length - 1; i >= 0; i--) {
        world.trails[i].age += simDt;
        if (world.trails[i].age >= world.trails[i].maxAge) world.trails.splice(i, 1);
      }
      for (let i = world.sparks.length - 1; i >= 0; i--) {
        const s = world.sparks[i];
        s.life += simDt; s.x += s.vx * simDt; s.y += s.vy * simDt; s.vy += 520 * simDt;
        if (s.life >= s.maxLife) world.sparks.splice(i, 1);
      }
    } else {
      stepCombatWorld(world, simDt, inp, wDef.glow, opts.viewMode === 'play' && world.autoShowcase, wDef.weaponClass);
    }

    arena.render(stageCtx, stageCanvas.width, stageCanvas.height, heroCfg, world, puppet, opts);

    tickCount++;
    if (tickCount % 8 === 0) {
      statFps.textContent = `${Math.round(fpsSmooth)} FPS`;
      statAct.textContent = `${wDef.weaponClass.toUpperCase()} · ${world.action.toUpperCase()}`;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
});
