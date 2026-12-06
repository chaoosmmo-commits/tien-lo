import { ResolvedHero } from './catalog';
import { CombatWorld, SlashTrail } from './physics';
import { Level1TerrariaRenderer } from './level1Terraria';
import { Level2Hd2dRenderer } from './level2Hd2d';
import { Level3DeadCellsRenderer } from './level3DeadCells';

export type ViewMode = 'compare3' | 'loupe' | 'play';

export interface StageOptions {
  viewMode: ViewMode;
  activeLevel: 1 | 2 | 3;
  isDay: boolean;
  orbitTorch: boolean;
}

export class StageRenderer {
  private lv1 = new Level1TerrariaRenderer();
  private lv2 = new Level2Hd2dRenderer();
  private lv3 = new Level3DeadCellsRenderer();

  private drawCaveBackdrop(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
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
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    // Multi-layered Xianxia Mountain / Cavern sky
    const g = ctx.createLinearGradient(x, y, x, y + h);
    if (isDay) {
      g.addColorStop(0, '#1e3a4c');
      g.addColorStop(0.45, '#2c5856');
      g.addColorStop(1, '#172c2a');
    } else {
      g.addColorStop(0, '#070c18');
      g.addColorStop(0.55, '#101930');
      g.addColorStop(1, '#080e1c');
    }
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    // Moon / Spirit Sun
    ctx.fillStyle = isDay ? 'rgba(254, 249, 195, 0.28)' : 'rgba(186, 230, 253, 0.16)';
    ctx.beginPath();
    ctx.arc(x + w * 0.78, y + h * 0.22, 34, 0, Math.PI * 2);
    ctx.fill();

    // Parallax mountain silhouettes & hanging temple columns (Dead Cells depth!)
    ctx.fillStyle = isDay ? 'rgba(20, 46, 44, 0.55)' : 'rgba(11, 18, 36, 0.72)';
    ctx.beginPath();
    ctx.moveTo(x, y + floorY);
    ctx.lineTo(x + w * 0.18, y + h * 0.42);
    ctx.lineTo(x + w * 0.38, y + h * 0.62);
    ctx.lineTo(x + w * 0.62, y + h * 0.34);
    ctx.lineTo(x + w * 0.85, y + h * 0.54);
    ctx.lineTo(x + w, y + h * 0.40);
    ctx.lineTo(x + w, y + floorY);
    ctx.closePath();
    ctx.fill();

    // Temple Brick Background Columns
    ctx.fillStyle = isDay ? 'rgba(18, 38, 34, 0.42)' : 'rgba(15, 23, 42, 0.62)';
    for (let px = x + 36; px < x + w; px += 140) {
      ctx.fillRect(px, y, 22, floorY);
      // Glowing carved spirit rune on pillar
      ctx.fillStyle = isDay ? 'rgba(45, 212, 191, 0.25)' : 'rgba(45, 212, 191, 0.36)';
      ctx.fillRect(px + 9, y + 62, 4, 26);
      ctx.fillStyle = isDay ? 'rgba(18, 38, 34, 0.42)' : 'rgba(15, 23, 42, 0.62)';
    }

    // Floating spirit fireflies
    ctx.fillStyle = isDay ? 'rgba(254, 240, 138, 0.5)' : 'rgba(94, 234, 212, 0.55)';
    for (let i = 0; i < 10; i++) {
      const fx = x + ((i * 97 + time * 18) % w);
      const fy = y + 40 + Math.sin(time * 1.4 + i * 2.1) * 28 + (i % 3) * 65;
      ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
    }

    // Dynamic Torch Glow Aura
    const tg = ctx.createRadialGradient(torchX, torchY, 4, torchX, torchY, 130);
    tg.addColorStop(0, 'rgba(251, 191, 36, 0.38)');
    tg.addColorStop(0.5, 'rgba(249, 115, 22, 0.14)');
    tg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = tg;
    ctx.fillRect(x, y, w, h);

    // Dynamic Weapon Slash Light Flash!
    if (flashLight > 0.05) {
      const fg = ctx.createRadialGradient(flashX, flashY, 6, flashX, flashY, 155 * flashLight);
      fg.addColorStop(0, flashColor + '66');
      fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = fg;
      ctx.fillRect(x, y, w, h);
    }

    // Terraria-style Mossy Stone Ground Tiles
    ctx.fillStyle = isDay ? '#2d473d' : '#162033';
    ctx.fillRect(x, y + floorY, w, h - floorY);
    // Emerald moss top cap
    ctx.fillStyle = isDay ? '#3d8b63' : '#1b5a55';
    ctx.fillRect(x, y + floorY, w, 6);
    ctx.fillStyle = isDay ? '#6ee7b7' : '#2dd4bf';
    ctx.fillRect(x, y + floorY, w, 2);
    // Pixel brick grid on ground
    ctx.strokeStyle = 'rgba(7, 11, 20, 0.55)';
    ctx.lineWidth = 1;
    for (let tx = x; tx < x + w; tx += 24) {
      ctx.strokeRect(tx, y + floorY + 6, 24, 18);
      ctx.strokeRect(tx + 12, y + floorY + 24, 24, 18);
    }

    ctx.restore();
  }

