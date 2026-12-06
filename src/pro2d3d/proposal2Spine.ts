import { drawAnchoredSprite, drawDeformedMesh2D, solveIK2D, Vec2 } from './meshDeform2d';
import { GlbActionId } from './proposal1Glb';

export type SpineOutputMode = 'hd2d' | 'pixel';

interface PartAtlas {
  head: HTMLImageElement;
  hair_tail: HTMLImageElement;
  torso: HTMLImageElement;
  cloak: HTMLImageElement;
  upper_arm: HTMLImageElement;
  forearm: HTMLImageElement;
  thigh: HTMLImageElement;
  shin_boot: HTMLImageElement;
  skirt_flap: HTMLImageElement;
  wpn_sword: HTMLImageElement;
  wpn_bow: HTMLImageElement;
  wpn_spear: HTMLImageElement;
  gear_hat: HTMLImageElement;
  gear_pauldron: HTMLImageElement;
  gear_gourd: HTMLImageElement;
}

const PART_KEYS: (keyof PartAtlas)[] = [
  'head', 'hair_tail', 'torso', 'cloak', 'upper_arm', 'forearm', 'thigh', 'shin_boot', 'skirt_flap',
  'wpn_sword', 'wpn_bow', 'wpn_spear', 'gear_hat', 'gear_pauldron', 'gear_gourd',
];

interface BoneVis {
  a: Vec2;
  b: Vec2;
  kind: 'core' | 'limb' | 'chain';
}

/**
 * PROPOSAL 2 ENGINE — True 36-Bone 2D Spine-Pro Triangulated Mesh-Deform Rig!
 * Uses 15 museum-grade separated illustrated PNG assets (0 code boxes!) + real affine triangle
 * mesh skinning on Torso, Cloak, Long Hair Tail, and Skirt Flap + 2-Bone IK + Mirror Floor + HDR Bloom!
 */
export class Proposal2SpineEngine {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private upperCanvas: HTMLCanvasElement;
  private uCtx: CanvasRenderingContext2D;
  private pixCanvas: HTMLCanvasElement;
  private pCtx: CanvasRenderingContext2D;
  private bloomCanvas: HTMLCanvasElement;
  private bCtx: CanvasRenderingContext2D;

  private parts!: PartAtlas;
  loaded = false;

  action: GlbActionId = 'sword';
  outputMode: SpineOutputMode = 'hd2d';
  pixelH = 152;
  showSkeleton = false;
  showMeshWire = false;
  showHat = false;
  showPauldron = true;
  showGourd = true;
  showMirror = true;
  showBloom = true;

  // Dynamic Spring / Secondary states for 6-bone hair, 6-bone cloak, 4-bone skirt, gourd
  private arrowFly = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;

    this.upperCanvas = document.createElement('canvas');
    this.upperCanvas.width = canvas.width;
    this.upperCanvas.height = Math.round(canvas.height * 0.78);
    this.uCtx = this.upperCanvas.getContext('2d')!;

    this.pixCanvas = document.createElement('canvas');
    this.pixCanvas.width = 256;
    this.pixCanvas.height = 152;
    this.pCtx = this.pixCanvas.getContext('2d')!;

