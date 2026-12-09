/* Tiên Lộ — Phàm Nhân Tân Thủ (Blender 4.0 Side-Scrolling Combat Demo)
 * Pure Canvas2D Engine (0 ctx.shadowBlur, 0 ctx.filter, 0 backdrop-filter).
 * Drives Blender Cycles baked 72-frame HD256 + Pixel128 sprite sheets + exact projected sword UV metadata.
 */

interface ClipMeta {
  name: string;
  label: string;
  start: number; // 1-based Blender frame
  count: number;
  fps: number;
  loop: boolean;
  hit_frames: number[];
}

interface FrameMeta {
  frame: number;
  col: number;
  row: number;
  hilt: [number, number];
  tip: [number, number];
  head: [number, number];
}

interface SpriteMeta {
  character: string;
  cols: number;
  rows: number;
  total_frames: number;
  hd_cell: number;
  px_cell: number;
  anchor_x: number;
  foot_y: number;
  clipped_frames: number[];
  clips: ClipMeta[];
  frames: FrameMeta[];
}

type RenderStyle = 'hd' | 'px' | 'split';
type ClipName = 'idle' | 'run' | 'jump' | 'attack1' | 'attack2' | 'attack3' | 'dash';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'spark' | 'leaf';
  rot: number;
  vrot: number;
}

interface FloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface SlashVfx {
  x: number;
  y: number;
  facing: 1 | -1;
  kind: 'attack1' | 'attack2' | 'attack3';
  age: number;
  duration: number;
}

interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  frameIdx: number; // 0-based
  alpha: number;
}

interface Enemy {
  id: string;
  kind: 'dummy' | 'bandit' | 'wolf';
  name: string;
  x: number;
  y: number;
  vx: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  radius: number;
  height: number;
  hitFlash: number;
  stagger: number;
  sway: number;
  swayVel: number;
  aiState: 'patrol' | 'windup' | 'strike' | 'cooldown' | 'dead';
  aiTimer: number;
  respawnTimer: number;
  homeX: number;
  animT: number;
}

const CANVAS_W = 1280;
const CANVAS_H = 660;
const GROUND_Y = 532;
const WORLD_MIN_X = 70;
const WORLD_MAX_X = 1210;

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

const hpFillEl = document.getElementById('hp-fill') as HTMLElement;
const hpTxtEl = document.getElementById('hp-txt') as HTMLElement;
const qiFillEl = document.getElementById('qi-fill') as HTMLElement;
const qiTxtEl = document.getElementById('qi-txt') as HTMLElement;
const comboBoxEl = document.getElementById('combo-box') as HTMLElement;
const comboCountEl = document.getElementById('combo-count') as HTMLElement;
const comboNameEl = document.getElementById('combo-name') as HTMLElement;
const statPillEl = document.getElementById('stat-pill') as HTMLElement;

const speedSel = document.getElementById('speed-sel') as HTMLSelectElement;
const scaleSel = document.getElementById('scale-sel') as HTMLSelectElement;
const chkVfx = document.getElementById('chk-vfx') as HTMLInputElement;
const chkHitboxes = document.getElementById('chk-hitboxes') as HTMLInputElement;

let meta: SpriteMeta | null = null;
let clipMap: Record<string, ClipMeta> = {};
let imgHD: HTMLImageElement | null = null;
let imgPX: HTMLImageElement | null = null;
let assetsReady = false;

let renderStyle: RenderStyle = 'hd';
let simSpeed = 1.0;
let heroScaleMul = 1.40;
let showVfx = true;
let showHitboxes = false;
let inspectClip: ClipName | null = null;

// Hero State
const hero = {
  x: 320,
  y: GROUND_Y,
  vx: 0,
  vy: 0,
  facing: 1 as 1 | -1,
  onGround: true,
  hp: 100,
  maxHp: 100,
  qi: 100,
  maxQi: 100,
  clip: 'idle' as ClipName,
  clipTime: 0,
  frameIdx: 0, // 0-based index into meta.frames
  comboStep: 0 as 0 | 1 | 2 | 3,
  comboQueued: false,
  attackHitDone: false,
  dashTimer: 0,
  dashCooldown: 0,
  invulnTimer: 0,
  hitFlash: 0,
  comboCount: 0,
  comboDecay: 0,
  kills: 0,
  bladeTrail: [] as { hx: number; hy: number; tx: number; ty: number; alpha: number }[],
};

const keys: Record<string, boolean> = {};
const particles: Particle[] = [];
const floatTexts: FloatText[] = [];
const slashVfxs: SlashVfx[] = [];
const afterimages: Afterimage[] = [];
const ambientLeaves: { x: number; y: number; vx: number; vy: number; ph: number; sz: number }[] = [];

let hitStop = 0;
let shakeTime = 0;
let shakeMag = 0;
let globalTime = 0;
let fpsAccum = 0;
let fpsFrames = 0;
let fpsDisplay = 60;

// Pre-seeded ambient bamboo leaves
for (let i = 0; i < 24; i++) {
  ambientLeaves.push({
    x: Math.random() * CANVAS_W,
    y: Math.random() * GROUND_Y,
    vx: -18 - Math.random() * 24,
    vy: 14 + Math.random() * 18,
    ph: Math.random() * Math.PI * 2,
    sz: 4 + Math.random() * 4,
  });
}

let enemies: Enemy[] = [];

function spawnEnemies(): void {
  enemies = [
    {
      id: 'dummy',
      kind: 'dummy',
      name: 'Bù Nhìn Rơm',
      x: 590,
      y: GROUND_Y,
      vx: 0,
      facing: -1,
      hp: 300,
      maxHp: 300,
      radius: 34,
      height: 122,
      hitFlash: 0,
      stagger: 0,
      sway: 0,
      swayVel: 0,
      aiState: 'patrol',
      aiTimer: 0,
      respawnTimer: 0,
      homeX: 590,
      animT: 0,
    },
    {
      id: 'bandit',
      kind: 'bandit',
      name: 'Sơn Tặc Luyện Khí',
      x: 870,
      y: GROUND_Y,
      vx: 0,
      facing: -1,
      hp: 130,
      maxHp: 130,
      radius: 36,
      height: 128,
      hitFlash: 0,
      stagger: 0,
      sway: 0,
      swayVel: 0,
      aiState: 'patrol',
      aiTimer: 0.6,
      respawnTimer: 0,
      homeX: 870,
      animT: 1.2,
    },
    {
      id: 'wolf',
      kind: 'wolf',
      name: 'Yêu Lang Rừng Trúc',
      x: 1090,
      y: GROUND_Y,
      vx: 0,
      facing: -1,
      hp: 105,
      maxHp: 105,
      radius: 42,
      height: 82,
      hitFlash: 0,
      stagger: 0,
      sway: 0,
      swayVel: 0,
      aiState: 'patrol',
      aiTimer: 1.1,
      respawnTimer: 0,
      homeX: 1090,
      animT: 2.4,
    },
  ];
}

