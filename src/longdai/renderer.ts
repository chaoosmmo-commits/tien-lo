import { LongDaiDirector, SceneSnapshot } from './director';
import { LongDai3DPixelizer } from './dragons3d';
import { drawChibiFighter, drawFloatingWeapon } from './heroes';
import { drawMasterFighter, drawMasterWeapon } from './masterHeroes';
import {
  drawBeamStruggle,
  drawChainPrison,
  drawDialogueBubble,
  drawFistFlurry,
  drawMagicSeals,
  drawMeteorComets,
  drawSpaceRift,
  drawWeaponClash,
} from './vfxEngine';

/**
 * Unified 480x270 Pixel Art Stage + Real Mirror Floor Reflection + Dual-Pass Additive HDR Bloom Compositor!
 * Guarantees razor-crisp pixel alignment across 3D->2D Dragons, Heroes, VFX, Mirror Reflection, and glowing HDR Bloom!
 */
export class LongDaiRenderer {
  readonly W = 480;
  readonly H = 270;
  readonly HORIZON = 180;

  private upperCanvas: HTMLCanvasElement;
  private uCtx: CanvasRenderingContext2D;

  private pixelCanvas: HTMLCanvasElement;
  private pCtx: CanvasRenderingContext2D;

  private bloomCanvasA: HTMLCanvasElement;
  private bCtxA: CanvasRenderingContext2D;

  private bloomCanvasB: HTMLCanvasElement;
  private bCtxB: CanvasRenderingContext2D;

  private outCanvas: HTMLCanvasElement;
  private outCtx: CanvasRenderingContext2D;

  readonly pixel3d: LongDai3DPixelizer;

  constructor(displayCanvas: HTMLCanvasElement) {
    this.outCanvas = displayCanvas;
    this.outCtx = displayCanvas.getContext('2d')!;

    this.upperCanvas = document.createElement('canvas');
    this.upperCanvas.width = this.W;
    this.upperCanvas.height = this.HORIZON;
    this.uCtx = this.upperCanvas.getContext('2d')!;
    this.uCtx.imageSmoothingEnabled = false;

    this.pixelCanvas = document.createElement('canvas');
    this.pixelCanvas.width = this.W;
    this.pixelCanvas.height = this.H;
    this.pCtx = this.pixelCanvas.getContext('2d')!;
    this.pCtx.imageSmoothingEnabled = false;

    this.bloomCanvasA = document.createElement('canvas');
    this.bloomCanvasA.width = 160;
    this.bloomCanvasA.height = 90;
    this.bCtxA = this.bloomCanvasA.getContext('2d')!;

    this.bloomCanvasB = document.createElement('canvas');
    this.bloomCanvasB.width = 72;
    this.bloomCanvasB.height = 40;
    this.bCtxB = this.bloomCanvasB.getContext('2d')!;

    this.pixel3d = new LongDai3DPixelizer(this.W, this.HORIZON);
  }

