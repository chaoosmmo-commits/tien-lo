import { createFx, loadFx, type BeanFxAsset, type BeanFxHit, type BeanFxInstance } from './beanfx.js';

type StateName = 'idle' | 'run' | 'jump' | 'attack1' | 'attack2' | 'attack3' | 'dash';
type LayerMode = 'both' | 'color' | 'light';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface FloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big: boolean;
}

const STATE_LABELS: Record<StateName, string> = {
  idle: 'Đứng Im · Thở Hình Sin (Idle)',
  run: 'Chạy Ngang · IK 2 Xương (Run)',
  jump: 'Khinh Công Nhảy (Jump)',
  attack1: 'Trảm 1 · Thanh Vân Hoành Trảm',
  attack2: 'Trảm 2 · Tiềm Long Thăng Thiên',
  attack3: 'Trảm 3 · Phá Thiên Song Nguyệt',
  dash: 'Thuấn Bộ Hình Sin (Dash)',
};

const LOOP_STATES = new Set<StateName>(['idle', 'run']);

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
const statusPill = document.getElementById('status-pill') as HTMLElement;
const hudLeft = document.getElementById('hud-left') as HTMLElement;

let asset: BeanFxAsset | null = null;
let fx: BeanFxInstance | null = null;

// World coordinates (in native pixel space where hero height ≈ 64px)
const GROUND_Y = 0;
let heroX = 0;
let heroY = 0;
let heroVx = 0;
let heroVy = 0;
let facingRight = true;
let curState: StateName = 'idle';
let comboStep = 0;
let comboWindow = 0;
let queuedAttack = false;
let forcedPreviewState: StateName | null = null;

// Interactive training monolith (Thí Kiếm Thạch Trụ)
const PILLAR_X = 96;
let pillarRecoil = 0;
let pillarFlash = 0;
let pillarHitCount = 0;

// Camera & display settings
let zoom = 2.2;
let layerMode: LayerMode = 'both';
let speed = 1.0;
let paused = false;
let autoDemo = false;
let autoDemoIdx = 0;
let autoDemoTimer = 0;
let camX = 32;
let camShakeX = 0;
let camShakeY = 0;
let worldTime = 0;

const keys = new Set<string>();
const sparks: Spark[] = [];
const floats: FloatText[] = [];

const DEMO_SEQUENCE: { state: StateName; duration: number }[] = [
  { state: 'idle', duration: 1.5 },
  { state: 'run', duration: 1.5 },
  { state: 'jump', duration: 0.9 },
  { state: 'attack1', duration: 0.85 },
  { state: 'attack2', duration: 0.85 },
  { state: 'attack3', duration: 1.1 },
  { state: 'dash', duration: 0.8 },
];

function spawnSparks(wx: number, wy: number, count: number, dirSign: number, goldAccent: boolean): void {
  for (let i = 0; i < count; i++) {
    const a = (Math.random() - 0.5) * 1.9 + (dirSign > 0 ? 0 : Math.PI);
    const spd = 45 + Math.random() * 115;
    sparks.push({
      x: wx,
      y: wy,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 30 - Math.random() * 40,
      life: 0.28 + Math.random() * 0.25,
      maxLife: 0.52,
      color: goldAccent && i % 3 === 0 ? '#ffe585' : i % 2 === 0 ? '#ffffff' : '#4ef2d4',
      size: i % 4 === 0 ? 2 : 1,
    });
  }
}

