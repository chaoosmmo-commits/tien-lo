import { computeRig, drawSkeletonBones, ease, getFrames, lerpPose } from './rig';
import type { Vec2 } from './rig';
import { buildMasterSheetCanvas, buildWeaponPart, sliceSheetToSlots } from './sheetCutter';
import {
  MASTER_GRID,
  RIG_PRESETS,
  type ActionMode,
  type BakedSlot,
  type FootMode,
  type GridSlotId,
  type RigMetrics,
  type RigPresetId,
  type SlotAdjust,
  type StageLayout,
  type VisualMode,
  type WeaponMode,
} from './types';

const VIRTUAL_W = 540;
const VIRTUAL_H = 300;
const GROUND_Y = 258;

export class KhoiXamEngine {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  previewCanvas: HTMLCanvasElement;
  previewCtx: CanvasRenderingContext2D;

  rigId: RigPresetId = 'chibi30';
  layout: StageLayout = 'single';
  footMode: FootMode = 'split12';
  visualMode: VisualMode = 'skin';
  weaponMode: WeaponMode = 'unarmed';
  actionMode: ActionMode = 'idle';
  showBones = false;
  xrayAlpha = 0; // 0 = off, >0 draws gray block ghost under custom skin
  paused = false;
  speed = 1;

  // Per-slot 2-second nudge calibration
  adjusts: Record<GridSlotId, SlotAdjust>;
  selectedSlot: GridSlotId = 'helmet';

  // Baked slot packs (procedural cache + optional user-uploaded custom sheet)
  private procCache = new Map<string, Partial<Record<GridSlotId, BakedSlot>>>();
  private weaponCache = new Map<string, BakedSlot>();
  customSlots: Partial<Record<GridSlotId, BakedSlot>> | null = null;
  customSheetImg: HTMLImageElement | HTMLCanvasElement | null = null;
  customSourceName = '';

  // Timeline state
  time = 0;
  kfIdx = 0;
  kfTimer = 0;
  private rafId = 0;
  private lastTs = 0;
  onChange?: () => void;

  constructor(canvas: HTMLCanvasElement, previewCanvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.previewCanvas = previewCanvas;
    this.previewCtx = previewCanvas.getContext('2d')!;

    this.adjusts = {} as Record<GridSlotId, SlotAdjust>;
    this.resetAdjusts();
    this.refreshSheetPreview();
    void this.loadBuiltInMortalSheet();
  }

