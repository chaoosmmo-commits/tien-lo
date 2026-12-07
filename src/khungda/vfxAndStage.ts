import type { RealmTier, RigJoints, Vec2, VfxEventType, WeaponType } from './types';

export interface TrailSample {
  tip: Vec2;
  mid: Vec2;
  life: number;
  maxLife: number;
  colorCore: string;
  colorGlow: string;
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface ShockRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  life: number;
  maxLife: number;
  color: string;
  tiltY: number;
}

export interface DmgPop {
  x: number;
  y: number;
  vy: number;
  text: string;
  life: number;
  maxLife: number;
  crit: boolean;
  color: string;
}

export interface SpiritProjectile {
  kind: 'arrow' | 'phoenix' | 'sword' | 'qi_wave';
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  life: number;
  maxLife: number;
  color: string;
  hitDone: boolean;
  dmg: number;
}

export interface AmbientPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  size: number;
  kind: 'petal' | 'firefly';
}

export class XianxiaVfxSystem {
  trails: TrailSample[] = [];
  sparks: Spark[] = [];
  rings: ShockRing[] = [];
  pops: DmgPop[] = [];
  projectiles: SpiritProjectile[] = [];
  ambient: AmbientPetal[] = [];

  dummyX = 338;
  dummyRecoil = 0;
  dummyRecoilVel = 0;
  dummyFlash = 0;
  shakeAmp = 0;
  shakeX = 0;
  shakeY = 0;
  hitStop = 0;

  constructor() {
    for (let i = 0; i < 26; i++) {
      this.ambient.push({
        x: Math.random() * 460,
        y: Math.random() * 215,
        vx: -8 - Math.random() * 14,
        vy: 3 + Math.random() * 8,
        phase: Math.random() * Math.PI * 2,
        size: 1.2 + Math.random() * 1.8,
        kind: i % 3 === 0 ? 'firefly' : 'petal',
      });
    }
  }

  getAccentColor(weaponType: WeaponType, weaponTier: 0 | 1 | 2, realmAura: RealmTier): [string, string] {
    if (weaponTier === 2 || realmAura === 'hoa_than') return ['#fff7c2', '#ffb833'];
    if (weaponType === 'spear' && weaponTier === 1) return ['#e6ffff', '#52c8ff'];
    if (weaponType === 'bow' && weaponTier === 1) return ['#dcfff7', '#3ce8c6'];
    if (realmAura === 'ket_dan') return ['#f3e2ff', '#a866ff'];
    if (weaponTier === 1 || realmAura === 'luyen_khi') return ['#e0fff8', '#38e3c0'];
    return ['#f0f5ff', '#9ec2e6'];
  }

  addTrail(tip: Vec2, mid: Vec2, colorCore: string, colorGlow: string): void {
    this.trails.push({
      tip: { ...tip },
      mid: { ...mid },
      life: 0.2,
      maxLife: 0.2,
      colorCore,
      colorGlow,
    });
    if (this.trails.length > 36) this.trails.shift();
  }

