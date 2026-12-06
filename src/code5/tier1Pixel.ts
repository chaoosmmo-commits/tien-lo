import { MasterPose, solveIK2D, Vec2 } from './choreography';
import { OutfitPalette, WeaponKind } from './types';

interface VNode { x: number; y: number; ox: number; oy: number }

function makeChain(n: number, x: number, y: number): VNode[] {
  return Array.from({ length: n }, (_, i) => ({ x: x - i * 6, y: y + i * 5, ox: x - i * 6, oy: y + i * 5 }));
}

function stepChain(c: VNode[], ax: number, ay: number, len: number, wx: number, gy: number): void {
  c[0].x = ax; c[0].y = ay;
  for (let i = 1; i < c.length; i++) {
    const p = c[i];
    const vx = (p.x - p.ox) * 0.84, vy = (p.y - p.oy) * 0.84;
    p.ox = p.x; p.oy = p.y;
    p.x += vx + wx; p.y += vy + gy;
  }
  for (let it = 0; it < 3; it++) {
    c[0].x = ax; c[0].y = ay;
    for (let i = 1; i < c.length; i++) {
      const a = c[i - 1], b = c[i];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const f = (d - len) / d;
      b.x -= dx * f; b.y -= dy * f;
    }
  }
}

/**
 * CẤP 1 — 100% Procedural Hi-Res Pixel Art Rasterizer (160x210 native pixel grid)
 * + Automated 1px #0c0a14 Ink Outline Pass + Realtime Directional Rim-Light Normal Pass!
 */
export class Tier1PixelRenderer {
  private readonly pw = 160;
  private readonly ph = 210;
  private buf = document.createElement('canvas');
  private bctx: CanvasRenderingContext2D;
  private cape = makeChain(7, 66, 72);
  private hair = makeChain(6, 70, 50);

  constructor() {
    this.buf.width = this.pw;
    this.buf.height = this.ph;
    this.bctx = this.buf.getContext('2d', { willReadFrequently: true })!;
  }