function setClip(name: ClipName, reset = true): void {
  if (hero.clip !== name || reset) {
    hero.clip = name;
    hero.clipTime = 0;
    hero.attackHitDone = false;
    const cm = clipMap[name];
    if (cm) hero.frameIdx = cm.start - 1;
  }
}

function triggerAttack(): void {
  if (!assetsReady) return;
  if (inspectClip !== null) {
    inspectClip = null;
    syncClipButtons();
  }
  const isAttacking = hero.clip === 'attack1' || hero.clip === 'attack2' || hero.clip === 'attack3';
  if (isAttacking) {
    if (hero.comboStep < 3) hero.comboQueued = true;
    return;
  }
  if (hero.dashTimer > 0) return;

  hero.comboStep = 1;
  hero.comboQueued = false;
  hero.vx = hero.facing * 230;
  setClip('attack1', true);
  spawnSlash('attack1');
}

function triggerJump(): void {
  if (!assetsReady) return;
  if (inspectClip !== null) {
    inspectClip = null;
    syncClipButtons();
  }
  if (!hero.onGround) return;
  hero.onGround = false;
  hero.vy = -590;
  setClip('jump', true);
  spawnDust(hero.x, GROUND_Y, 8);
}

function triggerDash(): void {
  if (!assetsReady) return;
  if (inspectClip !== null) {
    inspectClip = null;
    syncClipButtons();
  }
  if (hero.dashCooldown > 0 || hero.qi < 18) return;
  hero.qi = Math.max(0, hero.qi - 18);
  hero.dashTimer = 0.28;
  hero.dashCooldown = 0.42;
  hero.invulnTimer = 0.34;
  hero.comboStep = 0;
  hero.comboQueued = false;
  hero.vx = hero.facing * 720;
  setClip('dash', true);
  spawnDust(hero.x, GROUND_Y, 10);
}

function spawnSlash(kind: 'attack1' | 'attack2' | 'attack3'): void {
  if (!showVfx) return;
  const dur = kind === 'attack3' ? 0.34 : 0.25;
  slashVfxs.push({
    x: hero.x + hero.facing * (kind === 'attack3' ? 86 : 74),
    y: hero.y - (kind === 'attack2' ? 98 : 82),
    facing: hero.facing,
    kind,
    age: 0,
    duration: dur,
  });
}

function spawnDust(x: number, y: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const a = Math.PI + (Math.random() - 0.5) * Math.PI * 0.9;
    const sp = 35 + Math.random() * 115;
    particles.push({
      x: x + (Math.random() - 0.5) * 28,
      y: y - 4,
      vx: Math.cos(a) * sp,
      vy: -25 - Math.random() * 65,
      size: 4 + Math.random() * 5,
      color: i % 2 === 0 ? '#d8c9a8' : '#a89a82',
      life: 0,
      maxLife: 0.32 + Math.random() * 0.24,
      gravity: 160,
      shape: 'circle',
      rot: 0,
      vrot: 0,
    });
  }
}

function spawnHitSparks(x: number, y: number, count: number, palette: string[]): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 90 + Math.random() * 280;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 70,
      size: 3 + Math.random() * 5,
      color: palette[i % palette.length],
      life: 0,
      maxLife: 0.24 + Math.random() * 0.26,
      gravity: 480,
      shape: i % 3 === 0 ? 'circle' : 'spark',
      rot: a,
      vrot: (Math.random() - 0.5) * 14,
    });
  }
}

function addFloatText(x: number, y: number, text: string, color: string, size = 19): void {
  floatTexts.push({ x, y, vy: -78, text, color, size, life: 0, maxLife: 0.78 });
}

function getHeroDrawRect(centerX: number, footY: number): { x: number; y: number; size: number } {
  const size = Math.round(256 * heroScaleMul);
  const ax = meta ? meta.anchor_x : 0.45;
  const fy = meta ? meta.foot_y : 0.85;
  return {
    x: centerX - size * ax,
    y: footY - size * fy,
    size,
  };
}

function getHeroSwordScreenPts(centerX: number, footY: number, facing: 1 | -1, frameIdx: number): { hx: number; hy: number; tx: number; ty: number } | null {
  if (!meta) return null;
  const fm = meta.frames[frameIdx];
  if (!fm) return null;
  const size = Math.round(256 * heroScaleMul);
  const ax = meta.anchor_x;
  const fy = meta.foot_y;

  const mapPt = (u: number, v: number): [number, number] => {
    const dx = (u - ax) * size * facing;
    const dy = (v - fy) * size;
    return [centerX + dx, footY + dy];
  };
  const [hx, hy] = mapPt(fm.hilt[0], fm.hilt[1]);
  const [tx, ty] = mapPt(fm.tip[0], fm.tip[1]);
  return { hx, hy, tx, ty };
}

function resolveHeroAttackHit(kind: 'attack1' | 'attack2' | 'attack3'): void {
  const reach = kind === 'attack3' ? 168 : 142;
  const baseDmg = kind === 'attack3' ? 46 : kind === 'attack2' ? 28 : 22;
  const label = kind === 'attack3' ? 'PHÁ THIÊN TRẢM!' : kind === 'attack2' ? 'THƯỢNG LONG TRẢM' : 'HOÀNH TRẢM';
  const hitCx = hero.x + hero.facing * (reach * 0.56);

  let landed = false;
  for (const e of enemies) {
    if (e.aiState === 'dead') continue;
    const dx = e.x - hitCx;
    const dy = Math.abs((e.y - e.height * 0.5) - (hero.y - 80));
    if (Math.abs(dx) <= reach * 0.62 + e.radius && dy <= 115) {
      landed = true;
      const isCrit = kind === 'attack3' || Math.random() < 0.25;
      const dmg = isCrit ? Math.round(baseDmg * 1.35) : baseDmg;
      e.hp = Math.max(0, e.hp - dmg);
      e.hitFlash = 0.16;
      e.stagger = kind === 'attack3' ? 0.45 : 0.24;

      if (e.kind === 'dummy') {
        e.swayVel = hero.facing * (kind === 'attack3' ? 14 : 9.5);
        if (e.hp <= 20) e.hp = e.maxHp; // infinite combo dummy!
      } else {
        e.vx = hero.facing * (kind === 'attack3' ? 320 : 190);
        if (e.aiState === 'windup') {
          e.aiState = 'cooldown';
          e.aiTimer = 0.7;
          addFloatText(e.x, e.y - e.height - 26, 'PHÁ CHIÊU!', '#73f7cf', 15);
        }
      }

      const pal = kind === 'attack3'
        ? ['#fff5cf', '#ffd369', '#5ee3b4', '#ff7b4a']
        : ['#e8fff8', '#68f0c8', '#ffe38f'];
      spawnHitSparks(e.x - hero.facing * 12, e.y - e.height * 0.55, kind === 'attack3' ? 22 : 12, pal);
      addFloatText(
        e.x + (Math.random() - 0.5) * 24,
        e.y - e.height - 10,
        isCrit ? `${dmg} BẠO!` : `${dmg}`,
        isCrit ? '#ffd45e' : '#f4f8ff',
        isCrit ? 24 : 18,
      );

      hero.comboCount += 1;
      hero.comboDecay = 2.6;
      hero.qi = Math.min(hero.maxQi, hero.qi + 7);
      comboCountEl.textContent = `${hero.comboCount} HIT`;
      comboNameEl.textContent = label;
      comboBoxEl.classList.remove('hidden');

      if (e.hp <= 0 && e.kind !== 'dummy') {
        e.aiState = 'dead';
        e.respawnTimer = 3.2;
        hero.kills += 1;
        spawnHitSparks(e.x, e.y - 54, 28, ['#5ee3b4', '#ffd97d', '#ff6452', '#ffffff']);
        addFloatText(e.x, e.y - 96, '+LINH KHÍ', '#68f2c8', 17);
        hero.hp = Math.min(hero.maxHp, hero.hp + 15);
      }
    }
  }

  if (landed) {
    hitStop = kind === 'attack3' ? 0.075 : 0.042;
    shakeTime = kind === 'attack3' ? 0.24 : 0.12;
    shakeMag = kind === 'attack3' ? 11 : 5;
  } else if (kind === 'attack3') {
    shakeTime = 0.14;
    shakeMag = 5;
    spawnDust(hero.x + hero.facing * 74, GROUND_Y, 12);
  }
}

