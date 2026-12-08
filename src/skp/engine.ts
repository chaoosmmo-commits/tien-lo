import {
  makeBody,
  makeFoot,
  makeHand,
  makeHat,
  makeHead,
  makeWeapon,
  type PixelSprite,
} from './sprites';
import type { SkpAction, SkpLoadout, SkpStyleId, SkpViewMode } from './types';

const VIRTUAL_W = 160;
const VIRTUAL_H = 90;
const GROUND_Y = 74;
const HERO_X = 54;
const DUMMY_X = 114;
const INK = '#2b201c';

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  col: string;
}

interface SlashArc {
  x: number;
  y: number;
  r: number;
  a0: number;
  a1: number;
  life: number;
  maxLife: number;
  col: string;
}

interface Proj {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ang: number;
  life: number;
  col: string;
  kind: 'arrow' | 'sword' | 'qi';
  hit: boolean;
}

interface Pop {
  x: number;
  y: number;
  vy: number;
  text: string;
  life: number;
  crit: boolean;
}

export interface HiResPart {
  canvas: HTMLCanvasElement;
  wUnits: number;
  hUnits: number;
  pxUnits: number;
  pyUnits: number;
}

export type SixPartKey = 'head' | 'hat' | 'body' | 'hand' | 'foot' | 'weapon';

export class SkpEngine {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  previewCanvas: HTMLCanvasElement | null;
  previewCtx: CanvasRenderingContext2D | null;
  private lowCv: HTMLCanvasElement;
  private lowCtx: CanvasRenderingContext2D;

  loadout: SkpLoadout = {
    hat: 'pham',
    body: 'pham',
    weaponType: 'sword',
    weaponTier: 0,
  };
  action: SkpAction = 'idle';
  viewMode: SkpViewMode = 'pixel';
  showAnchors = false;
  xrayMode = false;
  paused = false;
  speed = 1;

  // Custom uploaded PNG overrides (individual OR full 3x2 6-part unified AI sheet!)
  customHat: PixelSprite | null = null;
  customBody: PixelSprite | null = null;
  customWeapon: PixelSprite | null = null;
  sheetParts: Partial<Record<SixPartKey, HiResPart>> | null = null;
  sheetImg: HTMLImageElement | null = null;
  sheetStatus = 'Sẵn sàng nạp 1 ảnh Sheet 6 mảnh (3×2 · nền #FF00FF)';

  private cache = new Map<string, PixelSprite>();
  private rafId = 0;
  private lastTs = 0;
  time = 0;
  actTime = 0;
  private hitFlags = [false, false, false];
  private blinkTimer = 2.4;
  private blinking = false;

  // Juice & Combat VFX
  hitStop = 0;
  shake = 0;
  dummyRecoil = 0;
  dummyVel = 0;
  dummyFlash = 0;
  sparks: Spark[] = [];
  arcs: SlashArc[] = [];
  projs: Proj[] = [];
  pops: Pop[] = [];

  onChange?: () => void;

  constructor(canvas: HTMLCanvasElement, previewCanvas: HTMLCanvasElement | null = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.previewCanvas = previewCanvas;
    this.previewCtx = previewCanvas ? previewCanvas.getContext('2d') : null;
    // 3x crisp pixel buffer (480x270) preserves 100% of AI 960x640 pixel-art detail!
    this.lowCv = document.createElement('canvas');
    this.lowCv.width = VIRTUAL_W * 3;
    this.lowCv.height = VIRTUAL_H * 3;
    this.lowCtx = this.lowCv.getContext('2d')!;
    this.refreshPreview();
    void this.loadBuiltInSixPartSheet();
  }

  /** Slice an already-loaded HTMLImageElement into the 6 pixel-locked SKP parts */
  private mountSheetImage(img: HTMLImageElement, stripMagenta: boolean, label: string): void {
    const SW = 960;
    const SH = 640;
    const CELL = 320;
    const work = document.createElement('canvas');
    work.width = SW;
    work.height = SH;
    const wctx = work.getContext('2d')!;
    wctx.imageSmoothingEnabled = false;
    wctx.drawImage(img, 0, 0, SW, SH);

    if (stripMagenta) {
      const id = wctx.getImageData(0, 0, SW, SH);
      const d = id.data;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        if (r > 155 && b > 155 && g < 120 && Math.abs(r - b) < 75) {
          d[i + 3] = 0;
        } else if (r > 130 && b > 130 && g < 110 && r - g > 45 && b - g > 45) {
          d[i] = Math.min(r, g + 16);
          d[i + 2] = Math.min(b, g + 16);
        }
      }
      wctx.putImageData(id, 0, 0);
    }