  render(director: LongDaiDirector, snap: SceneSnapshot): void {
    const u = this.uCtx;
    const p = this.pCtx;
    const W = this.W;
    const H = this.H;
    const HY = this.HORIZON;

    // === 1. DRAW UPPER WORLD SCENE (480x180) ===
    const sky = u.createLinearGradient(0, 0, 0, HY);
    sky.addColorStop(0, '#04070f');
    sky.addColorStop(0.65, '#070d1c');
    sky.addColorStop(1, '#0d1a33');
    u.fillStyle = sky;
    u.fillRect(0, 0, W, HY);

    // Subtle diagonal dark-celestial cloud ribbons in abyss background (exact video mood!)
    u.fillStyle = 'rgba(56, 189, 248, 0.032)';
    u.beginPath();
    u.moveTo(0, 120); u.lineTo(185, 0); u.lineTo(250, 0); u.lineTo(65, 180); u.closePath();
    u.fill();
    u.fillStyle = 'rgba(168, 85, 247, 0.032)';
    u.beginPath();
    u.moveTo(260, 180); u.lineTo(420, 0); u.lineTo(480, 0); u.lineTo(350, 180); u.closePath();
    u.fill();

    // Camera Zoom + Pan Transform ANCHORED ON HORIZON (y = HY) -> feet NEVER clip below mirror line!
    u.save();
    const zoom = snap.camZoom;
    u.translate(Math.round(W * 0.5 + snap.shakeX), Math.round(HY + snap.shakeY));
    u.scale(zoom, zoom);
    u.translate(-snap.camFocusX, -HY);

    // A. Opening Meteor Comets
    if (snap.cometProgress > 0 && snap.cometProgress < 1) {
      drawMeteorComets(u, snap.cometProgress, W);
    }

    // B. REAL 3D-to-2D Pixel Art Sine Dragons (rendered by Three.js!)
    if (snap.dragonEntry > 0.01 && snap.dragonDissolve < 0.99) {
      this.pixel3d.renderDragons(snap.time, snap.dragonEntry, snap.dragonDissolve);
      u.drawImage(this.pixel3d.dragonCanvas, 0, 0);
    }

    // C. Space Rift in upper sky
    if (snap.riftOpen > 0.01) {
      drawSpaceRift(u, 175, 78, snap.riftOpen, snap.time);
    }

    // D. Fighters: ✨ Master Pixel 52px (NEW!) | Chibi 32px (Video) | 3D->Pixel!
    const isMaster = director.heroStyle === 'master';
    const vfxLift = isMaster ? 8 : 0;

    if (director.heroStyle === 'master') {
      drawMasterFighter(u, snap.loi, 'loi', snap.time, true);
      drawMasterFighter(u, snap.bach, 'bach', snap.time, true);
      if (snap.loi.weaponVisible && snap.loi.state !== 'hidden') {
        drawMasterWeapon(u, snap.loi.x + snap.loi.weaponOffsetX * 1.25, snap.loi.y + snap.loi.weaponOffsetY - 8, snap.loi.weaponAngle, 'loi_halberd', snap.time);
      }
      if (snap.bach.weaponVisible && snap.bach.state !== 'hidden') {
        drawMasterWeapon(u, snap.bach.x + snap.bach.weaponOffsetX * 1.25, snap.bach.y + snap.bach.weaponOffsetY - 8, snap.bach.weaponAngle, 'bach_sword', snap.time);
      }
    } else if (director.heroStyle === 'hero3d') {
      this.pixel3d.renderHeroes3D(
        { x: snap.loi.x, y: snap.loi.y, facing: snap.loi.facing, state: snap.loi.state, t: snap.time },
        { x: snap.bach.x, y: snap.bach.y, facing: snap.bach.facing, state: snap.bach.state, t: snap.time },
      );
      u.drawImage(this.pixel3d.heroCanvas, 0, 0);
      drawFloatingWeapon(u, snap.loi, true, snap.time);
      drawFloatingWeapon(u, snap.bach, false, snap.time);
    } else {
      drawChibiFighter(u, snap.loi, true, snap.time);
      drawChibiFighter(u, snap.bach, false, snap.time);
      drawFloatingWeapon(u, snap.loi, true, snap.time);
      drawFloatingWeapon(u, snap.bach, false, snap.time);
    }

    // F. Weapon Clash Starburst
    if (snap.weaponClashProgress > 0 && snap.weaponClashProgress < 1) {
      drawWeaponClash(u, snap.weaponClashX, snap.weaponClashY - vfxLift, snap.weaponClashProgress);
    }

    // G. Rapid Fist Barrage + Horizontal Speed-Lines
    if (snap.flurryIntensity > 0.01) {
      drawFistFlurry(u, snap.flurryX, 158 - vfxLift, W, snap.time, snap.flurryIntensity);
    }

    // H. Rotating Magic Seals + Crackling Pixel Lightning
    if (snap.magicSealsCharge > 0.01 && snap.beamIntensity < 0.5) {
      drawMagicSeals(u, snap.loi.x, snap.bach.x, 158 - vfxLift, snap.time, snap.magicSealsCharge);
    }

    // I. EPIC BEAM STRUGGLE ('Tuyệt Kỹ Long Tộc')!
    if (snap.beamIntensity > 0.01) {
      drawBeamStruggle(u, snap.loi.x, snap.bach.x, 156 - vfxLift, snap.time, snap.beamBalance, snap.beamIntensity);
    }

    // J. 4-Circle Interlocking Crimson 'X' Chain Prison
    if (snap.chainProgress > 0.01) {
      drawChainPrison(u, snap.bach.x, 154 - vfxLift, snap.chainProgress, snap.time);
    }

    // K. Pixel Particles
    director.particles.draw(u);

    // L. Dialogue Bubbles (lifted cleanly above taller 52px sculpted crowns + reflected in mirror floor!)
    const dlgLift = isMaster ? 22 : 0;
    for (const d of snap.dialogues) {
      drawDialogueBubble(u, d.cx, Math.max(12, d.y - dlgLift), d.text, d.reveal, d.style, snap.time);
    }

    u.restore();

    // === 2. COMPOSITE UPPER + REAL MIRROR FLOOR REFLECTION ONTO 480x270 PIXEL BUFFER ===
    p.imageSmoothingEnabled = false;
    p.drawImage(this.upperCanvas, 0, 0);

    // Abyss obsidian floor base
    const floorGrad = p.createLinearGradient(0, HY, 0, H);
    floorGrad.addColorStop(0, '#0c1b36');
    floorGrad.addColorStop(0.45, '#070f22');
    floorGrad.addColorStop(1, '#03060d');
    p.fillStyle = floorGrad;
    p.fillRect(0, HY, W, H - HY);

    if (director.showMirror) {
      // Vertically flipped Mirror Floor Reflection with gentle scanline shimmer!
      p.save();
      p.beginPath();
      p.rect(0, HY, W, H - HY);
      p.clip();

      const reflH = H - HY;
      for (let row = 0; row < reflH; row += 2) {
        const srcY = HY - 1 - row;
        if (srcY < 0) break;
        const fade = Math.max(0, 1 - row / reflH);
        const ripple = Math.round(Math.sin(row * 0.22 - snap.time * 4.5) * (0.6 + (1 - fade) * 1.4));
        p.globalAlpha = 0.78 * Math.pow(fade, 0.8);
        p.drawImage(this.upperCanvas, 0, srcY, W, 2, ripple, HY + row, W, 2);
      }
      p.globalAlpha = 1;

      // Subtle glossy perspective pillar grid lines on the Mirror Arena Floor (exact video floor!)
      p.fillStyle = 'rgba(125, 211, 252, 0.14)';
      for (let gx = 40; gx < W; gx += 64) {
        p.fillRect(gx, HY, 1, reflH);
      }
      p.fillStyle = 'rgba(125, 211, 252, 0.08)';
      p.fillRect(0, HY + 24, W, 1);
      p.fillRect(0, HY + 56, W, 1);

      // Subtle blue-black depth glaze over reflection
      const glaze = p.createLinearGradient(0, HY, 0, H);
      glaze.addColorStop(0, 'rgba(56, 189, 248, 0.10)');
      glaze.addColorStop(0.55, 'rgba(6, 12, 28, 0.30)');
      glaze.addColorStop(1, 'rgba(3, 6, 14, 0.88)');
      p.fillStyle = glaze;
      p.fillRect(0, HY, W, reflH);
      p.restore();
    }

    // Razor-crisp Luminous Ice-Cyan Horizon Waterline!
    p.fillStyle = '#38bdf8';
    p.fillRect(0, HY - 1, W, 1);
    p.fillStyle = '#e0f2fe';
    p.fillRect(0, HY, W, 1);
    p.fillStyle = 'rgba(56, 189, 248, 0.38)';
    p.fillRect(0, HY + 1, W, 2);

    // Impact Hit Flash
    if (snap.flashAlpha > 0.02) {
      p.fillStyle = `rgba(255, 255, 255, ${snap.flashAlpha * 0.55})`;
      p.fillRect(0, 0, W, H);
    }

    // === 3. UPSCALE RAZOR-CRISP PIXEL STAGE (2x) + BALANCED DUAL-PASS ADDITIVE HDR BLOOM ===
    const o = this.outCtx;
    const OW = this.outCanvas.width;
    const OH = this.outCanvas.height;
    o.imageSmoothingEnabled = false;
    o.drawImage(this.pixelCanvas, 0, 0, OW, OH);

    if (director.showBloom) {
      this.bCtxA.clearRect(0, 0, 160, 90);
      this.bCtxA.imageSmoothingEnabled = true;
      this.bCtxA.drawImage(this.pixelCanvas, 0, 0, 160, 90);

      this.bCtxB.clearRect(0, 0, 72, 40);
      this.bCtxB.imageSmoothingEnabled = true;
      this.bCtxB.drawImage(this.bloomCanvasA, 0, 0, 72, 40);

      o.save();
      o.globalCompositeOperation = 'lighter';
      o.imageSmoothingEnabled = true;
      o.globalAlpha = 0.22;
      o.drawImage(this.bloomCanvasA, 0, 0, OW, OH);
      o.globalAlpha = 0.18;
      o.drawImage(this.bloomCanvasB, 0, 0, OW, OH);
      o.restore();
    }

    // === 4. CRISP CINEMA TITLE CARDS (OPENING & FINALE) ===
    if (snap.openingTitleAlpha > 0.02) {
      o.save();
      o.globalAlpha = snap.openingTitleAlpha;
      o.textAlign = 'center';
      o.fillStyle = '#f8fafc';
      o.font = '700 28px "Georgia", serif';
      o.fillText('THƯỢNG CỔ LONG ĐÀI', OW * 0.5, 58);
      o.fillStyle = '#94a3b8';
      o.font = '600 12px system-ui, sans-serif';
      o.fillText('LÔI LONG  ·  BẠCH LONG QUYẾT CHIẾN  (100% CODE + 3D→2D PIXEL)', OW * 0.5, 82);
      o.restore();
    }

    if (snap.endingTitleAlpha > 0.02) {
      o.save();
      o.globalAlpha = snap.endingTitleAlpha;
      o.fillStyle = 'rgba(4, 7, 15, 0.52)';
      o.fillRect(0, 0, OW, OH);
      o.textAlign = 'center';
      o.fillStyle = '#fde68a';
      o.font = '700 40px "Georgia", serif';
      o.fillText('LÔI BẠCH LONG TRANH', OW * 0.5, OH * 0.48);
      o.fillStyle = '#cbd5e1';
      o.font = '600 13px system-ui, sans-serif';
      o.fillText('TIÊN LỘ ENGINE · 3D-TO-2D PIXEL ART + SHADER VFX + MIRROR FLOOR', OW * 0.5, OH * 0.55);
      o.restore();
    }
  }
}
