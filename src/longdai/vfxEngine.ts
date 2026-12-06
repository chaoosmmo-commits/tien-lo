/**
 * 100% Procedural Pixel VFX & Skill Engine recreating EVERY iconic skill in the video AND surpassing it:
 * 1. Opening Twin Meteor Comets
 * 2. Weapon Clash Starburst & Shockwave Ring
 * 3. Rapid Fist Barrage + Horizontal Pixel Speed-Lines
 * 4. Twin Rotating Magic Seals + Midpoint-Displacement Pixel Lightning
 * 5. Epic Sine-Wave Beam Struggle + Vertical Center Collision Spire + Orbiting Wireframe Stars
 * 6. 4-Circle Interlocking Crimson 'X' Chain Prison + Crystal Shatter Burst
 * 7. Curvilinear Space Rift Eye + Starry Void + Ghostly Clawed Hand
 * 8. Classical & Dripping-Icicle Typewriter Pixel Dialogue Boxes!
 */

export interface PixelParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  spark?: boolean;
}

export class PixelParticlePool {
  items: PixelParticle[] = [];

  spawn(p: PixelParticle): void {
    if (this.items.length > 420) this.items.shift();
    this.items.push(p);
  }

  burst(x: number, y: number, count: number, colors: string[], speedMin: number, speedMax: number, sizeMax = 2, gravity = 0): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speedMin + Math.random() * (speedMax - speedMin);
      const life = 0.25 + Math.random() * 0.55;
      this.spawn({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life, maxLife: life,
        size: 1 + Math.floor(Math.random() * sizeMax),
        color: colors[i % colors.length],
        gravity,
      });
    }
  }

  step(dt: number, horizonY: number): void {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.items.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > horizonY - 1 && p.gravity > 0) {
        p.y = horizonY - 1;
        p.vy *= -0.35;
        p.vx *= 0.7;
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.items) {
      const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}

/** Draws a crisp Bresenham-style pixelated line! */
export function drawPixelLine(
  ctx: CanvasRenderingContext2D,
  x0: number, y0: number, x1: number, y1: number,
  color: string, thickness = 1,
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
  ctx.fillStyle = color;
  const half = Math.floor(thickness / 2);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    ctx.fillRect(Math.round(x0 + dx * t) - half, Math.round(y0 + dy * t) - half, thickness, thickness);
  }
}

/** Draws a crisp dotted/solid pixelated ring! */
export function drawPixelRing(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, r: number, color: string, thickness = 1, stepDeg = 4,
): void {
  ctx.fillStyle = color;
  const half = Math.floor(thickness / 2);
  for (let deg = 0; deg < 360; deg += stepDeg) {
    const a = (deg * Math.PI) / 180;
    ctx.fillRect(Math.round(cx + Math.cos(a) * r) - half, Math.round(cy + Math.sin(a) * r) - half, thickness, thickness);
  }
}

/** Draws Midpoint-Displacement Procedural Pixel Lightning! */
export function drawPixelLightning(
  ctx: CanvasRenderingContext2D,
  x0: number, y0: number, x1: number, y1: number,
  jitter: number, outerColor: string, coreColor = '#ffffff', seed = 1,
): void {
  const segs = 9;
  const pts: { x: number; y: number }[] = [{ x: x0, y: y0 }];
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const h = Math.sin(i * 17.3 + seed * 31.7) * jitter * Math.sin(t * Math.PI);
    const v = Math.cos(i * 23.1 + seed * 19.3) * jitter * 0.45 * Math.sin(t * Math.PI);
    pts.push({ x: x0 + (x1 - x0) * t + v, y: y0 + (y1 - y0) * t + h });
  }
  pts.push({ x: x1, y: y1 });

  for (let i = 0; i < pts.length - 1; i++) {
    drawPixelLine(ctx, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, outerColor, 3);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    drawPixelLine(ctx, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y, coreColor, 1);
  }
}

