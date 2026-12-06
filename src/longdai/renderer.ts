import { LongDaiDirector, SceneSnapshot } from './director';
import { LongDai3DPixelizer } from './dragons3d';
import { drawChibiFighter, drawFloatingWeapon } from './heroes';
import { drawMasterFighter } from './masterHeroes';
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
import { DynamicLight2D, LongDaiWebGLPost } from './webglPost';

/**
 * Unified 480×270 Pixel Art Stage + WebGL2 GLSL Level-2 Dynamic Lighting & Water Ripple Mirror Floor
 * + 3D→2D Song Long / Vạn Kiếm Quy Tông / Pháp Tướng Kiếm Đế + Crisp Overlay HUD Compositor!
 */
export class LongDaiRenderer {
  readonly W = 480;
  readonly H = 270;
  readonly HORIZON = 180;

  private upperCanvas: HTMLCanvasElement;
  private uCtx: CanvasRenderingContext2D;

  private webglPost: LongDaiWebGLPost;
  private hudCanvas: HTMLCanvasElement;
  private hudCtx: CanvasRenderingContext2D;

  readonly pixel3d: LongDai3DPixelizer;
  private lights: DynamicLight2D[] = [];

  constructor(displayCanvas: HTMLCanvasElement, hudCanvas: HTMLCanvasElement) {
    this.hudCanvas = hudCanvas;
    this.hudCtx = hudCanvas.getContext('2d')!;

    this.upperCanvas = document.createElement('canvas');
    this.upperCanvas.width = this.W;
    this.upperCanvas.height = this.HORIZON;
    this.uCtx = this.upperCanvas.getContext('2d')!;
    this.uCtx.imageSmoothingEnabled = false;

    this.webglPost = new LongDaiWebGLPost(displayCanvas);
    this.pixel3d = new LongDai3DPixelizer(this.W, this.HORIZON);
  }