function updateHero(dt: number): void {
  if (!meta) return;

  // Inspection mode: cleanly loop the chosen Blender animation without fighting physics!
  if (inspectClip !== null) {
    const cm = clipMap[inspectClip];
    if (cm) {
      hero.clip = inspectClip;
      hero.clipTime += dt;
      const localF = Math.floor(hero.clipTime * cm.fps) % cm.count;
      const prevIdx = hero.frameIdx;
      hero.frameIdx = (cm.start - 1) + localF;
      if (showVfx && (inspectClip === 'attack1' || inspectClip === 'attack2' || inspectClip === 'attack3')) {
        if (hero.frameIdx !== prevIdx && cm.hit_frames.length > 0 && hero.frameIdx + 1 === cm.hit_frames[0]) {
          spawnSlash(inspectClip);
        }
      }
      if (inspectClip === 'dash' && hero.frameIdx !== prevIdx && localF >= 1 && localF <= 5) {
        afterimages.push({ x: hero.x - hero.facing * (localF * 14), y: hero.y, facing: hero.facing, frameIdx: hero.frameIdx, alpha: 0.42 });
      }
    }
    updateBladeTrail(dt);
    return;
  }

  hero.qi = Math.min(hero.maxQi, hero.qi + dt * 16);
  if (hero.dashCooldown > 0) hero.dashCooldown = Math.max(0, hero.dashCooldown - dt);
  if (hero.invulnTimer > 0) hero.invulnTimer = Math.max(0, hero.invulnTimer - dt);
  if (hero.hitFlash > 0) hero.hitFlash = Math.max(0, hero.hitFlash - dt);
  if (hero.comboDecay > 0) {
    hero.comboDecay -= dt;
    if (hero.comboDecay <= 0) {
      hero.comboCount = 0;
      comboBoxEl.classList.add('hidden');
    }
  }

  const moveL = !!(keys['KeyA'] || keys['ArrowLeft']);
  const moveR = !!(keys['KeyD'] || keys['ArrowRight']);
  const moveDir = (moveR ? 1 : 0) - (moveL ? 1 : 0);

  const isAttacking = hero.clip === 'attack1' || hero.clip === 'attack2' || hero.clip === 'attack3';

  if (hero.dashTimer > 0) {
    hero.dashTimer -= dt;
    hero.vx = hero.facing * 690;
    if (Math.random() < 0.72) {
      afterimages.push({ x: hero.x, y: hero.y, facing: hero.facing, frameIdx: hero.frameIdx, alpha: 0.48 });
    }
    if (hero.dashTimer <= 0) {
      hero.vx *= 0.35;
      setClip(hero.onGround ? (moveDir !== 0 ? 'run' : 'idle') : 'jump', true);
    }
  } else if (isAttacking) {
    hero.vx *= Math.pow(0.03, dt);
  } else {
    if (moveDir !== 0) {
      hero.facing = moveDir > 0 ? 1 : -1;
      hero.vx += (moveDir * 370 - hero.vx) * Math.min(1, dt * 16);
      if (hero.onGround && hero.clip !== 'run') setClip('run', true);
      if (hero.onGround && Math.random() < dt * 10) spawnDust(hero.x - hero.facing * 18, GROUND_Y, 1);
    } else {
      hero.vx *= Math.pow(0.001, dt);
      if (Math.abs(hero.vx) < 4) hero.vx = 0;
      if (hero.onGround && hero.clip !== 'idle') setClip('idle', true);
    }
  }

  // Gravity & horizontal integration
  if (!hero.onGround) {
    hero.vy += 1460 * dt;
    hero.y += hero.vy * dt;
    if (hero.y >= GROUND_Y) {
      hero.y = GROUND_Y;
      hero.vy = 0;
      hero.onGround = true;
      spawnDust(hero.x, GROUND_Y, 7);
      if (!isAttacking && hero.dashTimer <= 0) {
        setClip(moveDir !== 0 ? 'run' : 'idle', true);
      }
    }
  }

  hero.x = Math.max(WORLD_MIN_X, Math.min(WORLD_MAX_X, hero.x + hero.vx * dt));

  // Advance Blender animation clip frame
  const cm = clipMap[hero.clip];
  if (cm) {
    hero.clipTime += dt;
    const rawF = Math.floor(hero.clipTime * cm.fps);
    if (cm.loop) {
      hero.frameIdx = (cm.start - 1) + (rawF % cm.count);
    } else {
      const clamped = Math.min(cm.count - 1, rawF);
      hero.frameIdx = (cm.start - 1) + clamped;
      const curBlenderF = hero.frameIdx + 1;

      if (isAttacking && !hero.attackHitDone && cm.hit_frames.includes(curBlenderF)) {
        hero.attackHitDone = true;
        resolveHeroAttackHit(hero.clip as 'attack1' | 'attack2' | 'attack3');
      }

      if (rawF >= cm.count) {
        if (isAttacking && hero.comboQueued && hero.comboStep < 3) {
          hero.comboStep = (hero.comboStep + 1) as 2 | 3;
          hero.comboQueued = false;
          const nextAtk = hero.comboStep === 2 ? 'attack2' : 'attack3';
          hero.vx = hero.facing * (nextAtk === 'attack3' ? 320 : 250);
          setClip(nextAtk, true);
          spawnSlash(nextAtk);
        } else if (isAttacking) {
          hero.comboStep = 0;
          hero.comboQueued = false;
          setClip(hero.onGround ? (moveDir !== 0 ? 'run' : 'idle') : 'jump', true);
        }
      }
    }
  }

  updateBladeTrail(dt);
}

