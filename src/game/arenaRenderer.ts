import { CLASS_META, getWeapon, HeroConfig } from './catalog';
import { ArrowProjectile, CombatWorld, SlashTrail } from './physics';
import { Hd2dPuppetRenderer } from './puppetRenderer';

export type ArenaViewMode = 'play' | 'studio';

export interface ArenaOpts {
  viewMode: ArenaViewMode;
  isDay: boolean;
  orbitTorch: boolean;
  showSkeleton: boolean;
  slowMo: boolean;
}

export class ArenaRenderer {
  private drawBackdrop(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    floorY: number,
    isDay: boolean,
    time: number,
    torchX: number,
    torchY: number,
    flashLight: number,
    flashColor: string,
    flashX: number,
    flashY: number,
  ): void {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    if (isDay) {
      g.addColorStop(0, '#1e3b4d');
      g.addColorStop(0.5, '#2d5c57');
      g.addColorStop(1, '#162b29');
    } else {
      g.addColorStop(0, '#070c18');
      g.addColorStop(0.55, '#101a32');
      g.addColorStop(1, '#080e1c');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = isDay ? 'rgba(254, 249, 195, 0.26)' : 'rgba(186, 230, 253, 0.16)';
    ctx.beginPath(); ctx.arc(w * 0.78, h * 0.20, 38, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = isDay ? 'rgba(20, 48, 45, 0.56)' : 'rgba(10, 17, 34, 0.74)';
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(w * 0.14, h * 0.42);
    ctx.lineTo(w * 0.30, h * 0.62);
    ctx.lineTo(w * 0.52, h * 0.30);
    ctx.lineTo(w * 0.74, h * 0.52);
    ctx.lineTo(w * 0.90, h * 0.36);
    ctx.lineTo(w, h * 0.48);
    ctx.lineTo(w, floorY);
    ctx.closePath();
    ctx.fill();

    for (let px = 110; px < w - 80; px += 195) {
      ctx.fillStyle = isDay ? 'rgba(18, 38, 34, 0.45)' : 'rgba(15, 24, 44, 0.68)';
      ctx.fillRect(px, 0, 26, floorY);
      ctx.fillStyle = isDay ? 'rgba(45, 212, 191, 0.24)' : 'rgba(45, 212, 191, 0.36)';
      ctx.fillRect(px + 11, 68, 4, 30);

      const lx = px + 36, ly = 104 + Math.sin(time * 2 + px) * 3;
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, ly); ctx.stroke();
      ctx.fillStyle = '#f59e0b'; ctx.fillRect(lx - 5, ly, 10, 14);
      ctx.fillStyle = '#fef08a'; ctx.fillRect(lx - 3, ly + 3, 6, 8);
      const lg = ctx.createRadialGradient(lx, ly + 7, 2, lx, ly + 7, 52);
      lg.addColorStop(0, 'rgba(251, 191, 36, 0.32)');
      lg.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = lg; ctx.fillRect(lx - 52, ly - 45, 104, 104);
    }

    ctx.fillStyle = isDay ? 'rgba(254, 240, 138, 0.55)' : 'rgba(94, 234, 212, 0.62)';
    for (let i = 0; i < 16; i++) {
      const fx = (i * 83 + time * 16) % w;
      const fy = 45 + Math.sin(time * 1.5 + i * 1.9) * 30 + (i % 4) * 72;
      ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
    }

    const tg = ctx.createRadialGradient(torchX, torchY, 6, torchX, torchY, 165);
    tg.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
    tg.addColorStop(0.5, 'rgba(249, 115, 22, 0.12)');
    tg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = tg; ctx.fillRect(0, 0, w, h);

    if (flashLight > 0.05) {
      const fg = ctx.createRadialGradient(flashX, flashY, 8, flashX, flashY, 180 * flashLight);
      fg.addColorStop(0, flashColor + '66');
      fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = fg; ctx.fillRect(0, 0, w, h);
    }

    ctx.fillStyle = isDay ? '#2d473d' : '#162135';
    ctx.fillRect(0, floorY, w, h - floorY);
    ctx.fillStyle = isDay ? '#3d8b63' : '#1b5a55';
    ctx.fillRect(0, floorY, w, 7);
    ctx.fillStyle = isDay ? '#6ee7b7' : '#2dd4bf';
    ctx.fillRect(0, floorY, w, 2);
    ctx.strokeStyle = 'rgba(7, 11, 20, 0.55)'; ctx.lineWidth = 1;
    for (let tx = 0; tx < w; tx += 28) {
      ctx.strokeRect(tx, floorY + 7, 28, 20);
      ctx.strokeRect(tx + 14, floorY + 27, 28, 20);
    }
  }

  private drawArrow(ctx: CanvasRenderingContext2D, a: ArrowProjectile): void {
    const ang = Math.atan2(a.vy, a.vx);
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(ang);
    // Luminous Mức 2 HD-2D energy ribbon trail behind arrow!
    ctx.globalCompositeOperation = 'lighter';
    const tg = ctx.createLinearGradient(-56, 0, 12, 0);
    tg.addColorStop(0, 'rgba(0,0,0,0)');
    tg.addColorStop(0.6, a.color);
    tg.addColorStop(1, a.core);
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(-56, 0); ctx.lineTo(8, -6); ctx.lineTo(16, 0); ctx.lineTo(8, 6);
    ctx.closePath(); ctx.fill();

    // Crisp pixel shaft & bright tip
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0d0b10'; ctx.fillRect(-26, -2.5, 36, 5);
    ctx.fillStyle = a.core; ctx.fillRect(-24, -1, 32, 2);
    ctx.fillStyle = a.color;
    ctx.beginPath();
    ctx.moveTo(18, 0); ctx.lineTo(4, -5); ctx.lineTo(8, 0); ctx.lineTo(4, 5);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  private drawSlashTrail(ctx: CanvasRenderingContext2D, tr: SlashTrail, ox = 0, oy = 0, scale = 1): void {
    const p = tr.age / tr.maxAge;
    const alpha = Math.max(0, 1 - p);
    ctx.save();
    ctx.translate(ox + tr.x * scale, oy + tr.y * scale);
    ctx.scale(tr.facing * scale, scale);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;

    if (tr.kind === 'slash1' || tr.kind === 'slash2') {
      ctx.scale(1, tr.kind === 'slash2' ? -1 : 1);
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = 16 * (1 - p * 0.45);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-8, -6, 62, -1.45 + p * 0.55, 0.85); ctx.stroke();
      ctx.strokeStyle = tr.core;
      ctx.lineWidth = 5 * (1 - p * 0.35);
      ctx.beginPath(); ctx.arc(-8, -6, 62, -1.15 + p * 0.45, 0.8); ctx.stroke();
    } else if (tr.kind === 'thrust3' || tr.kind === 'skill') {
      const len = tr.kind === 'skill' ? 148 : 112;
      const g = ctx.createLinearGradient(-15, 0, len, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.55, tr.color);
      g.addColorStop(1, tr.core);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-14, -20 * (1 - p * 0.5));
      ctx.lineTo(len, 0);
      ctx.lineTo(-14, 20 * (1 - p * 0.5));
      ctx.closePath();
      ctx.fill();
      if (tr.kind === 'skill') {
        ctx.strokeStyle = tr.color; ctx.lineWidth = 6 * alpha;
        ctx.beginPath(); ctx.arc(32, 0, 34 + p * 64, -1.25, 1.25); ctx.stroke();
      }
    } else if (tr.kind === 'parry') {
      ctx.strokeStyle = tr.color; ctx.lineWidth = 7 * alpha;
      ctx.beginPath(); ctx.arc(0, -10, 26 + p * 34, -1.35, 1.35); ctx.stroke();
    }
    ctx.restore();
  }