  triggerImpact(
    x: number,
    y: number,
    dmg: number,
    crit: boolean,
    colorGlow: string,
    shake = 6,
    hitStop = 0.05,
  ): void {
    this.dummyRecoilVel = Math.min(280, this.dummyRecoilVel + 150 + shake * 10);
    this.dummyFlash = 0.16;
    this.shakeAmp = Math.max(this.shakeAmp, shake);
    this.hitStop = Math.max(this.hitStop, hitStop);

    this.rings.push({
      x,
      y,
      r: 4,
      maxR: crit ? 42 : 26,
      life: 0.28,
      maxLife: 0.28,
      color: colorGlow,
      tiltY: 1,
    });
    this.rings.push({
      x,
      y: 224,
      r: 6,
      maxR: crit ? 52 : 30,
      life: 0.34,
      maxLife: 0.34,
      color: colorGlow,
      tiltY: 0.32,
    });

    const count = crit ? 18 : 11;
    for (let i = 0; i < count; i++) {
      const a = (Math.random() - 0.5) * Math.PI * 1.4 - 0.3;
      const spd = 75 + Math.random() * 175;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: crit ? 1.8 + Math.random() * 1.6 : 1.3 + Math.random() * 1.2,
        color: i % 3 === 0 ? '#ffffff' : colorGlow,
      });
    }

    this.pops.push({
      x: x + (Math.random() - 0.5) * 16,
      y: y - 16,
      vy: -42,
      text: crit ? `${dmg}!` : `${dmg}`,
      life: 0.85,
      maxLife: 0.85,
      crit,
      color: crit ? '#ffe26a' : '#eef8ff',
    });
  }

  triggerVfx(
    vfx: VfxEventType,
    J: RigJoints,
    weaponType: WeaponType,
    weaponTier: 0 | 1 | 2,
    realmAura: RealmTier,
    dmgMul = 1,
    hitStop = 0.05,
    shake = 5,
  ): void {
    const [, glow] = this.getAccentColor(weaponType, weaponTier, realmAura);
    const tierMul = 1 + weaponTier * 0.55 + (realmAura === 'hoa_than' ? 1.2 : realmAura === 'ket_dan' ? 0.6 : realmAura === 'luyen_khi' ? 0.25 : 0);
    const dmg = Math.round(140 * dmgMul * tierMul * (0.94 + Math.random() * 0.12));
    const crit = dmgMul >= 2.0;

    if (vfx === 'parry_spark') {
      this.rings.push({
        x: J.wMid.x,
        y: J.wMid.y,
        r: 3,
        maxR: 28,
        life: 0.24,
        maxLife: 0.24,
        color: '#ffe278',
        tiltY: 1,
      });
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 60 + Math.random() * 120;
        this.sparks.push({
          x: J.wMid.x,
          y: J.wMid.y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s - 25,
          life: 0.32,
          maxLife: 0.32,
          size: 1.6,
          color: i % 2 === 0 ? '#ffffff' : '#ffd866',
        });
      }
      this.shakeAmp = Math.max(this.shakeAmp, shake);
      return;
    }

    if (vfx === 'arrow' || vfx === 'phoenix_arrow') {
      const start = J.wTip;
      const spd = vfx === 'phoenix_arrow' ? 540 : 480;
      this.projectiles.push({
        kind: vfx === 'phoenix_arrow' ? 'phoenix' : 'arrow',
        x: start.x,
        y: start.y,
        vx: Math.cos(J.wAngle) * spd,
        vy: Math.sin(J.wAngle) * spd,
        angle: J.wAngle,
        life: 0.7,
        maxLife: 0.7,
        color: vfx === 'phoenix_arrow' ? '#ff9d3b' : glow,
        hitDone: false,
        dmg,
      });
      this.rings.push({
        x: start.x,
        y: start.y,
        r: 2,
        maxR: vfx === 'phoenix_arrow' ? 30 : 16,
        life: 0.22,
        maxLife: 0.22,
        color: glow,
        tiltY: 1,
      });
      return;
    }

    if (vfx === 'volley') {
      // 5 radiant spirit arrows raining down onto the target!
      for (let i = 0; i < 5; i++) {
        this.projectiles.push({
          kind: 'arrow',
          x: this.dummyX - 110 - i * 16,
          y: 28 - i * 10,
          vx: 260 + i * 18,
          vy: 230 + i * 14,
          angle: Math.atan2(230, 260),
          life: 0.9,
          maxLife: 0.9,
          color: glow,
          hitDone: false,
          dmg: Math.round(dmg * 0.42),
        });
      }
      return;
    }

    if (vfx === 'sword_rain') {
      // Vạn Kiếm Quy Tông — 7 floating spirit swords fire sequentially!
      for (let i = 0; i < 7; i++) {
        const arcA = -Math.PI * 0.78 + (i / 6) * Math.PI * 0.58;
        const sx = J.chest.x - 16 + Math.cos(arcA) * 44;
        const sy = J.chest.y - 26 + Math.sin(arcA) * 38;
        const dx = this.dummyX - sx;
        const dy = 148 + (i - 3) * 8 - sy;
        const len = Math.hypot(dx, dy) || 1;
        const spd = 430 + i * 26;
        this.projectiles.push({
          kind: 'sword',
          x: sx,
          y: sy,
          vx: (dx / len) * spd,
          vy: (dy / len) * spd,
          angle: Math.atan2(dy, dx),
          life: 0.9,
          maxLife: 0.9,
          color: glow,
          hitDone: false,
          dmg: Math.round(dmg * 0.32),
        });
      }
      return;
    }

    if (vfx === 'taiji_blast') {
      this.projectiles.push({
        kind: 'qi_wave',
        x: J.hdN.x + 12,
        y: J.hdN.y,
        vx: 370,
        vy: 0,
        angle: 0,
        life: 0.65,
        maxLife: 0.65,
        color: glow,
        hitDone: false,
        dmg,
      });
      this.rings.push({
        x: J.hdN.x + 8,
        y: J.hdN.y,
        r: 4,
        maxR: 34,
        life: 0.25,
        maxLife: 0.25,
        color: glow,
        tiltY: 1,
      });
      return;
    }

    // Melee impacts (slash, heavy_slash, thrust, palm, dragon_slam)
    const ix = this.dummyX - 6;
    const iy = vfx === 'dragon_slam' ? 168 : vfx === 'heavy_slash' ? 142 : 148 + (Math.random() - 0.5) * 18;
    if (vfx === 'thrust') {
      // Razor-sharp spiral spear/sword thrust Qi cone!
      this.projectiles.push({
        kind: 'qi_wave',
        x: J.wMid.x,
        y: J.wMid.y,
        vx: 280,
        vy: 0,
        angle: J.wAngle,
        life: 0.16,
        maxLife: 0.16,
        color: glow,
        hitDone: true,
        dmg: 0,
      });
    } else if (vfx === 'dragon_slam') {
      // Towering golden-flame pillar rings on Spear dragon slam!
      for (let k = 0; k < 3; k++) {
        this.rings.push({
          x: ix,
          y: 224 - k * 28,
          r: 8,
          maxR: 62 - k * 10,
          life: 0.42,
          maxLife: 0.42,
          color: k === 1 ? '#ffffff' : glow,
          tiltY: 0.32,
        });
      }
    }
    this.triggerImpact(ix, iy, dmg, crit, glow, shake, hitStop);
  }

  update(dt: number, groundY: number): void {
    // Camera shake decay
    if (this.shakeAmp > 0.08) {
      this.shakeX = (Math.random() - 0.5) * 2 * this.shakeAmp;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shakeAmp;
      this.shakeAmp *= Math.pow(0.015, dt);
    } else {
      this.shakeAmp = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }

    // Dummy spring recoil
    const df = -this.dummyRecoil * 220 - this.dummyRecoilVel * 14;
    this.dummyRecoilVel += df * dt;
    this.dummyRecoil += this.dummyRecoilVel * dt;
    if (this.dummyFlash > 0) this.dummyFlash = Math.max(0, this.dummyFlash - dt);

    // Ambient petals & fireflies
    const now = performance.now() * 0.002;
    for (const a of this.ambient) {
      a.x += (a.vx + Math.sin(now + a.phase) * 6) * dt;
      a.y += (a.vy + Math.cos(now * 1.2 + a.phase) * 5) * dt;
      if (a.x < -10) a.x = 470;
      if (a.y > groundY - 4) a.y = -6;
      if (a.y < -10) a.y = groundY - 12;
    }

    // Trails
    for (let i = this.trails.length - 1; i >= 0; i--) {
      this.trails[i].life -= dt;
      if (this.trails[i].life <= 0) this.trails.splice(i, 1);
    }

    // Projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (!p.hitDone && p.x >= this.dummyX - 18 && p.x <= this.dummyX + 26 && p.y >= 90 && p.y <= groundY) {
        p.hitDone = true;
        const isBig = p.kind === 'phoenix' || p.kind === 'qi_wave';
        this.triggerImpact(
          this.dummyX - 4,
          Math.min(groundY - 22, Math.max(115, p.y)),
          p.dmg,
          isBig,
          p.color,
          isBig ? 9.5 : 4.5,
          isBig ? 0.065 : 0.025,
        );
        if (p.kind !== 'phoenix') p.life = 0;
      }
      if (p.life <= 0 || p.x > 490 || p.y > groundY + 4) {
        this.projectiles.splice(i, 1);
      }
    }

    // Sparks with gravity & ground bounce
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.vy += 460 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.y > groundY) {
        s.y = groundY;
        s.vy *= -0.45;
        s.vx *= 0.72;
      }
      s.life -= dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }

    // Shockwave rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      const t = 1 - r.life / r.maxLife;
      r.r = 4 + (r.maxR - 4) * (1 - Math.pow(1 - t, 3));
      if (r.life <= 0) this.rings.splice(i, 1);
    }

    // Damage popups
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const d = this.pops[i];
      d.y += d.vy * dt;
      d.vy *= Math.pow(0.25, dt);
      d.life -= dt;
      if (d.life <= 0) this.pops.splice(i, 1);
    }
  }

  /** Draw HD-2D Xianxia Mountain-Altar Stage (zero shadowBlur!) */
  drawStageBg(ctx: CanvasRenderingContext2D, W: number, H: number, groundY: number, t: number): void {
    // Twilight celestial ink-jade sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, '#0a1120');
    sky.addColorStop(0.45, '#132238');
    sky.addColorStop(0.82, '#1d3647');
    sky.addColorStop(1, '#264552');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Subtle moon & multi-ring atmospheric halo (no shadowBlur!)
    const mx = 368;
    const my = 56;
    for (const [r, a] of [
      [68, 0.04],
      [46, 0.08],
      [30, 0.14],
    ] as [number, number][]) {
      ctx.fillStyle = `rgba(210, 245, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(mx, my, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#edf8ff';
    ctx.beginPath();
    ctx.arc(mx, my, 17, 0, Math.PI * 2);
    ctx.fill();

    // Distant Shan-Shui floating immortal peaks
    ctx.fillStyle = '#101f30';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(38, 128);
    ctx.lineTo(74, 152);
    ctx.lineTo(132, 92);
    ctx.lineTo(188, 148);
    ctx.lineTo(256, 108);
    ctx.lineTo(318, 146);
    ctx.lineTo(395, 86);
    ctx.lineTo(460, 138);
    ctx.lineTo(460, groundY);
    ctx.closePath();
    ctx.fill();

    // Mid-layer misty mountain ridge + silhouette Xianxia pagoda spire
    ctx.fillStyle = '#172b3e';
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(52, 166);
    ctx.lineTo(106, 140);
    ctx.lineTo(170, 178);
    ctx.lineTo(245, 146);
    ctx.lineTo(315, 172);
    ctx.lineTo(410, 134);
    ctx.lineTo(460, 168);
    ctx.lineTo(460, groundY);
    ctx.closePath();
    ctx.fill();

    // Distant cloud mist bands drifting gently
    ctx.fillStyle = 'rgba(130, 215, 215, 0.08)';
    for (let i = 0; i < 3; i++) {
      const cx = ((t * (7 + i * 3) + i * 160) % (W + 160)) - 80;
      const cy = 152 + i * 18;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 85, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ancient Stone Cultivation Altar (Thạch Đài)
    const floor = ctx.createLinearGradient(0, groundY - 8, 0, H);
    floor.addColorStop(0, '#2a3d4d');
    floor.addColorStop(0.2, '#1d2b38');
    floor.addColorStop(1, '#0d141d');
    ctx.fillStyle = floor;
    ctx.fillRect(0, groundY - 4, W, H - groundY + 4);

    // Carved stone edge highlight & tiles
    ctx.strokeStyle = 'rgba(145, 224, 224, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, groundY - 3.5);
    ctx.lineTo(W, groundY - 3.5);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(95, 140, 165, 0.18)';
    ctx.lineWidth = 1;
    for (let tx = 20; tx < W; tx += 52) {
      ctx.beginPath();
      ctx.moveTo(tx, groundY - 3);
      ctx.lineTo(tx - 16, H);
      ctx.stroke();
    }

    // Subtle engraved Daoist floor circle under cultivator
    ctx.strokeStyle = 'rgba(110, 230, 215, 0.14)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(152, groundY + 4, 62, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(152, groundY + 4, 42, 7.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Ambient drifting spirit petals / fireflies
    for (const a of this.ambient) {
      if (a.kind === 'firefly') {
        const pulse = 0.45 + 0.55 * Math.sin(t * 3 + a.phase);
        ctx.fillStyle = `rgba(116, 255, 224, ${0.22 * pulse})`;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.size * 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(235, 255, 248, ${0.8 * pulse})`;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.size * 0.75, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255, 206, 222, 0.45)';
        ctx.beginPath();
        ctx.ellipse(a.x, a.y, a.size * 1.4, a.size * 0.65, a.phase + t, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /** Draw Realm Aura & Floating Sword Halo BEHIND character (strictly behind layer!) */
  drawBehindCharacter(
    ctx: CanvasRenderingContext2D,
    J: RigJoints,
    realmAura: RealmTier,
    weaponTier: 0 | 1 | 2,
    t: number,
  ): void {
    const cx = J.chest.x;
    const cy = J.chest.y + 4;

    if (realmAura === 'luyen_khi') {
      // Gentle jade wind-qi ring behind body
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(72, 232, 200, 0.24)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, 38 + Math.sin(t * 3) * 2.5, t, t + Math.PI * 1.3);
      ctx.stroke();
      ctx.restore();
    } else if (realmAura === 'ket_dan') {
      // Rotating violet-gold Golden Core rune ring behind shoulders!
      ctx.save();
      ctx.translate(cx, cy - 6);
      ctx.rotate(t * 0.85);
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(182, 120, 255, 0.34)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 214, 112, 0.32)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 38, Math.sin(a) * 38);
        ctx.lineTo(Math.cos(a) * 48, Math.sin(a) * 48);
        ctx.stroke();
      }
      ctx.restore();
    } else if (realmAura === 'hoa_than') {
      // Majestic Hóa Thần Celestial Dao Halo (Vòng Đạo Văn Hoàng Kim!)
      ctx.save();
      ctx.translate(cx, cy - 10);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255, 210, 96, 0.08)';
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(t * 0.55);
      ctx.strokeStyle = 'rgba(255, 224, 118, 0.55)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(56, 245, 210, 0.42)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, 39, 0, Math.PI * 2);
      ctx.stroke();

      // 8 Bagua celestial rays
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 232, 140, 0.65)' : 'rgba(64, 245, 214, 0.5)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 39, Math.sin(a) * 39);
        ctx.lineTo(Math.cos(a) * 53, Math.sin(a) * 53);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Vạn Kiếm Quy Tông floating spirit sword halo behind cultivator!
    const haloCount = Math.round(J.swordHalo);
    if (haloCount > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const col = weaponTier === 2 ? '#ffe066' : '#5efae0';
      for (let i = 0; i < haloCount; i++) {
        const arcA = -Math.PI * 0.85 + (i / Math.max(1, haloCount - 1)) * Math.PI * 0.7;
        const sx = cx - 8 + Math.cos(arcA) * 52;
        const sy = cy - 18 + Math.sin(arcA) * 44 + Math.sin(t * 6 + i) * 2.5;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(arcA + Math.PI * 0.5);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(0, -18);
        ctx.lineTo(3, -10);
        ctx.lineTo(2, 10);
        ctx.lineTo(-2, 10);
        ctx.lineTo(-3, -10);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-0.8, -14, 1.6, 20);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  /** Draw Martial Training Dummy (Mộc Nhân Trụ) */
  drawDummy(ctx: CanvasRenderingContext2D, groundY: number): void {
    const x = this.dummyX;
    const lean = this.dummyRecoil * 0.015;
    ctx.save();

    // Ground shadow
    ctx.fillStyle = 'rgba(5, 10, 18, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x, groundY + 1, 20, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Carved stone pedestal base
    ctx.fillStyle = '#2d3b4a';
    ctx.strokeStyle = '#120d1a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 16, groundY + 1);
    ctx.lineTo(x - 12, groundY - 12);
    ctx.lineTo(x + 12, groundY - 12);
    ctx.lineTo(x + 16, groundY + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Pivoting martial spirit wooden post
    ctx.translate(x, groundY - 10);
    ctx.rotate(lean);

    const flash = this.dummyFlash > 0;
    const wg = ctx.createLinearGradient(-10, -110, 10, -110);
    if (flash) {
      wg.addColorStop(0, '#fff7cc');
      wg.addColorStop(1, '#ffd97a');
    } else {
      wg.addColorStop(0, '#805c40');
      wg.addColorStop(0.55, '#593e2b');
      wg.addColorStop(1, '#362418');
    }
    ctx.fillStyle = wg;
    ctx.strokeStyle = '#120d1a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-9.5, -112, 19, 114, 5);
    ctx.fill();
    ctx.stroke();

    // Crossbar martial arms
    ctx.fillStyle = flash ? '#ffefb3' : '#634530';
    ctx.beginPath();
    ctx.roundRect(-24, -84, 48, 8.5, 3);
    ctx.fill();
    ctx.stroke();

    // Top straw/jade talisman ring & target emblem
    ctx.fillStyle = flash ? '#ffffff' : '#d1a453';
    ctx.fillRect(-10.5, -96, 21, 5);
    ctx.strokeRect(-10.5, -96, 21, 5);
    ctx.fillRect(-10.5, -52, 21, 5);
    ctx.strokeRect(-10.5, -52, 21, 5);

    // Painted talisman target center
    ctx.strokeStyle = flash ? '#ff6a33' : '#c94c3e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -70, 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = flash ? '#ff6a33' : '#c94c3e';
    ctx.beginPath();
    ctx.arc(0, -70, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /** Draw Foreground Additive Combat VFX (Zero ctx.shadowBlur — silky multi-pass additive!) */
  drawForegroundVfx(ctx: CanvasRenderingContext2D, J: RigJoints, t: number): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 0. Flying Sword Qi Wake beneath boots when Riding Sword (Đạp Kiếm Ngự Không!)
    if (J.rideSword) {
      const fx = J.wMid.x;
      const fy = J.wMid.y + 3;
      for (const [rx, ry, a, col] of [
        [44, 7.5, 0.16, '#4cf5d8'],
        [28, 4.2, 0.3, '#ffe788'],
        [16, 2.2, 0.55, '#ffffff'],
      ] as [number, number, number, string][]) {
        ctx.fillStyle = col;
        ctx.globalAlpha = a * (0.85 + 0.15 * Math.sin(t * 7));
        ctx.beginPath();
        ctx.ellipse(fx, fy, rx, ry, -0.03, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 1. Silky Catmull-Rom Tapered Crescent Qi Slash Ribbon (ZERO jagged facets!)
    if (this.trails.length >= 3) {
      // Subdivide trail into silky curved points
      const smoothTip: Vec2[] = [];
      const smoothMid: Vec2[] = [];
      const n = this.trails.length;
      const sub = 4;
      for (let i = 0; i < n - 1; i++) {
        const p0 = this.trails[Math.max(0, i - 1)];
        const p1 = this.trails[i];
        const p2 = this.trails[i + 1];
        const p3 = this.trails[Math.min(n - 1, i + 2)];
        for (let s = 0; s < sub; s++) {
          const u = s / sub;
          const u2 = u * u;
          const u3 = u2 * u;
          const cr = (a: number, b: number, c: number, d: number) =>
            0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
          const lifeFrac = (p1.life + (p2.life - p1.life) * u) / p1.maxLife;
          const tipPt = {
            x: cr(p0.tip.x, p1.tip.x, p2.tip.x, p3.tip.x),
            y: cr(p0.tip.y, p1.tip.y, p2.tip.y, p3.tip.y),
          };
          const rawMid = {
            x: cr(p0.mid.x, p1.mid.x, p2.mid.x, p3.mid.x),
            y: cr(p0.mid.y, p1.mid.y, p2.mid.y, p3.mid.y),
          };
          // Taper inner edge smoothly toward tip at tail end so crescent forms a razor point!
          const taper = Math.max(0.05, Math.min(1, lifeFrac * 1.15));
          smoothTip.push(tipPt);
          smoothMid.push({
            x: tipPt.x + (rawMid.x - tipPt.x) * taper,
            y: tipPt.y + (rawMid.y - tipPt.y) * taper,
          });
        }
      }
      smoothTip.push(this.trails[n - 1].tip);
      smoothMid.push(this.trails[n - 1].mid);

      const latest = this.trails[n - 1];
      const oldest = this.trails[0];
      const gradGlow = ctx.createLinearGradient(oldest.tip.x, oldest.tip.y, latest.tip.x, latest.tip.y);
      gradGlow.addColorStop(0, 'rgba(255,255,255,0)');
      gradGlow.addColorStop(0.55, latest.colorGlow);
      gradGlow.addColorStop(1, latest.colorCore);

      for (const pass of [
        { alpha: 0.24, innerBias: 1.18, style: gradGlow },
        { alpha: 0.48, innerBias: 0.82, style: gradGlow },
        { alpha: 0.82, innerBias: 0.32, style: latest.colorCore },
      ]) {
        ctx.globalAlpha = pass.alpha;
        ctx.fillStyle = pass.style;
        ctx.beginPath();
        ctx.moveTo(smoothTip[0].x, smoothTip[0].y);
        for (let i = 1; i < smoothTip.length; i++) {
          ctx.lineTo(smoothTip[i].x, smoothTip[i].y);
        }
        for (let i = smoothMid.length - 1; i >= 0; i--) {
          const ix = smoothTip[i].x + (smoothMid[i].x - smoothTip[i].x) * pass.innerBias;
          const iy = smoothTip[i].y + (smoothMid[i].y - smoothTip[i].y) * pass.innerBias;
          ctx.lineTo(ix, iy);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // 2. Taiji Spirit Seal in front of unarmed cultivator
    if (J.taijiSeal > 0.05) {
      const sx = J.hdN.x + 14;
      const sy = J.hdN.y;
      const r = 18 * J.taijiSeal;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(t * 2.4);
      ctx.strokeStyle = `rgba(255, 224, 118, ${0.75 * J.taijiSeal})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(72, 245, 218, ${0.65 * J.taijiSeal})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -r * 0.5, r * 0.5, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.arc(0, r * 0.5, r * 0.5, Math.PI * 0.5, -Math.PI * 0.5, true);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Flying Spirit Projectiles (Arrows, Grand Phoenix Wing Arrow, Flying Swords, Qi Wave)
    for (const p of this.projectiles) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.angle);
      if (p.kind === 'phoenix') {
        // Grand blazing Phoenix Spirit Arrow with multi-layered sweeping fire wings!
        ctx.fillStyle = 'rgba(255, 115, 36, 0.28)';
        ctx.beginPath();
        ctx.moveTo(32, 0);
        ctx.quadraticCurveTo(-4, -34, -46, -28);
        ctx.lineTo(-20, -6);
        ctx.lineTo(-42, 0);
        ctx.lineTo(-20, 6);
        ctx.lineTo(-46, 28);
        ctx.quadraticCurveTo(-4, 34, 32, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 212, 74, 0.62)';
        ctx.beginPath();
        ctx.moveTo(30, 0);
        ctx.quadraticCurveTo(2, -18, -32, -16);
        ctx.lineTo(-14, 0);
        ctx.lineTo(-32, 16);
        ctx.quadraticCurveTo(2, 18, 30, 0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#fffef0';
        ctx.beginPath();
        ctx.moveTo(32, 0);
        ctx.lineTo(-24, -4.5);
        ctx.lineTo(-16, 0);
        ctx.lineTo(-24, 4.5);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'sword') {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = 0.45;
        ctx.fillRect(-26, -4, 40, 8);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(-16, -2.6);
        ctx.lineTo(-12, 0);
        ctx.lineTo(-16, 2.6);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'qi_wave') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 6;
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.arc(-8, 0, 22, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        ctx.arc(-8, 0, 22, -Math.PI * 0.38, Math.PI * 0.38);
        ctx.stroke();
      } else {
        // Radiant Spirit Arrow
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4.2;
        ctx.globalAlpha = 0.42;
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.lineTo(14, 0);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-18, 0);
        ctx.lineTo(14, 0);
        ctx.stroke();
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(17, 0);
        ctx.lineTo(9, -3.2);
        ctx.lineTo(11, 0);
        ctx.lineTo(9, 3.2);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 4. Shockwave rings
    for (const r of this.rings) {
      const a = Math.max(0, r.life / r.maxLife);
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = a * 0.8;
      ctx.lineWidth = 2.2 * a + 0.7;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, r.r, r.r * r.tiltY, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. Bouncing sparks
    for (const s of this.sparks) {
      const a = Math.max(0, s.life / s.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 6. Floating Damage Numbers (normal blend for crisp readability)
    ctx.save();
    ctx.textAlign = 'center';
    for (const d of this.pops) {
      const a = Math.min(1, (d.life / d.maxLife) * 1.6);
      ctx.globalAlpha = a;
      ctx.font = d.crit ? '800 15px system-ui, sans-serif' : '700 12px system-ui, sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0e0b16';
      ctx.strokeText(d.text, d.x, d.y);
      ctx.fillStyle = d.color;
      ctx.fillText(d.text, d.x, d.y);
    }
    ctx.restore();
  }
}