function updateBladeTrail(dt: number): void {
  const isSwordHot = hero.clip === 'attack1' || hero.clip === 'attack2' || hero.clip === 'attack3' || hero.clip === 'dash';
  if (showVfx && isSwordHot) {
    const pts = getHeroSwordScreenPts(hero.x, hero.y, hero.facing, hero.frameIdx);
    if (pts) {
      hero.bladeTrail.push({ ...pts, alpha: 0.85 });
      if (hero.bladeTrail.length > 9) hero.bladeTrail.shift();
    }
  }
  for (let i = hero.bladeTrail.length - 1; i >= 0; i--) {
    hero.bladeTrail[i].alpha -= dt * 4.8;
    if (hero.bladeTrail[i].alpha <= 0) hero.bladeTrail.splice(i, 1);
  }
}

function updateEnemies(dt: number): void {
  for (const e of enemies) {
    e.animT += dt;
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

    if (e.aiState === 'dead') {
      e.respawnTimer -= dt;
      if (e.respawnTimer <= 0) {
        e.hp = e.maxHp;
        e.x = e.homeX;
        e.vx = 0;
        e.aiState = 'patrol';
        e.aiTimer = 0.8;
        spawnHitSparks(e.x, e.y - 50, 14, ['#5ee3b4', '#e8fff6']);
      }
      continue;
    }

    if (e.kind === 'dummy') {
      // Spring-damper sway physics for straw training dummy!
      e.swayVel += (-e.sway * 75 - e.swayVel * 6.5) * dt;
      e.sway += e.swayVel * dt;
      continue;
    }

    // Knockback friction
    e.x = Math.max(120, Math.min(WORLD_MAX_X - 30, e.x + e.vx * dt));
    e.vx *= Math.pow(0.015, dt);

    if (e.stagger > 0) {
      e.stagger -= dt;
      continue;
    }

    // Don't bully hero while user is inspecting poses!
    if (inspectClip !== null) {
      e.aiState = 'patrol';
      continue;
    }

    const dx = hero.x - e.x;
    const dist = Math.abs(dx);
    e.facing = dx >= 0 ? 1 : -1;

    if (e.aiState === 'patrol') {
      const aggroRange = e.kind === 'wolf' ? 380 : 320;
      const strikeRange = e.kind === 'wolf' ? 112 : 98;
      if (dist < strikeRange) {
        e.aiState = 'windup';
        e.aiTimer = e.kind === 'wolf' ? 0.48 : 0.56;
      } else if (dist < aggroRange) {
        const spd = e.kind === 'wolf' ? 158 : 118;
        e.vx = e.facing * spd;
      } else {
        const toHome = e.homeX - e.x;
        if (Math.abs(toHome) > 20) e.vx = Math.sign(toHome) * 70;
      }
    } else if (e.aiState === 'windup') {
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiState = 'strike';
        e.aiTimer = 0.22;
        e.vx = e.facing * (e.kind === 'wolf' ? 360 : 220);
        if (Math.abs(hero.x - e.x) < 118 && Math.abs(hero.y - e.y) < 80 && hero.invulnTimer <= 0) {
          const dmg = e.kind === 'wolf' ? 10 : 12;
          hero.hp = Math.max(10, hero.hp - dmg);
          hero.hitFlash = 0.18;
          hero.invulnTimer = 0.55;
          hero.vx = e.facing * 180;
          shakeTime = 0.14;
          shakeMag = 6;
          spawnHitSparks(hero.x, hero.y - 78, 10, ['#ff7a6b', '#ffd485']);
          addFloatText(hero.x, hero.y - 140, `-${dmg}`, '#ff7070', 19);
        }
      }
    } else if (e.aiState === 'strike') {
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiState = 'cooldown';
        e.aiTimer = e.kind === 'wolf' ? 0.95 : 1.15;
      }
    } else if (e.aiState === 'cooldown') {
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) e.aiState = 'patrol';
    }
  }
}

function updateFx(dt: number): void {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vrot * dt;
    if (p.life >= p.maxLife) particles.splice(i, 1);
  }
  for (let i = floatTexts.length - 1; i >= 0; i--) {
    const f = floatTexts[i];
    f.life += dt;
    f.y += f.vy * dt;
    f.vy *= Math.pow(0.25, dt);
    if (f.life >= f.maxLife) floatTexts.splice(i, 1);
  }
  for (let i = slashVfxs.length - 1; i >= 0; i--) {
    const s = slashVfxs[i];
    s.age += dt;
    if (s.age >= s.duration) slashVfxs.splice(i, 1);
  }
  for (let i = afterimages.length - 1; i >= 0; i--) {
    afterimages[i].alpha -= dt * 2.2;
    if (afterimages[i].alpha <= 0) afterimages.splice(i, 1);
  }
  for (const lf of ambientLeaves) {
    lf.ph += dt * 2.4;
    lf.x += (lf.vx + Math.sin(lf.ph) * 14) * dt;
    lf.y += lf.vy * dt;
    if (lf.x < -20 || lf.y > GROUND_Y + 12) {
      lf.x = CANVAS_W + Math.random() * 80;
      lf.y = Math.random() * 240;
    }
  }
}