function handleHit(hit: BeanFxHit): void {
  const dir = facingRight ? 1 : -1;
  const distToPillar = (PILLAR_X - heroX) * dir;
  const hitPillar = distToPillar > -12 && distToPillar < 128;

  // Always apply real beanfx directional camera shake feel on sword release
  camShakeX += dir * (hit.shake ?? 3) * 1.4;
  camShakeY += ((hit.dir ?? 0) < 0 ? -1 : 1) * (hit.shake ?? 2) * 0.8;

  if (hitPillar) {
    pillarRecoil = dir * (hit.push ?? 6) * 0.65;
    pillarFlash = 1.0;
    pillarHitCount++;
    const isFinisher = curState === 'attack3';
    const dmg = isFinisher ? 512 : curState === 'attack2' ? 268 : 184;
    const label = isFinisher ? `PHÁ THIÊN! -${dmg}` : curState === 'attack2' ? `THƯỢNG LONG -${dmg}` : `-${dmg}`;
    spawnSparks(PILLAR_X - dir * 8, GROUND_Y - 34, isFinisher ? 22 : 12, dir, isFinisher);
    floats.push({
      x: PILLAR_X + (Math.random() - 0.5) * 12,
      y: GROUND_Y - 56,
      vy: -36,
      text: label,
      color: isFinisher ? '#ffe47a' : '#80fff0',
      life: isFinisher ? 0.95 : 0.72,
      maxLife: isFinisher ? 0.95 : 0.72,
      big: isFinisher,
    });
  }
}

function setState(state: StateName, loopOverride?: boolean): void {
  if (!asset) return;
  curState = state;
  const shouldLoop = loopOverride ?? LOOP_STATES.has(state);
  fx = createFx(asset, {
    x: heroX,
    y: heroY,
    flip: !facingRight,
    scale: 1,
    state,
    loop: shouldLoop,
    end: shouldLoop ? 'loop' : 'remove',
    speed,
    lightGain: layerMode === 'color' ? 0 : 1,
    onHit: handleHit,
    onEnd: () => {
      if (forcedPreviewState) {
        setState(forcedPreviewState, true);
        return;
      }
      if (queuedAttack && (curState === 'attack1' || curState === 'attack2')) {
        queuedAttack = false;
        comboStep = curState === 'attack1' ? 2 : 3;
        comboWindow = 0.55;
        setState(comboStep === 2 ? 'attack2' : 'attack3', false);
        return;
      }
      if (curState === 'attack1' || curState === 'attack2') {
        comboWindow = 0.45;
      } else {
        comboStep = 0;
        comboWindow = 0;
      }
      setState(Math.abs(heroVx) > 8 ? 'run' : 'idle');
    },
  });
  syncStateButtons();
}

function triggerAttack(): void {
  forcedPreviewState = null;
  autoDemo = false;
  syncAutoDemoButton();
  if (curState === 'attack1' || curState === 'attack2') {
    queuedAttack = true;
    return;
  }
  if (curState === 'attack3') {
    return;
  }
  if (comboWindow > 0 && comboStep === 1) {
    comboStep = 2;
    setState('attack2', false);
  } else if (comboWindow > 0 && comboStep === 2) {
    comboStep = 3;
    setState('attack3', false);
  } else {
    comboStep = 1;
    setState('attack1', false);
  }
  heroVx = (facingRight ? 1 : -1) * 32;
}

function triggerJump(): void {
  if (heroY < -1) return;
  forcedPreviewState = null;
  autoDemo = false;
  syncAutoDemoButton();
  heroVy = -195;
  setState('jump', false);
}

function triggerDash(): void {
  forcedPreviewState = null;
  autoDemo = false;
  syncAutoDemoButton();
  heroVx = (facingRight ? 1 : -1) * 230;
  setState('dash', false);
}

function syncStateButtons(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-state]').forEach((b) => {
    b.classList.toggle('active', b.dataset.state === curState);
  });
}

function syncAutoDemoButton(): void {
  const btn = document.getElementById('btn-combo-demo');
  if (btn) {
    btn.classList.toggle('active', autoDemo);
    btn.textContent = autoDemo ? '⏹ Dừng Tự Chạy Combo' : '▶ Tự Chạy Chuỗi Combo 7 Trạng Thái';
  }
}