  private drawSentinel(ctx: CanvasRenderingContext2D, world: CombatWorld): void {
    const g = world.golem;
    const gx = Math.round(g.x), gy = Math.round(g.y);
    const bob = Math.round(Math.sin(world.time * 3.2) * 4);
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
    ctx.beginPath(); ctx.ellipse(gx, gy + 2, 34, 8, 0, 0, Math.PI * 2); ctx.fill();

    if (g.telegraph > 0.05) {
      const danger = g.telegraph > 0.65;
      ctx.strokeStyle = danger ? 'rgba(244, 63, 94, 0.88)' : 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(gx + g.facing * 26, gy - 54, 42 + g.telegraph * 22, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = danger ? '#fb7185' : '#fde047';
      ctx.font = 'bold 12px Segoe UI, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(danger ? '! [Q] PHẢN ĐÒN !' : 'CẢNH BÁO', gx, gy - 122);
    }

    const baseCol = g.hitFlash > 0.1 ? '#ffffff' : (g.stagger > 0 ? '#64748b' : '#2a374e');
    const hiCol = g.hitFlash > 0.1 ? '#ffffff' : '#4e6385';
    const runeCol = g.stagger > 0 ? '#fde047' : (g.telegraph > 0.6 ? '#f43f5e' : '#2dd4bf');

    ctx.fillStyle = '#0d0b10';
    ctx.fillRect(gx - 42, gy - 82 + bob, 16, 22);
    ctx.fillRect(gx + 26, gy - 82 - bob, 16, 22);
    ctx.fillStyle = hiCol;
    ctx.fillRect(gx - 40, gy - 80 + bob, 12, 18);
    ctx.fillRect(gx + 28, gy - 80 - bob, 12, 18);
    ctx.fillStyle = runeCol;
    ctx.fillRect(gx - 36, gy - 74 + bob, 4, 8);
    ctx.fillRect(gx + 32, gy - 74 - bob, 4, 8);

    ctx.fillStyle = '#0d0b10';
    ctx.fillRect(gx - 26, gy - 90, 52, 90);
    ctx.fillRect(gx - 18, gy - 108, 36, 20);
    ctx.fillStyle = baseCol;
    ctx.fillRect(gx - 24, gy - 88, 48, 86);
    ctx.fillRect(gx - 16, gy - 106, 32, 18);
    ctx.fillStyle = hiCol;
    ctx.fillRect(gx - 22, gy - 86, 16, 42);
    ctx.fillRect(gx - 14, gy - 104, 12, 12);
    ctx.fillStyle = runeCol;
    ctx.fillRect(gx - 8, gy - 68, 16, 22);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(gx - 3, gy - 63, 6, 12);
    ctx.fillStyle = runeCol;
    ctx.fillRect(gx - 11, gy - 99, 7, 4);
    ctx.fillRect(gx + 4, gy - 99, 7, 4);

    ctx.fillStyle = '#0f172a'; ctx.fillRect(gx - 34, gy - 120, 68, 7);
    ctx.fillStyle = '#ef4444'; ctx.fillRect(gx - 33, gy - 119, Math.round(66 * (g.hp / g.maxHp)), 5);
    ctx.restore();
  }

  render(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    cfg: HeroConfig,
    world: CombatWorld,
    puppet: Hd2dPuppetRenderer,
    opts: ArenaOpts,
  ): void {
    ctx.imageSmoothingEnabled = false;
    const t = world.time;
    const torchAng = opts.orbitTorch ? t * 1.7 : 0.7;
    const wDef = getWeapon(cfg.weapon);

    if (opts.viewMode === 'studio') {
      const floorY = Math.round(h * 0.88);
      const cx = Math.round(w * 0.5);
      const tx = cx + Math.cos(torchAng) * 195;
      const ty = floorY - 190 + Math.sin(torchAng) * 85;
      this.drawBackdrop(ctx, w, h, floorY, opts.isDay, t, tx, ty, world.flashLight, world.flashColor, cx + 40, floorY - 140);

      ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, floorY + 2, 138, 22, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.56)';
      ctx.beginPath(); ctx.ellipse(cx, floorY + 2, 58, 12, 0, 0, Math.PI * 2); ctx.fill();

      puppet.render(ctx, cfg, world.action, world.actionTime, t, cx, floorY, 1.42, world.facing, world.vx, world.vy, 1, opts.showSkeleton);

      if (opts.orbitTorch) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(tx, ty, 6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.75)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(tx, ty, 12 + Math.sin(t * 7) * 2, 0, Math.PI * 2); ctx.stroke();
      }

      for (const tr of world.trails) this.drawSlashTrail(ctx, { ...tr, x: 0, y: 0 }, cx + world.facing * 68, floorY - 190, 1.42);
      for (const ar of world.arrows) this.drawArrow(ctx, ar);
      for (const sp of world.sparks) {
        ctx.fillStyle = sp.color;
        ctx.globalAlpha = Math.max(0, 1 - sp.life / sp.maxLife);
        ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.size, sp.size);
      }
      ctx.globalAlpha = 1;