/** 1. Opening Twin Blinding Meteor Comets streaking into the Long Dai! */
export function drawMeteorComets(ctx: CanvasRenderingContext2D, progress: number, W: number): void {
  if (progress <= 0 || progress >= 1) return;
  const p = 1 - Math.pow(1 - progress, 2);
  const drawOne = (sx: number, sy: number, ex: number, ey: number, outer: string, mid: string) => {
    const x = sx + (ex - sx) * p;
    const y = sy + (ey - sy) * p;
    const tx = sx + (ex - sx) * Math.max(0, p - 0.55);
    const ty = sy + (ey - sy) * Math.max(0, p - 0.55);
    drawPixelLine(ctx, tx, ty, x, y, outer, 9);
    drawPixelLine(ctx, tx, ty, x, y, mid, 5);
    drawPixelLine(ctx, tx, ty, x, y, '#ffffff', 2);
    // Sonic ring around head
    ctx.globalAlpha = 0.7;
    drawPixelRing(ctx, x, y, 16 + progress * 10, outer, 2, 8);
    ctx.globalAlpha = 1;
  };
  drawOne(-10, 26, W * 0.36, 114, '#a855f7', '#e9d5ff');
  drawOne(W + 10, 26, W * 0.64, 114, '#38bdf8', '#e0f2fe');
}