function resizeCanvas(): void {
  const rect = canvas.parentElement!.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(320, Math.floor(rect.width * dpr));
  const h = Math.max(200, Math.floor(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
}

// Draw crisp stepped Xianxia Side-Scrolling pixel-art world (0 shadowBlur, 0 filter!)
function drawBackground(w: number, h: number, groundScreenY: number, scale: number): void {
  // 1. Stepped twilight sky bands (pure crisp pixel art)
  const bands = ['#060c14', '#08121f', '#0b1a2b', '#0f2438', '#143046', '#193b50'];
  const bh = Math.ceil((groundScreenY + 12) / bands.length);
  for (let i = 0; i < bands.length; i++) {
    ctx.fillStyle = bands[i];
    ctx.fillRect(0, i * bh, w, bh + 1);
  }

  // 2. Crisp pixel-art circular Jade Crescent Moon & twinkling stars
  const moonX = Math.round(w * 0.78 - camX * 0.08);
  const moonY = Math.round(groundScreenY * 0.24);
  const pxSz = Math.max(2, Math.round(scale * 1.1));
  const mrPx = 9;
  for (let dy = -mrPx - 2; dy <= mrPx + 2; dy++) {
    for (let dx = -mrPx - 2; dx <= mrPx + 2; dx++) {
      const d = Math.hypot(dx, dy);
      const dCut = Math.hypot(dx - 4.2, dy + 2.4);
      if (d <= mrPx && dCut > mrPx * 0.84) {
        ctx.fillStyle = dCut < mrPx * 0.96 ? '#ffffff' : '#aefcf0';
        ctx.fillRect(moonX + dx * pxSz, moonY + dy * pxSz, pxSz, pxSz);
      } else if (d <= mrPx + 2 && d > mrPx && dCut > mrPx * 0.92 && ((dx + dy) & 1) === 0) {
        ctx.fillStyle = '#1b4d5c';
        ctx.fillRect(moonX + dx * pxSz, moonY + dy * pxSz, pxSz, pxSz);
      }
    }
  }

  // Crisp twinkling pixel stars
  ctx.fillStyle = '#9ef5e6';
  for (let i = 0; i < 26; i++) {
    const sx = Math.floor(((i * 173 + 47) % w));
    const sy = Math.floor(((i * 89 + 19) % Math.max(40, groundScreenY * 0.55)));
    const tw = Math.sin(worldTime * 2.5 + i * 1.7) > 0.3 ? 3 : 2;
    ctx.fillRect(sx, sy, tw, tw);
  }

  // 3. Far Xianxia Misty Peaks (Parallax 0.15)
  const pxScale = Math.max(2, Math.round(scale));
  const drawMountainLayer = (parallax: number, color: string, ridgeColor: string, amp: number, baseH: number, freq: number) => {
    const step = pxScale * 4;
    ctx.fillStyle = color;
    for (let sx = 0; sx < w; sx += step) {
      const wx = (sx / scale + camX * parallax) * freq;
      const peak = Math.abs(Math.sin(wx) * 0.65 + Math.sin(wx * 2.3 + 1.1) * 0.35);
      const mh = Math.floor((baseH + peak * amp) * scale);
      const topY = Math.floor(groundScreenY - mh);
      ctx.fillRect(sx, topY, step, mh + 4);
      ctx.fillStyle = ridgeColor;
      ctx.fillRect(sx, topY, step, pxScale);
      ctx.fillStyle = color;
    }
  };
  drawMountainLayer(0.14, '#0c1f2e', '#17384d', 48, 34, 0.011);
  drawMountainLayer(0.32, '#0a1824', '#163a47', 34, 18, 0.018);

  // 4. Drifting sinusoidal sea-of-clouds mist strips
  ctx.fillStyle = 'rgba(130, 238, 224, 0.08)';
  for (let c = 0; c < 6; c++) {
    const cw = Math.round((70 + (c % 3) * 35) * scale * 0.55);
    const ch = Math.round(4 * scale * 0.6);
    const rawX = ((c * 240 - worldTime * (8 + c * 2) - camX * 0.25) % (w + cw * 2));
    const cx = Math.round(rawX < -cw ? rawX + w + cw * 2 : rawX);
    const cy = Math.round(groundScreenY - (26 + c * 15) * scale * 0.6 + Math.sin(worldTime * 1.4 + c) * 3);
    ctx.fillRect(cx, cy, cw, ch);
  }

  // 5. Ancient Bluestone Xianxia Sword-Platform Ground & Parallax Stone Lanterns
  ctx.fillStyle = '#0b141e';
  ctx.fillRect(0, groundScreenY, w, h - groundScreenY);

  // Carved stone deck top lip
  const tileW = Math.round(24 * scale);
  const offset = Math.round(((-camX * scale) % tileW + tileW) % tileW);
  ctx.fillStyle = '#244b57';
  ctx.fillRect(0, groundScreenY, w, Math.max(2, Math.round(2 * scale)));
  ctx.fillStyle = '#183340';
  ctx.fillRect(0, groundScreenY + Math.round(2 * scale), w, Math.max(3, Math.round(7 * scale)));
  ctx.fillStyle = '#10212c';
  ctx.fillRect(0, groundScreenY + Math.round(9 * scale), w, Math.max(4, Math.round(12 * scale)));

  // Tile seams & subtle jade rune inlays along walkway
  for (let tx = offset - tileW; tx < w + tileW; tx += tileW) {
    ctx.fillStyle = '#09121a';
    ctx.fillRect(tx, groundScreenY, Math.max(1, Math.round(scale * 0.7)), Math.round(20 * scale));
    ctx.fillStyle = '#3ef2d2';
    ctx.fillRect(
      tx + Math.round(tileW * 0.44),
      groundScreenY + Math.round(4 * scale),
      Math.max(2, Math.round(3 * scale)),
      Math.max(1, Math.round(1.5 * scale)),
    );
  }

  // Stone pavilion lantern posts along the walkway
  for (let li = -2; li <= 4; li++) {
    const worldLX = li * 160 - 72;
    const lsx = Math.round(w * 0.5 + (worldLX - camX) * scale);
    if (lsx < -60 || lsx > w + 60) continue;
    const postH = Math.round(46 * scale);
    const pw = Math.max(2, Math.round(3 * scale));
    ctx.fillStyle = '#1c3340';
    ctx.fillRect(lsx - pw, groundScreenY - postH, pw * 2, postH);
    ctx.fillStyle = '#2c5363';
    ctx.fillRect(lsx - pw * 2, groundScreenY - postH - Math.round(4 * scale), pw * 4, Math.round(4 * scale));
    // Warm golden spirit flame inside lantern
    const pulse = 0.8 + 0.2 * Math.sin(worldTime * 5 + li * 1.9);
    ctx.fillStyle = `rgba(255, 224, 128, ${pulse.toFixed(2)})`;
    ctx.fillRect(lsx - pw, groundScreenY - postH - Math.round(10 * scale), pw * 2, Math.round(6 * scale));
    ctx.fillStyle = '#18303d';
    ctx.fillRect(lsx - pw * 2.5, groundScreenY - postH - Math.round(13 * scale), pw * 5, Math.round(3 * scale));
  }
}

// Draw interactive Jade Sword-Testing Monolith (Thí Kiếm Thạch Trụ)
function drawMonolith(originX: number, groundScreenY: number, scale: number): void {
  const sx = Math.round(originX + (PILLAR_X + pillarRecoil) * scale);
  const sy = Math.round(groundScreenY);
  const pw = Math.round(16 * scale);
  const ph = Math.round(54 * scale);

  // Ground shadow
  ctx.fillStyle = 'rgba(4, 10, 16, 0.55)';
  ctx.fillRect(sx - pw * 0.7, sy - Math.round(2 * scale), pw * 1.4, Math.round(4 * scale));

  // Stone pedestal
  ctx.fillStyle = pillarFlash > 0.2 ? '#ffffff' : '#1a3340';
  ctx.fillRect(sx - Math.round(11 * scale), sy - Math.round(8 * scale), Math.round(22 * scale), Math.round(8 * scale));

  // Main monolith body
  ctx.fillStyle = pillarFlash > 0.45 ? '#ffffff' : pillarFlash > 0.1 ? '#b8fff0' : '#142936';
  ctx.fillRect(sx - Math.round(pw * 0.5), sy - ph, pw, ph - Math.round(6 * scale));

  // Beveled top-left highlight & bottom-right shadow
  ctx.fillStyle = pillarFlash > 0.2 ? '#ffffff' : '#2f5c6e';
  ctx.fillRect(sx - Math.round(pw * 0.5), sy - ph, Math.round(3 * scale), ph - Math.round(6 * scale));
  ctx.fillRect(sx - Math.round(pw * 0.5), sy - ph, pw, Math.round(3 * scale));

  // Carved glowing jade sword-rune core
  const runeGlow = pillarFlash > 0.1 ? '#ffffff' : '#3ef2d2';
  ctx.fillStyle = runeGlow;
  ctx.fillRect(sx - Math.round(1.5 * scale), sy - Math.round(42 * scale), Math.round(3 * scale), Math.round(22 * scale));
  ctx.fillRect(sx - Math.round(4.5 * scale), sy - Math.round(35 * scale), Math.round(9 * scale), Math.round(2.5 * scale));

  // Tiny hit counter label above monolith
  if (pillarHitCount > 0) {
    ctx.fillStyle = '#8fd8d0';
    ctx.font = `bold ${Math.max(10, Math.round(5 * scale))}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(`THÍ KIẾM · ${pillarHitCount} HIT`, sx, sy - ph - Math.round(8 * scale));
  }
}

// Draw custom "Light Only" mode when user clicks "Chỉ Light" to inspect beanfx's additive glow buffer
function drawLightOnly(inst: BeanFxInstance): void {
  if (!asset || !asset.images.light) return;
  const r = asset.frames[inst.frame];
  const [px, py] = asset.meta.pivot;
  const s = inst.scale;
  ctx.save();
  ctx.translate(inst.x, inst.y);
  ctx.scale(inst.flip ? -s : s, s);
  ctx.drawImage(asset.images.light[r.page], r.x, r.y, r.w, r.h, -px, -py, r.w, r.h);
  ctx.restore();
}

function update(dt: number): void {
  worldTime += dt;
  if (comboWindow > 0) comboWindow = Math.max(0, comboWindow - dt);

  // Auto-demo sequence cycling all 7 states cleanly
  if (autoDemo && !paused) {
    autoDemoTimer -= dt;
    if (autoDemoTimer <= 0) {
      const item = DEMO_SEQUENCE[autoDemoIdx % DEMO_SEQUENCE.length];
      autoDemoIdx++;
      autoDemoTimer = item.duration;
      facingRight = true;
      heroX = item.state === 'run' || item.state === 'dash' ? -20 : 12;
      heroY = 0;
      heroVy = item.state === 'jump' ? -175 : 0;
      heroVx = item.state === 'run' ? 85 : item.state === 'dash' ? 165 : 0;
      setState(item.state, LOOP_STATES.has(item.state));
    }
  }

  if (!paused) {
    const busy = curState === 'attack1' || curState === 'attack2' || curState === 'attack3' || curState === 'dash';
    if (!autoDemo && !forcedPreviewState) {
      const moveL = keys.has('KeyA') || keys.has('ArrowLeft');
      const moveR = keys.has('KeyD') || keys.has('ArrowRight');
      if (!busy) {
        if (moveL && !moveR) {
          facingRight = false;
          heroVx = -118;
          if (heroY >= -0.5 && curState !== 'run') setState('run');
        } else if (moveR && !moveL) {
          facingRight = true;
          heroVx = 118;
          if (heroY >= -0.5 && curState !== 'run') setState('run');
        } else {
          heroVx *= Math.pow(0.001, dt);
          if (Math.abs(heroVx) < 4) heroVx = 0;
          if (heroY >= -0.5 && curState === 'run') setState('idle');
        }
      } else {
        heroVx *= Math.pow(0.015, dt);
      }
    }

    // Horizontal bounds & simple Side-Scrolling gravity
    heroX = Math.max(-240, Math.min(240, heroX + heroVx * dt));
    if (heroY < 0 || heroVy < 0) {
      heroVy += 520 * dt;
      heroY += heroVy * dt;
      if (heroY >= 0) {
        heroY = 0;
        heroVy = 0;
        if (curState === 'jump' && !forcedPreviewState && !autoDemo) {
          setState(Math.abs(heroVx) > 8 ? 'run' : 'idle');
        }
      }
    }

    if (fx) {
      fx.flip = !facingRight;
      fx.speed = speed;
      fx.lightGain = layerMode === 'color' ? 0 : 1;
      fx.update(dt);
    }
  }

  // Smooth camera tracking + recoil decay
  const targetCamX = zoom >= 3.2 ? heroX : heroX + 26;
  camX += (targetCamX - camX) * Math.min(1, dt * 7);
  camShakeX *= Math.pow(0.0008, dt);
  camShakeY *= Math.pow(0.0008, dt);
  pillarRecoil *= Math.pow(0.0005, dt);
  pillarFlash = Math.max(0, pillarFlash - dt * 5.2);

  // Update pixel sparks & damage floats
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.life -= dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 260 * dt;
    if (s.life <= 0) sparks.splice(i, 1);
  }
  for (let i = floats.length - 1; i >= 0; i--) {
    const fl = floats[i];
    fl.life -= dt;
    fl.y += fl.vy * dt;
    fl.vy *= Math.pow(0.15, dt);
    if (fl.life <= 0) floats.splice(i, 1);
  }
}

function render(): void {
  resizeCanvas();
  const w = canvas.width;
  const h = canvas.height;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const effScale = zoom * dpr;
  const groundScreenY = Math.round(h * (zoom >= 4.5 ? 0.80 : 0.74));

  ctx.imageSmoothingEnabled = false;

  const fxShakeX = fx ? fx.shake[0] * effScale : 0;
  const fxShakeY = fx ? fx.shake[1] * effScale : 0;
  const shakeX = Math.round(camShakeX * dpr + fxShakeX);
  const shakeY = Math.round(camShakeY * dpr + fxShakeY);

  ctx.save();
  ctx.translate(shakeX, shakeY);

  if (layerMode === 'light') {
    ctx.fillStyle = '#04070c';
    ctx.fillRect(-30, -30, w + 60, h + 60);
  } else {
    drawBackground(w, h, groundScreenY, effScale);
  }

  const originX = w * 0.5 - camX * effScale;

  if (layerMode !== 'light') {
    drawMonolith(originX, groundScreenY, effScale);
  }

  // Draw official beanfx Hero Sprite (Color + Dual-Buffer Additive Light!)
  if (fx) {
    fx.x = Math.round(originX + heroX * effScale);
    fx.y = Math.round(groundScreenY + heroY * effScale);
    fx.scale = effScale;
    fx.flip = !facingRight;
    if (layerMode === 'light') {
      drawLightOnly(fx);
    } else {
      fx.draw(ctx);
    }
  }

  // Pixel impact sparks
  for (const s of sparks) {
    const sx = Math.round(originX + s.x * effScale);
    const sy = Math.round(groundScreenY + s.y * effScale);
    const sz = Math.max(2, Math.round(s.size * effScale));
    ctx.fillStyle = s.color;
    ctx.fillRect(sx, sy, sz, sz);
  }

  // Floating combat damage numbers
  for (const fl of floats) {
    const sx = Math.round(originX + fl.x * effScale);
    const sy = Math.round(groundScreenY + fl.y * effScale);
    const a = Math.min(1, fl.life / (fl.maxLife * 0.4));
    ctx.globalAlpha = a;
    ctx.font = `900 ${Math.round((fl.big ? 9.5 : 7.5) * effScale)}px 'Segoe UI', sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#061018';
    ctx.fillText(fl.text, sx + 2, sy + 2);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, sx, sy);
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  if (fx) {
    const fIdx = fx.frame;
    const freezeTag = fx.frozen > 0 ? ' · HIT-STOP!' : '';
    statusPill.textContent = `${STATE_LABELS[curState]} · f${fIdx}/71${freezeTag}`;
    hudLeft.textContent = `beanfx 168×124 · Zoom ${zoom.toFixed(1)}× · Layer: ${layerMode.toUpperCase()} · ${paused ? 'PAUSED' : `${speed}×`}`;
  }
}

function wireUI(): void {
  document.querySelectorAll<HTMLButtonElement>('[data-state]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const st = btn.dataset.state as StateName;
      autoDemo = false;
      syncAutoDemoButton();
      paused = false;
      const pauseBtn = document.getElementById('btn-pause');
      if (pauseBtn) pauseBtn.textContent = '⏸ Dừng';
      forcedPreviewState = st;
      heroX = 16;
      heroY = 0;
      heroVx = 0;
      heroVy = 0;
      facingRight = true;
      setState(st, true);
    });
  });

  document.getElementById('btn-combo-demo')?.addEventListener('click', () => {
    forcedPreviewState = null;
    autoDemo = !autoDemo;
    autoDemoIdx = 0;
    autoDemoTimer = 0;
    paused = false;
    syncAutoDemoButton();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      zoom = parseFloat(btn.dataset.zoom || '2.2');
      document.querySelectorAll('[data-zoom]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-layer]').forEach((btn) => {
    btn.addEventListener('click', () => {
      layerMode = (btn.dataset.layer as LayerMode) || 'both';
      document.querySelectorAll('[data-layer]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      speed = parseFloat(btn.dataset.speed || '1.0');
      document.querySelectorAll('[data-speed]').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  document.getElementById('btn-pause')?.addEventListener('click', (e) => {
    paused = !paused;
    (e.currentTarget as HTMLButtonElement).textContent = paused ? '▶ Chạy' : '⏸ Dừng';
  });

  const stepFrame = (delta: number) => {
    if (!fx || !asset) return;
    paused = true;
    const pauseBtn = document.getElementById('btn-pause');
    if (pauseBtn) pauseBtn.textContent = '▶ Chạy';
    const total = asset.meta.frames;
    fx.frame = ((fx.frame + delta) % total + total) % total;
  };
  document.getElementById('btn-prev')?.addEventListener('click', () => stepFrame(-1));
  document.getElementById('btn-next')?.addEventListener('click', () => stepFrame(1));

  // Direct stage click triggers combo
  canvas.addEventListener('mousedown', () => {
    triggerAttack();
  });

  // Keyboard Side-Scrolling Controls
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === 'KeyA' || e.code === 'ArrowLeft' || e.code === 'KeyD' || e.code === 'ArrowRight') {
      forcedPreviewState = null;
      autoDemo = false;
      syncAutoDemoButton();
      paused = false;
    }
    if (e.code === 'KeyW' || e.code === 'Space' || e.code === 'ArrowUp') {
      e.preventDefault();
      triggerJump();
    } else if (e.code === 'KeyJ' || e.code === 'KeyK') {
      triggerAttack();
    } else if (e.code === 'KeyL' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      triggerDash();
    }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });
}

// Deterministic visual audit helper for Playwright 3x3 Contact Sheet
declare global {
  interface Window {
    __beanfxDemo?: {
      setFrame: (frame: number, state: StateName, opts?: { zoom?: number; layer?: LayerMode; flip?: boolean }) => void;
    };
  }
}

async function boot(): Promise<void> {
  wireUI();
  asset = await loadFx('./sprites/beanfx/tienlo_kiemtu_sin.json', { light: true });
  setState('idle', true);

  window.__beanfxDemo = {
    setFrame(frame: number, state: StateName, opts = {}) {
      forcedPreviewState = state;
      autoDemo = false;
      paused = true;
      heroX = 16;
      heroY = 0;
      facingRight = !opts.flip;
      if (opts.zoom !== undefined) {
        zoom = opts.zoom;
        camX = zoom >= 3.2 ? heroX : heroX + 26;
      }
      if (opts.layer !== undefined) layerMode = opts.layer;
      setState(state, true);
      if (fx) {
        fx.frame = frame;
        fx.lightGain = layerMode === 'color' ? 0 : 1;
      }
      if (frame === 36 || frame === 46 || frame === 57) {
        pillarFlash = 0.85;
        pillarRecoil = 4.5;
        pillarHitCount = frame === 57 ? 3 : frame === 46 ? 2 : 1;
        spawnSparks(PILLAR_X - 8, GROUND_Y - 34, frame === 57 ? 16 : 9, 1, frame === 57);
      } else {
        pillarFlash = 0;
        pillarRecoil = 0;
      }
      render();
    },
  };

  let last = performance.now();
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

boot().catch((err) => {
  statusPill.textContent = `Lỗi tải beanfx: ${String(err)}`;
});