      ctx.fillStyle = 'rgba(7, 11, 20, 0.86)';
      ctx.fillRect(14, 12, 435, 46);
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.58)';
      ctx.strokeRect(14, 12, 435, 46);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 13px Segoe UI, sans-serif';
      ctx.fillText(`RIG 18 KHỚP XƯƠNG 2-BONE IK · ${CLASS_META[wDef.weaponClass].label.toUpperCase()}`, 24, 30);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px Segoe UI, sans-serif';
      ctx.fillText(`Vũ khí: ${wDef.name}${opts.slowMo ? ' · QUAY CHẬM 0.35×' : ''}${opts.showSkeleton ? ' · ĐANG SOI KHUNG XƯƠNG' : ''}`, 24, 48);
      return;
    }

    const shakeX = (Math.random() - 0.5) * world.shake;
    const shakeY = (Math.random() - 0.5) * world.shake;
    ctx.save();
    ctx.translate(shakeX, shakeY);

    const torchX = opts.orbitTorch ? world.x + Math.cos(torchAng) * 130 : 480;
    const torchY = opts.orbitTorch ? world.y - 105 + Math.sin(torchAng) * 55 : 190;
    this.drawBackdrop(ctx, w, h, world.floorY, opts.isDay, t, torchX, torchY, world.flashLight, world.flashColor, world.flashX, world.flashY);

    ctx.fillStyle = opts.isDay ? '#243c35' : '#121b30';
    ctx.fillRect(0, 0, 42, h); ctx.fillRect(w - 42, 0, 42, h);
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(40, 0, 2, world.floorY); ctx.fillRect(w - 42, 0, 2, world.floorY);

    for (const pl of world.platforms) {
      ctx.fillStyle = '#0d0b10'; ctx.fillRect(pl.x - 2, pl.y - 2, pl.w + 4, pl.h + 4);
      ctx.fillStyle = opts.isDay ? '#35594d' : '#1e2b42'; ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
      ctx.fillStyle = '#2dd4bf'; ctx.fillRect(pl.x, pl.y, pl.w, 3);
    }

    this.drawSentinel(ctx, world);

    ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
    ctx.beginPath(); ctx.ellipse(world.x, world.y + 1, 24, 6, 0, 0, Math.PI * 2); ctx.fill();

    const heroScale = 0.55;
    for (const gh of world.ghosts) {
      puppet.render(ctx, cfg, 'roll', 0.16, t, gh.x, gh.y, heroScale, gh.facing, world.vx, world.vy, gh.alpha * 0.42, false);
    }

    puppet.render(ctx, cfg, world.action, world.actionTime, t, world.x, world.y, heroScale, world.facing, world.vx, world.vy, 1, opts.showSkeleton);

    for (const tr of world.trails) this.drawSlashTrail(ctx, tr, 0, -28, 1);
    for (const ar of world.arrows) this.drawArrow(ctx, ar);
    for (const sp of world.sparks) {
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = Math.max(0, 1 - sp.life / sp.maxLife);
      ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.size, sp.size);
    }
    ctx.globalAlpha = 1;
    for (const ft of world.texts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - ft.life / ft.maxLife);
      ctx.font = ft.big ? 'bold 19px Segoe UI, sans-serif' : 'bold 14px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0d0b10'; ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
    ctx.restore();
  }
}