  /** Auto-load the AI-generated 12-part Mortal Pixel Art sheet onto Chibi 1:3.0 */
  loadBuiltInMortalSheet(): Promise<void> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        this.customSheetImg = img;
        this.customSlots = sliceSheetToSlots(img, false);
        this.customSourceName = '✓ Đã ghép bộ Phàm Nhân Pixel Art (1 ảnh 4×3 · 12 mảnh đồng nhất)';
        this.visualMode = 'skin';
        this.refreshSheetPreview();
        this.render();
        this.onChange?.();
        resolve();
      };
      img.onerror = () => resolve();
      img.src = './sprites/khoixam/pham_nhan_chibi30_sheet.png';
    });
  }

  resetAdjusts(): void {
    for (const c of MASTER_GRID) {
      this.adjusts[c.slot] = { ox: 0, oy: 0, scale: 1, rotDeg: 0 };
    }
    this.adjusts.weapon = { ox: 0, oy: 0, scale: 1, rotDeg: 0 };
  }

  private getSlotsFor(M: RigMetrics): Partial<Record<GridSlotId, BakedSlot>> {
    if (this.customSlots && this.visualMode === 'skin') {
      return this.customSlots;
    }
    const key = `${M.id}_${this.footMode}_${this.visualMode}`;
    let pack = this.procCache.get(key);
    if (!pack) {
      const sheet = buildMasterSheetCanvas(
        M,
        this.footMode,
        this.visualMode,
        'transparent',
        this.visualMode === 'gray',
      );
      pack = sliceSheetToSlots(sheet, false);
      this.procCache.set(key, pack);
    }
    return pack;
  }

  private getWeaponFor(M: RigMetrics): BakedSlot {
    const key = `${M.id}_${this.weaponMode}_${this.visualMode}`;
    let w = this.weaponCache.get(key);
    if (!w) {
      w = buildWeaponPart(this.weaponMode, M, this.visualMode);
      this.weaponCache.set(key, w);
    }
    return w;
  }

  refreshSheetPreview(): void {
    const pctx = this.previewCtx;
    const pw = this.previewCanvas.width;
    const ph = this.previewCanvas.height;
    pctx.clearRect(0, 0, pw, ph);

    if (this.customSheetImg && this.visualMode === 'skin') {
      // Show the actual AI-generated 12-part Pixel Art Sheet inside the 4x3 grid!
      pctx.fillStyle = '#121928';
      pctx.fillRect(0, 0, pw, ph);
      pctx.imageSmoothingEnabled = false;
      pctx.drawImage(this.customSheetImg, 0, 0, pw, ph);
      pctx.strokeStyle = 'rgba(78, 230, 192, 0.35)';
      pctx.lineWidth = 1;
      for (let c = 1; c < 4; c++) {
        pctx.beginPath();
        pctx.moveTo((pw * c) / 4, 0);
        pctx.lineTo((pw * c) / 4, ph);
        pctx.stroke();
      }
      for (let r = 1; r < 3; r++) {
        pctx.beginPath();
        pctx.moveTo(0, (ph * r) / 3);
        pctx.lineTo(pw, (ph * r) / 3);
        pctx.stroke();
      }
    } else {
      const M = RIG_PRESETS[this.rigId];
      const sheet = buildMasterSheetCanvas(
        M,
        this.footMode,
        this.visualMode === 'skin' && !this.customSlots ? 'skin' : this.visualMode,
        'blueprint',
        this.visualMode !== 'skin',
      );
      pctx.imageSmoothingEnabled = true;
      pctx.drawImage(sheet, 0, 0, pw, ph);
    }

    // Highlight currently selected slot cell on the blueprint preview!
    const cell = MASTER_GRID.find((c) => c.slot === this.selectedSlot);
    if (cell) {
      const cw = pw / 4;
      const ch = ph / 3;
      pctx.strokeStyle = '#ffd166';
      pctx.lineWidth = 3;
      pctx.strokeRect(cell.col * cw + 1.5, cell.row * ch + 1.5, cw - 3, ch - 3);
    }
  }

  /** Export clean 1024×768 Blueprint PNG for ChatGPT/AI painting */
  exportBlueprintDataUrl(magentaBg: boolean): string {
    const M = RIG_PRESETS[this.rigId];
    const sheet = buildMasterSheetCanvas(
      M,
      this.footMode,
      'gray',
      magentaBg ? 'magenta' : 'blueprint',
      true,
    );
    return sheet.toDataURL('image/png');
  }

  /** 1-Click Reload Built-in AI Mortal Pixel Art Sheet! */
  runMockAutoCutTest(): void {
    this.rigId = 'chibi30';
    this.footMode = 'split12';
    void this.loadBuiltInMortalSheet();
  }

  /** Import real user/AI 1024×768 PNG sheet and auto-cut all 12 slots */
  importUserSheet(file: File): Promise<void> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          this.customSheetImg = img;
          this.customSlots = sliceSheetToSlots(img, true);
          this.customSourceName = `Đã tự cắt 12 ô từ: ${file.name}`;
          this.visualMode = 'skin';
          this.refreshSheetPreview();
          this.onChange?.();
          resolve();
        };
        img.onerror = reject;
        img.src = String(reader.result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  clearCustomSheet(): void {
    this.customSlots = null;
    this.customSheetImg = null;
    this.customSourceName = '';
    this.refreshSheetPreview();
    this.onChange?.();
  }

  start(): void {
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
      this.lastTs = ts;
      if (!this.paused) this.step(dt * this.speed);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    cancelAnimationFrame(this.rafId);
  }

  step(dt: number): void {
    this.time += dt;
    const frames = getFrames(this.weaponMode, this.actionMode);
    const cur = frames[this.kfIdx % frames.length];
    this.kfTimer += dt;
    if (this.kfTimer >= cur.d) {
      this.kfTimer -= cur.d;
      this.kfIdx = (this.kfIdx + 1) % frames.length;
    }
  }

  private drawSlot(
    ctx: CanvasRenderingContext2D,
    slot: BakedSlot | undefined,
    pivotX: number,
    pivotY: number,
    rotRad: number,
    dimFar = false,
  ): void {
    if (!slot) return;
    const adj = this.adjusts[slot.slot] ?? { ox: 0, oy: 0, scale: 1, rotDeg: 0 };
    ctx.save();
    ctx.imageSmoothingEnabled = !(this.customSlots && this.visualMode === 'skin');
    ctx.translate(pivotX + adj.ox, pivotY + adj.oy);
    ctx.rotate(rotRad + (adj.rotDeg * Math.PI) / 180);
    if (dimFar) ctx.globalAlpha *= 0.72;
    ctx.drawImage(
      slot.canvas,
      -slot.pivotX * adj.scale,
      -slot.pivotY * adj.scale,
      slot.w * adj.scale,
      slot.h * adj.scale,
    );
    ctx.restore();
  }

  private drawOneCharacter(
    ctx: CanvasRenderingContext2D,
    M: RigMetrics,
    originX: number,
    label?: string,
    isHighlighted = false,
  ): void {
    const frames = getFrames(this.weaponMode, this.actionMode);
    const cur = frames[this.kfIdx % frames.length];
    const next = frames[(this.kfIdx + 1) % frames.length];
    const t = ease(this.kfTimer / Math.max(0.01, cur.d), cur.ease);
    const pose = lerpPose(cur.pose, next.pose, t);
    const breath = Math.sin(this.time * 2.6);
    const R = computeRig(M, pose, originX, GROUND_Y, this.weaponMode, this.footMode, breath);

    const drawPass = (pack: Partial<Record<GridSlotId, BakedSlot>>, weapon: BakedSlot) => {
      const angVert = (a: Vec2, b: Vec2) => Math.atan2(b.y - a.y, b.x - a.x) - Math.PI * 0.5;
      const sway = Math.sin(this.time * 3.4) * 0.08 + (this.actionMode === 'run' ? 0.36 : 0.06);

      // Ground shadow
      ctx.fillStyle = 'rgba(4, 8, 16, 0.48)';
      ctx.beginPath();
      ctx.ellipse(R.pelvis.x, GROUND_Y + 2, 24, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 1. Hair Back
      this.drawSlot(ctx, pack.hair_back, R.headTop.x - 4, R.headTop.y + 6, R.headRad + sway);

      // 2. Far Arm
      this.drawSlot(ctx, pack.upper_arm, R.shF.x, R.shF.y, angVert(R.shF, R.elF), true);
      this.drawSlot(ctx, pack.forearm, R.elF.x, R.elF.y, angVert(R.elF, R.wrF), true);

      // Bow held in far hand + dynamic string
      if (this.weaponMode === 'bow') {
        this.drawSlot(ctx, weapon, R.wGrip.x, R.wGrip.y, R.wAngle);
        if (R.bowTop && R.bowBot && R.bowNock) {
          ctx.strokeStyle = '#d4f6ff';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(R.bowTop.x, R.bowTop.y);
          ctx.lineTo(R.bowNock.x, R.bowNock.y);
          ctx.lineTo(R.bowBot.x, R.bowBot.y);
          ctx.stroke();
        }
      }
      this.drawSlot(ctx, pack.hand, R.wrF.x, R.wrF.y, angVert(R.wrF, R.hdF), true);

      // 3. Far Leg
      this.drawSlot(ctx, pack.thigh, R.hipF.x, R.hipF.y, angVert(R.hipF, R.knF), true);
      this.drawSlot(ctx, pack.shin, R.knF.x, R.knF.y, angVert(R.knF, R.anF), true);
      if (this.footMode === 'split12') {
        this.drawSlot(ctx, pack.foot, R.anF.x, R.anF.y, Math.atan2(R.ftF.y - R.anF.y, R.ftF.x - R.anF.x), true);
      }

      // Riding Sword beneath feet
      if (R.rideSword) {
        this.drawSlot(ctx, weapon, R.wGrip.x, R.wGrip.y, R.wAngle);
      }

      // 4. Near Leg
      this.drawSlot(ctx, pack.thigh, R.hipN.x, R.hipN.y, angVert(R.hipN, R.knN));
      this.drawSlot(ctx, pack.shin, R.knN.x, R.knN.y, angVert(R.knN, R.anN));
      if (this.footMode === 'split12') {
        this.drawSlot(ctx, pack.foot, R.anN.x, R.anN.y, Math.atan2(R.ftN.y - R.anN.y, R.ftN.x - R.anN.x));
      }

      // 5. Skirt / Front Robe Flap (covers hip joint 100%!)
      this.drawSlot(ctx, pack.skirt, R.pelvis.x, R.pelvis.y + 3, R.pelvisRad + sway * 0.5);

      // 6. Torso
      this.drawSlot(ctx, pack.torso, R.pelvis.x, R.pelvis.y, R.torsoRad);

      // 7. Head + Crown/Helmet
      this.drawSlot(ctx, pack.head, R.neck.x, R.neck.y, R.headRad);
      this.drawSlot(ctx, pack.helmet, R.neck.x, R.neck.y, R.headRad);

      // 8. Weapon UNDER near hand (so hand grips ON TOP!)
      if (this.weaponMode !== 'bow' && !R.rideSword && this.weaponMode !== 'unarmed') {
        this.drawSlot(ctx, weapon, R.wGrip.x, R.wGrip.y, R.wAngle);
      }

      // 9. Near Arm + Pauldron (covers shoulder joint 100%!) + Near Hand
      this.drawSlot(ctx, pack.upper_arm, R.shN.x, R.shN.y, angVert(R.shN, R.elN));
      this.drawSlot(ctx, pack.pauldron, R.shN.x, R.shN.y, R.torsoRad);
      this.drawSlot(ctx, pack.forearm, R.elN.x, R.elN.y, angVert(R.elN, R.wrN));
      this.drawSlot(ctx, pack.hand, R.wrN.x, R.wrN.y, angVert(R.wrN, R.hdN));
    };

    // Optional X-Ray gray-block ghost underneath Skin
    if (this.xrayAlpha > 0 && this.visualMode === 'skin') {
      const grayKey = `${M.id}_${this.footMode}_gray`;
      let grayPack = this.procCache.get(grayKey);
      if (!grayPack) {
        const s = buildMasterSheetCanvas(M, this.footMode, 'gray', 'transparent', true);
        grayPack = sliceSheetToSlots(s, false);
        this.procCache.set(grayKey, grayPack);
      }
      drawPass(grayPack, buildWeaponPart(this.weaponMode, M, 'gray'));
      ctx.save();
      ctx.globalAlpha = 1 - this.xrayAlpha * 0.45;
      drawPass(this.getSlotsFor(M), this.getWeaponFor(M));
      ctx.restore();
    } else {
      drawPass(this.getSlotsFor(M), this.getWeaponFor(M));
    }

    if (this.showBones) {
      drawSkeletonBones(ctx, R, M);
    }

    // Proportion ruler & pedestal label
    if (label) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = isHighlighted ? '#ffd166' : '#a8c2db';
      ctx.font = isHighlighted ? '800 11px system-ui, sans-serif' : '700 10px system-ui, sans-serif';
      ctx.fillText(label, originX, GROUND_Y + 21);
      ctx.fillStyle = isHighlighted ? '#4ee6c0' : '#6c859e';
      ctx.font = '600 9.5px monospace';
      ctx.fillText(M.ratioLabel, originX, GROUND_Y + 33);
      ctx.restore();
    }
  }

  render(): void {
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, cw, ch);

    ctx.save();
    ctx.scale(cw / VIRTUAL_W, ch / VIRTUAL_H);

    // Clean technical studio dark backdrop with subtle height measurement lines
    const bg = ctx.createLinearGradient(0, 0, 0, VIRTUAL_H);
    bg.addColorStop(0, '#0b1220');
    bg.addColorStop(0.84, '#132033');
    bg.addColorStop(1, '#0d1522');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);

    // Subtle measurement grid lines (every 25 rig units)
    ctx.strokeStyle = 'rgba(110, 175, 220, 0.1)';
    ctx.lineWidth = 0.8;
    for (let y = GROUND_Y - 25; y > 20; y -= 25) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(VIRTUAL_W, y);
      ctx.stroke();
    }

    // Studio floor strip
    ctx.fillStyle = '#182638';
    ctx.fillRect(0, GROUND_Y, VIRTUAL_W, VIRTUAL_H - GROUND_Y);
    ctx.strokeStyle = 'rgba(78, 230, 192, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(VIRTUAL_W, GROUND_Y);
    ctx.stroke();

    if (this.layout === 'compare3') {
      // Side-by-side LIVE synchronized comparison of all 3 rig proportions!
      const list: [RigPresetId, number][] = [
        ['chibi30', 110],
        ['semi43', 270],
        ['hero60', 430],
      ];
      for (const [id, ox] of list) {
        const M = RIG_PRESETS[id];
        const active = id === this.rigId;
        if (active) {
          ctx.fillStyle = 'rgba(56, 226, 190, 0.06)';
          ctx.fillRect(ox - 72, 24, 144, GROUND_Y - 24);
          ctx.strokeStyle = 'rgba(255, 209, 102, 0.35)';
          ctx.lineWidth = 1;
          ctx.strokeRect(ox - 72, 24, 144, GROUND_Y - 24);
        }
        this.drawOneCharacter(ctx, M, ox, M.name, active);
      }
    } else {
      // Single zoomed-in spotlight inspection (1.28× scale, label kept crisp inside frame!)
      const M = RIG_PRESETS[this.rigId];
      ctx.save();
      ctx.translate(VIRTUAL_W * 0.5, GROUND_Y);
      ctx.scale(1.26, 1.26);
      ctx.translate(-VIRTUAL_W * 0.5, -GROUND_Y);
      this.drawOneCharacter(ctx, M, VIRTUAL_W * 0.5);
      ctx.restore();

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd166';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.fillText(`${M.name} · Tỷ lệ ${M.ratioLabel}`, VIRTUAL_W * 0.5, GROUND_Y + 23);
      ctx.restore();
    }

    ctx.restore();
  }
}
