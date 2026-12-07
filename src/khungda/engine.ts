import { getAnimFrames } from './animations';
import { getArmorPalette, getPantsPalette, SkinAtlasManager } from './partAtlas';
import {
  computeRig,
  drawSkeletonOverlay,
  easeVal,
  lerpPose,
  SkeletonSprings,
  VerletChain,
} from './skeleton';
import type {
  ActionId,
  CustomSlotKey,
  EquipLoadout,
  PartAttachment,
  RenderStyle,
  RigJoints,
  SlotId,
  Vec2,
  ViewMode,
} from './types';
import { XianxiaVfxSystem } from './vfxAndStage';

const VIRTUAL_W = 460;
const VIRTUAL_H = 260;
const GROUND_Y = 224;
const ORIGIN_X = 148;
const INK = '#120d1a';

export class KhungDaEngine {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  private pixelBuf: HTMLCanvasElement;
  private pixelCtx: CanvasRenderingContext2D;

  atlas = new SkinAtlasManager();
  vfx = new XianxiaVfxSystem();
  springs = new SkeletonSprings();

  loadout: EquipLoadout = {
    headgear: 'luyen_khi',
    armor: 'luyen_khi',
    pants: 'luyen_khi',
    weaponType: 'sword',
    weaponTier: 1,
    realmAura: 'luyen_khi',
  };

  action: ActionId = 'idle';
  viewMode: ViewMode = 'skin';
  renderStyle: RenderStyle = 'hd2d';
  showBones = false;
  paused = false;
  speed = 1;

  // Animation timeline state
  kfIdx = 0;
  kfTimer = 0;
  private kfHitFired = false;
  time = 0;
  private blinkTimer = 2.6;
  private blinking = false;
  private prevPelvisX = ORIGIN_X;

  // Verlet Secondary Motion Chains (Hair, Immortal Silk Ribbons, 3-Strand Daoist Robe Hems, Sleeves, Tassel)
  hairMain = new VerletChain(10, 6.2, ORIGIN_X, 92, 230, 0.95, 1.3);
  hairSide = new VerletChain(5, 4.5, ORIGIN_X, 94, 240, 0.94, 1.0);
  robeBack = new VerletChain(8, 7.6, ORIGIN_X - 4, 146, 260, 0.95, 1.15);
  robeMid = new VerletChain(8, 7.8, ORIGIN_X, 146, 260, 0.95, 1.15);
  robeFront = new VerletChain(8, 7.4, ORIGIN_X + 4, 146, 260, 0.95, 1.15);
  ribbonL = new VerletChain(11, 7.2, ORIGIN_X, 110, -48, 0.96, 1.65); // Floats lightly upward!
  ribbonR = new VerletChain(11, 7.2, ORIGIN_X, 110, -36, 0.96, 1.55);
  sash = new VerletChain(7, 5.4, ORIGIN_X, 145, 250, 0.95, 1.2);
  weaponTassel = new VerletChain(6, 4.0, ORIGIN_X, 140, 260, 0.93, 1.35);

  lastRig: RigJoints | null = null;
  private rafId = 0;
  private lastTs = 0;
  onStateChange?: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.pixelBuf = document.createElement('canvas');
    this.pixelCtx = this.pixelBuf.getContext('2d')!;