  render(director: LongDaiDirector, snap: SceneSnapshot): void {
    const u = this.uCtx;
    const W = this.W;
    const HY = this.HORIZON;

    // === 1. DRAW UPPER WORLD SCENE (480×180 PIXEL BUFFER) ===
    const sky = u.createLinearGradient(0, 0, 0, HY);
    sky.addColorStop(0, '#04070f');
    sky.addColorStop(0.62, '#070e20');
    sky.addColorStop(1, '#0e1d3a');
    u.fillStyle = sky;
    u.fillRect(0, 0, W, HY);

    // Subtle Ancient Crescent Moon & Parallax Dragon Pillars silhouette in far background
    u.fillStyle = 'rgba(186, 230, 253, 0.14)';
    u.beginPath();
    u.arc(386, 44, 22, 0, Math.PI * 2);
    u.fill();
    u.fillStyle = '#050915';
    u.beginPath();
    u.arc(393, 40, 19, 0, Math.PI * 2);
    u.fill();

    // Subtle ancient broken stone pillars framing arena depth
    u.fillStyle = '#091326';
    u.fillRect(36, 72, 16, HY - 72);
    u.fillRect(32, 68, 24, 5);
    u.fillRect(428, 86, 16, HY - 86);
    u.fillRect(424, 82, 24, 5);
    u.fillStyle = 'rgba(56, 189, 248, 0.25)';
    u.fillRect(42, 92, 4, 24);
    u.fillRect(434, 106, 4, 20);

    // Subtle diagonal dark-celestial cloud ribbons
    u.fillStyle = 'rgba(56, 189, 248, 0.032)';
    u.beginPath();
    u.moveTo(0, 120); u.lineTo(185, 0); u.lineTo(250, 0); u.lineTo(65, 180); u.closePath();
    u.fill();
    u.fillStyle = 'rgba(168, 85, 247, 0.030)';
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

    // B1. REAL 3D-to-2D Pixel Art Sine Dragons (Three.js!)
    if (snap.dragonEntry > 0.01 && snap.dragonDissolve < 0.99) {
      this.pixel3d.renderDragons(snap.time, snap.dragonEntry, snap.dragonDissolve);
      u.drawImage(this.pixel3d.dragonCanvas, 0, 0);
    }

    // B2. REAL 3D-to-2D Pháp Tướng Kiếm Đế + Trận Bát Quái (behind fighters!)
    if (snap.avatarProgress > 0.01 && snap.avatarProgress < 0.99) {
      this.pixel3d.renderAvatarGiant3D(snap.time, snap.avatarX, snap.avatarFacing, snap.avatarProgress);
      u.drawImage(this.pixel3d.avatarCanvas, 0, 0);
    }

    // C. Space Rift in upper sky
    if (snap.riftOpen > 0.01) {
      drawSpaceRift(u, 175, 78, snap.riftOpen, snap.time);
    }

    // D. Fighters: ✨ Tall Heroic 70px Hand-Held Weapons (DEFAULT) | Chibi 32px | 3D→Pixel!
    const isMaster = director.heroStyle === 'master';
    const vfxLift = isMaster ? 14 : 0;

    if (director.heroStyle === 'master') {
      // 100% HAND-LOCKED WEAPONS — NO SEPARATE FLOATING WEAPON CALL!
      drawMasterFighter(u, snap.loi, snap.loiArch, snap.time, true);
      drawMasterFighter(u, snap.bach, 'bach', snap.time, true);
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

    // E. REAL 3D-to-2D Vạn Kiếm Quy Tông (28 Sinusoidal Swords orbiting & firing in front!)
    if (snap.swordSwarmProgress > 0.01 && snap.swordSwarmProgress < 0.99) {
      this.pixel3d.renderSwordSwarm3D(snap.time, snap.swordSwarmX, snap.swordSwarmFacing, snap.swordSwarmProgress);
      u.drawImage(this.pixel3d.swordSwarmCanvas, 0, 0);
    }

    // F. Weapon Clash Starburst
    if (snap.weaponClashProgress > 0 && snap.weaponClashProgress < 1) {
      drawWeaponClash(u, snap.weaponClashX, snap.weaponClashY - vfxLift, snap.weaponClashProgress);
    }

    // G. Rapid Fist Barrage + Horizontal Speed-Lines
    if (snap.flurryIntensity > 0.01) {
      drawFistFlurry(u, snap.flurryX, 154 - vfxLift, W, snap.time, snap.flurryIntensity);
    }

    // H. Rotating Magic Seals + Crackling Pixel Lightning
    if (snap.magicSealsCharge > 0.01 && snap.beamIntensity < 0.5) {
      drawMagicSeals(u, snap.loi.x, snap.bach.x, 152 - vfxLift, snap.time, snap.magicSealsCharge);
    }

    // I. EPIC BEAM STRUGGLE!
    if (snap.beamIntensity > 0.01) {
      drawBeamStruggle(u, snap.loi.x, snap.bach.x, 152 - vfxLift, snap.time, snap.beamBalance, snap.beamIntensity);
    }

    // J. 4-Circle Interlocking Crimson 'X' Chain Prison
    if (snap.chainProgress > 0.01) {
      drawChainPrison(u, snap.bach.x, 150 - vfxLift, snap.chainProgress, snap.time);
    }

    // K. Pixel Particles
    director.particles.draw(u);

    // L. Dialogue Bubbles (lifted cleanly above 70px tall warriors!)
    const dlgLift = isMaster ? 12 : 0;
    for (const d of snap.dialogues) {
      drawDialogueBubble(u, d.cx, Math.max(10, d.y - dlgLift), d.text, d.reveal, d.style, snap.time);
    }

    u.restore();

    // === 2. GATHER LIVE DYNAMIC LIGHTS FOR WEBGL2 LEVEL-2 SHADER! ===
    this.lights.length = 0;
    if (snap.loi.state !== 'hidden') {
      const isJade = snap.loiArch === 'tienlo';
      this.lights.push({
        x: snap.loi.x,
        y: 138,
        radius: snap.loi.state === 'slash' || snap.loi.state === 'parry' ? 140 : 95,
        r: isJade ? 0.18 : 0.72,
        g: isJade ? 0.88 : 0.36,
        b: isJade ? 0.78 : 0.98,
        intensity: snap.loi.state === 'slash' || snap.loi.state === 'parry' ? 1.25 : 0.72,
      });
    }
    if (snap.bach.state !== 'hidden') {
      const isWarn = snap.bach.telegraph === 'yellow';
      const isRed = snap.bach.telegraph === 'red';
      this.lights.push({
        x: snap.bach.x,
        y: 138,
        radius: isWarn || isRed ? 145 : 95,
        r: isWarn ? 1.0 : (isRed ? 1.0 : 0.28),
        g: isWarn ? 0.85 : (isRed ? 0.25 : 0.78),
        b: isWarn ? 0.20 : (isRed ? 0.40 : 1.0),
        intensity: isWarn || isRed ? 1.35 : 0.72,
      });
    }
    if (snap.dragonEntry > 0.01 && snap.dragonDissolve < 0.99) {
      this.lights.push({ x: 165, y: 105, radius: 170, r: 0.76, g: 0.42, b: 1.0, intensity: 1.15 });
      this.lights.push({ x: 315, y: 105, radius: 170, r: 0.32, g: 0.86, b: 1.0, intensity: 1.15 });
    }
    if (snap.beamIntensity > 0.05) {
      this.lights.push({
        x: 240 + snap.beamBalance * 54,
        y: 140,
        radius: 210,
        r: 0.55,
        g: 0.95,
        b: 1.0,
        intensity: 1.5 * snap.beamIntensity,
      });
    }
    if (snap.swordSwarmProgress > 0.01) {
      this.lights.push({ x: snap.swordSwarmX + snap.swordSwarmFacing * 70, y: 118, radius: 185, r: 0.20, g: 0.92, b: 0.80, intensity: 1.25 });
    }
    if (snap.avatarProgress > 0.01) {
      this.lights.push({ x: snap.avatarX, y: 85, radius: 220, r: 0.95, g: 0.84, b: 0.32, intensity: 1.35 });
    }
    if (snap.weaponClashProgress > 0 && snap.weaponClashProgress < 1) {
      this.lights.push({ x: snap.weaponClashX, y: snap.weaponClashY, radius: 165, r: 1.0, g: 0.92, b: 0.42, intensity: 1.45 });
    }
    if (snap.chainProgress > 0.05) {
      this.lights.push({ x: snap.bach.x, y: 140, radius: 150, r: 0.98, g: 0.24, b: 0.42, intensity: 1.15 });
    }

    // === 3. GPU WEBGL2 LEVEL-2 SHADER COMPOSITE (LIGHTING + WATER RIPPLE MIRROR + HDR BLOOM + IMPACT FLASH!) ===
    this.webglPost.render(
      this.upperCanvas,
      HY / this.H,
      snap.time,
      director.showMirror,
      director.showBloom,
      director.shaderL2,
      snap.impactFlash,
      snap.flashAlpha,
      this.lights,
      snap.ripples,
    );

    // === 4. CRISP 2D OVERLAY HUD (CINEMA TITLES + BOSS DUEL HP/POSTURE/PARRY CALLOUTS!) ===
    const o = this.hudCtx;
    const OW = this.hudCanvas.width;
    const OH = this.hudCanvas.height;
    o.clearRect(0, 0, OW, OH);

    if (snap.duelHud.active) {
      this.drawDuelHud(o, OW, snap.duelHud);
    }

    if (snap.openingTitleAlpha > 0.02) {
      o.save();
      o.globalAlpha = snap.openingTitleAlpha;
      o.textAlign = 'center';
      o.fillStyle = '#f8fafc';
      o.font = '700 28px "Georgia", serif';
      o.fillText('THƯỢNG CỔ LONG ĐÀI', OW * 0.5, 58);
      o.fillStyle = '#94a3b8';
      o.font = '600 12px system-ui, sans-serif';
      o.fillText('NHÂN VẬT CAO 70PX CẦM TAY · ĐÈN WEBGL2 MỨC 2 · SÀN GƯƠNG GỢN SÓNG · 3D→2D', OW * 0.5, 82);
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
      o.fillText('TIÊN LỘ ENGINE · COMBO A (70PX MASTER RIG + WEBGL2 MỨC 2 + 3D→2D)', OW * 0.5, OH * 0.55);
      o.restore();
    }
  }

  private drawDuelHud(o: CanvasRenderingContext2D, OW: number, hud: SceneSnapshot['duelHud']): void {
    // Player HP Bar (Top-Left cleanly below stage chips!)
    const px = 22;
    const py = 58;
    const pw = 230;
    o.fillStyle = 'rgba(6, 12, 24, 0.84)';
    o.fillRect(px - 6, py - 18, pw + 12, 42);
    o.strokeStyle = 'rgba(45, 212, 191, 0.55)';
    o.lineWidth = 1;
    o.strokeRect(px - 6, py - 18, pw + 12, 42);

    const wpnName = hud.weapon === 'sword' ? 'LINH KIẾM' : (hud.weapon === 'bow' ? 'THẦN CUNG' : 'HỎA LONG THƯƠNG');
    o.fillStyle = '#5eead4';
    o.font = '700 11px system-ui, sans-serif';
    o.textAlign = 'left';
    o.fillText(`TIÊN LỘ KIẾM KHÁCH · ${wpnName}`, px, py - 4);
    o.fillStyle = '#1e293b';
    o.fillRect(px, py + 3, pw, 9);
    o.fillStyle = '#14b8a6';
    o.fillRect(px, py + 3, Math.round(pw * (hud.playerHp / hud.playerMaxHp)), 9);
    o.fillStyle = '#99f6e4';
    o.fillRect(px, py + 3, Math.round(pw * (hud.playerHp / hud.playerMaxHp)), 3);
    o.fillStyle = '#cbd5e1';
    o.font = '600 10px system-ui, sans-serif';
    o.fillText(`COMBO ×${hud.comboCount}  ·  PARRY ×${hud.parryCount}`, px, py + 22);

    // Boss HP & Posture Bar (Top-Right)
    const bw = 270;
    const bx = OW - bw - 22;
    o.fillStyle = 'rgba(6, 12, 24, 0.84)';
    o.fillRect(bx - 6, py - 18, bw + 12, 42);
    o.strokeStyle = hud.bossStaggered ? '#fde047' : 'rgba(56, 189, 248, 0.55)';
    o.strokeRect(bx - 6, py - 18, bw + 12, 42);

    o.fillStyle = hud.bossStaggered ? '#fde047' : '#7dd3fc';
    o.font = '700 11px system-ui, sans-serif';
    o.textAlign = 'right';
    o.fillText(hud.bossStaggered ? 'BẠCH BÀO KIẾM THÁNH · [PHÁ THẾ!]' : 'BOSS · BẠCH BÀO KIẾM THÁNH', bx + bw, py - 4);

    // Boss HP
    o.fillStyle = '#1e293b';
    o.fillRect(bx, py + 3, bw, 9);
    const hpW = Math.round(bw * (hud.bossHp / hud.bossMaxHp));
    o.fillStyle = '#dc2626';
    o.fillRect(bx + (bw - hpW), py + 3, hpW, 9);
    o.fillStyle = '#f87171';
    o.fillRect(bx + (bw - hpW), py + 3, hpW, 3);

    // Boss Posture Gauge (Gold)
    o.fillStyle = '#1e293b';
    o.fillRect(bx, py + 15, bw, 5);
    const postW = Math.round(bw * (hud.bossPosture / hud.bossMaxPosture));
    o.fillStyle = hud.bossStaggered ? '#ffffff' : '#facc15';
    o.fillRect(bx + (bw - postW), py + 15, postW, 5);

    // Center Parry / Ultimate Callout Banner!
    if (hud.calloutTimer > 0.02 && hud.calloutText) {
      o.save();
      o.globalAlpha = Math.min(1, hud.calloutTimer * 2.2);
      o.textAlign = 'center';
      o.font = '800 15px system-ui, sans-serif';
      o.fillStyle = 'rgba(4, 8, 18, 0.85)';
      const tw = o.measureText(hud.calloutText).width + 26;
      o.fillRect(OW * 0.5 - tw * 0.5, 92, tw, 28);
      o.strokeStyle = hud.calloutColor;
      o.lineWidth = 1.5;
      o.strokeRect(OW * 0.5 - tw * 0.5, 92, tw, 28);
      o.fillStyle = hud.calloutColor;
      o.fillText(hud.calloutText, OW * 0.5, 111);
      o.restore();
    }
    o.textAlign = 'left';
  }
}
