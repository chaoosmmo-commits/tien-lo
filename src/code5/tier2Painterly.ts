import { MasterPose, solveIK2D, Vec2 } from './choreography';
import { OutfitPalette, WeaponKind } from './types';

interface VNode { x: number; y: number; ox: number; oy: number }

function makeChain(n: number, x: number, y: number): VNode[] {
  return Array.from({ length: n }, (_, i) => ({ x: x - i * 12, y: y + i * 10, ox: x - i * 12, oy: y + i * 10 }));
}

function stepChain(c: VNode[], ax: number, ay: number, len: number, wx: number, gy: number): void {
  if (Math.hypot(ax - c[0].x, ay - c[0].y) > 55) {
    for (let i = 0; i < c.length; i++) {
      c[i].x = ax - i * len * 0.65;
      c[i].y = ay + i * len * 0.75;
      c[i].ox = c[i].x;
      c[i].oy = c[i].y;
    }
    return;
  }
  c[0].x = ax; c[0].y = ay;
  for (let i = 1; i < c.length; i++) {
    const p = c[i];
    const vx = (p.x - p.ox) * 0.86, vy = (p.y - p.oy) * 0.86;
    p.ox = p.x; p.oy = p.y;
    p.x += vx + wx; p.y += vy + gy;
  }
  for (let it = 0; it < 4; it++) {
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
 * CẤP 2 — HD-2D Painterly Vector + Bézier Cloth/Sleeve Mesh Deformation (Nine Sols / Hollow Knight style).
 * 100% Code, resolution-independent 4K crisp, organic zero-seam limb deformation & expressive animated face!
 */
export class Tier2PainterlyRenderer {
  private capeTop = makeChain(8, 120, 120);
  private capeBot = makeChain(8, 130, 140);
  private hairMain = makeChain(7, 120, 80);
  private ribbon = makeChain(7, 115, 76);

  /** Smooth Bézier limb skin wrapping root -> mid -> end with ZERO rigid hinge gap! */
  private drawOrganicLimb(
    ctx: CanvasRenderingContext2D,
    root: Vec2,
    mid: Vec2,
    end: Vec2,
    r0: number,
    r1: number,
    r2: number,
    colA: string,
    colB: string,
    rimCol: string,
    flaredSleeve = false,
  ): void {
    const a1 = Math.atan2(mid.y - root.y, mid.x - root.x);
    const a2 = Math.atan2(end.y - mid.y, end.x - mid.x);
    const am = Math.atan2(Math.sin(a1) + Math.sin(a2), Math.cos(a1) + Math.cos(a2));
    const n1 = { x: -Math.sin(a1), y: Math.cos(a1) };
    const nm = { x: -Math.sin(am), y: Math.cos(am) };
    const n2 = { x: -Math.sin(a2), y: Math.cos(a2) };
    const cuff = flaredSleeve ? r2 * 2.1 : r2;

    const grad = ctx.createLinearGradient(root.x, root.y, end.x, end.y);
    grad.addColorStop(0, colA);
    grad.addColorStop(1, colB);

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(root.x + n1.x * r0, root.y + n1.y * r0);
    ctx.quadraticCurveTo(mid.x + nm.x * r1 * 1.15, mid.y + nm.y * r1 * 1.15, end.x + n2.x * cuff, end.y + n2.y * cuff);
    ctx.lineTo(end.x - n2.x * r2, end.y - n2.y * r2);
    ctx.quadraticCurveTo(mid.x - nm.x * r1 * 1.05, mid.y - nm.y * r1 * 1.05, root.x - n1.x * r0, root.y - n1.y * r0);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#0c0a14';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Subtle painterly Rim-Light stroke along upper-front contour
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(root.x + n1.x * (r0 - 1.5), root.y + n1.y * (r0 - 1.5));
    ctx.quadraticCurveTo(mid.x + nm.x * (r1 - 1), mid.y + nm.y * (r1 - 1), end.x + n2.x * (cuff - 2), end.y + n2.y * (cuff - 2));
    ctx.stroke();
    ctx.restore();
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
    ctx.imageSmoothingEnabled = true;
    const floorY = h * 0.86;
    const cx = w * 0.5;
    const PPM = Math.min(w * 0.42, h * 0.41);

    // 1. Sumi-e Painterly Atmospheric Backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    if (isDay) {
      bg.addColorStop(0, '#1b3847'); bg.addColorStop(0.55, '#2b5b55'); bg.addColorStop(1, '#122422');
    } else {
      bg.addColorStop(0, '#070b17'); bg.addColorStop(0.55, '#121d38'); bg.addColorStop(1, '#070c19');
    }
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // Misty Ink Moon & Silhouetted Mountains
    ctx.fillStyle = isDay ? 'rgba(254, 249, 195, 0.22)' : 'rgba(186, 230, 253, 0.14)';
    ctx.beginPath(); ctx.arc(w * 0.76, h * 0.22, h * 0.11, 0, Math.PI * 2); ctx.fill();

    // Orbiting Spirit Lantern Light Pool
    const lAng = time * 1.45;
    const lx = cx + Math.cos(lAng) * w * 0.30;
    const ly = floorY - h * 0.45 + Math.sin(lAng) * h * 0.14;
    const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, h * 0.46);
    lg.addColorStop(0, 'rgba(251, 191, 36, 0.30)');
    lg.addColorStop(0.5, 'rgba(45, 212, 191, 0.08)');
    lg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = lg; ctx.fillRect(0, 0, w, h);

    // Floor & Jade Qi Pedestal Ring
    ctx.fillStyle = isDay ? '#223b33' : '#101a2e';
    ctx.fillRect(0, floorY, w, h - floorY);
    ctx.strokeStyle = outfit.glow; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, floorY); ctx.lineTo(w, floorY); ctx.stroke();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
    ctx.beginPath(); ctx.ellipse(cx, floorY + 4, PPM * 0.42, 8, 0, 0, Math.PI * 2); ctx.fill();

    const toS = (mx: number, my: number): Vec2 => ({ x: cx + mx * PPM, y: floorY - my * PPM });
    const pelvis = toS(pose.pelvisX, pose.pelvisY);
    const torsoAng = pose.pelvisPitch + pose.spinePitch;
    const u = PPM / 100; // scaling unit relative to 100px = 1 meter

    const shCenter: Vec2 = { x: pelvis.x + Math.sin(torsoAng) * 44 * u, y: pelvis.y - Math.cos(torsoAng) * 44 * u };
    const neck: Vec2 = { x: pelvis.x + Math.sin(torsoAng) * 53 * u, y: pelvis.y - Math.cos(torsoAng) * 53 * u };
    const head: Vec2 = { x: neck.x + Math.sin(torsoAng + pose.headPitch) * 16 * u, y: neck.y - Math.cos(torsoAng + pose.headPitch) * 16 * u };

    const yawX = Math.cos(pose.spineYaw) * 11 * u;
    const shF: Vec2 = { x: shCenter.x - yawX, y: shCenter.y + 3 * u };
    const shB: Vec2 = { x: shCenter.x + yawX, y: shCenter.y + 2 * u };
    const hipF: Vec2 = { x: pelvis.x - 6 * u, y: pelvis.y + 4 * u };
    const hipB: Vec2 = { x: pelvis.x + 6 * u, y: pelvis.y + 4 * u };

    const legF = solveIK2D(hipF.x, hipF.y, toS(pose.footF.x, pose.footF.y).x, toS(pose.footF.x, pose.footF.y).y - 7 * u, 44 * u, 43 * u, -1);
    const legB = solveIK2D(hipB.x, hipB.y, toS(pose.footB.x, pose.footB.y).x, toS(pose.footB.x, pose.footB.y).y - 7 * u, 44 * u, 43 * u, -1);
    const armF = solveIK2D(shF.x, shF.y, toS(pose.handF.x, pose.handF.y).x, toS(pose.handF.x, pose.handF.y).y, 30 * u, 29 * u, pose.elbowFBend);
    const armB = solveIK2D(shB.x, shB.y, toS(pose.handB.x, pose.handB.y).x, toS(pose.handB.x, pose.handB.y).y, 30 * u, 29 * u, pose.elbowBBend);

    // Verlet Silk Cape + Hair Tail + Headband Ribbon
    stepChain(this.capeTop, shF.x - 5 * u, shF.y + 2 * u, 13 * u, pose.windX * 2.2 * u, 2.0 * u);
    stepChain(this.capeBot, shF.x + 3 * u, shF.y + 10 * u, 13.5 * u, pose.windX * 1.9 * u, 2.3 * u);
    stepChain(this.hairMain, head.x - 7 * u, head.y - 6 * u, 9.5 * u, pose.windX * 1.8 * u, 1.5 * u);
    stepChain(this.ribbon, head.x - 9 * u, head.y - 9 * u, 8.5 * u, pose.windX * 2.5 * u, 0.9 * u);

    ctx.save();
    if (pose.wholeFlip !== 0) {
      ctx.translate(pelvis.x, pelvis.y);
      ctx.rotate(pose.wholeFlip);
      ctx.translate(-pelvis.x, -pelvis.y);
    }

    // Layer 0: Flowing Verlet Silk Cape & Multi-Strand Hair
    this.drawVerletCloth(ctx, outfit, u);

    // Layer 1: Far Arm (Organic Deforming Sleeve)
    this.drawOrganicLimb(ctx, armB.root, armB.mid, armB.end, 7 * u, 5.5 * u, 4.5 * u, outfit.robeSh, outfit.wrap, outfit.robeHi, outfit.id === 'qingyun');

    // Layer 2: Far Leg + Boot
    this.drawOrganicLimb(ctx, legB.root, legB.mid, legB.end, 9 * u, 7 * u, 4.5 * u, outfit.pantsSh, outfit.wrap, outfit.pants);
    this.drawBoot(ctx, legB.end, pose.footBPitch, outfit.boot, outfit.trim, u);

    // Layer 3: Near Leg + Boot
    this.drawOrganicLimb(ctx, legF.root, legF.mid, legF.end, 9.5 * u, 7.2 * u, 4.8 * u, outfit.pants, outfit.wrap, outfit.robeHi);
    this.drawBoot(ctx, legF.end, pose.footFPitch, outfit.boot, outfit.trim, u);

    // Layer 4: Sculpted Layered Xianxia Torso, Flowing Hem & Gourd Pendulum
    this.drawPainterlyTorso(ctx, pelvis, torsoAng, pose, outfit, u);

    // Layer 5: Expressive Painterly Head (Blinking Eyes, Glowing Iris, Furrowed Brows, Hair & Hat!)
    this.drawExpressiveHead(ctx, head, torsoAng * 0.45 + pose.headPitch, pose, outfit, u);

    // Layer 6: Weapon (Painterly Sword / Recurve Bow + Live String / 2-Hand Locked Spear!)
    this.drawPainterlyWeapon(ctx, pose, outfit, weapon, armF.end, armB.end, u);

    // Layer 7: Near Arm (Organic Deforming Sleeve wrapping seamlessly over elbow!)
    this.drawOrganicLimb(ctx, armF.root, armF.mid, armF.end, 7.5 * u, 6 * u, 4.5 * u, outfit.robe, outfit.wrap, outfit.robeHi, outfit.id === 'qingyun');
    // Hand palm gripping weapon cleanly
    ctx.fillStyle = outfit.skin; ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(armF.end.x, armF.end.y, 4.4 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.restore();

    // Layer 8: Tapered Calligraphy Ink-Energy Slash Ribbon & Flying Arrows!
    this.drawPainterlyVfx(ctx, pose, outfit, weapon, armF.end, armB.end, u);

    if (showSkeleton) {
      const joints = [pelvis, shCenter, neck, head, legF.root, legF.mid, legF.end, legB.root, legB.mid, legB.end, armF.root, armF.mid, armF.end, armB.root, armB.mid, armB.end];
      ctx.save();
      ctx.strokeStyle = '#22d3ee'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pelvis.x, pelvis.y); ctx.lineTo(shCenter.x, shCenter.y); ctx.lineTo(head.x, head.y);
      ctx.moveTo(armF.root.x, armF.root.y); ctx.lineTo(armF.mid.x, armF.mid.y); ctx.lineTo(armF.end.x, armF.end.y);
      ctx.moveTo(legF.root.x, legF.root.y); ctx.lineTo(legF.mid.x, legF.mid.y); ctx.lineTo(legF.end.x, legF.end.y);
      ctx.stroke();
      for (const p of joints) {
        ctx.fillStyle = '#fde047'; ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawVerletCloth(ctx: CanvasRenderingContext2D, outfit: OutfitPalette, u: number): void {
    // Painterly flowing Cape polygon
    ctx.save();
    const cg = ctx.createLinearGradient(this.capeTop[0].x, this.capeTop[0].y, this.capeTop[7].x, this.capeTop[7].y);
    cg.addColorStop(0, outfit.cape); cg.addColorStop(1, outfit.inner);
    ctx.beginPath();
    ctx.moveTo(this.capeTop[0].x, this.capeTop[0].y);
    for (let i = 1; i < this.capeTop.length; i++) ctx.lineTo(this.capeTop[i].x, this.capeTop[i].y);
    for (let i = this.capeBot.length - 1; i >= 0; i--) ctx.lineTo(this.capeBot[i].x, this.capeBot[i].y);
    ctx.closePath();
    ctx.fillStyle = cg; ctx.fill();
    ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.strokeStyle = outfit.capeTrim; ctx.lineWidth = 3 * u;
    ctx.beginPath(); ctx.moveTo(this.capeTop[7].x, this.capeTop[7].y); ctx.lineTo(this.capeBot[7].x, this.capeBot[7].y); ctx.stroke();

    // Flowing hair tail + ribbon
    const drawStrand = (pts: VNode[], width: number, col: string) => {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = width + 4;
      ctx.beginPath(); pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y))); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = width; ctx.stroke();
    };
    drawStrand(this.hairMain, 9 * u, outfit.hair);
    drawStrand(this.ribbon, 3.6 * u, outfit.trim);
    ctx.restore();
  }

  private drawBoot(ctx: CanvasRenderingContext2D, ankle: Vec2, pitch: number, col: string, trim: string, u: number): void {
    ctx.save();
    ctx.translate(ankle.x, ankle.y);
    ctx.rotate(pitch);
    ctx.fillStyle = col; ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-6 * u, -2 * u); ctx.lineTo(13 * u, 2 * u); ctx.lineTo(14 * u, 7 * u); ctx.lineTo(-6 * u, 7 * u);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = trim; ctx.fillRect(-5 * u, -1 * u, 9 * u, 2 * u);
    ctx.restore();
  }

  private drawPainterlyTorso(ctx: CanvasRenderingContext2D, pelvis: Vec2, ang: number, pose: MasterPose, outfit: OutfitPalette, u: number): void {
    ctx.save();
    ctx.translate(pelvis.x, pelvis.y);
    ctx.rotate(ang);

    // Layered Curved Tunic Skirt Hem (sways smoothly with wind!)
    const sway = pose.windX * 9 * u;
    ctx.fillStyle = outfit.robeSh; ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-13 * u, 0); ctx.quadraticCurveTo(-18 * u + sway, 18 * u, -14 * u + sway * 1.4, 34 * u);
    ctx.lineTo(14 * u + sway * 0.6, 30 * u); ctx.quadraticCurveTo(16 * u, 14 * u, 13 * u, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Sculpted Chest Gradient
    const tg = ctx.createLinearGradient(-14 * u, -46 * u, 16 * u, 0);
    tg.addColorStop(0, outfit.robeHi); tg.addColorStop(0.55, outfit.robe); tg.addColorStop(1, outfit.robeSh);
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(-15 * u, -46 * u); ctx.quadraticCurveTo(0, -50 * u, 16 * u, -45 * u);
    ctx.lineTo(12 * u, 2 * u); ctx.lineTo(-12 * u, 2 * u);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Crossed Xianxia Collar & Golden Trim Embroidery
    ctx.strokeStyle = outfit.inner; ctx.lineWidth = 5 * u;
    ctx.beginPath(); ctx.moveTo(-8 * u, -47 * u); ctx.lineTo(7 * u, -14 * u); ctx.moveTo(9 * u, -46 * u); ctx.lineTo(1 * u, -26 * u); ctx.stroke();
    ctx.strokeStyle = outfit.trim; ctx.lineWidth = 2 * u;
    ctx.beginPath(); ctx.moveTo(-5 * u, -47 * u); ctx.lineTo(8 * u, -15 * u); ctx.stroke();

    // Sash & Jade Pendant
    ctx.fillStyle = outfit.sash; ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 2.2;
    ctx.fillRect(-13 * u, -7 * u, 26 * u, 9 * u); ctx.strokeRect(-13 * u, -7 * u, 26 * u, 9 * u);
    ctx.fillStyle = outfit.glow;
    ctx.beginPath(); ctx.arc(3 * u, 5 * u, 4 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Optional Layered Pauldrons
    if (outfit.hasPauldrons) {
      ctx.fillStyle = outfit.robeHi;
      ctx.beginPath(); ctx.ellipse(-15 * u, -42 * u, 10 * u, 7 * u, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(15 * u, -42 * u, 9 * u, 6 * u, 0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    // Swinging Carved Wooden Gourd Pendulum
    if (outfit.hasGourd) {
      ctx.save(); ctx.translate(-10 * u, -2 * u); ctx.rotate(pose.gourdSwing);
      const gg = ctx.createRadialGradient(-2 * u, 11 * u, 1, 0, 11 * u, 9 * u);
      gg.addColorStop(0, '#e59a54'); gg.addColorStop(1, '#7c421a');
      ctx.fillStyle = gg; ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 6 * u, 5 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 14 * u, 7.5 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawExpressiveHead(ctx: CanvasRenderingContext2D, head: Vec2, ang: number, pose: MasterPose, outfit: OutfitPalette, u: number): void {
    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(ang);

    // Neck + Sculpted Anime-Xianxia Face Contour
    ctx.fillStyle = outfit.skinSh; ctx.fillRect(-4 * u, 7 * u, 8 * u, 10 * u);
    const fg = ctx.createRadialGradient(4 * u, -3 * u, 2, 0, 0, 15 * u);
    fg.addColorStop(0, outfit.skin); fg.addColorStop(1, outfit.skinSh);
    ctx.fillStyle = fg; ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10 * u, -10 * u); ctx.quadraticCurveTo(13 * u, -14 * u, 13 * u, 1 * u);
    ctx.quadraticCurveTo(12 * u, 11 * u, 3 * u, 12 * u);
    ctx.quadraticCurveTo(-9 * u, 10 * u, -10 * u, -10 * u);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Expressive Blinking Eyes with Glowing Spirit Iris!
    const eyeH = Math.max(0.4, (1 - pose.blink) * 4.4 * u);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(6.5 * u, -1.5 * u, 4.2 * u, eyeH, 0, 0, Math.PI * 2); ctx.fill();
    if (pose.blink < 0.7) {
      ctx.fillStyle = outfit.eye;
      ctx.beginPath(); ctx.arc(7.6 * u, -1.5 * u, 2.6 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(8.4 * u, -2.5 * u, 1.1 * u, 0, Math.PI * 2); ctx.fill();
    }
    // Upper Eyelash + Dynamic Furrowed Sword Eyebrow!
    ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(2 * u, -3.6 * u); ctx.quadraticCurveTo(6.5 * u, -5.5 * u, 11 * u, -2.5 * u); ctx.stroke();
    ctx.strokeStyle = outfit.hair; ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.moveTo(1.5 * u, (-6.8 - pose.browFurrow * 1.4) * u);
    ctx.lineTo(11.5 * u, (-6.2 + pose.browFurrow * 2.2) * u);
    ctx.stroke();

    // Mouth (calm line -> battle cry during skill/finisher)
    ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = '#5c2d1e'; ctx.lineWidth = 1.6;
    if (pose.mouthOpen > 0.25) {
      ctx.beginPath(); ctx.ellipse(7 * u, 6.2 * u, 3 * u, 2.2 * pose.mouthOpen * u, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(4.5 * u, 6.2 * u); ctx.lineTo(9.2 * u, 5.8 * u); ctx.stroke();
    }

    // Glowing Forehead Cultivation Mark
    ctx.fillStyle = outfit.glow;
    ctx.beginPath(); ctx.moveTo(7 * u, -10.5 * u); ctx.lineTo(9 * u, -8 * u); ctx.lineTo(7 * u, -5.5 * u); ctx.lineTo(5 * u, -8 * u); ctx.closePath(); ctx.fill();

    // Sculpted Hair Volume + Tapered Bangs + Topknot!
    const hg = ctx.createLinearGradient(-12 * u, -16 * u, 10 * u, 6 * u);
    hg.addColorStop(0, outfit.hairHi); hg.addColorStop(0.5, outfit.hair); hg.addColorStop(1, '#0c0a14');
    ctx.fillStyle = hg; ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-12 * u, 4 * u); ctx.quadraticCurveTo(-15 * u, -15 * u, 2 * u, -16 * u);
    ctx.quadraticCurveTo(15 * u, -14 * u, 14 * u, -4 * u);
    ctx.lineTo(9 * u, -7 * u); ctx.lineTo(6 * u, -2 * u); ctx.lineTo(2 * u, -7 * u);
    ctx.lineTo(-4 * u, 6 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Topknot bun
    ctx.beginPath(); ctx.arc(-4 * u, -18 * u, 6.5 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Headgear (Band / Jade Crown / Flame Helm / Bamboo Hat)
    if (outfit.hatStyle === 'band') {
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(-11 * u, -12 * u, 24 * u, 3.6 * u); ctx.strokeRect(-11 * u, -12 * u, 24 * u, 3.6 * u);
    } else if (outfit.hatStyle === 'crown' || outfit.hatStyle === 'helm') {
      ctx.fillStyle = outfit.trim;
      ctx.beginPath(); ctx.moveTo(-11 * u, -16 * u); ctx.lineTo(-4 * u, -27 * u); ctx.lineTo(4 * u, -16 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = outfit.glow; ctx.beginPath(); ctx.arc(-4 * u, -20 * u, 2.4 * u, 0, Math.PI * 2); ctx.fill();
    } else if (outfit.hatStyle === 'bamboo') {
      ctx.fillStyle = '#5c4028';
      ctx.beginPath(); ctx.moveTo(-30 * u, -8 * u); ctx.lineTo(31 * u, -8 * u); ctx.lineTo(1 * u, -25 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = outfit.trim; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-29 * u, -9 * u); ctx.lineTo(30 * u, -9 * u); ctx.stroke();
    }
    ctx.restore();
  }

  private drawPainterlyWeapon(ctx: CanvasRenderingContext2D, pose: MasterPose, outfit: OutfitPalette, weapon: WeaponKind, handF: Vec2, handB: Vec2, u: number): void {
    if (weapon === 'sword') {
      ctx.save(); ctx.translate(handF.x, handF.y); ctx.rotate(pose.swordPitch);
      // Faceted glowing blade
      const bg = ctx.createLinearGradient(-4 * u, -82 * u, 4 * u, 0);
      bg.addColorStop(0, outfit.glowCore); bg.addColorStop(0.5, '#e2e8f0'); bg.addColorStop(1, outfit.glow);
      ctx.fillStyle = bg; ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(0, -86 * u); ctx.lineTo(5 * u, -72 * u); ctx.lineTo(4 * u, -3 * u); ctx.lineTo(-4 * u, -3 * u); ctx.lineTo(-5 * u, -72 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
      // Ornate cloud crossguard & wrapped hilt
      ctx.fillStyle = outfit.trim; ctx.fillRect(-10 * u, -5 * u, 20 * u, 5 * u); ctx.strokeRect(-10 * u, -5 * u, 20 * u, 5 * u);
      ctx.fillStyle = '#334155'; ctx.fillRect(-2.8 * u, 0, 5.6 * u, 16 * u); ctx.strokeRect(-2.8 * u, 0, 5.6 * u, 16 * u);
      ctx.restore();
    } else if (weapon === 'bow') {
      const gx = handB.x, gy = handB.y;
      const topN: Vec2 = { x: gx - 14 * u, y: gy - 54 * u };
      const botN: Vec2 = { x: gx - 14 * u, y: gy + 54 * u };
      const midX = (topN.x + botN.x) * 0.5, midY = (topN.y + botN.y) * 0.5;
      const pull: Vec2 = { x: midX + (handF.x - midX) * pose.bowDraw, y: midY + (handF.y - midY) * pose.bowDraw };
      // Painterly recurve limbs
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 9 * u;
      ctx.beginPath(); ctx.moveTo(topN.x, topN.y); ctx.bezierCurveTo(gx + 16 * u, gy - 32 * u, gx + 12 * u, gy - 12 * u, gx + 2 * u, gy);
      ctx.bezierCurveTo(gx + 12 * u, gy + 12 * u, gx + 16 * u, gy + 32 * u, botN.x, botN.y); ctx.stroke();
      ctx.strokeStyle = outfit.id === 'qingyun' ? '#2dd4bf' : '#9a6338'; ctx.lineWidth = 5 * u; ctx.stroke();
      // Live taut stretching bowstring
      ctx.strokeStyle = '#fef9c3'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(topN.x, topN.y); ctx.lineTo(pull.x, pull.y); ctx.lineTo(botN.x, botN.y); ctx.stroke();
      if (pose.showArrow) {
        const ang = Math.atan2(gy - pull.y, gx - pull.x);
        ctx.translate(pull.x, pull.y); ctx.rotate(ang);
        ctx.strokeStyle = outfit.glowCore; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(74 * u, 0); ctx.stroke();
        ctx.fillStyle = outfit.glow;
        ctx.beginPath(); ctx.moveTo(86 * u, 0); ctx.lineTo(70 * u, -6 * u); ctx.lineTo(74 * u, 0); ctx.lineTo(70 * u, 6 * u); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    } else {
      const ang = pose.spearSpin ?? Math.atan2(handB.y - handF.y, handB.x - handF.x);
      const ax = (handF.x + handB.x) * 0.5, ay = (handF.y + handB.y) * 0.5;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
      ctx.fillStyle = '#334155'; ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 2;
      ctx.fillRect(-72 * u, -2.5 * u, 144 * u, 5 * u); ctx.strokeRect(-72 * u, -2.5 * u, 144 * u, 5 * u);
      // Crimson silk spear tassel
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.moveTo(52 * u, 2 * u); ctx.quadraticCurveTo(60 * u, 16 * u, 42 * u, 18 * u); ctx.lineTo(50 * u, 2 * u); ctx.fill();
      // Dragon-wing jade blade
      ctx.fillStyle = outfit.glow;
      ctx.beginPath(); ctx.moveTo(64 * u, -8 * u); ctx.lineTo(104 * u, 0); ctx.lineTo(64 * u, 8 * u); ctx.lineTo(70 * u, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(72 * u, -1.5 * u, 22 * u, 3 * u);
      ctx.restore();
    }
  }

  private drawPainterlyVfx(
    ctx: CanvasRenderingContext2D, pose: MasterPose, outfit: OutfitPalette, weapon: WeaponKind,
    handF: Vec2, handB: Vec2, u: number,
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (pose.slashArc > 0.04) {
      ctx.globalAlpha = Math.min(1, pose.slashArc);
      if (pose.slashKind === 'lunge') {
        const g = ctx.createLinearGradient(handF.x, handF.y, handF.x + 140 * u, handF.y);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, outfit.glow); g.addColorStop(1, '#ffffff');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(handF.x - 10 * u, handF.y - 16 * u); ctx.lineTo(handF.x + 150 * u, handF.y); ctx.lineTo(handF.x - 10 * u, handF.y + 16 * u); ctx.closePath(); ctx.fill();
      } else {
        ctx.strokeStyle = outfit.glow; ctx.lineWidth = 18 * u; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(handF.x - 18 * u, handF.y, 76 * u, pose.slashKind === 'uppercut' ? -1.4 : -1.8, pose.slashKind === 'uppercut' ? 1.5 : 1.0); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5 * u; ctx.stroke();
      }
    }
    if (weapon === 'bow' && pose.arrowFly > 0.01) {
      const fans = pose.move === 'skill' ? [-0.15, 0, 0.15] : [0];
      for (const a of fans) {
        const dist = pose.arrowFly * 250 * u;
        const ax = handB.x + Math.cos(a) * dist, ay = handB.y + Math.sin(a) * dist;
        ctx.strokeStyle = outfit.glow; ctx.lineWidth = 7 * u; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ax - Math.cos(a) * 65 * u, ay - Math.sin(a) * 65 * u); ctx.lineTo(ax, ay); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5 * u; ctx.stroke();
      }
    }
    ctx.restore();
  }
}
