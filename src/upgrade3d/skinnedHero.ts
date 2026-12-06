import * as THREE from 'three';
import { OutfitPalette } from '../code5/types';
import { BladeRibbonTrail } from './springs';

export type UpgradeStage = '4.0' | '4.1' | '4.2' | '4.3';

export interface ClothNode {
  pos: THREE.Vector3;
  old: THREE.Vector3;
}

export interface SkinnedHero48 {
  root: THREE.Group;
  flipPivot: THREE.Group;
  bones: {
    pelvis: THREE.Bone;
    spine1: THREE.Bone;
    spine2: THREE.Bone;
    chest: THREE.Bone;
    neck: THREE.Bone;
    head: THREE.Bone;

    clavL: THREE.Bone; uarmL: THREE.Bone; farmL: THREE.Bone; wristL: THREE.Bone; handL: THREE.Bone; fingersL: THREE.Bone;
    clavR: THREE.Bone; uarmR: THREE.Bone; farmR: THREE.Bone; wristR: THREE.Bone; handR: THREE.Bone; fingersR: THREE.Bone;

    hipL: THREE.Bone; thighL: THREE.Bone; shinL: THREE.Bone; ankleL: THREE.Bone; toeL: THREE.Bone;
    hipR: THREE.Bone; thighR: THREE.Bone; shinR: THREE.Bone; ankleR: THREE.Bone; toeR: THREE.Bone;

    skirtF: THREE.Bone; skirtB: THREE.Bone; skirtL: THREE.Bone; skirtR: THREE.Bone;
    gourd: THREE.Bone;
    hairTails: THREE.Bone[];
    headTails: THREE.Bone[];
  };
  skeleton: THREE.Skeleton;
  skeletonHelper: THREE.SkeletonHelper;

  // Swappable detail groups & outfits
  highDetailGroup: THREE.Group;
  rigidCompareGroup: THREE.Group;
  skinnedMeshes: THREE.SkinnedMesh[];
  pauldrons: THREE.Group;
  gourdGroup: THREE.Group;
  hats: Record<OutfitPalette['hatStyle'], THREE.Group>;

  // Weapons + Real Blade Tip/Base Markers for Smear Trail
  sword: THREE.Group;
  swordBase: THREE.Object3D;
  swordTip: THREE.Object3D;
  bow: THREE.Group;
  bowTopTip: THREE.Object3D;
  bowBotTip: THREE.Object3D;
  bowStringGeo: THREE.BufferGeometry;
  bowStringLine: THREE.Line;
  nockedArrow: THREE.Group;
  flyingArrows: THREE.Group[];
  spear: THREE.Group;
  spearBase: THREE.Object3D;
  spearTip: THREE.Object3D;
  bladeTrail: BladeRibbonTrail;
  auraRing: THREE.Mesh;

  // High-res 7x9 Verlet 3D Cloth Cape
  capeGeo: THREE.BufferGeometry;
  capeMesh: THREE.Mesh;
  capeNodes: ClothNode[];
  capeCols: number;
  capeRows: number;

  // Procedural 512px Textures & Materials
  mats: {
    skin: THREE.MeshToonMaterial;
    faceHD: THREE.MeshToonMaterial;
    hair: THREE.MeshToonMaterial;
    robe: THREE.MeshToonMaterial;
    inner: THREE.MeshToonMaterial;
    trim: THREE.MeshToonMaterial;
    sash: THREE.MeshToonMaterial;
    pants: THREE.MeshToonMaterial;
    wrap: THREE.MeshToonMaterial;
    boot: THREE.MeshToonMaterial;
    cape: THREE.MeshToonMaterial;
    glow: THREE.MeshBasicMaterial;
    outline: THREE.MeshBasicMaterial;
  };
  faceCanvas: HTMLCanvasElement;
  faceCtx: CanvasRenderingContext2D;
  faceTex: THREE.CanvasTexture;
  robeCanvas: HTMLCanvasElement;
  robeCtx: CanvasRenderingContext2D;
  robeTex: THREE.CanvasTexture;
  outlineMeshes: THREE.Mesh[];
}