  private drawSlashTrail(ctx: CanvasRenderingContext2D, tr: SlashTrail, ox: number, oy: number, scale = 1): void {
    const p = tr.age / tr.maxAge;
    const alpha = Math.max(0, 1 - p);
    ctx.save();
    ctx.translate(ox + tr.x * scale, oy + tr.y * scale);
    ctx.scale(tr.facing * scale, scale);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;

    if (tr.kind === 'slash1' || tr.kind === 'slash2') {
      const flipY = tr.kind === 'slash2' ? -1 : 1;
      ctx.scale(1, flipY);
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = 13 * (1 - p * 0.5);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-8, 6, 44, -1.35 + p * 0.6, 0.85);
      ctx.stroke();

      ctx.strokeStyle = tr.core;
      ctx.lineWidth = 4 * (1 - p * 0.4);
      ctx.beginPath();
      ctx.arc(-8, 6, 44, -1.1 + p * 0.5, 0.8);
      ctx.stroke();
    } else if (tr.kind === 'thrust3' || tr.kind === 'skill') {
      const len = tr.kind === 'skill' ? 120 : 88;
      const g = ctx.createLinearGradient(-15, 0, len, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.55, tr.color);
      g.addColorStop(1, tr.core);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-12, -16 * (1 - p * 0.5));
      ctx.lineTo(len, 0);
      ctx.lineTo(-12, 16 * (1 - p * 0.5));
      ctx.closePath();
      ctx.fill();
      if (tr.kind === 'skill') {
        ctx.strokeStyle = tr.color;
        ctx.lineWidth = 5 * alpha;
        ctx.beginPath();
        ctx.arc(22, 0, 26 + p * 54, -1.2, 1.2);
        ctx.stroke();
      }
    } else if (tr.kind === 'parry') {
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = 6 * alpha;
      ctx.beginPath();
      ctx.arc(0, 0, 18 + p * 26, -1.3, 1.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawGolem(ctx: CanvasRenderingContext2D, world: CombatWorld): void {
    const g = world.golem;
    const gx = Math.round(g.x);
    const gy = Math.round(g.y);
    ctx.save();
    // Ground shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
    ctx.beginPath();
    ctx.ellipse(gx, gy + 2, 28, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Telegraph warning arc (Dead Cells yellow -> red!)
    if (g.telegraph > 0.05) {
      const danger = g.telegraph > 0.65;
      ctx.strokeStyle = danger ? 'rgba(244, 63, 94, 0.85)' : 'rgba(250, 204, 21, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(gx + g.facing * 24, gy - 40, 32 + g.telegraph * 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = danger ? '#fb7185' : '#fde047';
      ctx.font = 'bold 12px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(danger ? '! [Q] PHẢN ĐÒN !' : 'CẢNH BÁO', gx, gy - 96);
    }

    const baseCol = g.hitFlash > 0.1 ? '#ffffff' : (g.stagger > 0 ? '#64748b' : '#2a364c');
    const hiCol = g.hitFlash > 0.1 ? '#ffffff' : '#4d6180';
    const runeCol = g.stagger > 0 ? '#fde047' : (g.telegraph > 0.6 ? '#f43f5e' : '#2dd4bf');
    const bob = Math.round(Math.sin(world.time * 3.4) * 3);

    // Ornate Ancient Xianxia Stone Sentinel (Cổ Thạch Thủ Vệ) with floating rune pauldrons!
    // Floating shoulder stones
    ctx.fillStyle = '#0d0b10';
    ctx.fillRect(gx - 36, gy - 62 + bob, 14, 18);
    ctx.fillRect(gx + 22, gy - 62 - bob, 14, 18);
    ctx.fillStyle = hiCol;
    ctx.fillRect(gx - 34, gy - 60 + bob, 10, 14);
    ctx.fillRect(gx + 24, gy - 60 - bob, 10, 14);
    ctx.fillStyle = runeCol;
    ctx.fillRect(gx - 31, gy - 55 + bob, 4, 6);
    ctx.fillRect(gx + 27, gy - 55 - bob, 4, 6);

    // Pedestal legs + tapered torso + horned stone helm
    ctx.fillStyle = '#0d0b10';
    ctx.fillRect(gx - 22, gy - 68, 44, 68);
    ctx.fillRect(gx - 16, gy - 82, 32, 16);
    ctx.fillStyle = baseCol;
    ctx.fillRect(gx - 20, gy - 66, 40, 64);
    ctx.fillRect(gx - 14, gy - 80, 28, 14);
    ctx.fillStyle = hiCol;
    ctx.fillRect(gx - 18, gy - 64, 14, 30);
    ctx.fillRect(gx - 12, gy - 78, 10, 10);
    // Glowing Spirit Core & Eyes
    ctx.fillStyle = runeCol;
    ctx.fillRect(gx - 7, gy - 50, 14, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(gx - 3, gy - 46, 6, 8);
    ctx.fillStyle = runeCol;
    ctx.fillRect(gx - 10, gy - 74, 6, 4);
    ctx.fillRect(gx + 4, gy - 74, 6, 4);
    // HP bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(gx - 30, gy - 94, 60, 7);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(gx - 29, gy - 93, Math.round(58 * (g.hp / g.maxHp)), 5);
    ctx.restore();
  }

  private drawSpriteAt(
    ctx: CanvasRenderingContext2D,
    spr: HTMLCanvasElement,
    cx: number,
    footY: number,
    scale: number,
    facing: 1 | -1,
    footPadPx: number,
  ): void {
    const dw = spr.width * scale;
    const dh = spr.height * scale;
    // Ground contact shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
    ctx.beginPath();
    ctx.ellipse(cx, footY + 1, 18 * (scale / 2.2), 5 * (scale / 2.2), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(Math.round(cx), Math.round(footY + footPadPx * scale));
    ctx.scale(facing, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(spr, Math.round(-dw / 2), Math.round(-dh), Math.round(dw), Math.round(dh));
    ctx.restore();
  }

  render(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    hero: ResolvedHero,
    world: CombatWorld,
    opts: StageOptions,
  ): void {
    ctx.imageSmoothingEnabled = false;
    const t = world.time;

    // Orbiting dynamic Torch coordinates (proves Mức 3 3D Normals vs Mức 2 Rim vs Mức 1 Flat!)
    const torchAng = opts.orbitTorch ? t * 1.85 : 0.75;
    const lDirX = Math.cos(torchAng);
    const lDirY = Math.sin(torchAng) * 0.55 - 0.25;
    const lightHex = world.flashLight > 0.25 ? world.flashColor : '#fbbf24';
    const lightPower = opts.orbitTorch ? 1.15 : 0.75;

    // Render all 3 characters synced to the exact same action frame!
    const spr1 = this.lv1.render(hero, world.action, world.actionTime, t);
    const spr2 = this.lv2.render(
      hero, world.action, world.actionTime, t,
      world.vx, world.vy, world.facing,
      lDirX * world.facing, lDirY, lightHex, lightPower + world.flashLight * 0.7,
    );
    const spr3 = this.lv3.render(
      hero, world.action, world.actionTime, t, opts.isDay,
      lDirX * world.facing, -lDirY, '#fbbf24', lightPower,
      world.flashLight, world.flashColor,
    );

    if (opts.viewMode === 'compare3' || opts.viewMode === 'loupe') {
      const isLoupe = opts.viewMode === 'loupe';
      const cols = 3;
      const colW = Math.floor(w / cols);
      const floorY = isLoupe ? Math.round(h * 0.80) : Math.round(h * 0.78);
      const items: { lv: 1 | 2 | 3; title: string; sub: string; spr: HTMLCanvasElement; scale: number; pad: number }[] = [
        {
          lv: 1,
          title: 'MỨC 1 · Terraria 32×48',
          sub: 'Thêm đồ siêu nhanh · Ánh sáng phẳng',
          spr: spr1,
          scale: isLoupe ? 4.4 : 2.55,
          pad: 4,
        },
        {
          lv: 2,
          title: 'MỨC 2 · HD-2D 64×64',
          sub: 'Vật lý vải Verlet · Rim-Light GPU',
          spr: spr2,
          scale: isLoupe ? 3.2 : 1.95,
          pad: 4,
        },
        {
          lv: 3,
          title: 'MỨC 3 · Dead Cells 72×72',
          sub: 'Xương 3D thật · Đổ bóng Normal 3D',
          spr: spr3,
          scale: isLoupe ? 2.85 : 1.75,
          pad: 8,
        },
      ];

      for (let i = 0; i < 3; i++) {
        const it = items[i];
        const x0 = i * colW;
        const cw = i === 2 ? w - x0 : colW;
        const cx = x0 + cw * 0.5;
        const jumpLift = isLoupe ? 0 : (world.y - world.floorY) * 0.65;
        const charFootY = floorY + jumpLift;
        const tx = cx + lDirX * (isLoupe ? 105 : 85);
        const ty = floorY - 82 + lDirY * 55;

        this.drawCaveBackdrop(
          ctx, x0, 0, cw, h, floorY, opts.isDay, t,
          tx, ty, world.flashLight, world.flashColor, cx + world.facing * 24, charFootY - 46,
        );

        // Orbiting Visible Spirit Torch Orb (so user sees light direction clearly!)
        if (opts.orbitTorch) {
          ctx.fillStyle = 'rgba(254, 240, 138, 0.92)';
          ctx.beginPath();
          ctx.arc(tx, ty, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.75)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx, ty, 10 + Math.sin(t * 8) * 2, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Draw Sprite
        this.drawSpriteAt(ctx, it.spr, cx, charFootY, it.scale, world.facing, it.pad);

        // Matching Slash Arc over each panel during attacks!
        for (const tr of world.trails) {
          const localTr: SlashTrail = { ...tr, x: 0, y: 0 };
          this.drawSlashTrail(ctx, localTr, cx + world.facing * 18, charFootY - (isLoupe ? 74 : 46), isLoupe ? 1.3 : 0.92);
        }

        // Panel Divider & Header Banner
        if (i > 0) {
          ctx.strokeStyle = 'rgba(234, 179, 8, 0.45)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x0, 0); ctx.lineTo(x0, h); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(7, 11, 20, 0.84)';
        ctx.fillRect(x0 + 8, 8, cw - 16, 44);
        ctx.strokeStyle = opts.activeLevel === it.lv ? '#eab308' : 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = opts.activeLevel === it.lv ? 2 : 1;
        ctx.strokeRect(x0 + 8, 8, cw - 16, 44);

        ctx.fillStyle = it.lv === 3 ? '#38bdf8' : (it.lv === 2 ? '#2dd4bf' : '#fde047');
        ctx.font = 'bold 13px Segoe UI, sans-serif';
        ctx.fillText(it.title, x0 + 16, 26);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '11px Segoe UI, sans-serif';
        ctx.fillText(it.sub, x0 + 16, 44);
      }
      return;
    }

    // === MODE 3: PLAYABLE FULL 2D SIDE-SCROLLING ARENA (DEAD CELLS × TERRARIA) ===
    const shakeX = (Math.random() - 0.5) * world.shake;
    const shakeY = (Math.random() - 0.5) * world.shake;
    ctx.save();
    ctx.translate(shakeX, shakeY);

    const torchX = opts.orbitTorch ? world.x + lDirX * 110 : 480;
    const torchY = opts.orbitTorch ? world.y - 75 + lDirY * 50 : 185;
    this.drawCaveBackdrop(
      ctx, 0, 0, w, h, world.floorY, opts.isDay, t,
      torchX, torchY, world.flashLight, world.flashColor, world.flashX, world.flashY,
    );

    // Left & Right Climbable Temple Walls (Wall-Slide / Wall-Jump!)
    ctx.fillStyle = opts.isDay ? '#263e36' : '#131d33';
    ctx.fillRect(0, 0, 42, h);
    ctx.fillRect(w - 42, 0, 42, h);
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(40, 0, 2, world.floorY);
    ctx.fillRect(w - 42, 0, 2, world.floorY);

    // Elevated One-Way Jade Stone Platforms
    for (const pl of world.platforms) {
      ctx.fillStyle = '#0d0b10';
      ctx.fillRect(pl.x - 2, pl.y - 2, pl.w + 4, pl.h + 4);
      ctx.fillStyle = opts.isDay ? '#365a4e' : '#1e293b';
      ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(pl.x, pl.y, pl.w, 3);
    }

    // Draw Spirit Stone Golem Dummy
    this.drawGolem(ctx, world);

    // Dodge Roll Ghost Afterimages
    const activeSpr = opts.activeLevel === 1 ? spr1 : (opts.activeLevel === 2 ? spr2 : spr3);
    const activeScale = opts.activeLevel === 1 ? 2.4 : (opts.activeLevel === 2 ? 1.85 : 1.7);
    const activePad = opts.activeLevel === 3 ? 8 : 4;
    for (const gh of world.ghosts) {
      ctx.save();
      ctx.globalAlpha = gh.alpha * 0.45;
      this.drawSpriteAt(ctx, activeSpr, gh.x, gh.y, activeScale, gh.facing, activePad);
      ctx.restore();
    }

    // Draw Hero
    this.drawSpriteAt(ctx, activeSpr, world.x, world.y, activeScale, world.facing, activePad);

    // Draw Slash Trails & Sparks & Damage Numbers
    for (const tr of world.trails) this.drawSlashTrail(ctx, tr, 0, 0, 1);
    for (const sp of world.sparks) {
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = Math.max(0, 1 - sp.life / sp.maxLife);
      ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.size, sp.size);
    }
    ctx.globalAlpha = 1;
    for (const ft of world.texts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - ft.life / ft.maxLife);
      ctx.font = ft.big ? 'bold 18px Segoe UI, sans-serif' : 'bold 14px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0d0b10';
      ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }
}