/* ==================== XIANXIA BAMBOO VILLAGE SIDE-SCROLLING STAGE ==================== */
function drawBackdrop(): void {
  // 1. Dawn Mist Sky Gradient
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0.0, '#182436');
  sky.addColorStop(0.45, '#2b4459');
  sky.addColorStop(0.82, '#5a787b');
  sky.addColorStop(1.0, '#a6b39b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, GROUND_Y);

  // Warm Morning Sun Disc & Soft Concentric Rings (NO shadowBlur!)
  const sunX = 960;
  const sunY = 148;
  for (let r = 145; r >= 48; r -= 24) {
    ctx.fillStyle = `rgba(255, 224, 165, ${r === 48 ? 0.34 : 0.045})`;
    ctx.beginPath();
    ctx.arc(sunX, sunY, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff0cb';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();

  // 2. Distant Karst Xianxia Mountain Silhouette
  const camOff = (hero.x - 640) * 0.06;
  ctx.fillStyle = '#2d4554';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  const peaks = [
    [-40, 340], [110, 210], [230, 320], [380, 175], [520, 310],
    [690, 235], [840, 330], [1030, 195], [1190, 285], [1340, 240],
  ];
  for (const [px, py] of peaks) ctx.lineTo(px - camOff, py);
  ctx.lineTo(CANVAS_W, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Midground Misty Bamboo Ridge & Distant Pagoda Silhouette
  const midOff = (hero.x - 640) * 0.14;
  ctx.fillStyle = '#243a40';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  for (let x = -40; x <= CANVAS_W + 80; x += 64) {
    const h = 380 + Math.sin(x * 0.011) * 32 + Math.cos(x * 0.025) * 16;
    ctx.lineTo(x - midOff, h);
  }
  ctx.lineTo(CANVAS_W, GROUND_Y);
  ctx.closePath();
  ctx.fill();

  // Distant Wooden Watch-Pagoda
  const pgX = 760 - midOff;
  const pgY = 368;
  ctx.fillStyle = '#1b2c33';
  ctx.fillRect(pgX - 24, pgY - 58, 48, 72);
  ctx.beginPath();
  ctx.moveTo(pgX - 54, pgY - 54);
  ctx.lineTo(pgX, pgY - 82);
  ctx.lineTo(pgX + 54, pgY - 54);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(pgX - 42, pgY - 82);
  ctx.lineTo(pgX, pgY - 106);
  ctx.lineTo(pgX + 42, pgY - 82);
  ctx.closePath();
  ctx.fill();

  // Soft Horizontal Valley Mist Band
  const mist = ctx.createLinearGradient(0, 390, 0, GROUND_Y);
  mist.addColorStop(0, 'rgba(182, 206, 192, 0.0)');
  mist.addColorStop(1, 'rgba(186, 208, 194, 0.28)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, 390, CANVAS_W, GROUND_Y - 390);

  // 3. Foreground Swaying Bamboo Stalks
  const fgOff = (hero.x - 640) * 0.22;
  const stalks = [65, 115, 220, 445, 725, 1020, 1170, 1240];
  for (let i = 0; i < stalks.length; i++) {
    const bx = stalks[i] - fgOff;
    const sway = Math.sin(globalTime * 1.4 + i * 1.3) * 7;
    ctx.strokeStyle = i % 2 === 0 ? '#2b473e' : '#35564a';
    ctx.lineWidth = i % 2 === 0 ? 7 : 5;
    ctx.beginPath();
    ctx.moveTo(bx, GROUND_Y);
    ctx.quadraticCurveTo(bx + sway * 0.5, 290, bx + sway, 40);
    ctx.stroke();

    // Bamboo nodes & crisp leaf clusters
    ctx.fillStyle = '#3b6453';
    for (let ny = 470; ny >= 130; ny -= 85) {
      const t = (GROUND_Y - ny) / (GROUND_Y - 40);
      const nx = bx + sway * t * t;
      ctx.fillRect(nx - 5, ny, 10, 2);
      if ((ny + i) % 2 === 0) {
        ctx.beginPath();
        ctx.ellipse(nx + 16, ny - 6, 15, 4, -0.3, 0, Math.PI * 2);
        ctx.ellipse(nx - 14, ny + 4, 13, 3.5, 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Wooden Village Fence & 2 Glowing Lantern Posts
  ctx.fillStyle = '#3e2d20';
  ctx.fillRect(0, GROUND_Y - 46, CANVAS_W, 5);
  ctx.fillRect(0, GROUND_Y - 24, CANVAS_W, 5);
  for (let fx = 30; fx < CANVAS_W; fx += 96) {
    ctx.fillStyle = '#4a3525';
    ctx.fillRect(fx, GROUND_Y - 62, 10, 62);
    ctx.fillStyle = '#261b12';
    ctx.fillRect(fx, GROUND_Y - 62, 10, 3);
  }

  for (const lx of [190, 1065]) {
    ctx.fillStyle = '#3a2719';
    ctx.fillRect(lx, GROUND_Y - 196, 10, 196);
    ctx.fillRect(lx, GROUND_Y - 196, 46, 8);
    const lSway = Math.sin(globalTime * 2.1 + lx) * 3;
    const cx = lx + 40 + lSway;
    const cy = GROUND_Y - 166;
    // Warm multi-ring lantern glow (0 shadowBlur!)
    const pulse = 0.92 + Math.sin(globalTime * 5 + lx) * 0.08;
    ctx.fillStyle = `rgba(255, 196, 98, ${0.14 * pulse})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 214, 128, ${0.26 * pulse})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    ctx.fill();
    // Wooden lantern box
    ctx.fillStyle = '#2d1c12';
    ctx.fillRect(cx - 11, cy - 15, 22, 30);
    ctx.fillStyle = '#ffdf8c';
    ctx.fillRect(cx - 8, cy - 11, 16, 22);
    ctx.fillStyle = '#d64532';
    ctx.fillRect(cx - 1, cy + 15, 2, 11);
  }

  // 4. Side-Scrolling Stone-Flag & Earth Walkway Floor
  const floorGrad = ctx.createLinearGradient(0, GROUND_Y, 0, CANVAS_H);
  floorGrad.addColorStop(0.0, '#625645');
  floorGrad.addColorStop(0.18, '#4a3d31');
  floorGrad.addColorStop(0.45, '#332820');
  floorGrad.addColorStop(1.0, '#1c1714');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, GROUND_Y, CANVAS_W, CANVAS_H - GROUND_Y);

  // Mossy grass lip along top edge
  ctx.fillStyle = '#4e6f45';
  ctx.fillRect(0, GROUND_Y - 4, CANVAS_W, 8);
  ctx.fillStyle = '#6c9157';
  ctx.fillRect(0, GROUND_Y - 4, CANVAS_W, 3);

  // Crisp beveled flagstones along ground lane
  for (let sx = 12; sx < CANVAS_W; sx += 92) {
    ctx.fillStyle = '#756b5d';
    ctx.fillRect(sx, GROUND_Y + 4, 78, 16);
    ctx.fillStyle = '#928776';
    ctx.fillRect(sx + 2, GROUND_Y + 5, 74, 4);
    ctx.fillStyle = '#3d342c';
    ctx.fillRect(sx, GROUND_Y + 20, 78, 3);
  }
}

/* ==================== INTERACTIVE WUXIA ENEMIES ==================== */
function drawEnemy(e: Enemy): void {
  if (e.aiState === 'dead') return;
  ctx.save();
  ctx.translate(e.x, e.y);

  // Ground contact shadow
  ctx.fillStyle = 'rgba(10, 12, 16, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 2, e.radius * 0.95, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const flash = e.hitFlash > 0;

  if (e.kind === 'dummy') {
    ctx.rotate(e.sway * 0.06);
    // Wooden stake + base
    ctx.fillStyle = '#5c3c22';
    ctx.strokeStyle = '#20150d';
    ctx.lineWidth = 2.5;
    ctx.fillRect(-7, -110, 14, 112);
    ctx.strokeRect(-7, -110, 14, 112);
    // Crossbar arms
    ctx.fillRect(-38, -84, 76, 11);
    ctx.strokeRect(-38, -84, 76, 11);
    // Straw torso bundle
    ctx.fillStyle = flash ? '#fff6dc' : '#cfa85c';
    ctx.beginPath();
    ctx.roundRect(-22, -96, 44, 58, 10);
    ctx.fill();
    ctx.stroke();
    // Rope binds
    ctx.strokeStyle = '#6e4e28';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22, -74); ctx.lineTo(22, -74);
    ctx.moveTo(-22, -56); ctx.lineTo(22, -56);
    ctx.stroke();
    // Straw head + conical bamboo hat
    ctx.fillStyle = flash ? '#ffffff' : '#dfc07c';
    ctx.strokeStyle = '#20150d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -108, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = flash ? '#fff4d4' : '#b88f46';
    ctx.beginPath();
    ctx.moveTo(-34, -116); ctx.lineTo(0, -134); ctx.lineTo(34, -116);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (e.kind === 'bandit') {
    const bob = Math.sin(e.animT * 6) * (Math.abs(e.vx) > 20 ? 4 : 1.8);
    ctx.scale(e.facing, 1);
    ctx.translate(0, bob);
    // Windup telegraph crimson aura ring
    if (e.aiState === 'windup') {
      ctx.strokeStyle = 'rgba(255, 76, 66, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -68, 44 + Math.sin(e.animT * 30) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#1b1414';
    ctx.lineWidth = 2.5;
    // Legs
    const legSwing = Math.sin(e.animT * 10) * (Math.abs(e.vx) > 20 ? 12 : 0);
    ctx.fillStyle = '#2b2830';
    ctx.fillRect(-14 + legSwing * 0.4, -44, 12, 44);
    ctx.strokeRect(-14 + legSwing * 0.4, -44, 12, 44);
    ctx.fillRect(4 - legSwing * 0.4, -44, 12, 44);
    ctx.strokeRect(4 - legSwing * 0.4, -44, 12, 44);
    // Dark crimson-charcoal bandit tunic
    ctx.fillStyle = flash ? '#fff2ee' : '#582428';
    ctx.beginPath();
    ctx.roundRect(-22, -94, 44, 54, 8);
    ctx.fill();
    ctx.stroke();
    // Sash belt
    ctx.fillStyle = '#c4964b';
    ctx.fillRect(-22, -56, 44, 8);
    // Head + red headband
    ctx.fillStyle = flash ? '#ffffff' : '#d6a484';
    ctx.beginPath();
    ctx.arc(0, -110, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b82525';
    ctx.fillRect(-17, -120, 34, 7);
    ctx.fillStyle = '#1b1414';
    ctx.fillRect(5, -112, 4, 4);
    // Curved saber blade
    ctx.save();
    ctx.translate(12, -74);
    ctx.rotate(e.aiState === 'windup' ? -1.4 : e.aiState === 'strike' ? 0.85 : -0.3);
    ctx.fillStyle = '#cfd8e4';
    ctx.beginPath();
    ctx.moveTo(0, -4); ctx.lineTo(54, -9); ctx.lineTo(62, 0); ctx.lineTo(48, 5); ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    // Bamboo Demon Wolf
    const bounce = Math.abs(Math.sin(e.animT * 8)) * (Math.abs(e.vx) > 20 ? -8 : -2);
    ctx.scale(e.facing, 1);
    ctx.translate(0, bounce);
    if (e.aiState === 'windup') {
      ctx.strokeStyle = 'rgba(255, 110, 64, 0.88)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, -34, 48, 28, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = '#12181c';
    ctx.lineWidth = 2.5;
    // Tail
    ctx.fillStyle = flash ? '#ffffff' : '#2a3d42';
    ctx.beginPath();
    ctx.ellipse(-34, -44, 18, 8, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Legs
    ctx.fillStyle = '#202e33';
    for (const lx of [-20, -8, 12, 22]) {
      ctx.fillRect(lx, -28, 8, 28);
      ctx.strokeRect(lx, -28, 8, 28);
    }
    // Muscular dark-teal beast body
    ctx.fillStyle = flash ? '#fff6ec' : '#30474d';
    ctx.beginPath();
    ctx.ellipse(0, -40, 32, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Wolf head & ears
    ctx.beginPath();
    ctx.ellipse(26, -54, 17, 13, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(18, -64); ctx.lineTo(24, -78); ctx.lineTo(30, -64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Glowing amber demon eye
    ctx.fillStyle = '#ffbe3d';
    ctx.fillRect(30, -58, 6, 4);
  }
  ctx.restore();

  // Enemy HP Bar & Nameplate
  const barW = 72;
  const barY = e.y - e.height - 26;
  ctx.fillStyle = 'rgba(12, 16, 22, 0.84)';
  ctx.fillRect(e.x - barW / 2 - 2, barY - 2, barW + 4, 10);
  const ratio = Math.max(0, e.hp / e.maxHp);
  ctx.fillStyle = e.kind === 'dummy' ? '#d4ad55' : '#de4b4b';
  ctx.fillRect(e.x - barW / 2, barY, barW * ratio, 6);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#edf3ff';
  ctx.fillText(e.name, e.x, barY - 6);
}

/* ==================== HERO & SWORD-QI VFX RENDERER ==================== */
function drawSpriteFrame(
  sheet: HTMLImageElement,
  cellSize: number,
  frameIdx: number,
  centerX: number,
  footY: number,
  facing: 1 | -1,
  pixelCrisp: boolean,
  alpha = 1.0,
): void {
  if (!meta) return;
  const fm = meta.frames[frameIdx];
  if (!fm) return;
  const rect = getHeroDrawRect(centerX, footY);
  const sx = fm.col * cellSize;
  const sy = fm.row * cellSize;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = !pixelCrisp;
  ctx.translate(centerX, footY);
  ctx.scale(facing, 1);
  ctx.drawImage(
    sheet,
    sx, sy, cellSize, cellSize,
    -(rect.size * meta.anchor_x), -(rect.size * meta.foot_y),
    rect.size, rect.size,
  );
  ctx.restore();
}

function drawSwordVfxAndTrails(): void {
  if (!showVfx) return;

  // 1. Live Blender-Baked Sword Blade Ribbon Trail!
  if (hero.bladeTrail.length >= 2) {
    ctx.save();
    for (let i = 1; i < hero.bladeTrail.length; i++) {
      const a = hero.bladeTrail[i - 1];
      const b = hero.bladeTrail[i];
      const al = Math.max(0, b.alpha * 0.58);
      ctx.fillStyle = hero.clip === 'attack3'
        ? `rgba(255, 214, 106, ${al})`
        : `rgba(116, 245, 206, ${al})`;
      ctx.beginPath();
      ctx.moveTo(a.hx, a.hy);
      ctx.lineTo(a.tx, a.ty);
      ctx.lineTo(b.tx, b.ty);
      ctx.lineTo(b.hx, b.hy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Stylized Crescent Sword-Qi Slash Arcs (Pure Canvas2D, 0 shadowBlur!)
  for (const s of slashVfxs) {
    const t = s.age / s.duration;
    const al = Math.max(0, 1.0 - t * t);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(s.facing, 1);

    const isFinisher = s.kind === 'attack3';
    const isUp = s.kind === 'attack2';
    const rOuter = (isFinisher ? 118 : 92) * (0.78 + t * 0.42);
    const rInner = rOuter * 0.54;
    const angStart = isFinisher ? -2.05 : isUp ? 1.15 : -1.10;
    const angEnd = isFinisher ? 0.72 : isUp ? -1.45 : 0.88;
    const ccw = isUp;

    // Outer jade/gold sword-qi wave
    ctx.fillStyle = isFinisher
      ? `rgba(255, 198, 72, ${al * 0.52})`
      : `rgba(82, 236, 194, ${al * 0.46})`;
    ctx.beginPath();
    ctx.arc(0, 0, rOuter, angStart, angEnd, ccw);
    ctx.arc(-14, 0, rInner, angEnd, angStart, !ccw);
    ctx.closePath();
    ctx.fill();

    // Inner white-hot blade core flash
    ctx.fillStyle = `rgba(255, 252, 235, ${al * 0.88})`;
    ctx.beginPath();
    ctx.arc(0, 0, rOuter * 0.94, angStart, angEnd, ccw);
    ctx.arc(-6, 0, rOuter * 0.76, angEnd, angStart, !ccw);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

function drawWorld(usePixelArt: boolean, labelOverlay?: string): void {
  drawBackdrop();

  // Ambient drifting bamboo leaves
  ctx.fillStyle = 'rgba(134, 186, 140, 0.65)';
  for (const lf of ambientLeaves) {
    ctx.save();
    ctx.translate(lf.x, lf.y);
    ctx.rotate(lf.ph);
    ctx.beginPath();
    ctx.ellipse(0, 0, lf.sz * 1.6, lf.sz * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Enemies
  for (const e of enemies) drawEnemy(e);

  // Hero Contact Shadow
  const hLift = Math.max(0, GROUND_Y - hero.y);
  const shScale = Math.max(0.45, 1.0 - hLift / 340);
  ctx.fillStyle = `rgba(8, 12, 16, ${0.46 * shScale})`;
  ctx.beginPath();
  ctx.ellipse(hero.x, GROUND_Y + 3, 46 * shScale * heroScaleMul * 0.8, 10 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const sheet = usePixelArt ? imgPX : imgHD;
  const cell = usePixelArt ? (meta?.px_cell ?? 128) : (meta?.hd_cell ?? 256);

  if (sheet && assetsReady) {
    // Phantom Dash Afterimages
    for (const af of afterimages) {
      drawSpriteFrame(sheet, cell, af.frameIdx, af.x, af.y, af.facing, usePixelArt, af.alpha * 0.55);
    }

    // Main Blender Hero Sprite!
    drawSpriteFrame(sheet, cell, hero.frameIdx, hero.x, hero.y, hero.facing, usePixelArt, 1.0);
  }

  // Sword-Qi VFX & Blade Trail
  drawSwordVfxAndTrails();

  // Particles
  for (const p of particles) {
    const al = Math.max(0, 1.0 - p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = al;
    ctx.fillStyle = p.color;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    if (p.shape === 'spark') {
      ctx.fillRect(-p.size * 1.4, -p.size * 0.35, p.size * 2.8, p.size * 0.7);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Floating Damage Numbers
  ctx.textAlign = 'center';
  for (const f of floatTexts) {
    const al = Math.max(0, 1.0 - Math.pow(f.life / f.maxLife, 1.8));
    ctx.save();
    ctx.globalAlpha = al;
    ctx.font = `900 ${f.size}px system-ui, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#18100d';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }

  // Optional Debug Hitbox & Sword UV Overlay
  if (showHitboxes) {
    const pts = getHeroSwordScreenPts(hero.x, hero.y, hero.facing, hero.frameIdx);
    if (pts) {
      ctx.strokeStyle = '#5ee3b4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pts.hx, pts.hy);
      ctx.lineTo(pts.tx, pts.ty);
      ctx.stroke();
      ctx.fillStyle = '#ffd97d';
      ctx.fillRect(pts.tx - 4, pts.ty - 4, 8, 8);
    }
    ctx.strokeStyle = '#ff6d6d';
    ctx.lineWidth = 1.5;
    for (const e of enemies) {
      if (e.aiState === 'dead') continue;
      ctx.strokeRect(e.x - e.radius, e.y - e.height, e.radius * 2, e.height);
    }
  }

  if (labelOverlay) {
    ctx.fillStyle = 'rgba(12, 16, 24, 0.88)';
    ctx.fillRect(14, CANVAS_H - 96, 260, 28);
    ctx.strokeStyle = '#e6c47a';
    ctx.lineWidth = 1;
    ctx.strokeRect(14, CANVAS_H - 96, 260, 28);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8e5b4';
    ctx.fillText(labelOverlay, 24, CANVAS_H - 78);
  }
}

function render(): void {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  let sx = 0;
  let sy = 0;
  if (shakeTime > 0) {
    sx = (Math.random() - 0.5) * shakeMag * 2;
    sy = (Math.random() - 0.5) * shakeMag * 2;
  }

  if (renderStyle === 'split') {
    // Side-by-Side Live Comparison (Left: 2.5D HD 256px | Right: Pixel Art 128px)!
    const half = CANVAS_W / 2;
    const savedX = hero.x;

    // Left Half: 2.5D HD
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, half, CANVAS_H);
    ctx.clip();
    ctx.translate(sx - (hero.x - half * 0.5), sy);
    drawWorld(false);
    ctx.restore();

    // Right Half: Pixel Art 128px
    ctx.save();
    ctx.beginPath();
    ctx.rect(half, 0, half, CANVAS_H);
    ctx.clip();
    ctx.translate(sx + half - (hero.x - half * 0.5), sy);
    drawWorld(true);
    ctx.restore();

    hero.x = savedX;

    // Crisp gold divider & badges
    ctx.fillStyle = '#e6c47a';
    ctx.fillRect(half - 1.5, 0, 3, CANVAS_H);

    for (const [bx, txt] of [[24, '🎨 2.5D HD ILLUSTRATED (256×256 Cycles)'], [half + 24, '👾 PIXEL ART 2D (128×128 Dead Cells)']] as const) {
      ctx.fillStyle = 'rgba(12, 16, 24, 0.90)';
      ctx.fillRect(bx, 114, 305, 28);
      ctx.strokeStyle = '#e6c47a';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, 114, 305, 28);
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#f8e5b4';
      ctx.fillText(txt, bx + 12, 132);
    }
  } else {
    ctx.save();
    ctx.translate(sx, sy);
    drawWorld(renderStyle === 'px');
    ctx.restore();
  }

  // Update DOM HUD bars
  hpFillEl.style.width = `${(hero.hp / hero.maxHp) * 100}%`;
  hpTxtEl.textContent = `${Math.round(hero.hp)}/${hero.maxHp}`;
  qiFillEl.style.width = `${(hero.qi / hero.maxQi) * 100}%`;
  qiTxtEl.textContent = `${Math.round(hero.qi)}/${hero.maxQi}`;

  const stLbl = renderStyle === 'hd' ? '2.5D HD 256px' : renderStyle === 'px' ? 'Pixel 128px' : 'So Sánh HD/PX';
  const fTxt = `F${hero.frameIdx + 1}/72`;
  statPillEl.textContent = `FPS: ${fpsDisplay} · ${stLbl} · ${hero.clip.toUpperCase()} (${fTxt}) · Hạ: ${hero.kills}`;
}

/* ==================== UI & INPUT BINDINGS ==================== */
function syncClipButtons(): void {
  document.querySelectorAll<HTMLButtonElement>('.clip-btn[data-clip]').forEach((b) => {
    b.classList.toggle('active', b.dataset.clip === inspectClip);
  });
}

function bindUI(): void {
  document.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      renderStyle = btn.dataset.style as RenderStyle;
      document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  document.querySelectorAll<HTMLButtonElement>('.clip-btn[data-clip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      inspectClip = btn.dataset.clip as ClipName;
      hero.clipTime = 0;
      hero.y = GROUND_Y;
      hero.onGround = true;
      hero.vx = 0;
      syncClipButtons();
    });
  });

  document.getElementById('btn-play-live')?.addEventListener('click', () => {
    inspectClip = null;
    setClip('idle', true);
    syncClipButtons();
  });

  speedSel.addEventListener('change', () => { simSpeed = parseFloat(speedSel.value); });
  scaleSel.addEventListener('change', () => { heroScaleMul = parseFloat(scaleSel.value); });
  chkVfx.addEventListener('change', () => { showVfx = chkVfx.checked; });
  chkHitboxes.addEventListener('change', () => { showHitboxes = chkHitboxes.checked; });

  window.addEventListener('keydown', (e) => {
    keys[e.code] = true;
    if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
      e.preventDefault();
      triggerJump();
    } else if (e.code === 'KeyJ' || e.code === 'KeyK') {
      triggerAttack();
    } else if (e.code === 'KeyL' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      triggerDash();
    } else if (e.code === 'KeyR') {
      spawnEnemies();
      hero.hp = hero.maxHp;
      hero.qi = hero.maxQi;
    } else if (e.code === 'KeyA' || e.code === 'KeyD' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      if (inspectClip !== null) {
        inspectClip = null;
        syncClipButtons();
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) triggerAttack();
  });

  // Touch / On-screen pad bindings
  const holdBtn = (id: string, code: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    const down = (ev: Event) => { ev.preventDefault(); keys[code] = true; if (inspectClip) { inspectClip = null; syncClipButtons(); } };
    const up = () => { keys[code] = false; };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', up);
  };
  holdBtn('btn-left', 'KeyA');
  holdBtn('btn-right', 'KeyD');
  document.getElementById('btn-jump')?.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerJump(); });
  document.getElementById('btn-atk')?.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerAttack(); });
  document.getElementById('btn-dash')?.addEventListener('pointerdown', (e) => { e.preventDefault(); triggerDash(); });
}