function makeToonRamp(): THREE.DataTexture {
  const data = new Uint8Array([
    68, 70, 92, 255,
    132, 136, 156, 255,
    208, 212, 224, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Paints rich 512x512 procedural Xianxia silk weave + golden cloud embroidery + armor scale texture! */
export function paintRobeAtlas(ctx: CanvasRenderingContext2D, outfit: OutfitPalette): void {
  const s = 512;
  ctx.fillStyle = outfit.robe;
  ctx.fillRect(0, 0, s, s);

  // Subtle woven silk fabric grain
  ctx.fillStyle = outfit.robeSh;
  ctx.globalAlpha = 0.22;
  for (let y = 0; y < s; y += 6) ctx.fillRect(0, y, s, 2);
  ctx.fillStyle = outfit.robeHi;
  ctx.globalAlpha = 0.14;
  for (let x = 0; x < s; x += 8) ctx.fillRect(x, 0, 2, s);
  ctx.globalAlpha = 1;

  // Crossed Xianxia lapel band across upper chest area
  ctx.fillStyle = outfit.inner;
  ctx.fillRect(0, 0, s, 56);
  ctx.fillStyle = outfit.trim;
  ctx.fillRect(0, 52, s, 10);

  // Lower hem golden cloud / flame scale embroidery!
  ctx.strokeStyle = outfit.trim;
  ctx.lineWidth = 4;
  for (let y = 320; y < 500; y += 44) {
    for (let x = 24; x < 500; x += 48) {
      ctx.beginPath();
      if (outfit.hasPauldrons) {
        // Overlapping warlord armor scales
        ctx.arc(x + ((y / 44) % 2) * 24, y, 20, 0, Math.PI);
      } else {
        // Immortal flowing cloud scroll motifs
        ctx.arc(x, y, 12, 0.2, Math.PI * 1.45);
        ctx.arc(x + 16, y + 6, 8, Math.PI, Math.PI * 2.1);
      }
      ctx.stroke();
    }
  }
  // Vertical waist gold border
  ctx.fillStyle = outfit.sash;
  ctx.fillRect(0, 250, s, 44);
  ctx.fillStyle = outfit.trim;
  ctx.fillRect(0, 246, s, 6);
  ctx.fillRect(0, 292, s, 6);
}

/** Paints ultra-crisp 512x512 HD Anime-Xianxia Animated Face Texture (calibrated to SphereGeometry +X front!) */
export function paintFace512(
  ctx: CanvasRenderingContext2D,
  outfit: OutfitPalette,
  blink: number,
  browFurrow: number,
  mouthOpen: number,
): void {
  const s = 512;
  ctx.fillStyle = outfit.skin;
  ctx.fillRect(0, 0, s, s);

  // Soft anime cheek warmth & lower jaw shadow
  const jg = ctx.createLinearGradient(0, 180, 0, 420);
  jg.addColorStop(0, 'rgba(0,0,0,0)');
  jg.addColorStop(0.75, 'rgba(130,65,40,0.16)');
  jg.addColorStop(1, 'rgba(90,40,25,0.34)');
  ctx.fillStyle = jg; ctx.fillRect(0, 0, s, s);

  const cx = 256, cy = 266;
  const eyeOpen = Math.max(0.08, 1 - blink);

  const drawEye = (ex: number, side: -1 | 1) => {
    const eh = 17 * eyeOpen;
    // Soft upper eyelid shadow
    ctx.fillStyle = outfit.skinSh;
    ctx.globalAlpha = 0.35;
    ctx.beginPath(); ctx.ellipse(ex, cy - 6, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;

    // Crisp Almond Sclera
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(ex - 20 * side, cy + 2);
    ctx.quadraticCurveTo(ex, cy - eh * 1.15, ex + 19 * side, cy + 1);
    ctx.quadraticCurveTo(ex, cy + eh * 0.95, ex - 20 * side, cy + 2);
    ctx.closePath(); ctx.fill();

    if (blink < 0.72) {
      // Multi-ring Luminous Spirit Iris!
      const r = Math.min(12.5, eh + 2.5);
      const ig = ctx.createRadialGradient(ex, cy - 2, 1, ex, cy, r);
      ig.addColorStop(0, '#0a0f1c');
      ig.addColorStop(0.42, outfit.eye);
      ig.addColorStop(0.82, outfit.eyeHi);
      ig.addColorStop(1, '#0c0a14');
      ctx.fillStyle = ig;
      ctx.beginPath(); ctx.arc(ex, cy, r, 0, Math.PI * 2); ctx.fill();
      // Deep pupil + Dual Specular Anime Catchlights
      ctx.fillStyle = '#090d16';
      ctx.beginPath(); ctx.arc(ex, cy, r * 0.44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ex + 4.2, cy - 4.5, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex - 3.5, cy + 3.5, 1.8, 0, Math.PI * 2); ctx.fill();
    }

    // Tapered Ink Eyeliner + Lower Lash Accent
    ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 22 * side, cy + 1);
    ctx.quadraticCurveTo(ex - 2 * side, cy - eh * 1.25 - 3, ex + 21 * side, cy - 2);
    ctx.stroke();

    // Dynamic Sword Eyebrows reacting to martial intensity (high contrast even for silver hair!)
    ctx.strokeStyle = outfit.id === 'qingyun' ? '#334155' : outfit.hair; ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(ex - 23 * side, cy - 30 - browFurrow * 7);
    ctx.quadraticCurveTo(ex, cy - 34 + browFurrow * 3, ex + 19 * side, cy - 25 + browFurrow * 13);
    ctx.stroke();
  };
  drawEye(cx - 31, -1);
  drawEye(cx + 31, 1);

  // Subtle cheek blush
  ctx.fillStyle = 'rgba(235, 115, 100, 0.14)';
  ctx.beginPath(); ctx.ellipse(cx - 36, cy + 22, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 36, cy + 22, 14, 7, 0, 0, Math.PI * 2); ctx.fill();

  // Sharp nose shadow
  ctx.strokeStyle = outfit.skinSh; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.moveTo(cx - 2, cy + 8); ctx.lineTo(cx - 4, cy + 29); ctx.lineTo(cx + 3, cy + 32); ctx.stroke();

  // Expressive Mouth
  if (mouthOpen > 0.25) {
    ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = '#3b1515'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(cx, cy + 54, 14, 10 * mouthOpen, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.fillRect(cx - 8, cy + 48, 16, 4);
  } else {
    ctx.strokeStyle = '#6e3a2b'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx - 13, cy + 52); ctx.quadraticCurveTo(cx, cy + 55, cx + 13, cy + 50); ctx.stroke();
  }

  // Luminous Immortal Forehead Mark!
  ctx.fillStyle = outfit.glow;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 66); ctx.lineTo(cx + 9, cy - 49); ctx.lineTo(cx, cy - 34); ctx.lineTo(cx - 9, cy - 49);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = outfit.glowCore;
  ctx.beginPath(); ctx.arc(cx, cy - 49, 3.2, 0, Math.PI * 2); ctx.fill();
}

/**
 * Builds a SMOOTH CONTINUOUS LOFTED `THREE.SkinnedMesh` tube along a vertical/limb axis!
 * Vertices smoothly blend across multiple bones via Linear Blend Skinning (ZERO disconnected seams!).
 */
function buildLoftedSkinnedTube(
  rings: { y: number; rx: number; rz: number; ox?: number; oz?: number; b0: number; w0: number; b1: number; w1: number }[],
  radialSegs: number,
  mat: THREE.Material,
  skeleton: THREE.Skeleton,
): THREE.SkinnedMesh {
  const rCount = rings.length;
  const cols = radialSegs + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rCount; r++) {
    const ring = rings[r];
    const v = r / (rCount - 1);
    for (let c = 0; c < cols; c++) {
      const u = c / radialSegs;
      const ang = u * Math.PI * 2;
      const px = Math.cos(ang) * ring.rx + (ring.ox ?? 0);
      const pz = Math.sin(ang) * ring.rz + (ring.oz ?? 0);
      positions.push(px, ring.y, pz);
      uvs.push(u, v);
      skinIndices.push(ring.b0, ring.b1, 0, 0);
      skinWeights.push(ring.w0, ring.w1, 0, 0);
    }
  }
  for (let r = 0; r < rCount - 1; r++) {
    for (let c = 0; c < radialSegs; c++) {
      const a = r * cols + c;
      const b = a + 1;
      const d = a + cols;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.bind(skeleton);
  mesh.frustumCulled = false;
  return mesh;
}

export function buildSkinnedHero48(outfit: OutfitPalette): SkinnedHero48 {
  const ramp = makeToonRamp();

  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 512; faceCanvas.height = 512;
  const faceCtx = faceCanvas.getContext('2d')!;
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;

  const robeCanvas = document.createElement('canvas');
  robeCanvas.width = 512; robeCanvas.height = 512;
  const robeCtx = robeCanvas.getContext('2d')!;
  paintRobeAtlas(robeCtx, outfit);
  const robeTex = new THREE.CanvasTexture(robeCanvas);
  robeTex.colorSpace = THREE.SRGBColorSpace;

  const mkToon = (hex: string, tex?: THREE.Texture, doubleSide = false) =>
    new THREE.MeshToonMaterial({
      color: tex ? new THREE.Color('#ffffff') : new THREE.Color(hex),
      map: tex ?? null,
      gradientMap: ramp,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    });

  const mats = {
    skin: mkToon(outfit.skin),
    faceHD: mkToon('#ffffff', faceTex),
    hair: mkToon(outfit.hair),
    robe: mkToon('#ffffff', robeTex),
    inner: mkToon(outfit.inner),
    trim: mkToon(outfit.trim),
    sash: mkToon(outfit.sash),
    pants: mkToon(outfit.pants),
    wrap: mkToon(outfit.wrap),
    boot: mkToon(outfit.boot),
    cape: mkToon(outfit.cape, undefined, true),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(outfit.glow), transparent: true, opacity: 0.94, side: THREE.DoubleSide }),
    outline: new THREE.MeshBasicMaterial({ color: 0x0b0914, side: THREE.BackSide }),
  };

  // === 1. BUILD TRUE 48-BONE ANATOMICAL SKELETON (BIND POSE STANDING TALL 1:6.2) ===
  const allBones: THREE.Bone[] = [];
  const mkBone = (name: string, parent: THREE.Object3D, x: number, y: number, z: number): THREE.Bone => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    parent.add(b);
    allBones.push(b);
    return b;
  };
  const idxOf = (b: THREE.Bone) => allBones.indexOf(b);

  const root = new THREE.Group();
  const flipPivot = new THREE.Group();
  root.add(flipPivot);

  // Core 3-Segment Flexible Spine + Neck + Head (6 bones)
  const pelvis = mkBone('pelvis', flipPivot, 0, 0.94, 0);
  const spine1 = mkBone('spine1', pelvis, 0, 0.14, 0);
  const spine2 = mkBone('spine2', spine1, 0, 0.16, 0);
  const chest = mkBone('chest', spine2, 0, 0.17, 0);
  const neck = mkBone('neck', chest, 0, 0.10, 0);
  const head = mkBone('head', neck, 0, 0.11, 0);

  // Left & Right Flexible Arms with Clavicles + WristTwist + Articulated Fingers (12 bones)
  const clavL = mkBone('clavL', chest, 0, 0.03, 0.09);
  const uarmL = mkBone('uarmL', clavL, 0, -0.02, 0.11);
  const farmL = mkBone('farmL', uarmL, 0, -0.29, 0);
  const wristL = mkBone('wristL', farmL, 0, -0.27, 0);
  const handL = mkBone('handL', wristL, 0, -0.03, 0);
  const fingersL = mkBone('fingersL', handL, 0.03, -0.04, 0);

  const clavR = mkBone('clavR', chest, 0, 0.03, -0.09);
  const uarmR = mkBone('uarmR', clavR, 0, -0.02, -0.11);
  const farmR = mkBone('farmR', uarmR, 0, -0.29, 0);
  const wristR = mkBone('wristR', farmR, 0, -0.27, 0);
  const handR = mkBone('handR', wristR, 0, -0.03, 0);
  const fingersR = mkBone('fingersR', handR, 0.03, -0.04, 0);

  // Left & Right Flexible Legs with Ankle + Toe Foot-Roll (10 bones)
  const hipL = mkBone('hipL', pelvis, 0, -0.03, 0.095);
  const thighL = mkBone('thighL', hipL, 0, 0, 0);
  const shinL = mkBone('shinL', thighL, 0, -0.44, 0);
  const ankleL = mkBone('ankleL', shinL, 0, -0.42, 0);
  const toeL = mkBone('toeL', ankleL, 0.11, -0.04, 0);

  const hipR = mkBone('hipR', pelvis, 0, -0.03, -0.095);
  const thighR = mkBone('thighR', hipR, 0, 0, 0);
  const shinR = mkBone('shinR', thighR, 0, -0.44, 0);
  const ankleR = mkBone('ankleR', shinR, 0, -0.42, 0);
  const toeR = mkBone('toeR', ankleR, 0.11, -0.04, 0);

  // Secondary Flowing Robe Skirt Panels (4 bones) + Gourd (1 bone) + Multi-Chain Hair & Ribbons (15 bones!) = 48 Bones Total!
  const skirtF = mkBone('skirtF', pelvis, 0.11, -0.05, 0);
  const skirtB = mkBone('skirtB', pelvis, -0.11, -0.05, 0);
  const skirtL = mkBone('skirtL', pelvis, 0, -0.05, 0.13);
  const skirtR = mkBone('skirtR', pelvis, 0, -0.05, -0.13);
  const gourd = mkBone('gourd', pelvis, -0.07, -0.02, 0.16);

  const hairTails: THREE.Bone[] = [];
  for (let s = -1; s <= 1; s++) {
    const h0 = mkBone(`hair_${s}_0`, head, -0.11, 0.08, s * 0.05);
    const h1 = mkBone(`hair_${s}_1`, h0, -0.04, -0.15, 0);
    const h2 = mkBone(`hair_${s}_2`, h1, -0.03, -0.15, 0);
    hairTails.push(h0, h1, h2);
  }
  const headTails: THREE.Bone[] = [];
  for (let s = -1; s <= 1; s += 2) {
    const r0 = mkBone(`rib_${s}_0`, head, -0.12, 0.15, s * 0.04);
    const r1 = mkBone(`rib_${s}_1`, r0, -0.06, -0.13, 0);
    const r2 = mkBone(`rib_${s}_2`, r1, -0.06, -0.13, 0);
    headTails.push(r0, r1, r2);
  }

  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(allBones);

  const outlineMeshes: THREE.Mesh[] = [];
  const addOutlined = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number] = [0, 0, 0], oScale = 1.055): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    parent.add(m);
    if (oScale > 1) {
      const om = new THREE.Mesh(geo, mats.outline);
      om.scale.setScalar(oScale);
      m.add(om);
      outlineMeshes.push(om);
    }
    return m;
  };

  // === 2. CONTINUOUS SEAMLESS LINEAR-BLEND `SkinnedMesh` BODY PARTS (ZERO HINGE GAPS!) ===
  const highDetailGroup = new THREE.Group();
  root.add(highDetailGroup);

  const iPel = idxOf(pelvis), iSp1 = idxOf(spine1), iSp2 = idxOf(spine2), iCh = idxOf(chest), iNk = idxOf(neck);
  const torsoSkin = buildLoftedSkinnedTube([
    { y: 0.86, rx: 0.135, rz: 0.165, b0: iPel, w0: 1.0, b1: iSp1, w1: 0.0 },
    { y: 0.94, rx: 0.130, rz: 0.158, b0: iPel, w0: 0.8, b1: iSp1, w1: 0.2 },
    { y: 1.02, rx: 0.118, rz: 0.145, b0: iSp1, w0: 0.75, b1: iPel, w1: 0.25 },
    { y: 1.11, rx: 0.126, rz: 0.160, b0: iSp1, w0: 0.45, b1: iSp2, w1: 0.55 },
    { y: 1.22, rx: 0.142, rz: 0.188, b0: iSp2, w0: 0.55, b1: iCh, w1: 0.45 },
    { y: 1.33, rx: 0.148, rz: 0.205, b0: iCh, w0: 0.85, b1: iSp2, w1: 0.15 },
    { y: 1.42, rx: 0.125, rz: 0.185, b0: iCh, w0: 0.90, b1: iNk, w1: 0.10 },
    { y: 1.48, rx: 0.068, rz: 0.078, b0: iNk, w0: 0.75, b1: iCh, w1: 0.25 },
    { y: 1.56, rx: 0.054, rz: 0.058, b0: iNk, w0: 1.0, b1: iCh, w1: 0.0 },
  ], 18, mats.robe, skeleton);

  const buildSkinnedArm = (clav: THREE.Bone, ua: THREE.Bone, fa: THREE.Bone, wr: THREE.Bone, zSign: 1 | -1) => {
    const iC = idxOf(clav), iU = idxOf(ua), iF = idxOf(fa), iW = idxOf(wr);
    const z0 = zSign * 0.20;
    return buildLoftedSkinnedTube([
      { y: 1.44, rx: 0.074, rz: 0.074, oz: z0 * 0.64, b0: iC, w0: 0.72, b1: iU, w1: 0.28 },
      { y: 1.39, rx: 0.068, rz: 0.068, oz: z0 * 0.94, b0: iU, w0: 0.88, b1: iC, w1: 0.12 },
      { y: 1.26, rx: 0.060, rz: 0.062, oz: z0, b0: iU, w0: 0.95, b1: iF, w1: 0.05 },
      { y: 1.17, rx: 0.064, rz: 0.066, oz: z0, b0: iU, w0: 0.65, b1: iF, w1: 0.35 }, // Smooth elbow fold!
      { y: 1.12, rx: 0.066, rz: 0.068, oz: z0, b0: iF, w0: 0.65, b1: iU, w1: 0.35 },
      { y: 1.02, rx: 0.062, rz: 0.065, oz: z0, b0: iF, w0: 0.92, b1: iW, w1: 0.08 }, // Tapered martial sleeve/bracer
      { y: 0.90, rx: 0.044, rz: 0.046, oz: z0, b0: iW, w0: 0.70, b1: iF, w1: 0.30 },
      { y: 0.84, rx: 0.038, rz: 0.036, oz: z0, b0: iW, w0: 1.0, b1: iF, w1: 0.0 },
    ], 14, mats.robe, skeleton);
  };

  const buildSkinnedLeg = (hip: THREE.Bone, th: THREE.Bone, sh: THREE.Bone, an: THREE.Bone, zSign: 1 | -1) => {
    const iH = idxOf(hip), iT = idxOf(th), iS = idxOf(sh), iA = idxOf(an);
    const z0 = zSign * 0.095;
    return buildLoftedSkinnedTube([
      { y: 0.93, rx: 0.084, rz: 0.080, oz: z0, b0: iPel, w0: 0.55, b1: iH, w1: 0.45 },
      { y: 0.84, rx: 0.082, rz: 0.078, oz: z0, b0: iT, w0: 0.92, b1: iH, w1: 0.08 },
      { y: 0.66, rx: 0.072, rz: 0.068, oz: z0, b0: iT, w0: 0.96, b1: iS, w1: 0.04 },
      { y: 0.50, rx: 0.062, rz: 0.060, oz: z0, b0: iT, w0: 0.62, b1: iS, w1: 0.38 }, // Smooth bending knee!
      { y: 0.44, rx: 0.060, rz: 0.058, oz: z0, b0: iS, w0: 0.68, b1: iT, w1: 0.32 },
      { y: 0.30, rx: 0.056, rz: 0.054, oz: z0, b0: iS, w0: 0.95, b1: iA, w1: 0.05 }, // Calf muscle taper
      { y: 0.12, rx: 0.042, rz: 0.042, oz: z0, b0: iS, w0: 0.60, b1: iA, w1: 0.40 },
      { y: 0.05, rx: 0.044, rz: 0.044, oz: z0, b0: iA, w0: 1.0, b1: iS, w1: 0.0 },
    ], 14, mats.pants, skeleton);
  };

  const armLSkin = buildSkinnedArm(clavL, uarmL, farmL, wristL, 1);
  const armRSkin = buildSkinnedArm(clavR, uarmR, farmR, wristR, -1);
  const legLSkin = buildSkinnedLeg(hipL, thighL, shinL, ankleL, 1);
  const legRSkin = buildSkinnedLeg(hipR, thighR, shinR, ankleR, -1);
  const skinnedMeshes = [torsoSkin, armLSkin, armRSkin, legLSkin, legRSkin];
  skinnedMeshes.forEach((sm) => {
    highDetailGroup.add(sm);
    // Skinned Inverse-Hull Ink Outline follows EVERY bone deformation seamlessly via normal-inflated geometry!
    const oGeo = sm.geometry.clone();
    const pos = oGeo.attributes.position as THREE.BufferAttribute;
    const norm = oGeo.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i, pos.getX(i) + norm.getX(i) * 0.0085, pos.getY(i) + norm.getY(i) * 0.0085, pos.getZ(i) + norm.getZ(i) * 0.0085);
    }
    const omInflated = new THREE.SkinnedMesh(oGeo, mats.outline);
    omInflated.bind(skeleton);
    omInflated.frustumCulled = false;
    highDetailGroup.add(omInflated);
    outlineMeshes.push(omInflated);
  });

  // === 3. ARTICULATED HANDS, FEET (TOE-FLEX), SNUG SKIRT PANELS, PAULDRONS & GOURD ===
  const addHandMesh = (hBone: THREE.Bone, fBone: THREE.Bone) => {
    addOutlined(hBone, new THREE.BoxGeometry(0.055, 0.068, 0.044), mats.skin, [0, -0.025, 0]);
    addOutlined(fBone, new THREE.BoxGeometry(0.042, 0.062, 0.040), mats.skin, [0, -0.028, 0]);
  };
  addHandMesh(handL, fingersL);
  addHandMesh(handR, fingersR);

  const addFootMesh = (aBone: THREE.Bone, tBone: THREE.Bone) => {
    addOutlined(aBone, new THREE.BoxGeometry(0.115, 0.058, 0.084), mats.boot, [0.015, -0.025, 0]);
    addOutlined(tBone, new THREE.BoxGeometry(0.095, 0.046, 0.080), mats.boot, [0.032, 0.0, 0]);
    // Calf shin-guard wrap highlight
    addOutlined(aBone, new THREE.CylinderGeometry(0.048, 0.044, 0.08, 10), mats.trim, [0, 0.05, 0]);
  };
  addFootMesh(ankleL, toeL);
  addFootMesh(ankleR, toeR);

  // 4 Articulated Flowing Xianxia Skirt Panels (snug wrap under waist sash!)
  const flapGeo = new THREE.BoxGeometry(0.022, 0.34, 0.25);
  addOutlined(skirtF, flapGeo, mats.robe, [-0.004, -0.15, 0], 1.03);
  addOutlined(skirtB, flapGeo, mats.robe, [0.004, -0.15, 0], 1.03);
  const sideFlap = new THREE.BoxGeometry(0.22, 0.31, 0.020);
  addOutlined(skirtL, sideFlap, mats.inner, [0, -0.14, -0.004], 1.03);
  addOutlined(skirtR, sideFlap, mats.inner, [0, -0.14, 0.004], 1.03);
  // Ornate jade waist buckle
  addOutlined(pelvis, new THREE.TorusGeometry(0.152, 0.026, 8, 18), mats.sash, [0, 0.0, 0]).rotation.x = Math.PI / 2;
  addOutlined(pelvis, new THREE.OctahedronGeometry(0.038), mats.glow, [0.148, -0.01, 0], 1.0);

  // Layered Sculpted Warlord Pauldrons (toggled by outfit)
  const pauldrons = new THREE.Group();
  chest.add(pauldrons);
  for (const s of [-1, 1] as const) {
    const p1 = addOutlined(pauldrons, new THREE.SphereGeometry(0.105, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.trim, [0, 0.04, s * 0.21]);
    p1.rotation.x = s * 0.35;
    const p2 = addOutlined(pauldrons, new THREE.SphereGeometry(0.085, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.50), mats.inner, [0, -0.02, s * 0.23]);
    p2.rotation.x = s * 0.55;
  }

  // Carved Wooden Gourd Pendulum
  const gourdGroup = new THREE.Group();
  gourd.add(gourdGroup);
  const gMat = mkToon('#a45c2c');
  addOutlined(gourdGroup, new THREE.SphereGeometry(0.048, 10, 8), gMat, [0, -0.06, 0]);
  addOutlined(gourdGroup, new THREE.SphereGeometry(0.068, 12, 10), gMat, [0, -0.15, 0]);
  addOutlined(gourdGroup, new THREE.CylinderGeometry(0.018, 0.024, 0.04, 8), mats.trim, [0, -0.01, 0]);

  // === 4. SCULPTED ANIME HEAD WITH 3D NOSE BRIDGE + 14 CURVED TUBE HAIR STRANDS! ===
  const headGeo = new THREE.SphereGeometry(0.132, 24, 20);
  const hp = headGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < hp.count; i++) {
    const vx = hp.getX(i), vy = hp.getY(i), vz = hp.getZ(i);
    const chinTap = vy < 0 ? 1 - Math.min(0.36, (-vy / 0.132) * 0.34) : 1.0;
    const jawFwd = vy < -0.03 && vx > 0 ? 1.10 : 1.0;
    // Sculpted subtle 3D anime nose ridge right at +X front center!
    const noseBump = vx > 0.10 && Math.abs(vz) < 0.026 && vy < 0.015 && vy > -0.045 ? 0.016 : 0;
    hp.setXYZ(i, vx * 0.96 * jawFwd + noseBump, vy * 1.14, vz * 0.87 * chinTap);
  }
  headGeo.computeVertexNormals();
  addOutlined(head, headGeo, mats.faceHD, [0, 0.06, 0], 1.045);

  // Lush 3D Hair Crown + Curved Spline Bangs + Temple Sideburns + Articulated 3-Segment Hair Tails!
  const hCap = addOutlined(head, new THREE.SphereGeometry(0.143, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), mats.hair, [-0.016, 0.085, 0], 1.045);
  hCap.rotation.z = 0.25;
  addOutlined(head, new THREE.SphereGeometry(0.140, 14, 12, Math.PI * 0.52, Math.PI * 0.96, Math.PI * 0.22, Math.PI * 0.72), mats.hair, [-0.018, 0.06, 0], 1.045).rotation.y = Math.PI;

  // Curved TubeGeometry Front Bangs & Framing Sideburns (organic flowing curves!)
  for (let i = -3; i <= 3; i++) {
    const zOff = i * 0.030;
    const isSide = Math.abs(i) >= 2;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, 0.19, zOff * 0.6),
      new THREE.Vector3(0.125 - Math.abs(i) * 0.014, 0.145, zOff),
      new THREE.Vector3(isSide ? 0.055 : 0.118, isSide ? -0.06 : 0.095, zOff * 1.25),
    ]);
    addOutlined(head, new THREE.TubeGeometry(curve, 8, isSide ? 0.022 : 0.018, 6, false), mats.hair, [0, 0, 0], 1.08);
  }
  // Topknot Bun + Jade Hairpin
  addOutlined(head, new THREE.SphereGeometry(0.062, 12, 10), mats.hair, [-0.042, 0.235, 0]);
  addOutlined(head, new THREE.CylinderGeometry(0.007, 0.007, 0.24, 6), mats.trim, [-0.042, 0.235, 0], 1.0).rotation.x = Math.PI / 2;

  // Articulated 3-segment hair tails + 2 flowing silk headband ribbons!
  hairTails.forEach((hb, idx) => {
    const r = idx % 3 === 2 ? 0.018 : (idx % 3 === 1 ? 0.028 : 0.036);
    addOutlined(hb, new THREE.CylinderGeometry(r, r * 0.65, 0.16, 7), mats.hair, [0, -0.08, 0], 1.06);
  });
  headTails.forEach((rb) => {
    addOutlined(rb, new THREE.BoxGeometry(0.012, 0.14, 0.032), mats.trim, [0, -0.07, 0], 1.05);
  });

  // 4 Swappable 3D Headgear Sets
  const hatBand = new THREE.Group();
  addOutlined(hatBand, new THREE.TorusGeometry(0.136, 0.014, 6, 20), mkToon('#e2e8f0'), [0, 0.15, 0]).rotation.x = Math.PI / 2;
  const hatCrown = new THREE.Group();
  addOutlined(hatCrown, new THREE.CylinderGeometry(0.048, 0.068, 0.09, 8), mats.trim, [-0.042, 0.26, 0]);
  addOutlined(hatCrown, new THREE.OctahedronGeometry(0.032), mats.glow, [0.015, 0.27, 0], 1.0);
  const hatHelm = new THREE.Group();
  addOutlined(hatHelm, new THREE.ConeGeometry(0.082, 0.15, 6), mats.trim, [-0.035, 0.29, 0]);
  const hatBamboo = new THREE.Group();
  addOutlined(hatBamboo, new THREE.ConeGeometry(0.37, 0.15, 22), mkToon('#66472c'), [0, 0.235, 0], 1.03);
  addOutlined(hatBamboo, new THREE.TorusGeometry(0.365, 0.015, 6, 22), mats.trim, [0, 0.16, 0]).rotation.x = Math.PI / 2;
  head.add(hatBand, hatCrown, hatHelm, hatBamboo);

  // === 5. BASELINE 4.0 RIGID CYLINDER COMPARISON GROUP (ONLY SHOWN WHEN STAGE === '4.0') ===
  const rigidCompareGroup = new THREE.Group();
  rigidCompareGroup.visible = false;
  root.add(rigidCompareGroup);
  const addRigid = (b: THREE.Bone, geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.userData.isRigid40 = true;
    b.add(m);
  };
  addRigid(pelvis, new THREE.CylinderGeometry(0.13, 0.15, 0.16, 10), mats.sash, 0);
  addRigid(spine1, new THREE.CylinderGeometry(0.15, 0.13, 0.36, 10), mats.robe, 0.18);
  addRigid(uarmL, new THREE.CylinderGeometry(0.056, 0.05, 0.28, 8), mats.robe, -0.14);
  addRigid(farmL, new THREE.CylinderGeometry(0.048, 0.04, 0.26, 8), mats.wrap, -0.13);
  addRigid(uarmR, new THREE.CylinderGeometry(0.056, 0.05, 0.28, 8), mats.robe, -0.14);
  addRigid(farmR, new THREE.CylinderGeometry(0.048, 0.04, 0.26, 8), mats.wrap, -0.13);
  addRigid(thighL, new THREE.CylinderGeometry(0.072, 0.058, 0.42, 8), mats.pants, -0.21);
  addRigid(shinL, new THREE.CylinderGeometry(0.056, 0.044, 0.40, 8), mats.wrap, -0.20);
  addRigid(thighR, new THREE.CylinderGeometry(0.072, 0.058, 0.42, 8), mats.pants, -0.21);
  addRigid(shinR, new THREE.CylinderGeometry(0.056, 0.044, 0.40, 8), mats.wrap, -0.20);

  // === 6. HIGH-RES 7×9 VERLET 3D CLOTH CAPE ===
  const capeCols = 7, capeRows = 9;
  const capeNodes: ClothNode[] = [];
  for (let r = 0; r < capeRows; r++) {
    for (let c = 0; c < capeCols; c++) {
      const p = new THREE.Vector3(-0.15 - r * 0.04, 1.40 - r * 0.135, (c / (capeCols - 1) - 0.5) * 0.38);
      capeNodes.push({ pos: p.clone(), old: p.clone() });
    }
  }
  const capeGeo = new THREE.BufferGeometry();
  const cPos = new Float32Array(capeCols * capeRows * 3);
  const cIdx: number[] = [];
  for (let r = 0; r < capeRows - 1; r++) {
    for (let c = 0; c < capeCols - 1; c++) {
      const a = r * capeCols + c, b = a + 1, d = a + capeCols, e = d + 1;
      cIdx.push(a, d, b, b, d, e);
    }
  }
  capeGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
  capeGeo.setIndex(cIdx);
  const capeMesh = new THREE.Mesh(capeGeo, mats.cape);
  capeMesh.frustumCulled = false;
  root.add(capeMesh);

  // === 7. DETAILED 3D WEAPONS + REAL-WORLD-SPACE BLADE SMEAR RIBBON ===
  const sword = new THREE.Group();
  const bGeo = new THREE.ConeGeometry(0.036, 1.12, 4);
  bGeo.scale(1.15, 1, 0.28);
  addOutlined(sword, bGeo, mkToon('#e2e8f0'), [0, 0.62, 0], 1.04);
  addOutlined(sword, new THREE.BoxGeometry(0.012, 0.96, 0.016), mats.glow, [0, 0.54, 0], 1.0);
  addOutlined(sword, new THREE.BoxGeometry(0.20, 0.042, 0.052), mats.trim, [0, 0.06, 0]);
  addOutlined(sword, new THREE.CylinderGeometry(0.018, 0.022, 0.22, 8), mats.inner, [0, -0.07, 0]);
  const swordBase = new THREE.Object3D(); swordBase.position.set(0, 0.10, 0); sword.add(swordBase);
  const swordTip = new THREE.Object3D(); swordTip.position.set(0, 1.18, 0); sword.add(swordTip);
  handL.add(sword);

  const bow = new THREE.Group();
  const bowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, 0.62, 0),
    new THREE.Vector3(0.11, 0.36, 0),
    new THREE.Vector3(0.02, 0.0, 0),
    new THREE.Vector3(0.11, -0.36, 0),
    new THREE.Vector3(-0.18, -0.62, 0),
  ]);
  addOutlined(bow, new THREE.TubeGeometry(bowCurve, 24, 0.018, 8, false), mkToon('#8c5a32'), [0, 0, 0], 1.10);
  const bowTopTip = new THREE.Object3D(); bowTopTip.position.set(-0.18, 0.62, 0); bow.add(bowTopTip);
  const bowBotTip = new THREE.Object3D(); bowBotTip.position.set(-0.18, -0.62, 0); bow.add(bowBotTip);
  handR.add(bow);

  const bowStringGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
  const bowStringLine = new THREE.Line(bowStringGeo, new THREE.LineBasicMaterial({ color: 0xfef9c3 }));
  root.add(bowStringLine);

  const mkArrow = () => {
    const ag = new THREE.Group();
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.88, 6), mats.glow);
    sh.rotation.z = -Math.PI / 2; sh.position.x = 0.44; ag.add(sh);
    const tp = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.14, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    tp.rotation.z = -Math.PI / 2; tp.position.x = 0.90; ag.add(tp);
    return ag;
  };
  const nockedArrow = mkArrow();
  root.add(nockedArrow);
  const flyingArrows = [mkArrow(), mkArrow(), mkArrow()];
  flyingArrows.forEach((a) => { a.visible = false; root.add(a); });

  const spear = new THREE.Group();
  addOutlined(spear, new THREE.CylinderGeometry(0.019, 0.019, 2.02, 8), mkToon('#334155'), [0, 0, 0], 1.08);
  addOutlined(spear, new THREE.ConeGeometry(0.060, 0.38, 4), mats.glow, [0, 1.16, 0], 1.05);
  addOutlined(spear, new THREE.ConeGeometry(0.052, 0.18, 8), mkToon('#dc2626'), [0, 0.88, 0]).rotation.x = Math.PI;
  const spearBase = new THREE.Object3D(); spearBase.position.set(0, 0.68, 0); spear.add(spearBase);
  const spearTip = new THREE.Object3D(); spearTip.position.set(0, 1.36, 0); spear.add(spearTip);
  root.add(spear);

  const bladeTrail = new BladeRibbonTrail(16, outfit.glow);
  root.add(bladeTrail.mesh);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.67, 36),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(outfit.glow), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.012;
  root.add(auraRing);

  const skeletonHelper = new THREE.SkeletonHelper(pelvis);
  skeletonHelper.visible = false;
  root.add(skeletonHelper);

  return {
    root, flipPivot,
    bones: {
      pelvis, spine1, spine2, chest, neck, head,
      clavL, uarmL, farmL, wristL, handL, fingersL,
      clavR, uarmR, farmR, wristR, handR, fingersR,
      hipL, thighL, shinL, ankleL, toeL,
      hipR, thighR, shinR, ankleR, toeR,
      skirtF, skirtB, skirtL, skirtR, gourd, hairTails, headTails,
    },
    skeleton, skeletonHelper,
    highDetailGroup, rigidCompareGroup, skinnedMeshes, pauldrons, gourdGroup,
    hats: { band: hatBand, crown: hatCrown, helm: hatHelm, bamboo: hatBamboo },
    sword, swordBase, swordTip, bow, bowTopTip, bowBotTip, bowStringGeo, bowStringLine, nockedArrow, flyingArrows,
    spear, spearBase, spearTip, bladeTrail, auraRing,
    capeGeo, capeMesh, capeNodes, capeCols, capeRows,
    mats, faceCanvas, faceCtx, faceTex, robeCanvas, robeCtx, robeTex, outlineMeshes,
  };
}