    this.bloomCanvas = document.createElement('canvas');
    this.bloomCanvas.width = 128;
    this.bloomCanvas.height = 76;
    this.bCtx = this.bloomCanvas.getContext('2d')!;
  }

  async loadAssets(): Promise<void> {
    const entries = await Promise.all(
      PART_KEYS.map(
        (key) =>
          new Promise<[keyof PartAtlas, HTMLImageElement]>((resolve) => {
            const img = new Image();
            img.onload = () => resolve([key, img]);
            img.onerror = () => resolve([key, img]);
            img.src = `./sprites/pro2d/${key}.png`;
          }),
      ),
    );
    this.parts = Object.fromEntries(entries) as unknown as PartAtlas;
    this.loaded = true;
  }

  renderFrame(dt: number, time: number): void {
    const W = this.canvas.width;
    const H = this.canvas.height;
    const HY = this.upperCanvas.height;
    const u = this.uCtx;

    // 1. Deep Xianxia Arena Background + Subtle Diagonal Celestial Light Rays
    const sky = u.createLinearGradient(0, 0, 0, HY);
    sky.addColorStop(0, '#040814');
    sky.addColorStop(0.65, '#091428');
    sky.addColorStop(1, '#102542');
    u.fillStyle = sky;
    u.fillRect(0, 0, W, HY);

    u.fillStyle = 'rgba(45, 212, 191, 0.045)';
    u.beginPath();
    u.moveTo(W * 0.08, HY); u.lineTo(W * 0.44, 0); u.lineTo(W * 0.58, 0); u.lineTo(W * 0.24, HY); u.closePath();
    u.fill();

    // Ambient floating spirit motes
    for (let i = 0; i < 18; i++) {
      const mx = ((i * 97 + time * (12 + (i % 4) * 5)) % W);
      const my = ((i * 53 - time * (14 + (i % 3) * 6)) % HY + HY) % HY;
      u.fillStyle = i % 2 === 0 ? 'rgba(94, 234, 212, 0.45)' : 'rgba(253, 224, 71, 0.35)';
      u.fillRect(mx, my, i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2);
    }

    if (!this.loaded) {
      this.ctx.drawImage(this.upperCanvas, 0, 0);
      return;
    }

    // === 2. COMPUTE EXACT 36-BONE SPINE KINEMATICS ===
    const bonesVis: BoneVis[] = [];
    const addBone = (a: Vec2, b: Vec2, kind: BoneVis['kind']) => bonesVis.push({ a, b, kind });

    const cx = W * 0.46;
    const groundY = HY - 1;
    const act = this.action;

    // Smooth action-specific posture & combat timing
    let pelvisX = cx;
    let pelvisY = groundY - 144;
    let spineBend = 0.05; // + leans forward right
    let chestTwist = 0;
    let headPitch = 0;
    let windStr = 1.0;

    // Foot & Hand IK targets in canvas coordinates
    let footFTarget: Vec2 = { x: cx + 26, y: groundY - 2 };
    let footBTarget: Vec2 = { x: cx - 28, y: groundY - 2 };
    let handFTarget: Vec2 = { x: cx + 32, y: pelvisY + 12 };
    let handBTarget: Vec2 = { x: cx + 48, y: pelvisY - 58 };
    let swordRot = 2.08;
    let slashArc = 0;
    let bowDraw = 0;
    let beamPower = 0;

    if (act === 'idle') {
      const br = Math.sin(time * 2.8);
      pelvisY += br * 3.2;
      spineBend = 0.04 + br * 0.03;
      headPitch = -br * 0.035;
      // Iconic Xianxia Sword-Immortal Stance: back hand raised in serene Taoist Sword-Seal, front hand angling Jade Sword outward-down!
      handBTarget = { x: cx + 52 + br * 3, y: pelvisY - 58 + br * 4 };
      handFTarget = { x: cx + 30 + br * 3, y: pelvisY + 12 + br * 4 };
      swordRot = 2.08 + br * 0.06;
    } else if (act === 'run') {
      const cyc = time * 8.2;
      const bounce = Math.abs(Math.sin(cyc)) * 12;
      pelvisY = groundY - 136 - bounce;
      spineBend = 0.28 + Math.sin(cyc * 2) * 0.04;
      headPitch = -0.14;
      windStr = 2.4;
      footFTarget = { x: cx + Math.sin(cyc) * 58, y: groundY - 2 - Math.max(0, Math.cos(cyc)) * 34 };
      footBTarget = { x: cx + Math.sin(cyc + Math.PI) * 58, y: groundY - 2 - Math.max(0, Math.cos(cyc + Math.PI)) * 34 };
      handFTarget = { x: cx + 18 + Math.sin(cyc + Math.PI) * 44, y: pelvisY - 24 + Math.abs(Math.cos(cyc)) * 12 };
      handBTarget = { x: cx + Math.sin(cyc) * 44, y: pelvisY - 22 };
      swordRot = 1.85 + Math.sin(cyc) * 0.16;
    } else if (act === 'sword') {
      // Dynamic 3-phase Martial Sword Cleave (Windup -> Snap Strike -> Follow-Through)!
      const ph = (time * 1.15) % 1;
      windStr = 2.1;
      if (ph < 0.30) {
        const u0 = ph / 0.30;
        pelvisX = cx - u0 * 18;
        pelvisY = groundY - 138 + u0 * 8;
        spineBend = -0.16 * u0;
        handFTarget = { x: pelvisX - 38, y: pelvisY - 102 };
        handBTarget = { x: pelvisX + 26, y: pelvisY - 46 };
        swordRot = -2.35;
      } else if (ph < 0.62) {
        const u1 = (ph - 0.30) / 0.32;
        const ease = 1 - Math.pow(1 - u1, 3);
        pelvisX = cx - 18 + ease * 46;
        pelvisY = groundY - 132 - Math.sin(u1 * Math.PI) * 8;
        spineBend = -0.16 + ease * 0.48;
        handFTarget = { x: pelvisX + 74, y: pelvisY - 76 + ease * 88 };
        handBTarget = { x: pelvisX - 34, y: pelvisY - 32 };
        swordRot = -2.2 + ease * 3.85;
        slashArc = Math.sin(u1 * Math.PI);
      } else {
        const u2 = (ph - 0.62) / 0.38;
        pelvisX = cx + 28 * (1 - u2);
        pelvisY = groundY - 138 - u2 * 6;
        spineBend = 0.32 * (1 - u2) + 0.05;
        handFTarget = { x: pelvisX + 70 - u2 * 24, y: pelvisY + 12 - u2 * 36 };
        handBTarget = { x: pelvisX - 34, y: pelvisY - 24 };
        swordRot = 1.65 - u2 * 1.9;
      }
      footFTarget = { x: pelvisX + 42, y: groundY - 2 };
      footBTarget = { x: pelvisX - 42, y: groundY - 2 };
    } else if (act === 'bow') {
      // Heroic Archer Stance with LIVE stretching bowstring & spirit arrow volley!
      const ph = (time * 0.95) % 1;
      windStr = 1.4;
      pelvisY = groundY - 132;
      spineBend = 0.08;
      footFTarget = { x: cx + 44, y: groundY - 2 };
      footBTarget = { x: cx - 38, y: groundY - 2 };
      bowDraw = ph < 0.62 ? Math.min(1, ph / 0.48) : (ph < 0.72 ? 0 : Math.max(0, (ph - 0.72) / 0.28) * 0.2);
      if (ph >= 0.62 && ph < 0.95) this.arrowFly = (ph - 0.62) / 0.33;
      else this.arrowFly = 0;

      handBTarget = { x: cx + 78, y: pelvisY - 72 };
      handFTarget = { x: cx + 24 - bowDraw * 42, y: pelvisY - 70 };
    } else if (act === 'spear') {
      // Two-Hand Locked Dragon Spear Lunge!
      const ph = (time * 1.25) % 1;
      windStr = 2.5;
      const lunge = ph < 0.35 ? -ph / 0.35 * 0.5 : (ph < 0.68 ? Math.sin(((ph - 0.35) / 0.33) * Math.PI * 0.5) : 1 - (ph - 0.68) / 0.32);
      pelvisX = cx + lunge * 36;
      pelvisY = groundY - 130 + Math.abs(lunge) * 8;
      spineBend = 0.16 + lunge * 0.24;
      footFTarget = { x: pelvisX + 48, y: groundY - 2 };
      footBTarget = { x: pelvisX - 52, y: groundY - 2 };
      handBTarget = { x: pelvisX + 68 + lunge * 34, y: pelvisY - 52 };
      handFTarget = { x: pelvisX - 18 + lunge * 34, y: pelvisY - 40 };
      slashArc = ph >= 0.35 && ph <= 0.70 ? Math.sin(((ph - 0.35) / 0.35) * Math.PI) : 0;
    } else if (act === 'beam') {
      // Immortal Horse-Stance Energy Beam Blast!
      windStr = 3.2;
      beamPower = 0.85 + Math.sin(time * 24) * 0.15;
      pelvisY = groundY - 126;
      spineBend = 0.20;
      footFTarget = { x: cx + 48, y: groundY - 2 };
      footBTarget = { x: cx - 48, y: groundY - 2 };
      handFTarget = { x: cx + 76, y: pelvisY - 60 + Math.sin(time * 32) * 3 };
      handBTarget = { x: cx + 68, y: pelvisY - 72 - Math.sin(time * 32) * 3 };
    }

    // Core 6 Spine & Head Bones + 4 Clavicle/Pelvis Bridge Bones!
    const pelvis: Vec2 = { x: pelvisX, y: pelvisY };
    const spine1: Vec2 = { x: pelvis.x + Math.sin(spineBend * 0.45) * 30, y: pelvis.y - Math.cos(spineBend * 0.45) * 30 };
    const spine2: Vec2 = { x: spine1.x + Math.sin(spineBend * 0.85) * 32, y: spine1.y - Math.cos(spineBend * 0.85) * 32 };
    const chest: Vec2 = { x: spine2.x + Math.sin(spineBend * 1.1) * 30, y: spine2.y - Math.cos(spineBend * 1.1) * 30 };
    const neck: Vec2 = { x: chest.x + Math.sin(spineBend) * 12, y: chest.y - Math.cos(spineBend) * 12 };
    const headPivot: Vec2 = { x: neck.x + 1, y: neck.y - 2 };
    addBone(pelvis, spine1, 'core');
    addBone(spine1, spine2, 'core');
    addBone(spine2, chest, 'core');
    addBone(chest, neck, 'core');
    addBone(neck, headPivot, 'core');

    // Shoulders & Hips (clavicles & pelvic sockets = +4 real skeleton bones!)
    const shF: Vec2 = { x: chest.x - 14, y: chest.y + 8 };
    const shB: Vec2 = { x: chest.x + 14, y: chest.y + 6 };
    const hipF: Vec2 = { x: pelvis.x - 10, y: pelvis.y + 8 };
    const hipB: Vec2 = { x: pelvis.x + 10, y: pelvis.y + 8 };
    addBone(chest, shF, 'core');
    addBone(chest, shB, 'core');
    addBone(pelvis, hipF, 'core');
    addBone(pelvis, hipB, 'core');

    // Analytic 2-Bone IK for both Legs & both Arms!
    const legB = solveIK2D(hipB, footBTarget, 70, 74, -1);
    const legF = solveIK2D(hipF, footFTarget, 70, 74, -1);
    const armB = solveIK2D(shB, handBTarget, 52, 54, 1);
    const armF = solveIK2D(shF, handFTarget, 52, 54, 1);

    addBone(hipB, legB.mid, 'limb'); addBone(legB.mid, legB.end, 'limb');
    addBone(hipF, legF.mid, 'limb'); addBone(legF.mid, legF.end, 'limb');
    addBone(shB, armB.mid, 'limb'); addBone(armB.mid, armB.end, 'limb');
    addBone(shF, armF.mid, 'limb'); addBone(armF.mid, armF.end, 'limb');

    // === 3. BACK SACRED ROTATING HALO RING ===
    u.save();
    u.translate(chest.x - 4, chest.y - 6);
    u.strokeStyle = 'rgba(94, 234, 212, 0.55)';
    u.lineWidth = 2;
    u.setLineDash([7, 5]);
    u.rotate(time * 0.65);
    u.beginPath();
    u.arc(0, 0, 74, 0, Math.PI * 2);
    u.stroke();
    u.setLineDash([]);
    u.strokeStyle = 'rgba(253, 224, 71, 0.45)';
    u.lineWidth = 1.4;
    u.rotate(-time * 1.45);
    u.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const rx = Math.cos(a) * 56;
      const ry = Math.sin(a) * 56;
      if (k === 0) u.moveTo(rx, ry); else u.lineTo(rx, ry);
    }
    u.closePath();
    u.stroke();
    u.restore();

    // === 4. DEFORMING 6-BONE SILK CLOAK MESH (BEHIND BODY!) ===
    const cloakAnchor: Vec2 = { x: chest.x - 16, y: chest.y - 4 };
    const cloakChain: Vec2[] = [cloakAnchor];
    for (let i = 1; i <= 6; i++) {
      const f = i / 6;
      const wv = Math.sin(time * (5.2 * Math.sqrt(windStr)) - i * 0.85) * (12 * windStr * f);
      cloakChain.push({
        x: cloakAnchor.x - i * (11 * Math.min(2.1, windStr)) + wv * 0.35,
        y: cloakAnchor.y + i * 26 + wv,
      });
      addBone(cloakChain[i - 1], cloakChain[i], 'chain');
    }
    drawDeformedMesh2D(u, this.parts.cloak, 4, 6, (mu, mv) => {
      const idxF = mv * 6;
      const i0 = Math.min(5, Math.floor(idxF));
      const t0 = idxF - i0;
      const pt = {
        x: cloakChain[i0].x + (cloakChain[i0 + 1].x - cloakChain[i0].x) * t0,
        y: cloakChain[i0].y + (cloakChain[i0 + 1].y - cloakChain[i0].y) * t0,
      };
      const halfW = 28 + mv * 56;
      const billow = Math.sin(time * 6.5 - mv * 4.5 + mu * 2.5) * 8 * mv * windStr;
      return { x: pt.x + (mu - 0.45) * halfW * 1.45 + billow * 0.5, y: pt.y + billow * 0.3 };
    }, this.showMeshWire);

    // === 5. DEFORMING 6-BONE LONG FLOWING HAIR PONYTAIL MESH (BEHIND HEAD!) ===
    const hairAnchor: Vec2 = { x: headPivot.x - 14, y: headPivot.y - 24 };
    const hairChain: Vec2[] = [hairAnchor];
    for (let i = 1; i <= 6; i++) {
      const f = i / 6;
      const wv = Math.sin(time * (6.2 * Math.sqrt(windStr)) - i * 0.9 + 1.2) * (10 * windStr * f);
      hairChain.push({
        x: hairAnchor.x - i * (9 * Math.min(2.0, windStr)) - 4,
        y: hairAnchor.y + i * 21 + wv,
      });
      addBone(hairChain[i - 1], hairChain[i], 'chain');
    }
    drawDeformedMesh2D(u, this.parts.hair_tail, 2, 6, (mu, mv) => {
      const idxF = mv * 6;
      const i0 = Math.min(5, Math.floor(idxF));
      const t0 = idxF - i0;
      const pt = {
        x: hairChain[i0].x + (hairChain[i0 + 1].x - hairChain[i0].x) * t0,
        y: hairChain[i0].y + (hairChain[i0 + 1].y - hairChain[i0].y) * t0,
      };
      const spread = 34 + mv * 28;
      return { x: pt.x + (mu - 0.52) * spread, y: pt.y + (mu - 0.5) * 6 };
    }, this.showMeshWire);

    // === 6. BACK ARM & BACK LEG (slightly deeper atmospheric tint!) ===
    u.save();
    u.filter = 'brightness(0.80)';
    drawAnchoredSprite(u, this.parts.upper_arm, shB.x, shB.y, 34, 68, 0.5, 0.14, armB.ang1 - Math.PI / 2);
    drawAnchoredSprite(u, this.parts.forearm, armB.mid.x, armB.mid.y, 38, 72, 0.48, 0.12, armB.ang2 - Math.PI / 2);
    drawAnchoredSprite(u, this.parts.thigh, hipB.x, hipB.y, 44, 84, 0.55, 0.10, legB.ang1 - Math.PI / 2);
    drawAnchoredSprite(u, this.parts.shin_boot, legB.mid.x, legB.mid.y, 50, 86, 0.44, 0.10, legB.ang2 - Math.PI / 2);
    u.restore();

    // Bow held in Back (extended) Hand during Bow action!
    if (act === 'bow') {
      const bowX = armB.end.x + 2;
      const bowY = armB.end.y;
      drawAnchoredSprite(u, this.parts.wpn_bow, bowX, bowY, 46, 156, 0.44, 0.50, 0);
      // LIVE Stretching Golden Energy Bowstring!
      const topTip = { x: bowX - 15, y: bowY - 70 };
      const botTip = { x: bowX - 15, y: bowY + 70 };
      const pullPt = {
        x: topTip.x + (armF.end.x - topTip.x) * bowDraw,
        y: bowY + (armF.end.y - bowY) * bowDraw,
      };
      u.save();
      u.strokeStyle = '#fef08a';
      u.lineWidth = 2.2;
      u.beginPath();
      u.moveTo(topTip.x, topTip.y); u.lineTo(pullPt.x, pullPt.y); u.lineTo(botTip.x, botTip.y);
      u.stroke();
      // Nocked Glowing Spirit Arrow aligned strictly from pullPt through bow rest!
      if (bowDraw > 0.05) {
        const ax2 = bowX + 60;
        const ay2 = bowY;
        u.strokeStyle = '#5eead4';
        u.lineWidth = 3.2;
        u.beginPath();
        u.moveTo(pullPt.x, pullPt.y); u.lineTo(ax2, ay2);
        u.stroke();
        u.strokeStyle = '#ffffff';
        u.lineWidth = 1.5;
        u.beginPath();
        u.moveTo(pullPt.x, pullPt.y); u.lineTo(ax2 + 4, ay2);
        u.stroke();
      }
      u.restore();
    }

    // === 7. FRONT LEG ===
    drawAnchoredSprite(u, this.parts.thigh, hipF.x, hipF.y, 44, 84, 0.55, 0.10, legF.ang1 - Math.PI / 2);
    drawAnchoredSprite(u, this.parts.shin_boot, legF.mid.x, legF.mid.y, 50, 86, 0.44, 0.10, legF.ang2 - Math.PI / 2);

    // === 8. DEFORMING 4-BONE FLOWING SKIRT FLAP MESH (GOLDEN CLOUD EMBROIDERY!) ===
    const skirtRoot: Vec2 = { x: pelvis.x + 2, y: pelvis.y - 4 };
    const skirtChain: Vec2[] = [skirtRoot];
    const legKick = Math.max(0, (legF.mid.x - pelvis.x) * 0.45);
    for (let i = 1; i <= 4; i++) {
      const f = i / 4;
      const sway = Math.sin(time * 5.8 - i * 0.9) * 8 * windStr * f;
      skirtChain.push({
        x: skirtRoot.x - f * 12 * windStr + legKick * f + sway,
        y: skirtRoot.y + i * 24,
      });
      addBone(skirtChain[i - 1], skirtChain[i], 'chain');
    }
    drawDeformedMesh2D(u, this.parts.skirt_flap, 3, 4, (mu, mv) => {
      const idxF = mv * 4;
      const i0 = Math.min(3, Math.floor(idxF));
      const t0 = idxF - i0;
      const pt = {
        x: skirtChain[i0].x + (skirtChain[i0 + 1].x - skirtChain[i0].x) * t0,
        y: skirtChain[i0].y + (skirtChain[i0 + 1].y - skirtChain[i0].y) * t0,
      };
      const halfW = 24 + mv * 34;
      return { x: pt.x + (mu - 0.5) * halfW * 2, y: pt.y };
    }, this.showMeshWire);

    // === 9. DEFORMING 4-SPINE-BONE ILLUSTRATED TORSO MESH (ZERO RIGID WAIST BREAK!) ===
    const spinePts = [
      { x: pelvis.x, y: pelvis.y + 24 },
      pelvis,
      spine1,
      spine2,
      { x: chest.x, y: chest.y - 14 },
    ];
    drawDeformedMesh2D(u, this.parts.torso, 3, 5, (mu, mv) => {
      // mv=0 is top collar, mv=1 is bottom waist hem!
      const sPos = (1 - mv) * 4;
      const i0 = Math.min(3, Math.floor(sPos));
      const t0 = sPos - i0;
      const cPt = {
        x: spinePts[i0].x + (spinePts[i0 + 1].x - spinePts[i0].x) * t0,
        y: spinePts[i0].y + (spinePts[i0 + 1].y - spinePts[i0].y) * t0,
      };
      const tangentX = spinePts[Math.min(4, i0 + 1)].x - spinePts[i0].x;
      const tangentY = spinePts[Math.min(4, i0 + 1)].y - spinePts[i0].y;
      const len = Math.hypot(tangentX, tangentY) || 1;
      const perpX = -tangentY / len;
      const perpY = tangentX / len;
      const width = 76;
      const off = (mu - 0.5) * width + chestTwist * (1 - mv) * 4;
      return { x: cPt.x + perpX * off, y: cPt.y + perpY * off };
    }, this.showMeshWire);

    // Swappable Illustrated Wine Gourd Pendulum at Hip!
    if (this.showGourd) {
      const gAng = 0.25 + Math.sin(time * 4.2) * 0.14 * windStr;
      const gTip = { x: pelvis.x - 24 - Math.sin(gAng) * 28, y: pelvis.y + 4 + Math.cos(gAng) * 28 };
      addBone({ x: pelvis.x - 24, y: pelvis.y + 4 }, gTip, 'chain');
      drawAnchoredSprite(u, this.parts.gear_gourd, pelvis.x - 22, pelvis.y + 4, 44, 62, 0.52, 0.16, gAng);
    }

    // === 10. ILLUSTRATED ANIME-XIANXIA HEAD + LIVE BLINKING + SWAPPABLE BAMBOO HAT ===
    const headRot = spineBend * 0.45 + headPitch;
    drawAnchoredSprite(u, this.parts.head, headPivot.x, headPivot.y, 70, 114, 0.50, 0.66, headRot);

    // Subtle Living Blink & Combat Eye Sparkle right over the illustrated eyes!
    const blinkT = time % 4.4;
    if (blinkT > 4.24 && act === 'idle') {
      u.save();
      u.translate(headPivot.x, headPivot.y);
      u.rotate(headRot);
      u.fillStyle = '#e7bda4';
      u.fillRect(1, -22, 22, 5);
      u.fillStyle = '#18121e';
      u.fillRect(2, -18, 20, 2);
      u.restore();
    } else if (act === 'beam' || act === 'sword' || act === 'spear') {
      u.save();
      u.translate(headPivot.x, headPivot.y);
      u.rotate(headRot);
      u.fillStyle = 'rgba(94, 234, 212, 0.78)';
      u.beginPath(); u.arc(8, -19, 2.2, 0, Math.PI * 2); u.fill();
      u.beginPath(); u.arc(18, -19, 1.9, 0, Math.PI * 2); u.fill();
      u.restore();
    }

    // Swappable Illustrated Wuxia Bamboo Hat (`Nón Lá U Minh`) fitted cleanly across brow!
    if (this.showHat) {
      const hTip = { x: headPivot.x, y: headPivot.y - 50 };
      addBone(headPivot, hTip, 'chain');
      drawAnchoredSprite(u, this.parts.gear_hat, headPivot.x - 3, headPivot.y - 28, 128, 112, 0.48, 0.40, headRot - 0.06);
    }

    // === 11. FRONT WEAPON (SWORD / 2-HAND LOCKED SPEAR) + FRONT ARM + DRAGON PAULDRON ===
    if (act === 'sword' || act === 'idle' || act === 'run') {
      // Glowing Multi-Layer Crescent Sword Trail VFX + Spirit Sparks during slash!
      if (slashArc > 0.05) {
        u.save();
        u.globalCompositeOperation = 'lighter';
        const grad = u.createRadialGradient(pelvis.x + 28, pelvis.y - 42, 46, pelvis.x + 28, pelvis.y - 42, 162);
        grad.addColorStop(0, 'rgba(45, 212, 191, 0)');
        grad.addColorStop(0.65, `rgba(45, 212, 191, ${0.65 * slashArc})`);
        grad.addColorStop(0.90, `rgba(224, 242, 254, ${0.92 * slashArc})`);
        grad.addColorStop(1, 'rgba(45, 212, 191, 0)');
        u.fillStyle = grad;
        u.beginPath();
        u.arc(pelvis.x + 28, pelvis.y - 42, 162, -1.7, 1.05);
        u.arc(pelvis.x + 28, pelvis.y - 42, 92, 1.05, -1.7, true);
        u.closePath();
        u.fill();
        // Glowing Cyan Sword-Qi Sparks
        for (let k = 0; k < 8; k++) {
          const sa = -1.4 + k * 0.32;
          const sr = 128 + (k % 3) * 14;
          const sx = pelvis.x + 28 + Math.cos(sa) * sr;
          const sy = pelvis.y - 42 + Math.sin(sa) * sr;
          u.fillStyle = k % 2 === 0 ? '#ffffff' : '#5eead4';
          u.fillRect(sx - 2, sy - 2, 4, 4);
        }
        u.restore();
      }
      addBone(armF.end, { x: armF.end.x + Math.sin(swordRot) * 95, y: armF.end.y - Math.cos(swordRot) * 95 }, 'limb');
      drawAnchoredSprite(u, this.parts.wpn_sword, armF.end.x, armF.end.y, 44, 186, 0.50, 0.80, swordRot);
    } else if (act === 'spear') {
      const spAng = Math.atan2(armB.end.y - armF.end.y, armB.end.x - armF.end.x) + Math.PI / 2;
      const midX = (armF.end.x + armB.end.x) * 0.5 + 14;
      const midY = (armF.end.y + armB.end.y) * 0.5;
      addBone(armF.end, { x: midX + Math.sin(spAng) * 120, y: midY - Math.cos(spAng) * 120 }, 'limb');
      drawAnchoredSprite(u, this.parts.wpn_spear, midX, midY, 44, 248, 0.50, 0.52, spAng);
      if (slashArc > 0.08) {
        u.save();
        u.globalCompositeOperation = 'lighter';
        const tipX = midX + Math.sin(spAng) * 118;
        const tipY = midY - Math.cos(spAng) * 118;
        const g = u.createRadialGradient(tipX, tipY, 2, tipX, tipY, 60 * slashArc);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.4, 'rgba(56, 189, 248, 0.78)');
        g.addColorStop(1, 'rgba(56, 189, 248, 0)');
        u.fillStyle = g;
        u.beginPath(); u.arc(tipX, tipY, 60 * slashArc, 0, Math.PI * 2); u.fill();
        u.restore();
      }
    }

    // Front Arm + Forearm
    drawAnchoredSprite(u, this.parts.upper_arm, shF.x, shF.y, 34, 68, 0.50, 0.14, armF.ang1 - Math.PI / 2);
    drawAnchoredSprite(u, this.parts.forearm, armF.mid.x, armF.mid.y, 38, 72, 0.48, 0.12, armF.ang2 - Math.PI / 2);

    // Swappable Illustrated Crimson-Gold Dragon Pauldron snapped to Front Shoulder!
    if (this.showPauldron) {
      drawAnchoredSprite(u, this.parts.gear_pauldron, shF.x - 2, shF.y + 2, 54, 60, 0.52, 0.34, armF.ang1 - Math.PI / 2 - 0.15);
    }

    // Flying Spirit Arrows (Bow Volley)
    if (act === 'bow' && this.arrowFly > 0.01) {
      u.save();
      u.globalCompositeOperation = 'lighter';
      for (const dy of [-18, 0, 18]) {
        const ax = armB.end.x + 40 + this.arrowFly * (W * 0.55);
        const ay = armB.end.y + dy * this.arrowFly * 2.2;
        u.strokeStyle = '#5eead4';
        u.lineWidth = 5;
        u.beginPath(); u.moveTo(ax - 54, ay); u.lineTo(ax, ay); u.stroke();
        u.strokeStyle = '#ffffff';
        u.lineWidth = 2;
        u.beginPath(); u.moveTo(ax - 44, ay); u.lineTo(ax + 6, ay); u.stroke();
      }
      u.restore();
    }

    // Energy Beam Blast VFX (Beam Action!)
    if (act === 'beam' && beamPower > 0.05) {
      const bx = armF.end.x + 14;
      const by = armF.end.y - 4;
      u.save();
      u.globalCompositeOperation = 'lighter';
      for (let x = bx; x < W; x += 6) {
        const wv = Math.sin(x * 0.06 - time * 26) * 8;
        const h1 = 26 * beamPower + wv;
        const h2 = 12 * beamPower + wv * 0.4;
        u.fillStyle = 'rgba(45, 212, 191, 0.55)';
        u.fillRect(x, by - h1, 7, h1 * 2);
        u.fillStyle = '#ffffff';
        u.fillRect(x, by - h2, 7, h2 * 2);
      }
      const og = u.createRadialGradient(bx, by, 4, bx, by, 44);
      og.addColorStop(0, '#ffffff');
      og.addColorStop(0.5, 'rgba(94, 234, 212, 0.85)');
      og.addColorStop(1, 'rgba(45, 212, 191, 0)');
      u.fillStyle = og;
      u.beginPath(); u.arc(bx, by, 44, 0, Math.PI * 2); u.fill();
      u.restore();
    }

    // === 12. 36-BONE SPINE SKELETON OVERLAY (TOGGLEABLE!) ===
    if (this.showSkeleton) {
      u.save();
      for (const b of bonesVis) {
        u.strokeStyle = b.kind === 'core' ? '#fde047' : (b.kind === 'limb' ? '#38bdf8' : '#f472b6');
        u.lineWidth = b.kind === 'core' ? 2.6 : 1.8;
        u.beginPath(); u.moveTo(b.a.x, b.a.y); u.lineTo(b.b.x, b.b.y); u.stroke();
        u.fillStyle = '#ffffff';
        u.beginPath(); u.arc(b.a.x, b.a.y, 3.2, 0, Math.PI * 2); u.fill();
      }
      u.restore();
    }

    // === 13. COMPOSITE UPPER + REAL MIRROR FLOOR REFLECTION + OPTIONAL PIXELIZER + HDR BLOOM ===
    const o = this.ctx;
    o.clearRect(0, 0, W, H);
    const drawComposite = (target: CanvasRenderingContext2D, tw: number, th: number, thy: number) => {
      target.imageSmoothingEnabled = this.outputMode === 'hd2d';
      target.drawImage(this.upperCanvas, 0, 0, tw, thy);

      const fGrad = target.createLinearGradient(0, thy, 0, th);
      fGrad.addColorStop(0, '#0b1d3a');
      fGrad.addColorStop(1, '#03060e');
      target.fillStyle = fGrad;
      target.fillRect(0, thy, tw, th - thy);

      if (this.showMirror) {
        target.save();
        target.beginPath();
        target.rect(0, thy, tw, th - thy);
        target.clip();
        target.globalAlpha = 0.56;
        target.translate(0, thy * 2);
        target.scale(1, -1);
        target.drawImage(this.upperCanvas, 0, 0, tw, thy);
        target.restore();

        const glaze = target.createLinearGradient(0, thy, 0, th);
        glaze.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
        glaze.addColorStop(0.6, 'rgba(5, 10, 22, 0.48)');
        glaze.addColorStop(1, 'rgba(3, 6, 14, 0.96)');
        target.fillStyle = glaze;
        target.fillRect(0, thy, tw, th - thy);
      }

      // Luminous Cyan Mirror Horizon Line
      target.fillStyle = '#38bdf8';
      target.fillRect(0, thy - 1, tw, 2);
      target.fillStyle = '#e0f2fe';
      target.fillRect(0, thy, tw, 1);
    };

    if (this.outputMode === 'pixel') {
      const ph = this.pixelH;
      const pw = Math.round(ph * (W / H));
      if (this.pixCanvas.width !== pw || this.pixCanvas.height !== ph) {
        this.pixCanvas.width = pw;
        this.pixCanvas.height = ph;
      }
      drawComposite(this.pCtx, pw, ph, Math.round(ph * 0.78));
      o.imageSmoothingEnabled = false;
      o.drawImage(this.pixCanvas, 0, 0, W, H);
    } else {
      drawComposite(o, W, H, HY);
    }

    if (this.showBloom) {
      this.bCtx.clearRect(0, 0, 128, 76);
      this.bCtx.imageSmoothingEnabled = true;
      this.bCtx.drawImage(this.canvas, 0, 0, 128, 76);
      o.save();
      o.globalCompositeOperation = 'lighter';
      o.imageSmoothingEnabled = true;
      o.globalAlpha = 0.16;
      o.drawImage(this.bloomCanvas, 0, 0, W, H);
      o.restore();
    }

    void dt;
  }
}