/** 2. Starburst Weapon Clash + Expanding Golden Shockwave Ring! */
export function drawWeaponClash(ctx: CanvasRenderingContext2D, cx: number, cy: number, progress: number): void {
  if (progress <= 0 || progress >= 1) return;
  const inv = 1 - progress;
  // Soft warm golden glow circle
  ctx.globalAlpha = inv * 0.45;
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(Math.round(cx), Math.round(cy), Math.round(14 + progress * 24), 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Shockwave ring
  drawPixelRing(ctx, cx, cy, 8 + progress * 44, '#fde047', inv > 0.5 ? 2 : 1, 6);

  // Diagonal razor flash beams
  if (inv > 0.25) {
    const len = 34 * inv + 12;
    drawPixelLine(ctx, cx - len, cy - len * 0.35, cx + len, cy + len * 0.35, '#fef08a', 3);
    drawPixelLine(ctx, cx - len, cy - len * 0.35, cx + len, cy + len * 0.35, '#ffffff', 1);
    drawPixelLine(ctx, cx - len * 0.5, cy + len * 0.6, cx + len * 0.5, cy - len * 0.6, '#ffffff', 2);
  }
}

/** 3. Rapid Fist Flurry Clash + Horizontal Pixel Speed-Lines across BOTH edges! */
export function drawFistFlurry(ctx: CanvasRenderingContext2D, cx: number, cy: number, W: number, time: number, intensity: number): void {
  if (intensity <= 0.01) return;
  const tick = Math.floor(time * 24);

  // Iconic horizontal racing pixel speed-lines shooting left & right!
  const cols = ['#ffffff', '#fde047', '#38bdf8', '#f87171', '#c084fc'];
  for (let i = 0; i < 26; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const h = Math.sin(i * 19.7 + tick * 3.1);
    const dist = 42 + ((i * 29 + tick * 23) % Math.round(W * 0.44));
    const y = cy + h * 54;
    const len = 8 + (i % 4) * 5;
    const x = cx + side * dist;
    ctx.fillStyle = cols[(i + tick) % cols.length];
    ctx.fillRect(Math.round(x), Math.round(y), len, i % 3 === 0 ? 2 : 1);
  }

  // Intense multi-colored rapid punch impact core at center!
  const flashR = 11 + Math.sin(time * 48) * 5;
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = tick % 2 === 0 ? '#facc15' : '#38bdf8';
  ctx.beginPath();
  ctx.arc(Math.round(cx), Math.round(cy), flashR + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + time * 14;
    const r0 = 4;
    const r1 = 15 + ((k + tick) % 3) * 8;
    const c = k % 3 === 0 ? '#ef4444' : (k % 3 === 1 ? '#38bdf8' : '#fef08a');
    drawPixelLine(ctx, cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, c, 2);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(Math.round(cx - 5), Math.round(cy - 5), 10, 10);
}

/** 4. Rotating Hexagram Magic Seals + Crackling Pixel Lightning connecting them! */
export function drawMagicSeals(
  ctx: CanvasRenderingContext2D,
  loiX: number, bachX: number, y: number, time: number, charge: number,
): void {
  const drawSeal = (sx: number, sy: number, r: number, color: string, innerColor: string, rotDir: number) => {
    drawPixelRing(ctx, sx, sy, r, color, 1, 7);
    drawPixelRing(ctx, sx, sy, r * 0.72, innerColor, 1, 10);
    // Rotating 6-point hexagram (2 overlaid triangles)
    for (let tri = 0; tri < 2; tri++) {
      const baseA = time * 2.2 * rotDir + (tri * Math.PI) / 3;
      const pts: { x: number; y: number }[] = [];
      for (let v = 0; v < 3; v++) {
        const a = baseA + (v * Math.PI * 2) / 3;
        pts.push({ x: sx + Math.cos(a) * r, y: sy + Math.sin(a) * r });
      }
      for (let v = 0; v < 3; v++) {
        const n = (v + 1) % 3;
        drawPixelLine(ctx, pts[v].x, pts[v].y, pts[n].x, pts[n].y, innerColor, 1);
      }
    }
  };

  const r = 10 + charge * 7;
  const seed = Math.floor(time * 20);
  // Left pair (Lôi Long gold -> violet)
  drawSeal(loiX + 16, y, r, '#facc15', '#fef08a', 1);
  drawSeal(loiX + 54, y, r * 1.05, '#a855f7', '#e9d5ff', -1);
  drawPixelLightning(ctx, loiX + 16, y, loiX + 54, y, 6, '#c084fc', '#ffffff', seed);

  // Right pair (Bạch Long ice -> azure)
  drawSeal(bachX - 16, y, r, '#bae6fd', '#ffffff', -1);
  drawSeal(bachX - 54, y, r * 1.05, '#38bdf8', '#e0f2fe', 1);
  drawPixelLightning(ctx, bachX - 16, y, bachX - 54, y, 6, '#38bdf8', '#ffffff', seed + 7);
}

/**
 * 5. EPIC BEAM STRUGGLE ('TUYỆT KỸ LONG TỘC')!
 * Twin undulating sine-wave beams colliding dead-center with a towering vertical collision spire
 * & orbiting geometric wireframe magic stars — 100% pure code + HDR Bloom!
 */
export function drawBeamStruggle(
  ctx: CanvasRenderingContext2D,
  loiX: number, bachX: number, y: number, time: number,
  powerBalance: number, // -1 (Bach wins) .. 0 (center) .. +1 (Loi wins)
  intensity: number,
): void {
  if (intensity <= 0.01) return;
  const startL = loiX + 22;
  const startR = bachX - 22;
  const clashX = Math.round((startL + startR) * 0.5 + powerBalance * (startR - startL) * 0.24);
  const beamHalfH = Math.round(13 * intensity);

  // Orbiting geometric wireframe star seals behind both casters (exact detail from video 00:21!)
  const drawCasterArray = (cx: number, col: string, dir: number) => {
    const r = 24 * intensity;
    for (let t = 0; t < 2; t++) {
      const a0 = time * 1.6 * dir + t * (Math.PI / 3);
      for (let v = 0; v < 3; v++) {
        const a1 = a0 + (v * Math.PI * 2) / 3;
        const a2 = a0 + (((v + 1) % 3) * Math.PI * 2) / 3;
        drawPixelLine(ctx, cx + Math.cos(a1) * r, y - 6 + Math.sin(a1) * r, cx + Math.cos(a2) * r, y - 6 + Math.sin(a2) * r, col, 1);
      }
    }
  };
  drawCasterArray(startL, '#c084fc', 1);
  drawCasterArray(startR, '#7dd3fc', -1);

  // Draw Sine-Wave Billowing Horizontal Beam helper
  const drawHalfBeam = (x0: number, x1: number, outer: string, mid: string, phaseSign: number) => {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    for (let x = minX; x <= maxX; x += 2) {
      const wave = Math.sin(x * 0.14 - time * 26 * phaseSign) * 3.5 + Math.cos(x * 0.27 + time * 18) * 1.8;
      const hOuter = Math.max(4, Math.round(beamHalfH + 5 + wave));
      const hMid = Math.max(3, Math.round(beamHalfH + wave * 0.65));
      const hCore = Math.max(2, Math.round(beamHalfH * 0.55 + wave * 0.35));

      ctx.fillStyle = outer;
      ctx.fillRect(x, y - hOuter, 2, hOuter * 2);
      ctx.fillStyle = mid;
      ctx.fillRect(x, y - hMid, 2, hMid * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y - hCore, 2, hCore * 2);
    }
  };

  drawHalfBeam(startL, clashX, '#7e22ce', '#c084fc', 1);
  drawHalfBeam(clashX, startR, '#0284c7', '#67e8f9', -1);

  // Towering Vertical Collision Spire erupting upward at clashX!
  const spireH = Math.round((86 + Math.sin(time * 34) * 10) * intensity);
  for (let dy = 0; dy <= spireH; dy += 2) {
    const u = dy / Math.max(1, spireH);
    const taper = Math.pow(1 - u, 0.72);
    const sway = Math.sin(dy * 0.16 - time * 28) * 2.4;
    const halfW = Math.max(2, Math.round((19 * taper + 2) * intensity));
    const yy = y - dy;

    // Split left purple / right ice-cyan edge with blazing white core!
    ctx.fillStyle = '#9333ea';
    ctx.fillRect(Math.round(clashX - halfW - 3 + sway), yy, halfW + 3, 2);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(Math.round(clashX + sway), yy, halfW + 3, 2);

    const coreW = Math.max(1, Math.round(halfW * 0.68));
    ctx.fillStyle = '#f0f9ff';
    ctx.fillRect(Math.round(clashX - coreW + sway), yy, coreW * 2, 2);
  }

  // Blazing Emitter Orbs at both mouths + Center Clash Core!
  const drawOrb = (ox: number, oy: number, r: number, outer: string, inner: string) => {
    const jitter = Math.sin(time * 42 + ox) * 2.2;
    ctx.fillStyle = outer;
    ctx.beginPath(); ctx.arc(Math.round(ox), Math.round(oy), Math.max(2, r + 4 + jitter), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = inner;
    ctx.beginPath(); ctx.arc(Math.round(ox), Math.round(oy), Math.max(2, r + jitter * 0.5), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(Math.round(ox), Math.round(oy), Math.max(1, r * 0.62), 0, Math.PI * 2); ctx.fill();
  };
  drawOrb(startL, y, 16 * intensity, '#9333ea', '#e9d5ff');
  drawOrb(startR, y, 16 * intensity, '#0284c7', '#bae6fd');
  drawOrb(clashX, y, 14 * intensity, '#a855f7', '#67e8f9');
}

/** 6. 4-Circle Crimson 'X' Chain Prison ('NGỰ MA XÍCH' locking Bạch Long down!) */
export function drawChainPrison(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number, progress: number, time: number,
): void {
  if (progress <= 0) return;
  const p = Math.min(1, progress);
  const dx = 56;
  const dy = 26;
  const corners = [
    { x: cx - dx, y: cy - dy },
    { x: cx + dx, y: cy - dy },
    { x: cx - dx, y: cy + dy * 0.72 },
    { x: cx + dx, y: cy + dy * 0.72 },
  ];

  // Draw 4 blazing white-pink rune circles at corners
  const ringR = Math.round(14 * Math.min(1, p * 1.4));
  corners.forEach((pt, idx) => {
    drawPixelRing(ctx, pt.x, pt.y, ringR + 1, '#f43f5e', 2, 7);
    drawPixelRing(ctx, pt.x, pt.y, ringR, '#ffffff', 1, 6);
    const a = time * 3.5 * (idx % 2 === 0 ? 1 : -1);
    drawPixelLine(ctx, pt.x + Math.cos(a) * (ringR - 4), pt.y + Math.sin(a) * (ringR - 4), pt.x + Math.cos(a) * ringR, pt.y + Math.sin(a) * ringR, '#fda4af', 1);
  });

  // Draw diagonal interlocking Crimson-Black Pixel Chains crossing through (cx, cy)!
  const drawChain = (a: { x: number; y: number }, b: { x: number; y: number }, seed: number) => {
    const ext = Math.min(1, p * 1.25);
    const ex = a.x + (b.x - a.x) * ext;
    const ey = a.y + (b.y - a.y) * ext;
    const dist = Math.hypot(ex - a.x, ey - a.y);
    const links = Math.max(2, Math.floor(dist / 6));
    const vib = Math.sin(time * 48 + seed) * 0.8;

    drawPixelLine(ctx, a.x, a.y + vib, ex, ey + vib, '#450a0a', 5);
    for (let i = 0; i <= links; i++) {
      const t = i / links;
      const lx = Math.round(a.x + (ex - a.x) * t);
      const ly = Math.round(a.y + (ey - a.y) * t + vib);
      if (i % 2 === 0) {
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(lx - 2, ly - 2, 5, 4);
        ctx.fillStyle = '#fda4af';
        ctx.fillRect(lx - 1, ly - 1, 2, 1);
        ctx.fillStyle = '#1f050a';
        ctx.fillRect(lx, ly, 1, 1);
      } else {
        ctx.fillStyle = '#9f1239';
        ctx.fillRect(lx - 1, ly - 2, 3, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(lx, ly - 1, 1, 1);
      }
    }
  };

  drawChain(corners[0], corners[3], 1);
  drawChain(corners[1], corners[2], 3);
}

/** 7. Dimensional Space Rift ('Xé Rách Hư Không') with starry void & ghostly claw! */
export function drawSpaceRift(ctx: CanvasRenderingContext2D, cx: number, cy: number, openAmt: number, time: number): void {
  if (openAmt <= 0.01) return;
  const halfW = Math.round(64 * openAmt);
  const maxH = Math.round(15 * openAmt);

  for (let dx = -halfW; dx <= halfW; dx += 2) {
    const u = dx / Math.max(1, halfW);
    const env = Math.pow(Math.max(0, 1 - u * u), 0.85);
    const waveY = Math.sin(u * 2.8 + 0.5) * 9;
    const h = Math.round(maxH * env);
    const x = Math.round(cx + dx);
    const yMid = Math.round(cy + waveY);

    ctx.fillStyle = '#1e1b4b';
    ctx.fillRect(x, yMid - h, 2, h * 2);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(x, yMid - h - 2, 2, 2);
    ctx.fillRect(x, yMid + h, 2, 2);
    ctx.fillStyle = '#f5f3ff';
    ctx.fillRect(x, yMid - h - 1, 2, 1);
    ctx.fillRect(x, yMid + h, 2, 1);
  }

  for (let i = 0; i < 12; i++) {
    const u = ((i * 0.37 + time * 0.15) % 1.6) - 0.8;
    const sx = Math.round(cx + u * halfW);
    const sy = Math.round(cy + Math.sin(u * 2.8 + 0.5) * 9 + Math.sin(i * 11) * maxH * 0.45);
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#c084fc';
    ctx.fillRect(sx, sy, 2, 2);
  }

  if (openAmt > 0.45) {
    const reach = (openAmt - 0.45) / 0.55;
    const hx = Math.round(cx + 18);
    const hy = Math.round(cy + 8 + reach * 12);
    drawPixelLine(ctx, cx + 10, cy + 4, hx, hy, '#a855f7', 3);
    drawPixelLine(ctx, cx + 10, cy + 4, hx, hy, '#e9d5ff', 1);
    for (let f = -2; f <= 2; f++) {
      drawPixelLine(ctx, hx, hy, hx + f * 3 + 2, hy + 7 - Math.abs(f), '#c084fc', 1);
    }
  }
}

/** 8. Iconic Pixel Dialogue Bubbles (Auto-wrapping 1-2 lines + Bạch Long dripping pixel icicles!) */
export function drawDialogueBubble(
  ctx: CanvasRenderingContext2D,
  cx: number,
  y: number,
  text: string,
  revealFrac: number,
  style: 'loi' | 'bach',
  time: number,
): void {
  ctx.font = 'bold 8.5px monospace';
  const maxChars = 30;
  let fullLines: string[] = [text];
  if (text.length > maxChars) {
    const cut = text.lastIndexOf(' ', maxChars);
    const splitAt = cut > 12 ? cut : maxChars;
    fullLines = [text.slice(0, splitAt).trim(), text.slice(splitAt).trim()];
  }

  const maxLineW = Math.max(...fullLines.map((l) => ctx.measureText(l).width));
  const bw = Math.round(Math.min(228, Math.max(76, maxLineW + 18)));
  const bh = fullLines.length > 1 ? 30 : 21;
  const bx = Math.round(Math.max(8, Math.min(472 - bw, cx - bw * 0.5)));
  const by = Math.round(y);

  // Outer pixel border + soft interior
  ctx.fillStyle = style === 'loi' ? '#fde68a' : '#7dd3fc';
  ctx.fillRect(bx - 1, by, bw + 2, bh);
  ctx.fillRect(bx, by - 1, bw, bh + 2);

  ctx.fillStyle = style === 'loi' ? '#fef9e7' : '#dbeafe';
  ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);

  // Bạch Long's signature dripping pixel icicles along bottom border!
  if (style === 'bach') {
    for (let ix = bx + 4; ix < bx + bw - 4; ix += 7) {
      const drip = 3 + ((ix * 7) % 5) + Math.round(Math.sin(time * 4 + ix) * 1);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(ix, by + bh, 2, drip);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ix, by + bh, 1, Math.max(1, drip - 1));
    }
  }

  // Reveal typewriter characters across 1 or 2 lines cleanly
  let rem = Math.max(1, Math.ceil(text.length * Math.min(1, revealFrac)));
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fullLines.forEach((line, idx) => {
    const show = line.slice(0, Math.max(0, rem));
    rem -= line.length + 1;
    const ly = fullLines.length > 1 ? by + 10 + idx * 11 : by + bh * 0.5 + 0.5;
    ctx.fillText(show, bx + bw * 0.5, ly);
  });
  ctx.textAlign = 'left';
}