    // Auto-detect v2 5-part layout (bottom-right cell empty!) vs legacy 6-part layout
    let brOpaque = 0;
    const brData = wctx.getImageData(2 * CELL + 20, CELL + 20, CELL - 40, CELL - 40).data;
    for (let i = 3; i < brData.length; i += 16) {
      if (brData[i] > 20) brOpaque++;
    }
    const isV2 = brOpaque < 25;

    const defs: { key: SixPartKey; col: number; row: number; pxU: number; pyU: number }[] = isV2
      ? [
          // V2 5-Part Master Frame: (0,0) Unified Head+Hair+Hat | (1,0) Inverted-Trapezoid Body | (2,0) Weapon | (0,1) Pure Round Hand | (1,1) Foot Dot
          { key: 'head', col: 0, row: 0, pxU: 16.0, pyU: 24.0 },
          { key: 'body', col: 1, row: 0, pxU: 16.0, pyU: 24.0 },
          { key: 'weapon', col: 2, row: 0, pxU: 7.5, pyU: 17.0 },
          { key: 'hand', col: 0, row: 1, pxU: 16.0, pyU: 16.0 },
          { key: 'foot', col: 1, row: 1, pxU: 16.0, pyU: 16.0 },
        ]
      : [
          { key: 'head', col: 0, row: 0, pxU: 16.0, pyU: 23.0 },
          { key: 'hat', col: 1, row: 0, pxU: 16.0, pyU: 22.6 },
          { key: 'body', col: 2, row: 0, pxU: 16.0, pyU: 23.0 },
          { key: 'hand', col: 0, row: 1, pxU: 16.0, pyU: 16.0 },
          { key: 'foot', col: 1, row: 1, pxU: 16.0, pyU: 16.0 },
          { key: 'weapon', col: 2, row: 1, pxU: 7.5, pyU: 16.0 },
        ];
    const parts: Partial<Record<SixPartKey, HiResPart>> = {};
    for (const df of defs) {
      const c = document.createElement('canvas');
      c.width = CELL;
      c.height = CELL;
      c.getContext('2d')!.drawImage(work, df.col * CELL, df.row * CELL, CELL, CELL, 0, 0, CELL, CELL);
      parts[df.key] = {
        canvas: c,
        wUnits: CELL / 10,
        hUnits: CELL / 10,
        pxUnits: df.pxU,
        pyUnits: df.pyU,
      };
    }
    this.sheetImg = img;
    this.sheetParts = parts;
    this.sheetStatus = isV2 ? `${label} [Khung v2 · 5 Mảnh]` : label;
    this.viewMode = 'pixel';
    this.refreshPreview();
    this.render();
    this.onChange?.();
  }

  /** Auto-load a built-in AI 6-part sheet ('truc_co_loi' | 'pham') matched 100% to our 3x2 template */
  loadBuiltInSixPartSheet(preset: 'truc_co_loi' | 'pham' = 'truc_co_loi'): Promise<void> {
    const isThunder = preset === 'truc_co_loi';
    if (isThunder) {
      this.loadout = { ...this.loadout, hat: 'ket_dan', body: 'ket_dan', weaponType: 'sword', weaponTier: 1 };
    } else {
      this.loadout = { ...this.loadout, hat: 'pham', body: 'pham', weaponType: 'sword', weaponTier: 0 };
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        this.mountSheetImage(
          img,
          false,
          isThunder
            ? '✓ Đang dùng Skin AI: Trúc Cơ Kỳ · Lôi Điện (6 mảnh khớp 100% khuôn 3×2)'
            : '✓ Đang dùng Skin AI: Phàm Nhân (6 mảnh khớp 100% khuôn 3×2)',
        );
        resolve();
      };
      img.onerror = () => resolve();
      img.src = isThunder
        ? './sprites/skp/truc_co_loi_dien_6part.png'
        : './sprites/skp/pham_nhan_skp_6part.png';
    });
  }

  refreshPreview(): void {
    if (!this.previewCanvas || !this.previewCtx) return;
    const pctx = this.previewCtx;
    const pw = this.previewCanvas.width;
    const ph = this.previewCanvas.height;
    pctx.clearRect(0, 0, pw, ph);
    pctx.fillStyle = '#111a2b';
    pctx.fillRect(0, 0, pw, ph);

    if (this.sheetImg) {
      pctx.imageSmoothingEnabled = false;
      pctx.drawImage(this.sheetImg, 0, 0, pw, ph);
    } else {
      // Draw exact 6-part master gray-block blueprint preview!
      const cw = pw / 3;
      const ch = ph / 2;
      const items: { label: string; sp: PixelSprite; col: number; row: number }[] = [
        { label: '1. Đầu', sp: this.getSprite('hd_1_0_0', () => makeHead(true, false, false)), col: 0, row: 0 },
        { label: '2. Mũ/Tóc', sp: this.getSprite('hat_pham_1', () => makeHat('pham', true)), col: 1, row: 0 },
        { label: '3. Thân (12px)', sp: this.getSprite('bd_pham_1', () => makeBody('pham', true)), col: 2, row: 0 },
        { label: '4. Tay Tròn', sp: this.getSprite('hn_pham_1', () => makeHand('pham', true)), col: 0, row: 1 },
        { label: '5. Chấm Chân', sp: this.getSprite('ft_pham_1', () => makeFoot('pham', true)), col: 1, row: 1 },
        { label: '6. Vũ Khí', sp: this.getSprite('wp_sword_0_1', () => makeWeapon('sword', 0, true)), col: 2, row: 1 },
      ];
      pctx.imageSmoothingEnabled = false;
      for (const it of items) {
        const cx = it.col * cw + cw * 0.5;
        const cy = it.row * ch + ch * 0.52;
        const sc = 3;
        pctx.drawImage(
          it.sp.canvas,
          Math.round(cx - (it.sp.w * sc) / 2),
          Math.round(cy - (it.sp.h * sc) / 2),
          it.sp.w * sc,
          it.sp.h * sc,
        );
        pctx.fillStyle = '#c8e4ff';
        pctx.font = '700 10px system-ui, sans-serif';
        pctx.textAlign = 'center';
        pctx.fillText(it.label, cx, it.row * ch + 13);
      }
    }

    // Crisp 3×2 grid lines
    pctx.strokeStyle = 'rgba(56, 226, 190, 0.45)';
    pctx.lineWidth = 1;
    for (let c = 1; c < 3; c++) {
      pctx.beginPath();
      pctx.moveTo((pw * c) / 3, 0);
      pctx.lineTo((pw * c) / 3, ph);
      pctx.stroke();
    }
    pctx.beginPath();
    pctx.moveTo(0, ph / 2);
    pctx.lineTo(pw, ph / 2);
    pctx.stroke();
  }

  /** Slice a unified 3×2 (960×640) #FF00FF sheet into 6 pixel-locked SKP parts! */
  importSixPartSheet(file: File): Promise<void> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          this.mountSheetImage(img, true, `✓ Đã tự cắt 6 mảnh từ: ${file.name}`);
          resolve();
        };
        img.onerror = reject;
        img.src = String(reader.result);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  clearSixPartSheet(): void {
    this.sheetImg = null;
    this.sheetParts = null;
    this.sheetStatus = 'Sẵn sàng nạp 1 ảnh Sheet 6 mảnh (3×2 · nền #FF00FF)';
    this.refreshPreview();
    this.onChange?.();
  }

  private getSprite(key: string, build: () => PixelSprite): PixelSprite {
    let s = this.cache.get(key);
    if (!s) {
      s = build();
      this.cache.set(key, s);
    }
    return s;
  }

  setAction(a: SkpAction): void {
    this.action = a;
    this.actTime = 0;
    this.hitFlags = [false, false, false];
    this.onChange?.();
  }

  setLoadout(p: Partial<SkpLoadout>): void {
    this.loadout = { ...this.loadout, ...p };
    this.onChange?.();
  }

  applyFullStyle(style: SkpStyleId): void {
    const tierMap: Record<SkpStyleId, 0 | 1 | 2> = {
      pham: 0,
      knight: 0,
      luyen_khi: 1,
      ket_dan: 1,
      hoa_than: 2,
    };
    this.loadout = { ...this.loadout, hat: style, body: style, weaponTier: tierMap[style] };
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

  private accentColor(): string {
    if (this.loadout.weaponTier === 2 || this.loadout.body === 'hoa_than') return '#ffe066';
    if (this.loadout.body === 'ket_dan') return '#c480ff';
    if (this.loadout.weaponTier === 1 || this.loadout.body === 'luyen_khi') return '#5cf5d8';
    return '#d8ecff';
  }

  private spawnHit(x: number, y: number, crit: boolean): void {
    const col = this.accentColor();
    this.dummyVel += crit ? 140 : 85;
    this.dummyFlash = 0.14;
    this.shake = Math.max(this.shake, crit ? 3.5 : 1.8);
    this.hitStop = Math.max(this.hitStop, crit ? 0.055 : 0.03);
    const n = crit ? 12 : 7;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 75;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        life: 0.3 + Math.random() * 0.25,
        maxLife: 0.55,
        col: i % 2 === 0 ? '#ffffff' : col,
      });
    }
    const base = 90 + this.loadout.weaponTier * 70 + (crit ? 140 : 0);
    const dmg = Math.round(base * (0.9 + Math.random() * 0.2));
    this.pops.push({
      x: x + (Math.random() - 0.5) * 8,
      y: y - 10,
      vy: -24,
      text: crit ? `${dmg}!` : `${dmg}`,
      life: 0.7,
      crit,
    });
  }

  step(dt: number): void {
    this.time += dt;
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinking = !this.blinking;
      this.blinkTimer = this.blinking ? 0.1 : 2.2 + Math.random() * 2;
    }

    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - dt);
      return;
    }

    this.actTime += dt;
    if (this.action === 'combo' && this.actTime > 1.25) {
      this.action = 'idle';
      this.actTime = 0;
      this.hitFlags = [false, false, false];
      this.onChange?.();
    } else if (this.action === 'ultimate' && this.actTime > 1.35) {
      this.action = 'idle';
      this.actTime = 0;
      this.hitFlags = [false, false, false];
      this.onChange?.();
    }

    // Trigger juicy combat events during Combo & Ultimate
    const col = this.accentColor();
    if (this.action === 'combo') {
      const hits: [number, boolean][] = [
        [0.18, false],
        [0.52, false],
        [0.88, true],
      ];
      hits.forEach(([tMark, crit], idx) => {
        if (!this.hitFlags[idx] && this.actTime >= tMark) {
          this.hitFlags[idx] = true;
          if (this.loadout.weaponType === 'bow') {
            this.projs.push({
              x: HERO_X + 18,
              y: GROUND_Y - 11,
              vx: 210,
              vy: 0,
              ang: 0,
              life: 0.6,
              col,
              kind: 'arrow',
              hit: false,
            });
          } else {
            this.arcs.push({
              x: DUMMY_X - 18,
              y: GROUND_Y - 12,
              r: crit ? 22 : 16,
              a0: idx === 1 ? 1.1 : -1.2,
              a1: idx === 1 ? -1.1 : 1.2,
              life: 0.18,
              maxLife: 0.18,
              col,
            });
            this.spawnHit(DUMMY_X - 2, GROUND_Y - 13, crit);
          }
        }
      });
    } else if (this.action === 'ultimate') {
      if (!this.hitFlags[0] && this.actTime >= 0.55) {
        this.hitFlags[0] = true;
        if (this.loadout.weaponType === 'sword') {
          // 5 chibi flying spirit swords!
          for (let i = 0; i < 5; i++) {
            this.projs.push({
              x: HERO_X - 8 + i * 5,
              y: GROUND_Y - 34 + (i % 2) * 7,
              vx: 200 + i * 15,
              vy: 30 + i * 6,
              ang: 0.18,
              life: 0.8,
              col,
              kind: 'sword',
              hit: false,
            });
          }
        } else if (this.loadout.weaponType === 'bow') {
          for (let i = 0; i < 4; i++) {
            this.projs.push({
              x: HERO_X + 14,
              y: GROUND_Y - 16 - i * 4,
              vx: 225,
              vy: i * 8 - 8,
              ang: 0,
              life: 0.7,
              col,
              kind: 'arrow',
              hit: false,
            });
          }
        } else {
          this.projs.push({
            x: HERO_X + 20,
            y: GROUND_Y - 12,
            vx: 195,
            vy: 0,
            ang: 0,
            life: 0.6,
            col,
            kind: 'qi',
            hit: false,
          });
        }
      }
    }

    // Update dummy physics & VFX
    const f = -this.dummyRecoil * 240 - this.dummyVel * 14;
    this.dummyVel += f * dt;
    this.dummyRecoil += this.dummyVel * dt;
    if (this.dummyFlash > 0) this.dummyFlash = Math.max(0, this.dummyFlash - dt);
    if (this.shake > 0.05) this.shake *= Math.pow(0.01, dt);
    else this.shake = 0;

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const p = this.projs[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (!p.hit && p.x >= DUMMY_X - 8 && p.x <= DUMMY_X + 10) {
        p.hit = true;
        this.spawnHit(DUMMY_X - 2, Math.min(GROUND_Y - 6, Math.max(GROUND_Y - 24, p.y)), p.kind !== 'arrow');
        p.life = 0;
      }
      if (p.life <= 0) this.projs.splice(i, 1);
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.vy += 220 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.y > GROUND_Y) {
        s.y = GROUND_Y;
        s.vy *= -0.45;
      }
      s.life -= dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
    for (let i = this.pops.length - 1; i >= 0; i--) {
      this.pops[i].y += this.pops[i].vy * dt;
      this.pops[i].life -= dt;
      if (this.pops[i].life <= 0) this.pops.splice(i, 1);
    }
  }

  private drawSprite(
    ctx: CanvasRenderingContext2D,
    sp: PixelSprite,
    x: number,
    y: number,
    rot = 0,
    sx = 1,
    sy = 1,
  ): void {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (rot !== 0) ctx.rotate(rot);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    ctx.drawImage(sp.canvas, -sp.px, -sp.py);
    ctx.restore();
  }

  private drawScarfTail(ctx: CanvasRenderingContext2D, x: number, y: number, flap: number, gray: boolean): void {
    const col = gray
      ? '#7c879c'
      : this.loadout.body === 'knight' || this.loadout.body === 'pham'
        ? '#c9493e'
        : this.loadout.body === 'luyen_khi'
          ? '#36c9b0'
          : this.loadout.body === 'ket_dan'
            ? '#9c5cff'
            : '#f0b835';
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(flap);
    ctx.fillStyle = INK;
    ctx.fillRect(-9, -1, 10, 5);
    ctx.fillStyle = col;
    ctx.fillRect(-8, 0, 8, 3);
    ctx.restore();
  }

  /** Compute exact positions of the 6 ultra-clean Soul Knight Prequel parts! */
  private compute6PartRig() {
    const t = this.time;
    const at = this.actTime;
    const wt = this.loadout.weaponType;

    let rootX = HERO_X;
    let rootY = GROUND_Y;
    let bodySqX = 1;
    let bodySqY = 1;
    let headBob = 0;
    let headTilt = 0;
    let bodyTilt = 0;
    let footLX = -4;
    let footLY = -2;
    let footLRot = 0;
    let footRX = 4;
    let footRY = -2;
    let footRRot = 0;
    let handLX = -9;
    let handLY = -8;
    let handRX = 9;
    let handRY = -8;
    let wAng = 0.28;
    let scarfFlap = Math.sin(t * 5) * 0.14;
    let rideSword = false;

    if (this.action === 'idle') {
      const b = Math.sin(t * 4.2);
      headBob = b * 0.8;
      bodySqY = 1 + b * 0.04;
      bodySqX = 1 - b * 0.03;
      handLY = -7.5 + b * 0.7;
      handRY = -7.5 - b * 0.5;
      if (wt === 'spear') {
        handLX = 2;
        handLY = -7;
        handRX = 9;
        handRY = -8;
        wAng = -0.35;
      } else if (wt === 'bow') {
        handRX = 10;
        handRY = -9;
        handLX = 1;
        handLY = -9;
        wAng = 0;
      }
    } else if (this.action === 'run') {
      // Iconic Soul Knight Prequel bouncy waddle run (feet kick out diagonally like image.png!)
      const c = t * 14;
      const bounce = Math.abs(Math.sin(c));
      rootY = GROUND_Y - bounce * 4.2;
      bodyTilt = 0.12;
      headTilt = 0.08 + Math.sin(c) * 0.06;
      bodySqY = 1 + (bounce - 0.5) * 0.12;
      bodySqX = 1 - (bounce - 0.5) * 0.1;
      const stride = Math.sin(c);
      footLX = -4.5 + stride * 4.2;
      footLY = -2 - Math.max(0, -stride) * 2.5;
      footLRot = -0.55 + stride * 0.5;
      footRX = 4.5 - stride * 4.2;
      footRY = -2 - Math.max(0, stride) * 2.5;
      footRRot = 0.55 - stride * 0.5;
      handLX = -9 - stride * 3.5;
      handLY = -8 - bounce * 1.2;
      handRX = 9 + stride * 3.5;
      handRY = -8 - bounce * 1.2;
      wAng = 0.35 - stride * 0.25;
      scarfFlap = 0.28 + Math.sin(c * 1.5) * 0.22;
    } else if (this.action === 'combo') {
      // 3-hit martial combo with squash, lunge & big sweeping arc!
      const lunge = at < 0.95 ? 36 : 36 * Math.max(0, 1 - (at - 0.95) / 0.3);
      rootX = HERO_X + (wt === 'bow' ? 0 : lunge);
      if (at < 0.35) {
        // Hit 1
        const p = Math.min(1, at / 0.18);
        bodyTilt = p * 0.2;
        handRX = 9 + p * 8;
        handRY = -9 - Math.sin(p * Math.PI) * 7;
        wAng = -1.6 + p * 2.4;
      } else if (at < 0.7) {
        // Hit 2 reverse upward cleave
        const p = Math.min(1, (at - 0.35) / 0.18);
        bodyTilt = -0.1 + p * 0.25;
        handRX = 11 + p * 7;
        handRY = -6 - p * 8;
        wAng = 1.2 - p * 2.6;
      } else {
        // Hit 3 aerial slam!
        const p = Math.min(1, (at - 0.7) / 0.2);
        rootY = GROUND_Y - Math.sin(p * Math.PI) * 14;
        bodyTilt = p * 0.28;
        handRX = 12 + p * 6;
        handRY = -14 + p * 8;
        wAng = -2.0 + p * 2.8;
      }
      if (wt === 'spear') {
        handLX = handRX - 9;
        handLY = handRY + 1;
        wAng *= 0.22;
      } else if (wt === 'bow') {
        handRX = 12;
        handRY = -10;
        const pull = Math.sin(at * 18) * 0.5 + 0.5;
        handLX = 4 - pull * 7;
        handLY = -10;
        wAng = 0;
      } else if (wt === 'unarmed') {
        const punch = Math.sin(at * 22);
        handRX = 12 + Math.max(0, punch) * 9;
        handLX = 6 + Math.max(0, -punch) * 11;
      }
      footLX = -6;
      footRX = 6;
      scarfFlap = 0.4;
    } else if (this.action === 'ultimate') {
      // Floating Tu Tiên ultimate charge -> release!
      const lift = Math.min(1, at / 0.35) * (at > 1.0 ? Math.max(0, 1 - (at - 1.0) / 0.35) : 1);
      rootY = GROUND_Y - lift * 18;
      handLX = -10;
      handLY = -15;
      handRX = 11;
      handRY = -14;
      wAng = at < 0.55 ? -1.4 : 0.05;
      if (at >= 0.55) {
        handRX = 16;
        handRY = -10;
        bodyTilt = 0.18;
      }
      scarfFlap = 0.35 + Math.sin(t * 14) * 0.25;
    } else if (this.action === 'hover') {
      // Đạp Kiếm Ngự Không chibi style!
      const bob = Math.sin(t * 3.8) * 2.5;
      rootY = GROUND_Y - 17 + bob;
      handLX = -8;
      handLY = -8;
      handRX = 10;
      handRY = -12;
      rideSword = wt === 'sword';
      wAng = 0;
      scarfFlap = 0.25 + Math.sin(t * 7) * 0.18;
    }

    return {
      rootX,
      rootY,
      bodySqX,
      bodySqY,
      headBob,
      headTilt,
      bodyTilt,
      footLX,
      footLY,
      footLRot,
      footRX,
      footRY,
      footRRot,
      handLX,
      handLY,
      handRX,
      handRY,
      wAng,
      scarfFlap,
      rideSword,
    };
  }

  private drawExplodedGuide(ctx: CanvasRenderingContext2D): void {
    const gray = false;
    const parts: { label: string; sp: PixelSprite; x: number; y: number }[] = [
      { label: '1.Dau', sp: this.getSprite('hd_0_0_0', () => makeHead(gray, false, false)), x: 34, y: 36 },
      { label: '2.Mu/Toc', sp: this.customHat ?? this.getSprite(`hat_${this.loadout.hat}_0`, () => makeHat(this.loadout.hat, gray)), x: 80, y: 36 },
      { label: '3.Than', sp: this.customBody ?? this.getSprite(`bd_${this.loadout.body}_0`, () => makeBody(this.loadout.body, gray)), x: 126, y: 36 },
      { label: '4.TayTron', sp: this.getSprite(`hn_${this.loadout.body}_0`, () => makeHand(this.loadout.body, gray)), x: 34, y: 69 },
      { label: '5.Chan', sp: this.getSprite(`ft_${this.loadout.body}_0`, () => makeFoot(this.loadout.body, gray)), x: 80, y: 69 },
      { label: '6.VuKhi', sp: this.customWeapon ?? this.getSprite(`wp_${this.loadout.weaponType}_${this.loadout.weaponTier}_0`, () => makeWeapon(this.loadout.weaponType, this.loadout.weaponTier, gray)), x: 126, y: 69 },
    ];
    ctx.fillStyle = '#d4ecff';
    ctx.font = '5px monospace';
    ctx.textAlign = 'center';
    for (const p of parts) {
      ctx.strokeStyle = 'rgba(78, 230, 192, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(p.x - 19, p.y - 16, 38, 25);
      this.drawSprite(ctx, p.sp, p.x, p.y);
      ctx.fillText(p.label, p.x, p.y + 15);
    }
  }

  render(): void {
    const ctx = this.lowCtx;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, VIRTUAL_W * 3, VIRTUAL_H * 3);
    ctx.scale(3, 3);

    // Cozy HD-2D Xianxia stone courtyard backdrop
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#121c30');
    sky.addColorStop(1, '#22384f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIRTUAL_W, VIRTUAL_H);

    // Moon
    ctx.fillStyle = 'rgba(220, 248, 255, 0.14)';
    ctx.beginPath();
    ctx.arc(134, 20, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#eefaff';
    ctx.beginPath();
    ctx.arc(134, 20, 7, 0, Math.PI * 2);
    ctx.fill();

    // Stone floor
    ctx.fillStyle = '#26384a';
    ctx.fillRect(0, GROUND_Y, VIRTUAL_W, VIRTUAL_H - GROUND_Y);
    ctx.fillStyle = '#486882';
    ctx.fillRect(0, GROUND_Y, VIRTUAL_W, 1);

    if (this.viewMode === 'exploded') {
      this.drawExplodedGuide(ctx);
    } else {
      const sx = this.shake > 0 ? (Math.random() - 0.5) * 2 * this.shake : 0;
      const sy = this.shake > 0 ? (Math.random() - 0.5) * 2 * this.shake : 0;
      ctx.save();
      ctx.translate(Math.round(sx), Math.round(sy));

      // Draw Martial Wooden Dummy (Mộc Nhân)
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 22, 0.45)';
      ctx.fillRect(DUMMY_X - 7, GROUND_Y, 14, 3);
      ctx.translate(DUMMY_X, GROUND_Y);
      ctx.rotate(this.dummyRecoil * 0.025);
      ctx.fillStyle = INK;
      ctx.fillRect(-5, -26, 10, 26);
      ctx.fillStyle = this.dummyFlash > 0 ? '#fff6c2' : '#85583a';
      ctx.fillRect(-4, -25, 8, 24);
      ctx.fillStyle = INK;
      ctx.fillRect(-10, -19, 20, 4);
      ctx.fillStyle = this.dummyFlash > 0 ? '#ffefb3' : '#a16d47';
      ctx.fillRect(-9, -18, 18, 2);
      ctx.fillStyle = '#d6453a';
      ctx.fillRect(-2, -14, 4, 4);
      ctx.restore();

      // Compute 6-Part Soul Knight Prequel Character!
      const R = this.compute6PartRig();
      const gray = this.viewMode === 'gray';
      const fierce = this.action === 'combo' || this.action === 'ultimate';

      const spHead = this.getSprite(`hd_${gray ? 1 : 0}_${this.blinking ? 1 : 0}_${fierce ? 1 : 0}`, () =>
        makeHead(gray, this.blinking, fierce),
      );
      const spHat =
        !gray && this.customHat
          ? this.customHat
          : this.getSprite(`hat_${this.loadout.hat}_${gray ? 1 : 0}`, () => makeHat(this.loadout.hat, gray));
      const spBody =
        !gray && this.customBody
          ? this.customBody
          : this.getSprite(`bd_${this.loadout.body}_${gray ? 1 : 0}`, () => makeBody(this.loadout.body, gray));
      const spHand = this.getSprite(`hn_${this.loadout.body}_${gray ? 1 : 0}`, () => makeHand(this.loadout.body, gray));
      const spFoot = this.getSprite(`ft_${this.loadout.body}_${gray ? 1 : 0}`, () => makeFoot(this.loadout.body, gray));
      const spWeapon =
        !gray && this.customWeapon
          ? this.customWeapon
          : this.getSprite(`wp_${this.loadout.weaponType}_${this.loadout.weaponTier}_${gray ? 1 : 0}`, () =>
              makeWeapon(this.loadout.weaponType, this.loadout.weaponTier, gray),
            );

      // Ground shadow
      ctx.fillStyle = 'rgba(8, 12, 22, 0.45)';
      ctx.beginPath();
      ctx.ellipse(Math.round(R.rootX), GROUND_Y + 1, 9, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const drawPart = (
        key: SixPartKey,
        fallback: PixelSprite,
        x: number,
        y: number,
        rot = 0,
        sx = 1,
        sy = 1,
      ) => {
        if (!gray && this.sheetParts && this.sheetParts[key]) {
          const hp = this.sheetParts[key]!;
          if (this.xrayMode) {
            this.drawSprite(ctx, fallback, x, y, rot, sx, sy);
          }
          ctx.save();
          if (this.xrayMode) ctx.globalAlpha = 0.72;
          ctx.translate(Math.round(x), Math.round(y));
          if (rot !== 0) ctx.rotate(rot);
          if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(hp.canvas, -hp.pxUnits, -hp.pyUnits, hp.wUnits, hp.hUnits);
          ctx.restore();
        } else {
          this.drawSprite(ctx, fallback, x, y, rot, sx, sy);
        }
      };

      // Riding Flying Sword under feet!
      if (R.rideSword) {
        drawPart('weapon', spWeapon, R.rootX - 6, R.rootY + 2, 0);
      }

      // 1. Scarf / Flowing Ribbon Tail behind upper shoulders (only for procedural outfits; AI sheet has its own ribbons!)
      if (gray || !this.sheetParts) {
        this.drawScarfTail(ctx, R.rootX - 5, R.rootY - 12, R.scarfFlap, gray);
      }

      // 2. Back Foot & Front Foot (2 tiny cute dots!)
      drawPart('foot', spFoot, R.rootX + R.footLX, R.rootY + R.footLY, R.footLRot);
      drawPart('foot', spFoot, R.rootX + R.footRX, R.rootY + R.footRY, R.footRRot);

      // 3. Elongated Balanced Body / Armor (12px tall!)
      drawPart('body', spBody, R.rootX, R.rootY - 3, R.bodyTilt, R.bodySqX, R.bodySqY);

      // 4. Big Adorable Head (+ separate Hat only if not using unified v2 5-part Head+Hair+Hat!)
      const headX = R.rootX + Math.sin(R.bodyTilt) * 11;
      const headY = R.rootY - 14 + R.headBob;
      drawPart('head', spHead, headX, headY, R.headTilt, R.bodySqX, R.bodySqY);
      const isUnifiedV2Head = !gray && Boolean(this.sheetParts?.head) && !this.sheetParts?.hat;
      if (!isUnifiedV2Head) {
        const hatOffY = !gray && this.sheetParts?.hat ? -3.8 : -2;
        drawPart('hat', spHat, headX, headY + hatOffY, R.headTilt, R.bodySqX, R.bodySqY);
      }

      // 5. Left Floating Round Hand
      drawPart('hand', spHand, R.rootX + R.handLX, R.rootY + R.handLY - 2);

      // 6. Weapon + Right Floating Round Hand ON TOP of grip!
      const wx = R.rootX + R.handRX;
      const wy = R.rootY + R.handRY - 2;
      if (!R.rideSword && this.loadout.weaponType !== 'unarmed') {
        drawPart('weapon', spWeapon, wx, wy, R.wAng);
        // Bowstring connecting bow tips to left hand!
        if (this.loadout.weaponType === 'bow') {
          ctx.strokeStyle = '#e8fffb';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(wx - 4, wy - 5);
          ctx.lineTo(R.rootX + R.handLX, R.rootY + R.handLY - 2);
          ctx.lineTo(wx - 4, wy + 5);
          ctx.stroke();
        }
      }
      drawPart('hand', spHand, wx, wy);

      // Optional 6-Part Anchor Dots Overlay
      if (this.showAnchors) {
        const anchors: [number, number, string][] = [
          [headX, headY - 4, '#ffd166'],
          [R.rootX, R.rootY - 8, '#38e8b0'],
          [R.rootX + R.handLX, R.rootY + R.handLY - 2, '#ff4d6d'],
          [wx, wy, '#ff4d6d'],
          [R.rootX + R.footLX, R.rootY + R.footLY, '#56cfe1'],
          [R.rootX + R.footRX, R.rootY + R.footRY, '#56cfe1'],
        ];
        for (const [ax, ay, c] of anchors) {
          ctx.fillStyle = c;
          ctx.fillRect(Math.round(ax) - 1, Math.round(ay) - 1, 2, 2);
        }
      }

      // Slash Arcs, Projectiles, Sparks & Damage Popups!
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const a of this.arcs) {
        ctx.globalAlpha = a.life / a.maxLife;
        ctx.strokeStyle = a.col;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, Math.min(a.a0, a.a1), Math.max(a.a0, a.a1));
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      for (const p of this.projs) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.ang);
        ctx.fillStyle = p.col;
        ctx.fillRect(-6, -1.5, 12, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-4, -0.5, 9, 1);
        ctx.restore();
      }
      for (const s of this.sparks) {
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.col;
        ctx.fillRect(Math.round(s.x), Math.round(s.y), 2, 2);
      }
      ctx.restore();

      ctx.textAlign = 'center';
      ctx.font = 'bold 8px monospace';
      for (const d of this.pops) {
        ctx.fillStyle = INK;
        ctx.fillText(d.text, Math.round(d.x) + 1, Math.round(d.y) + 1);
        ctx.fillStyle = d.crit ? '#ffe066' : '#ffffff';
        ctx.fillText(d.text, Math.round(d.x), Math.round(d.y));
      }

      ctx.restore();
    }

    ctx.restore();

    // Crisp nearest-neighbor upscale to display canvas (ZERO blur!)
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.ctx.drawImage(this.lowCv, 0, 0, VIRTUAL_W * 3, VIRTUAL_H * 3, 0, 0, this.canvas.width, this.canvas.height);
  }

  /** Upload custom pixel PNG into Hat, Body, or Weapon slot */
  loadCustomPart(slot: 'hat' | 'body' | 'weapon', file: File): Promise<void> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const targetW = slot === 'hat' ? 22 : slot === 'body' ? 16 : 24;
          const targetH = slot === 'hat' ? 14 : slot === 'body' ? 10 : 12;
          const cv = document.createElement('canvas');
          cv.width = targetW;
          cv.height = targetH;
          const c = cv.getContext('2d')!;
          c.imageSmoothingEnabled = false;
          const sc = Math.min(targetW / img.width, targetH / img.height);
          const dw = img.width * sc;
          const dh = img.height * sc;
          c.drawImage(img, (targetW - dw) * 0.5, (targetH - dh) * 0.5, dw, dh);
          const sp: PixelSprite = {
            canvas: cv,
            w: targetW,
            h: targetH,
            px: slot === 'weapon' ? 4 : Math.round(targetW * 0.5),
            py: slot === 'hat' ? targetH - 2 : slot === 'body' ? targetH - 1 : Math.round(targetH * 0.5),
          };
          if (slot === 'hat') this.customHat = sp;
          else if (slot === 'body') this.customBody = sp;
          else this.customWeapon = sp;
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
}