  private drawCapsule(ctx: CanvasRenderingContext2D, a: Vec2, b: Vec2, w1: number, w2: number, col: string, hi: string): void {
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(a.x + nx * w1, a.y + ny * w1);
    ctx.lineTo(b.x + nx * w2, b.y + ny * w2);
    ctx.lineTo(b.x - nx * w2, b.y - ny * w2);
    ctx.lineTo(a.x - nx * w1, a.y - ny * w1);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath(); ctx.arc(a.x, a.y, w1, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(b.x, b.y, w2, 0, Math.PI * 2); ctx.fill();
    // Lit highlight strip along top-front edge
    ctx.strokeStyle = hi;
    ctx.lineWidth = Math.max(1.5, w1 * 0.45);
    ctx.beginPath();
    ctx.moveTo(a.x + nx * (w1 * 0.45), a.y + ny * (w1 * 0.45));
    ctx.lineTo(b.x + nx * (w2 * 0.45), b.y + ny * (w2 * 0.45));
    ctx.stroke();
  }

  private applyPixelOutlineAndRimLight(lightDirX: number, lightDirY: number, isDay: boolean, flash: number): void {
    const img = this.bctx.getImageData(0, 0, this.pw, this.ph);
    const src = new Uint8ClampedArray(img.data);
    const d = img.data;
    const w = this.pw, h = this.ph;
    const lx = lightDirX > 0.25 ? 1 : (lightDirX < -0.25 ? -1 : 0);
    const ly = lightDirY > 0.25 ? 1 : (lightDirY < -0.25 ? -1 : 0);

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        const a = src[i + 3];
        if (a < 80) {
          // Transparent pixel -> crisp 1px #0c0a14 ink outline if touching any opaque pixel!
          const adj =
            src[((y - 1) * w + x) * 4 + 3] > 120 ||
            src[((y + 1) * w + x) * 4 + 3] > 120 ||
            src[(y * w + x - 1) * 4 + 3] > 120 ||
            src[(y * w + x + 1) * 4 + 3] > 120;
          if (adj) {
            d[i] = 12; d[i + 1] = 10; d[i + 2] = 20; d[i + 3] = 255;
          } else {
            d[i + 3] = 0;
          }
          continue;
        }
        // Quantize alpha hard to 255 for crisp pixel art (0 blurry anti-aliased fringe!)
        d[i + 3] = 255;
        // Directional Normal Rim-Light pass: check if neighbor toward light is empty!
        const nx = Math.max(0, Math.min(w - 1, x + lx));
        const ny = Math.max(0, Math.min(h - 1, y + ly));
        const litEdge = src[(ny * w + nx) * 4 + 3] < 80;
        const sx = Math.max(0, Math.min(w - 1, x - lx));
        const sy = Math.max(0, Math.min(h - 1, y - ly));
        const shadEdge = src[(sy * w + sx) * 4 + 3] < 80;
        if (litEdge) {
          const boost = isDay ? 38 : 54 + flash * 35;
          d[i] = Math.min(255, src[i] + boost);
          d[i + 1] = Math.min(255, src[i + 1] + boost * 0.9);
          d[i + 2] = Math.min(255, src[i + 2] + (isDay ? boost * 0.7 : boost * 0.4));
        } else if (shadEdge && !isDay) {
          d[i] = Math.round(src[i] * 0.72);
          d[i + 1] = Math.round(src[i + 1] * 0.76);
          d[i + 2] = Math.min(255, Math.round(src[i + 2] * 0.88 + 8));
        }
      }
    }
    this.bctx.putImageData(img, 0, 0);
  }

  render(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    pose: MasterPose,
    outfit: OutfitPalette,
    weapon: WeaponKind,
    time: number,
    isDay: boolean,
    showSkeleton: boolean,
  ): void {
    // 1. Draw atmospheric Xianxia backdrop at target canvas res
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    if (isDay) {
      bg.addColorStop(0, '#1e3c4e'); bg.addColorStop(0.6, '#2b5954'); bg.addColorStop(1, '#142624');
    } else {
      bg.addColorStop(0, '#070b16'); bg.addColorStop(0.6, '#101a32'); bg.addColorStop(1, '#080e1d');
    }
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    const floorScrY = Math.round(h * 0.86);
    const lAng = time * 1.45;
    const lx = w * 0.5 + Math.cos(lAng) * w * 0.30;
    const ly = floorScrY - h * 0.44 + Math.sin(lAng) * h * 0.16;

    // Lantern glow pool
    const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, h * 0.42);
    lg.addColorStop(0, isDay ? 'rgba(254, 249, 195, 0.25)' : 'rgba(251, 191, 36, 0.30)');
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, w, h);

    // Pixel stone floor
    ctx.fillStyle = isDay ? '#2b473d' : '#141f34';
    ctx.fillRect(0, floorScrY, w, h - floorScrY);
    ctx.fillStyle = outfit.glow;
    ctx.fillRect(0, floorScrY, w, 2);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
    ctx.beginPath(); ctx.ellipse(w * 0.5, floorScrY + 3, w * 0.14, 7, 0, 0, Math.PI * 2); ctx.fill();

    // 2. Rasterize 1:6 Hero onto 160x210 Native Pixel Buffer!
    const b = this.bctx;
    b.clearRect(0, 0, this.pw, this.ph);
    b.imageSmoothingEnabled = false;

    const PPM = 84;
    const cx = 76, fy = 186;
    const toPx = (mx: number, my: number): Vec2 => ({ x: cx + mx * PPM, y: fy - my * PPM });

    const pelvis = toPx(pose.pelvisX, pose.pelvisY);
    const torsoAng = pose.pelvisPitch + pose.spinePitch;
    const shCenter: Vec2 = { x: pelvis.x + Math.sin(torsoAng) * 38, y: pelvis.y - Math.cos(torsoAng) * 38 };
    const neck: Vec2 = { x: pelvis.x + Math.sin(torsoAng) * 45, y: pelvis.y - Math.cos(torsoAng) * 45 };
    const head: Vec2 = { x: neck.x + Math.sin(torsoAng + pose.headPitch) * 14, y: neck.y - Math.cos(torsoAng + pose.headPitch) * 14 };

    // 3D yaw subtly shifts near/far shoulders horizontally!
    const yawShift = Math.cos(pose.spineYaw) * 8;
    const shF: Vec2 = { x: shCenter.x - yawShift, y: shCenter.y + 3 };
    const shB: Vec2 = { x: shCenter.x + yawShift, y: shCenter.y + 2 };
    const hipF: Vec2 = { x: pelvis.x - 5, y: pelvis.y + 4 };
    const hipB: Vec2 = { x: pelvis.x + 5, y: pelvis.y + 4 };

    const legF = solveIK2D(hipF.x, hipF.y, toPx(pose.footF.x, pose.footF.y).x, toPx(pose.footF.x, pose.footF.y).y - 6, 36, 35, -1);
    const legB = solveIK2D(hipB.x, hipB.y, toPx(pose.footB.x, pose.footB.y).x, toPx(pose.footB.x, pose.footB.y).y - 6, 36, 35, -1);
    const armF = solveIK2D(shF.x, shF.y, toPx(pose.handF.x, pose.handF.y).x, toPx(pose.handF.x, pose.handF.y).y, 24, 24, pose.elbowFBend);
    const armB = solveIK2D(shB.x, shB.y, toPx(pose.handB.x, pose.handB.y).x, toPx(pose.handB.x, pose.handB.y).y, 24, 24, pose.elbowBBend);

    stepChain(this.cape, shF.x - 4, shF.y + 2, 10, pose.windX * 1.4, 1.5);
    stepChain(this.hair, head.x - 5, head.y - 4, 7.5, pose.windX * 1.2, 1.2);

    b.save();
    if (pose.wholeFlip !== 0) {
      b.translate(pelvis.x, pelvis.y);
      b.rotate(pose.wholeFlip);
      b.translate(-pelvis.x, -pelvis.y);
    }

    // Back Verlet Cape & Hair Tail
    b.lineCap = 'round';
    b.strokeStyle = outfit.cape; b.lineWidth = 10;
    b.beginPath(); this.cape.forEach((p, i) => (i === 0 ? b.moveTo(p.x, p.y) : b.lineTo(p.x, p.y))); b.stroke();
    b.strokeStyle = outfit.capeTrim; b.lineWidth = 2;
    b.beginPath(); b.moveTo(this.cape[5].x, this.cape[5].y); b.lineTo(this.cape[6].x, this.cape[6].y); b.stroke();

    b.strokeStyle = outfit.hair; b.lineWidth = 6;
    b.beginPath(); this.hair.forEach((p, i) => (i === 0 ? b.moveTo(p.x, p.y) : b.lineTo(p.x, p.y))); b.stroke();

    // Far Arm
    this.drawCapsule(b, armB.root, armB.mid, 4.5, 4, outfit.robeSh, outfit.robe);
    this.drawCapsule(b, armB.mid, armB.end, 3.8, 3, outfit.wrap, outfit.skin);

    // Far Leg (Thigh -> Shin -> Boot)
    this.drawCapsule(b, legB.root, legB.mid, 6.5, 5, outfit.pantsSh, outfit.pants);
    this.drawCapsule(b, legB.mid, legB.end, 4.8, 3.5, outfit.wrap, outfit.pants);
    b.save(); b.translate(legB.end.x, legB.end.y); b.rotate(pose.footBPitch);
    b.fillStyle = outfit.boot; b.fillRect(-4, -1, 13, 6); b.restore();

    // Near Leg
    this.drawCapsule(b, legF.root, legF.mid, 6.8, 5.2, outfit.pants, outfit.robeSh);
    this.drawCapsule(b, legF.mid, legF.end, 5, 3.6, outfit.wrap, outfit.robe);
    b.save(); b.translate(legF.end.x, legF.end.y); b.rotate(pose.footFPitch);
    b.fillStyle = outfit.boot; b.fillRect(-4, -1, 14, 6); b.restore();

    // Torso (Crossed Lapel Xianxia Tunic + Sash + Tunic Hem!)
    b.save();
    b.translate(pelvis.x, pelvis.y);
    b.rotate(torsoAng);
    // Flowing skirt hem flaps
    b.fillStyle = outfit.robeSh; b.fillRect(-11, -2, 22, 22);
    b.fillStyle = outfit.robe; b.fillRect(-10, -2, 16, 20);
    // Chest
    b.fillStyle = outfit.robe;
    b.beginPath(); b.moveTo(-12, -40); b.lineTo(13, -40); b.lineTo(10, 0); b.lineTo(-10, 0); b.closePath(); b.fill();
    b.fillStyle = outfit.robeHi; b.fillRect(-10, -39, 9, 34);
    // Crossed V-collar lapel
    b.strokeStyle = outfit.inner; b.lineWidth = 3.5;
    b.beginPath(); b.moveTo(-7, -40); b.lineTo(5, -14); b.moveTo(8, -40); b.lineTo(0, -24); b.stroke();
    b.strokeStyle = outfit.trim; b.lineWidth = 1.5;
    b.beginPath(); b.moveTo(-5, -40); b.lineTo(6, -15); b.stroke();
    // Waist sash & jade knot
    b.fillStyle = outfit.sash; b.fillRect(-11, -6, 22, 7);
    b.fillStyle = outfit.trim; b.fillRect(-2, -6, 5, 13);
    if (outfit.hasPauldrons) {
      b.fillStyle = outfit.robeHi; b.fillRect(-16, -42, 10, 9); b.fillRect(7, -42, 10, 9);
      b.fillStyle = outfit.trim; b.fillRect(-16, -34, 10, 2); b.fillRect(7, -34, 10, 2);
    }
    // Pendulum Gourd
    if (outfit.hasGourd) {
      b.save(); b.translate(-8, -2); b.rotate(pose.gourdSwing);
      b.fillStyle = '#9a5b2c';
      b.beginPath(); b.arc(0, 6, 4.5, 0, Math.PI * 2); b.arc(0, 12, 6, 0, Math.PI * 2); b.fill();
      b.fillStyle = '#d98a4a'; b.fillRect(-2, 10, 3, 4);
      b.restore();
    }
    b.restore();

    // Sculpted 1:6 Anime-Pixel Head + Animated Face + Hat!
    b.save();
    b.translate(head.x, head.y);
    b.rotate(torsoAng * 0.4 + pose.headPitch);
    // Neck & jawline
    b.fillStyle = outfit.skinSh; b.fillRect(-3, 5, 6, 8);
    b.fillStyle = outfit.skin;
    b.beginPath(); b.arc(1, -1, 10, 0, Math.PI * 2); b.fill();
    b.fillRect(-2, 2, 10, 7);
    // Hair volume + spiky bangs
    b.fillStyle = outfit.hair;
    b.beginPath(); b.arc(-2, -4, 11, 0, Math.PI * 2); b.fill();
    b.fillRect(-11, -6, 7, 13);
    b.beginPath(); b.moveTo(-4, -14); b.lineTo(12, -10); b.lineTo(10, -2); b.lineTo(4, -5); b.closePath(); b.fill();
    b.fillStyle = outfit.hairHi; b.fillRect(-6, -12, 8, 3);
    // Animated Eyes + Furrowed Sword Brow!
    if (pose.blink < 0.6) {
      b.fillStyle = '#ffffff'; b.fillRect(3, -3, 6, 3);
      b.fillStyle = outfit.eye; b.fillRect(5, -3, 3, 3);
      b.fillStyle = outfit.eyeHi; b.fillRect(6, -3, 1, 1);
    } else {
      b.fillStyle = '#18141e'; b.fillRect(3, -1, 6, 1);
    }
    b.strokeStyle = outfit.hair; b.lineWidth = 1.6;
    b.beginPath(); b.moveTo(2, -5 - pose.browFurrow); b.lineTo(10, -5 + pose.browFurrow * 1.5); b.stroke();
    if (pose.mouthOpen > 0.3) { b.fillStyle = '#7f1d1d'; b.fillRect(5, 3, 3, 2); }
    // Hat / Crown / Bamboo Hat
    if (outfit.hatStyle === 'band') {
      b.fillStyle = '#e2e8f0'; b.fillRect(-10, -10, 21, 3);
    } else if (outfit.hatStyle === 'crown' || outfit.hatStyle === 'helm') {
      b.fillStyle = outfit.trim; b.fillRect(-6, -19, 10, 7);
      b.fillStyle = outfit.glow; b.fillRect(-3, -17, 4, 3);
    } else if (outfit.hatStyle === 'bamboo') {
      b.fillStyle = '#5c4028';
      b.beginPath(); b.moveTo(-24, -7); b.lineTo(25, -7); b.lineTo(1, -21); b.closePath(); b.fill();
      b.fillStyle = outfit.trim; b.fillRect(-24, -8, 49, 2);
    }
    b.restore();

    // Weapon Layer (Kiếm / Cung + Live Bowstring / 2-Hand Locked Giáo!)
    this.drawPixelWeapon(b, pose, outfit, weapon, armF.end, armB.end);

    // Near Arm (drawn over grip)
    this.drawCapsule(b, armF.root, armF.mid, 5, 4.2, outfit.robe, outfit.robeHi);
    this.drawCapsule(b, armF.mid, armF.end, 4, 3.2, outfit.wrap, outfit.skin);

    b.restore();

    // 3. Automated 1px Ink Outline + Dynamic Directional Rim-Light Pass!
    const ldx = lx - w * 0.5, ldy = ly - (floorScrY - h * 0.42);
    const ldLen = Math.hypot(ldx, ldy) || 1;
    this.applyPixelOutlineAndRimLight(ldx / ldLen, ldy / ldLen, isDay, pose.slashArc);

    // 4. Upscale Crisp Nearest-Neighbor Pixel Buffer onto Main Canvas!
    const scale = Math.min(w / this.pw, (h * 0.92) / this.ph);
    const dw = Math.round(this.pw * scale), dh = Math.round(this.ph * scale);
    const dx = Math.round((w - dw) * 0.5), dy = Math.round(floorScrY - fy * scale);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.buf, dx, dy, dw, dh);

    // 5. Mức 2 Luminous Slash / Arrow Energy VFX overlay!
    this.drawVfxOverlay(ctx, pose, outfit, weapon, dx + armF.end.x * scale, dy + armF.end.y * scale, dx + armB.end.x * scale, dy + armB.end.y * scale, scale);

    if (showSkeleton) {
      this.drawSkeleton(ctx, [pelvis, shCenter, neck, head, legF.root, legF.mid, legF.end, legB.root, legB.mid, legB.end, armF.root, armF.mid, armF.end, armB.root, armB.mid, armB.end], dx, dy, scale);
    }
  }

  private drawPixelWeapon(b: CanvasRenderingContext2D, pose: MasterPose, outfit: OutfitPalette, weapon: WeaponKind, handF: Vec2, handB: Vec2): void {
    if (weapon === 'sword') {
      b.save();
      b.translate(handF.x, handF.y);
      b.rotate(pose.swordPitch);
      b.fillStyle = outfit.trim; b.fillRect(-6, -3, 12, 4); // crossguard
      b.fillStyle = '#475569'; b.fillRect(-2, 1, 4, 11);   // hilt
      b.fillStyle = '#cbd5e1'; b.fillRect(-3, -64, 6, 61); // blade
      b.fillStyle = outfit.glowCore; b.fillRect(-1, -66, 2, 62);
      b.restore();
    } else if (weapon === 'bow') {
      const gx = handB.x, gy = handB.y;
      const topN: Vec2 = { x: gx - 10, y: gy - 42 };
      const botN: Vec2 = { x: gx - 10, y: gy + 42 };
      const midX = (topN.x + botN.x) * 0.5, midY = (topN.y + botN.y) * 0.5;
      const pull: Vec2 = { x: midX + (handF.x - midX) * pose.bowDraw, y: midY + (handF.y - midY) * pose.bowDraw };
      // Recurve wooden/jade bow limbs
      b.strokeStyle = outfit.id === 'qingyun' ? '#2dd4bf' : '#8c5a32';
      b.lineWidth = 4;
      b.beginPath(); b.moveTo(topN.x, topN.y); b.quadraticCurveTo(gx + 14, gy - 20, gx + 2, gy); b.quadraticCurveTo(gx + 14, gy + 20, botN.x, botN.y); b.stroke();
      // Live taut stretching bowstring
      b.strokeStyle = '#fef9c3'; b.lineWidth = 1.5;
      b.beginPath(); b.moveTo(topN.x, topN.y); b.lineTo(pull.x, pull.y); b.lineTo(botN.x, botN.y); b.stroke();
      if (pose.showArrow) {
        b.strokeStyle = outfit.glowCore; b.lineWidth = 2;
        b.beginPath(); b.moveTo(pull.x, pull.y); b.lineTo(gx + 22, gy); b.stroke();
        b.fillStyle = outfit.glow; b.fillRect(gx + 19, gy - 3, 7, 6);
      }
    } else {
      // 2-Hand Locked Dragon Spear!
      const ang = pose.spearSpin ?? Math.atan2(handB.y - handF.y, handB.x - handF.x);
      const ax = (handF.x + handB.x) * 0.5, ay = (handF.y + handB.y) * 0.5;
      b.save();
      b.translate(ax, ay);
      b.rotate(ang);
      b.fillStyle = '#475569'; b.fillRect(-54, -2, 108, 4);
      b.fillStyle = '#ef4444'; b.fillRect(36, 1, 14, 7); // crimson tassel
      b.fillStyle = outfit.glow;
      b.beginPath(); b.moveTo(50, -5); b.lineTo(76, 0); b.lineTo(50, 5); b.closePath(); b.fill();
      b.fillStyle = '#ffffff'; b.fillRect(54, -1, 16, 2);
      b.restore();
    }
  }

  private drawVfxOverlay(
    ctx: CanvasRenderingContext2D, pose: MasterPose, outfit: OutfitPalette, weapon: WeaponKind,
    hx: number, hy: number, bx: number, by: number, scale: number,
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (pose.slashArc > 0.05) {
      ctx.globalAlpha = Math.min(1, pose.slashArc);
      ctx.strokeStyle = outfit.glow;
      ctx.lineWidth = 10 * scale * 0.55;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (pose.slashKind === 'lunge') {
        ctx.moveTo(hx - 10, hy); ctx.lineTo(hx + 78 * scale * 0.55, hy);
      } else {
        ctx.arc(hx - 12, hy - 8, 46 * scale * 0.55, -1.6, 1.1);
      }
      ctx.stroke();
      ctx.strokeStyle = outfit.glowCore;
      ctx.lineWidth = 3 * scale * 0.55;
      ctx.stroke();
    }
    if (weapon === 'bow' && pose.arrowFly > 0.01) {
      const arrows = pose.move === 'skill' ? [-0.14, 0, 0.14] : [0];
      for (const a of arrows) {
        const dist = pose.arrowFly * 220 * scale * 0.55;
        const ax = bx + Math.cos(a) * dist, ay = by + Math.sin(a) * dist;
        ctx.strokeStyle = outfit.glow; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(ax - Math.cos(a) * 42, ay - Math.sin(a) * 42); ctx.lineTo(ax, ay); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawSkeleton(ctx: CanvasRenderingContext2D, pts: Vec2[], ox: number, oy: number, s: number): void {
    ctx.save();
    ctx.fillStyle = '#fde047';
    for (const p of pts) {
      ctx.beginPath(); ctx.arc(ox + p.x * s, oy + p.y * s, 3.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}