function loadImg(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = url;
  });
}

async function boot(): Promise<void> {
  bindUI();
  spawnEnemies();

  const res = await fetch('./sprites/blender-hero/tan_thu_meta.json');
  meta = await res.json() as SpriteMeta;
  for (const c of meta.clips) clipMap[c.name] = c;

  [imgHD, imgPX] = await Promise.all([
    loadImg('./sprites/blender-hero/tan_thu_hd256.png'),
    loadImg('./sprites/blender-hero/tan_thu_px128.png'),
  ]);
  assetsReady = true;
  setClip('idle', true);

  // Expose deterministic audit hook for automated Playwright visual inspection
  (window as unknown as Record<string, unknown>).__HERO_DEMO__ = {
    isReady: () => assetsReady,
    setStyle: (s: RenderStyle) => {
      renderStyle = s;
      document.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.style === s);
      });
    },
    setInspectPose: (clip: ClipName, localFrame: number, xPos = 360) => {
      inspectClip = clip;
      hero.x = xPos;
      hero.y = GROUND_Y;
      hero.facing = 1;
      const cm = clipMap[clip];
      if (cm) {
        const clamped = Math.max(0, Math.min(cm.count - 1, localFrame));
        hero.frameIdx = (cm.start - 1) + clamped;
        hero.clip = clip;
        hero.clipTime = clamped / cm.fps;
        if (clip === 'attack1' || clip === 'attack2' || clip === 'attack3') {
          slashVfxs.length = 0;
          spawnSlash(clip);
          slashVfxs[0].age = 0.06;
        }
        if (clip === 'dash') {
          afterimages.length = 0;
          for (let i = 1; i <= 4; i++) {
            afterimages.push({ x: hero.x - i * 28, y: hero.y, facing: 1, frameIdx: hero.frameIdx, alpha: 0.55 - i * 0.1 });
          }
        }
      }
      syncClipButtons();
      render();
    },
    triggerCombatHit: () => {
      inspectClip = null;
      hero.x = 515;
      hero.facing = 1;
      hero.comboStep = 3;
      setClip('attack3', true);
      hero.frameIdx = 58; // Blender f59 impact!
      spawnSlash('attack3');
      resolveHeroAttackHit('attack3');
      render();
    },
  };

  let last = performance.now();
  function loop(now: number): void {
    const rawDt = Math.min(0.05, (now - last) / 1000);
    last = now;

    fpsAccum += rawDt;
    fpsFrames += 1;
    if (fpsAccum >= 0.4) {
      fpsDisplay = Math.round(fpsFrames / fpsAccum);
      fpsAccum = 0;
      fpsFrames = 0;
    }

    globalTime += rawDt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - rawDt);

    if (hitStop > 0) {
      hitStop = Math.max(0, hitStop - rawDt);
    } else {
      const dt = rawDt * simSpeed;
      updateHero(dt);
      updateEnemies(dt);
      updateFx(dt);
    }

    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

boot().catch((err) => console.error('[HERO DEMO BOOT ERROR]', err));