    const initFrames = getAnimFrames(this.loadout.weaponType, this.action);
    this.springs.reset(initFrames[0].pose);
    const J = computeRig(initFrames[0].pose, ORIGIN_X, GROUND_Y, this.loadout.weaponType, 0);
    this.snapChains(J);
    this.lastRig = J;
  }

  private snapChains(J: RigJoints): void {
    this.hairMain.snapTo({ x: J.headTop.x - 4, y: J.headTop.y + 4 }, -0.45, 0.88);
    this.hairSide.snapTo({ x: J.headCenter.x + 2, y: J.headCenter.y - 2 }, -0.1, 0.98);
    this.robeBack.snapTo({ x: J.pelvis.x - 5, y: J.pelvis.y + 4 }, -0.22, 0.97);
    this.robeMid.snapTo({ x: J.pelvis.x, y: J.pelvis.y + 5 }, -0.05, 0.99);
    this.robeFront.snapTo({ x: J.pelvis.x + 5, y: J.pelvis.y + 4 }, 0.14, 0.98);
    this.ribbonL.snapTo({ x: J.shN.x - 4, y: J.shN.y }, -0.82, -0.32);
    this.ribbonR.snapTo({ x: J.shF.x + 2, y: J.shF.y }, -0.78, 0.25);
    this.sash.snapTo({ x: J.pelvis.x + 3, y: J.pelvis.y + 2 }, -0.12, 0.99);
    this.weaponTassel.snapTo(J.wPommel, -0.3, 0.95);
  }

  start(): void {
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      if (!this.paused) {
        this.step(rawDt * this.speed);
      }
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    cancelAnimationFrame(this.rafId);
  }

  setAction(act: ActionId): void {
    this.action = act;
    this.kfIdx = 0;
    this.kfTimer = 0;
    this.kfHitFired = false;
    this.onStateChange?.();
  }

  setLoadout(partial: Partial<EquipLoadout>): void {
    const prevType = this.loadout.weaponType;
    this.loadout = { ...this.loadout, ...partial };
    // Notice the golden rule from video 04:38 & 06:00:
    // Changing weapon TIER or ARMOR/HELMET/PANTS keeps current animation running seamlessly!
    // Changing weapon TYPE switches cleanly to that weapon class's dedicated Animation Set!
    if (partial.weaponType && partial.weaponType !== prevType) {
      this.kfIdx = 0;
      this.kfTimer = 0;
      this.kfHitFired = false;
    }
    this.onStateChange?.();
  }

  applyPreset(preset: 'pham' | 'luyen_khi' | 'ket_dan' | 'hoa_than'): void {
    const tierMap: Record<typeof preset, 0 | 1 | 2> = {
      pham: 0,
      luyen_khi: 1,
      ket_dan: 1,
      hoa_than: 2,
    };
    this.setLoadout({
      headgear: preset,
      armor: preset,
      pants: preset,
      realmAura: preset,
      weaponTier: tierMap[preset],
    });
  }

  /** Advance deterministically (also used by Step Frame & Playwright audit!) */
  step(dt: number): void {
    this.time += dt;

    // Natural blinking
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinking = !this.blinking;
      this.blinkTimer = this.blinking ? 0.11 : 2.4 + Math.random() * 2.2;
    }

    // Hit-stop freeze frames (world VFX still settle softly!)
    if (this.vfx.hitStop > 0) {
      this.vfx.hitStop = Math.max(0, this.vfx.hitStop - dt);
      this.vfx.update(dt * 0.2, GROUND_Y);
      return;
    }

    const frames = getAnimFrames(this.loadout.weaponType, this.action);
    const cur = frames[this.kfIdx % frames.length];
    const next = frames[(this.kfIdx + 1) % frames.length];

    this.kfTimer += dt;
    const prog = Math.min(1, this.kfTimer / Math.max(0.01, cur.d));
    const eased = easeVal(prog, cur.ease);
    const targetPose = lerpPose(cur.pose, next.pose, eased);
    const springPose = this.springs.step(targetPose, dt);

    const breath = Math.sin(this.time * 2.4);
    const J = computeRig(springPose, ORIGIN_X, GROUND_Y, this.loadout.weaponType, breath);
    this.lastRig = J;

    // Trigger keyframe impact/VFX at 48% into active strike keyframe
    if ((cur.hit || cur.vfx) && !this.kfHitFired && prog >= 0.42) {
      this.kfHitFired = true;
      if (cur.vfx) {
        this.vfx.triggerVfx(
          cur.vfx,
          J,
          this.loadout.weaponType,
          this.loadout.weaponTier,
          this.loadout.realmAura,
          cur.dmgMul ?? 1,
          cur.hitStop ?? 0.05,
          cur.shake ?? 5,
        );
      }
    }

    // Emit smooth additive blade/spearhead Qi trails during active swings!
    if (cur.trail && (this.loadout.weaponType === 'sword' || this.loadout.weaponType === 'spear')) {
      const [core, glow] = this.vfx.getAccentColor(
        this.loadout.weaponType,
        this.loadout.weaponTier,
        this.loadout.realmAura,
      );
      // Keep spear trail sleekly tight to the spearhead blade (78%..100%) instead of mid-shaft!
      const innerPt =
        this.loadout.weaponType === 'spear'
          ? {
              x: J.wGrip.x + (J.wTip.x - J.wGrip.x) * 0.74,
              y: J.wGrip.y + (J.wTip.y - J.wGrip.y) * 0.74,
            }
          : J.wMid;
      this.vfx.addTrail(J.wTip, innerPt, core, glow);
    }

    // Advance keyframe
    if (this.kfTimer >= cur.d) {
      this.kfTimer -= cur.d;
      this.kfIdx++;
      this.kfHitFired = false;
      if (this.kfIdx >= frames.length) {
        if (this.action === 'combo' || this.action === 'ultimate' || this.action === 'parry') {
          this.action = 'idle';
          this.kfIdx = 0;
          this.onStateChange?.();
        } else {
          this.kfIdx = 0;
        }
      }
    }

    // Update Verlet physics chains driven by character motion + mountain wind
    const velX = (J.pelvis.x - this.prevPelvisX) / Math.max(0.004, dt);
    this.prevPelvisX = J.pelvis.x;
    const isRunning = this.action === 'run';
    const windX = -68 - velX * 1.15 - (isRunning ? 210 : 0) + Math.sin(this.time * 1.8) * 26;
    const windY = Math.cos(this.time * 2.2) * 16;

    const hairAnchor: Vec2 = {
      x: J.headTop.x - Math.cos(J.headRad) * 6,
      y: J.headTop.y + 5.5,
    };
    this.hairMain.update(hairAnchor, dt, windX * 1.18, windY, GROUND_Y);
    this.hairSide.update({ x: J.headCenter.x - 1, y: J.headCenter.y - 1 }, dt, windX * 0.55, windY, GROUND_Y);

    // Knot-free smooth Daoist robe hems (pure natural wind + gentle drift, ZERO mid-chain crunch!)
    this.robeBack.update({ x: J.pelvis.x - 6, y: J.pelvis.y + 5 }, dt, windX * 1.15, windY, GROUND_Y);
    this.robeMid.update({ x: J.pelvis.x, y: J.pelvis.y + 6 }, dt, windX * 0.95, windY, GROUND_Y);
    this.robeFront.update({ x: J.pelvis.x + 5, y: J.pelvis.y + 5 }, dt, windX * 0.72, windY, GROUND_Y);

    this.ribbonL.update({ x: J.shN.x - 2, y: J.shN.y + 2 }, dt, windX * 1.25, -26 + windY, GROUND_Y);
    this.ribbonR.update({ x: J.shF.x + 2, y: J.shF.y + 1 }, dt, windX * 1.15, -20 + windY, GROUND_Y);
    this.sash.update({ x: J.pelvis.x + 3, y: J.pelvis.y + 3 }, dt, windX * 1.1, windY, GROUND_Y);

    const tasselAnchor =
      this.loadout.weaponType === 'spear'
        ? {
            x: J.wGrip.x + Math.cos(J.wAngle) * 63,
            y: J.wGrip.y + Math.sin(J.wAngle) * 63,
          }
        : J.wPommel;
    this.weaponTassel.update(tasselAnchor, dt, windX * 1.2, windY, GROUND_Y);

    this.vfx.update(dt, GROUND_Y);
  }

  /** Helper: draw a baked modular PartAttachment locked cleanly to its bone pivot! */
  private drawPart(
    ctx: CanvasRenderingContext2D,
    part: PartAttachment | null | undefined,
    pivotX: number,
    pivotY: number,
    rotRad: number,
  ): void {
    if (!part) return;
    ctx.save();
    ctx.translate(pivotX, pivotY);
    ctx.rotate(rotRad);
    const s = part.customScale ?? 1;
    const ox = part.customOx ?? 0;
    const oy = part.customOy ?? 0;
    ctx.drawImage(
      part.canvas,
      (-part.pivotX + ox) * s,
      (-part.pivotY + oy) * s,
      part.w * s,
      part.h * s,
    );
    ctx.restore();
  }

  /** Draw smooth tapered Verlet cloth/hair/ribbon strip */
  private drawChainStrip(
    ctx: CanvasRenderingContext2D,
    pts: Vec2[],
    wStart: number,
    wEnd: number,
    fill: string,
    stroke = INK,
    trimCol?: string,
  ): void {
    if (pts.length < 2) return;
    const left: Vec2[] = [];
    const right: Vec2[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const t = i / (pts.length - 1);
      const half = (wStart + (wEnd - wStart) * t) * 0.5;
      left.push({ x: p.x + nx * half, y: p.y + ny * half });
      right.push({ x: p.x - nx * half, y: p.y - ny * half });
    }
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < left.length; i++) ctx.lineTo(left[i].x, left[i].y);
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.25;
    ctx.stroke();

    if (trimCol) {
      ctx.strokeStyle = trimCol;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(left[left.length - 1].x, left[left.length - 1].y);
      ctx.lineTo(right[right.length - 1].x, right[right.length - 1].y);
      ctx.stroke();
    }
  }

  /** Draw dynamic bowstring + nocked spirit arrow straight between flexed bow tips & draw hand! */
  private drawBowStringAndArrow(ctx: CanvasRenderingContext2D, J: RigJoints, isGray: boolean): void {
    if (this.loadout.weaponType !== 'bow' || !J.bowTop || !J.bowBot || !J.bowNock) return;
    ctx.save();
    // Bowstring
    ctx.strokeStyle = isGray ? '#d4e2ff' : this.loadout.weaponTier === 2 ? '#ffe585' : '#dffbf5';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(J.bowTop.x, J.bowTop.y);
    ctx.lineTo(J.bowNock.x, J.bowNock.y);
    ctx.lineTo(J.bowBot.x, J.bowBot.y);
    ctx.stroke();

    // Nocked arrow visible whenever bow is drawn!
    if (J.bowPull > 0.14) {
      const dx = Math.cos(J.wAngle);
      const dy = Math.sin(J.wAngle);
      const tipX = J.bowNock.x + dx * 48;
      const tipY = J.bowNock.y + dy * 48;

      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(J.bowNock.x, J.bowNock.y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      ctx.strokeStyle = isGray ? '#d8e3f5' : this.loadout.weaponTier === 2 ? '#ffe073' : '#7efce2';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(J.bowNock.x, J.bowNock.y);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      // Glowing spirit arrowhead star at high tension!
      if (J.bowPull > 0.65 && !isGray) {
        const [, glow] = this.vfx.getAccentColor('bow', this.loadout.weaponTier, this.loadout.realmAura);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = glow;
        ctx.globalAlpha = (J.bowPull - 0.6) * 1.4;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(tipX, tipY, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  /** Draw assembled character via exact Spine-style Z-ordered Slot Stack! */
  private drawCharacter(ctx: CanvasRenderingContext2D, J: RigJoints, forceGray: boolean): void {
    const grayPack = this.atlas.getGrayParts(this.loadout.weaponType);
    const getSlot = (slot: SlotId): PartAttachment | null => {
      if (forceGray) return grayPack[slot] ?? null;
      return this.atlas.getSkinPart(
        slot,
        this.loadout,
        J.expr,
        this.blinking,
        J.gripN,
        J.gripF,
      );
    };

    const apal = getArmorPalette(this.loadout.armor);
    const ppal = getPantsPalette(this.loadout.pants);

    const ang = (a: Vec2, b: Vec2) => Math.atan2(b.y - a.y, b.x - a.x);

    // 0. Ground contact shadow directly beneath feet
    const hoverLift = Math.max(0, GROUND_Y - Math.max(J.blN.y, J.blF.y));
    const shadowScale = Math.max(0.45, 1 - hoverLift / 110);
    ctx.fillStyle = `rgba(6, 10, 18, ${0.46 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(J.pelvis.x, GROUND_Y + 2, 24 * shadowScale, 5.2 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // 1. Floating Immortal Silk Ribbons (Tiên Bạch) BEHIND body (Kết Đan / Hóa Thần)
    if (!forceGray && (this.loadout.armor === 'ket_dan' || this.loadout.armor === 'hoa_than')) {
      const ribCol = this.loadout.armor === 'hoa_than' ? 'rgba(255, 224, 128, 0.85)' : 'rgba(176, 134, 255, 0.8)';
      this.drawChainStrip(ctx, this.ribbonR.pts, 4.6, 1.8, ribCol, INK);
    }

    // 2. Back Long Hair Tail (Verlet — iconic Xianxia hero silhouette!)
    if (!forceGray) {
      this.drawChainStrip(ctx, this.hairMain.pts, 9.2, 2.6, '#1a1929', INK);
    }

    // 3. Back split Daoist robe hem (Luyện Khí / Kết Đan / Hóa Thần)
    if (!forceGray && this.loadout.pants !== 'pham') {
      this.drawChainStrip(ctx, this.robeBack.pts, 13, 17, ppal.shade, INK, apal.trim);
    }

    // 4. Far Arm (behind torso)
    this.drawPart(ctx, getSlot('arm_far_upper'), J.shF.x, J.shF.y, ang(J.shF, J.elF));
    this.drawPart(ctx, getSlot('arm_far_lower'), J.elF.x, J.elF.y, ang(J.elF, J.wrF));

    // If Bow is held in far hand, draw bow right with far hand so near hand draws cleanly in front!
    if (this.loadout.weaponType === 'bow') {
      this.drawPart(ctx, getSlot('weapon_main'), J.wGrip.x, J.wGrip.y, J.wAngle);
      this.drawBowStringAndArrow(ctx, J, forceGray);
    }
    this.drawPart(ctx, getSlot('hand_far'), J.wrF.x, J.wrF.y, ang(J.wrF, J.fgF));

    // 5. Far Leg
    this.drawPart(ctx, getSlot('leg_far_thigh'), J.hipF.x, J.hipF.y, ang(J.hipF, J.knF));
    this.drawPart(ctx, getSlot('leg_far_shin'), J.knF.x, J.knF.y, ang(J.knF, J.anF));
    this.drawPart(ctx, getSlot('foot_far'), J.anF.x, J.anF.y + 4, ang(J.hlF, J.toF));

    // 6. Riding Flying Sword beneath feet (Kiếm Tu Ngự Kiếm!)
    if (J.rideSword) {
      this.drawPart(ctx, getSlot('weapon_main'), J.wGrip.x, J.wGrip.y, J.wAngle);
    }

    // 7. Mid Daoist Robe panel
    if (!forceGray && this.loadout.pants !== 'pham') {
      this.drawChainStrip(ctx, this.robeMid.pts, 12, 15, apal.base, INK, apal.trimHi);
    }

    // 8. Near Leg
    this.drawPart(ctx, getSlot('leg_near_thigh'), J.hipN.x, J.hipN.y, ang(J.hipN, J.knN));
    this.drawPart(ctx, getSlot('leg_near_shin'), J.knN.x, J.knN.y, ang(J.knN, J.anN));
    this.drawPart(ctx, getSlot('foot_near'), J.anN.x, J.anN.y + 4, ang(J.hlN, J.toN));

    // 9. Pelvis/Hips & Torso (upright parts aligned to spine bone!)
    this.drawPart(ctx, getSlot('hips'), J.pelvis.x, J.pelvis.y, J.pelvisRad);
    this.drawPart(ctx, getSlot('torso'), J.pelvis.x, J.pelvis.y, J.torsoRad + Math.PI * 0.5);

    // 10. Front Split Robe Tail & Waist Jade Sash
    if (!forceGray) {
      if (this.loadout.pants !== 'pham') {
        this.drawChainStrip(ctx, this.robeFront.pts, 9.5, 13, apal.light, INK, apal.trim);
      }
      this.drawChainStrip(ctx, this.sash.pts, 3.6, 1.8, apal.accent, INK);
    }

    // 11. Neck, Sculpted Non-Chibi Head, Framing Side Hair & Crown/Helmet!
    this.drawPart(ctx, getSlot('neck'), J.neckBase.x, J.neckBase.y, J.neckRad);
    this.drawPart(ctx, getSlot('head'), J.headBase.x, J.headBase.y, J.headRad);
    if (!forceGray) {
      this.drawChainStrip(ctx, this.hairSide.pts, 3.2, 1.1, '#1a1929', INK);
      this.drawPart(ctx, getSlot('helmet'), J.headBase.x, J.headBase.y, J.headRad);
    }

    // 12. Weapon Main (Sword / Spear / Unarmed) placed UNDER near hand so fingers wrap ON TOP! (FEH trick!)
    if (this.loadout.weaponType !== 'bow' && !J.rideSword) {
      if (!forceGray && (this.loadout.weaponType === 'sword' || this.loadout.weaponType === 'spear')) {
        const tasCol = this.loadout.weaponTier === 2 ? '#ffdf6b' : '#d63a49';
        this.drawChainStrip(ctx, this.weaponTassel.pts, 3.2, 1.4, tasCol, INK);
      }
      this.drawPart(ctx, getSlot('weapon_main'), J.wGrip.x, J.wGrip.y, J.wAngle);
    }

    // 13. Near Arm + Draped Wide Xianxia Sleeve (Quảng Tụ!) + Layered Pauldron + Front Hand wrapping OVER weapon grip!
    this.drawPart(ctx, getSlot('arm_near_upper'), J.shN.x, J.shN.y, ang(J.shN, J.elN));
    if (!forceGray && (this.loadout.armor === 'luyen_khi' || this.loadout.armor === 'hoa_than')) {
      // Draped wide silk Daoist sleeve hanging gracefully beneath elbow -> wrist!
      ctx.save();
      ctx.fillStyle = apal.light;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(J.elN.x, J.elN.y + 2);
      ctx.lineTo(J.wrN.x, J.wrN.y + 2);
      ctx.quadraticCurveTo((J.elN.x + J.wrN.x) * 0.5 - 3, Math.max(J.elN.y, J.wrN.y) + 16, J.elN.x - 4, J.elN.y + 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = apal.trim;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(J.wrN.x - 1, J.wrN.y + 2);
      ctx.quadraticCurveTo((J.elN.x + J.wrN.x) * 0.5 - 3, Math.max(J.elN.y, J.wrN.y) + 14.5, J.elN.x - 3.5, J.elN.y + 12);
      ctx.stroke();
      ctx.restore();
    }
    this.drawPart(ctx, getSlot('pauldron_near'), J.shN.x, J.shN.y, J.torsoRad + Math.PI * 0.5);
    this.drawPart(ctx, getSlot('arm_near_lower'), J.elN.x, J.elN.y, ang(J.elN, J.wrN));
    this.drawPart(ctx, getSlot('hand_near'), J.wrN.x, J.wrN.y, ang(J.wrN, J.fgN));

    // 14. Near Immortal Silk Ribbon (Hóa Thần)
    if (!forceGray && this.loadout.armor === 'hoa_than') {
      this.drawChainStrip(ctx, this.ribbonL.pts, 4.4, 1.6, 'rgba(64, 242, 212, 0.78)', INK);
    }
  }

  private renderSceneTo(ctx: CanvasRenderingContext2D, scaleX: number, scaleY: number): void {
    const J = this.lastRig;
    if (!J) return;
    ctx.save();
    ctx.scale(scaleX, scaleY);
    ctx.translate(this.vfx.shakeX, this.vfx.shakeY);

    // 1. HD-2D Xianxia Mountain-Altar Stage
    this.vfx.drawStageBg(ctx, VIRTUAL_W, VIRTUAL_H, GROUND_Y, this.time);

    // 2. Realm Aura & Sword Halo strictly behind character
    if (this.viewMode !== 'gray') {
      this.vfx.drawBehindCharacter(ctx, J, this.loadout.realmAura, this.loadout.weaponTier, this.time);
    }

    // 3. Martial Training Dummy
    this.vfx.drawDummy(ctx, GROUND_Y);

    // 4. Character (Full Skin | Gray Block | Split X-Ray Comparison!)
    if (this.viewMode === 'gray') {
      this.drawCharacter(ctx, J, true);
    } else if (this.viewMode === 'split') {
      // Draw ghosted gray-block mannequin underneath + semi-translucent skin ON TOP
      // so user can visually verify 100% alignment between skin & gray-block pivots!
      this.drawCharacter(ctx, J, true);
      ctx.save();
      ctx.globalAlpha = 0.62;
      this.drawCharacter(ctx, J, false);
      ctx.restore();
    } else {
      this.drawCharacter(ctx, J, false);
    }

    // 5. Optional 37-joint Anatomical Skeleton + Red Pivot Crosshairs + Joint Cap Overlay
    if (this.showBones) {
      drawSkeletonOverlay(ctx, J);
    }

    // 6. Foreground Additive Combat VFX
    this.vfx.drawForegroundVfx(ctx, J, this.time);

    ctx.restore();
  }

  render(): void {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    this.ctx.clearRect(0, 0, cw, ch);

    if (this.renderStyle === 'hd2d') {
      this.ctx.imageSmoothingEnabled = true;
      this.renderSceneTo(this.ctx, cw / VIRTUAL_W, ch / VIRTUAL_H);
      return;
    }

    // Crisp Pixel-Art Downscale -> Nearest-Neighbor Upscale (256p or 180p HD-2D Pixel Art!)
    const targetH = this.renderStyle === 'pixel256' ? 216 : 156;
    const targetW = Math.round((targetH * cw) / ch);
    if (this.pixelBuf.width !== targetW || this.pixelBuf.height !== targetH) {
      this.pixelBuf.width = targetW;
      this.pixelBuf.height = targetH;
    }
    this.pixelCtx.clearRect(0, 0, targetW, targetH);
    this.pixelCtx.imageSmoothingEnabled = true;
    this.renderSceneTo(this.pixelCtx, targetW / VIRTUAL_W, targetH / VIRTUAL_H);

    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(this.pixelBuf, 0, 0, targetW, targetH, 0, 0, cw, ch);
  }

  /** Set external PNG skin into a slot */
  loadCustomPng(slot: CustomSlotKey, file: File): Promise<void> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          this.atlas.setCustomPng(slot, img, this.loadout.weaponType);
          this.render();
          this.onStateChange?.();
          resolve();
        };
        img.onerror = reject;
        img.src = String(reader.result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
}
