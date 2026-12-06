import * as THREE from 'three';
import { MasterPose } from './choreography';
import { OutfitPalette } from './types';

export interface ClothNode3D {
  pos: THREE.Vector3;
  old: THREE.Vector3;
}

export interface Hero3DRig {
  root: THREE.Group;
  flipPivot: THREE.Group;
  pelvis: THREE.Group;
  spine: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  headMesh: THREE.Mesh;
  gourd: THREE.Group;
  pauldrons: THREE.Group;
  skirtFront: THREE.Mesh;
  skirtBack: THREE.Mesh;
  hats: Record<OutfitPalette['hatStyle'], THREE.Group>;
  hairTails: THREE.Group[];

  // 26-Joint Limb Hierarchy
  hipL: THREE.Group; thighL: THREE.Group; kneeL: THREE.Group; shinL: THREE.Group; footL: THREE.Group;
  hipR: THREE.Group; thighR: THREE.Group; kneeR: THREE.Group; shinR: THREE.Group; footR: THREE.Group;
  shL: THREE.Group; uarmL: THREE.Group; elbowL: THREE.Group; farmL: THREE.Group; handL: THREE.Group;
  shR: THREE.Group; uarmR: THREE.Group; elbowR: THREE.Group; farmR: THREE.Group; handR: THREE.Group;

  // Weapons & Live 3D Bowstring / Arrows / VFX
  sword: THREE.Group;
  bow: THREE.Group;
  bowTopTip: THREE.Object3D;
  bowBotTip: THREE.Object3D;
  bowStringGeo: THREE.BufferGeometry;
  bowStringLine: THREE.Line;
  nockedArrow: THREE.Group;
  flyingArrows: THREE.Group[];
  spear: THREE.Group;
  slashRibbon: THREE.Mesh;
  auraRing: THREE.Mesh;
  orbitSwords: THREE.Group;

  // Real-time 3D Verlet Cloth Cape
  capeGeo: THREE.BufferGeometry;
  capeMesh: THREE.Mesh;
  capeNodes: ClothNode3D[];
  capeCols: number;
  capeRows: number;

  // Dynamic materials & procedural textures (100% code!)
  mats: {
    skin: THREE.MeshToonMaterial;
    faceHD: THREE.MeshToonMaterial;
    hair: THREE.MeshToonMaterial;
    robe: THREE.MeshToonMaterial;
    robeEmissive: THREE.MeshToonMaterial;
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
  outlineMeshes: THREE.Mesh[];
  skeletonHelperGroup: THREE.Group;
  jointDots: THREE.Mesh[];
}

function makeToonGradient(): THREE.DataTexture {
  const data = new Uint8Array([
    72, 72, 88, 255,
    138, 138, 152, 255,
    212, 212, 222, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

function makeEmbroideryTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, 128, 128);
  // Procedural Xianxia golden-jade cloud scroll embroidery!
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  for (let y = 16; y < 128; y += 32) {
    for (let x = 16; x < 128; x += 32) {
      ctx.beginPath(); ctx.arc(x, y, 9, 0.2, Math.PI * 1.45); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 12, y + 8, 6, Math.PI, Math.PI * 2.2); ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

export function paintProceduralFace(
  ctx: CanvasRenderingContext2D,
  outfit: OutfitPalette,
  pose: MasterPose,
  hdMode: boolean,
): void {
  const w = 256, h = 256;
  ctx.fillStyle = outfit.skin;
  ctx.fillRect(0, 0, w, h);

  // Subtle cheekbone blush & chin shadow
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(0,0,0,0.08)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(90,40,20,0.22)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);

  // In SphereGeometry equirectangular UV, u=0.5 (x=128) is dead-center +X front; front face spans x=98..158, y=104..174!
  const cx = 128, cy = 134;

  if (!hdMode) {
    // Minimalist Dead Cells / Stylized glowing eyes
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - 20, cy - 8, 40, 11);
    ctx.fillStyle = outfit.eyeHi;
    ctx.fillRect(cx - 15, cy - 5, 10, 6);
    ctx.fillRect(cx + 5, cy - 5, 10, 6);
    return;
  }

  // === CẤP 5 HYBRID HD ANIME-XIANXIA ANIMATED FACE SHADER TEXTURE ===
  const eyeOpen = Math.max(0.08, 1 - pose.blink);
  const drawEye = (ex: number, side: -1 | 1) => {
    const eh = 9.5 * eyeOpen;
    // Sclera
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(ex, cy, 9.5, eh, 0, 0, Math.PI * 2); ctx.fill();
    if (pose.blink < 0.72) {
      // Glowing Spirit Root Iris
      const ig = ctx.createRadialGradient(ex, cy - 1, 1, ex, cy, 7);
      ig.addColorStop(0, '#0f172a');
      ig.addColorStop(0.45, outfit.eye);
      ig.addColorStop(1, outfit.eyeHi);
      ctx.fillStyle = ig;
      ctx.beginPath(); ctx.arc(ex, cy, Math.min(6.4, eh + 0.5), 0, Math.PI * 2); ctx.fill();
      // Dual Anime Specular Sparkles
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ex + 2.2, cy - 2.4, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ex - 2.0, cy + 1.8, 1.1, 0, Math.PI * 2); ctx.fill();
    }
    // Crisp Upper Eyelash Sweep
    ctx.strokeStyle = '#0c0a14'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ex - 11 * side, cy - 2.5 * eyeOpen);
    ctx.quadraticCurveTo(ex, cy - 11.5 * eyeOpen, ex + 10 * side, cy - 0.5);
    ctx.stroke();
    // Dynamic Furrowed Sword Eyebrow!
    ctx.strokeStyle = outfit.hair; ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(ex - 11 * side, cy - 16 - pose.browFurrow * 4);
    ctx.lineTo(ex + 9 * side, cy - 14 + pose.browFurrow * 6);
    ctx.stroke();
  };
  drawEye(cx - 15, -1);
  drawEye(cx + 15, 1);

  // Subtle nose bridge shadow
  ctx.strokeStyle = outfit.skinSh; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(cx, cy + 4); ctx.lineTo(cx - 1.5, cy + 14); ctx.lineTo(cx + 2, cy + 15.5); ctx.stroke();

  // Mouth (calm confident line -> fierce battle cry!)
  if (pose.mouthOpen > 0.25) {
    ctx.fillStyle = '#7f1d1d'; ctx.strokeStyle = '#3b1515'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(cx, cy + 27, 7, 5.5 * pose.mouthOpen, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    ctx.strokeStyle = '#6b3a2a'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(cx - 7, cy + 26); ctx.quadraticCurveTo(cx, cy + 28, cx + 7, cy + 25.5); ctx.stroke();
  }

  // Glowing Forehead Cultivation Mark
  ctx.fillStyle = outfit.glow;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 33); ctx.lineTo(cx + 5, cy - 25); ctx.lineTo(cx, cy - 17); ctx.lineTo(cx - 5, cy - 25);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = outfit.glowCore;
  ctx.beginPath(); ctx.arc(cx, cy - 25, 2, 0, Math.PI * 2); ctx.fill();
}

export function buildHero3DRig(outfit: OutfitPalette): Hero3DRig {
  const grad = makeToonGradient();
  const embroTex = makeEmbroideryTexture();

  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 256; faceCanvas.height = 256;
  const faceCtx = faceCanvas.getContext('2d')!;
  const faceTex = new THREE.CanvasTexture(faceCanvas);
  faceTex.colorSpace = THREE.SRGBColorSpace;

  const mkToon = (hex: string, emissive = '#000000', eInt = 0, eMap?: THREE.Texture) =>
    new THREE.MeshToonMaterial({
      color: new THREE.Color(hex),
      gradientMap: grad,
      emissive: new THREE.Color(emissive),
      emissiveIntensity: eInt,
      emissiveMap: eMap ?? null,
    });

  const mats = {
    skin: mkToon(outfit.skin),
    faceHD: new THREE.MeshToonMaterial({ map: faceTex, gradientMap: grad }),
    hair: mkToon(outfit.hair),
    robe: mkToon(outfit.robe),
    robeEmissive: mkToon(outfit.robe, outfit.trim, 0.35, embroTex),
    inner: mkToon(outfit.inner),
    trim: mkToon(outfit.trim, outfit.trim, 0.2),
    sash: mkToon(outfit.sash),
    pants: mkToon(outfit.pants),
    wrap: mkToon(outfit.wrap),
    boot: mkToon(outfit.boot),
    cape: new THREE.MeshToonMaterial({ color: new THREE.Color(outfit.cape), gradientMap: grad, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(outfit.glow), transparent: true, opacity: 0.92, side: THREE.DoubleSide }),
    outline: new THREE.MeshBasicMaterial({ color: 0x0c0a14, side: THREE.BackSide }),
  };

  const outlineMeshes: THREE.Mesh[] = [];
  const addMesh = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, pos: [number, number, number] = [0, 0, 0], outlineScale = 1.07): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    parent.add(m);
    if (outlineScale > 1) {
      const om = new THREE.Mesh(geo, mats.outline);
      om.scale.setScalar(outlineScale);
      m.add(om);
      outlineMeshes.push(om);
    }
    return m;
  };

  const root = new THREE.Group();
  const flipPivot = new THREE.Group();
  root.add(flipPivot);

  // === 1. PELVIS & SWAYING ROBE SKIRT PANELS + GOURD PENDULUM ===
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.94, 0);
  flipPivot.add(pelvis);

  addMesh(pelvis, new THREE.CylinderGeometry(0.145, 0.16, 0.16, 12), mats.sash, [0, 0.02, 0]);
  addMesh(pelvis, new THREE.TorusGeometry(0.155, 0.024, 8, 16), mats.trim, [0, 0.01, 0]).rotation.x = Math.PI / 2;
  // Front & Back flowing skirt panels
  const skirtGeo = new THREE.BoxGeometry(0.24, 0.34, 0.035);
  const skirtFront = addMesh(pelvis, skirtGeo, mats.robeEmissive, [0.11, -0.18, 0]);
  const skirtBack = addMesh(pelvis, skirtGeo, mats.robe, [-0.11, -0.18, 0]);

  // Carved 3D Wooden Gourd Pendulum on hip!
  const gourd = new THREE.Group();
  gourd.position.set(-0.08, -0.02, 0.18);
  pelvis.add(gourd);
  const gourdMat = mkToon('#a45c2c');
  addMesh(gourd, new THREE.SphereGeometry(0.052, 10, 8), gourdMat, [0, -0.06, 0]);
  addMesh(gourd, new THREE.SphereGeometry(0.072, 10, 8), gourdMat, [0, -0.15, 0]);
  addMesh(gourd, new THREE.CylinderGeometry(0.022, 0.028, 0.04, 8), mats.trim, [0, -0.01, 0]);

  // === 2. SCULPTED CHEST / SPINE + CROSSED LAPEL + PAULDRONS ===
  const spine = new THREE.Group();
  spine.position.set(0, 0.09, 0);
  pelvis.add(spine);

  // Lathe sculpted heroic V-tapered Xianxia torso!
  const torsoPts = [
    new THREE.Vector2(0.125, 0.0),
    new THREE.Vector2(0.135, 0.12),
    new THREE.Vector2(0.178, 0.30),
    new THREE.Vector2(0.188, 0.42),
    new THREE.Vector2(0.11, 0.48),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 14);
  torsoGeo.scale(0.84, 1, 1.18); // wider along Z (shoulder breadth!), slim along X (chest depth!)
  addMesh(spine, torsoGeo, mats.robeEmissive, [0, 0, 0]);
  // Crossed Collar Scarf / V-Trim
  const lapel1 = addMesh(spine, new THREE.BoxGeometry(0.05, 0.34, 0.06), mats.inner, [0.135, 0.30, 0.03]);
  lapel1.rotation.x = 0.45;
  const lapel2 = addMesh(spine, new THREE.BoxGeometry(0.045, 0.34, 0.03), mats.trim, [0.145, 0.30, 0.02]);
  lapel2.rotation.x = 0.45;

  // Optional Armored Pauldrons
  const pauldrons = new THREE.Group();
  spine.add(pauldrons);
  addMesh(pauldrons, new THREE.SphereGeometry(0.11, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), mats.trim, [0, 0.44, 0.22]);
  addMesh(pauldrons, new THREE.SphereGeometry(0.11, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), mats.trim, [0, 0.44, -0.22]);

  // === 3. NECK + SCULPTED ANIME HEAD + LIVE FACE TEXTURE (+X FRONT!) + LAYERED HAIR & 4 HATS ===
  const neck = new THREE.Group();
  neck.position.set(0, 0.47, 0);
  spine.add(neck);
  addMesh(neck, new THREE.CylinderGeometry(0.052, 0.062, 0.11, 10), mats.skin, [0, 0.045, 0]);

  const head = new THREE.Group();
  head.position.set(0, 0.145, 0);
  neck.add(head);

  // Subtle sculpted anime chin taper on SphereGeometry!
  const headGeo = new THREE.SphereGeometry(0.138, 20, 18);
  const hPos = headGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < hPos.count; i++) {
    const vx = hPos.getX(i), vy = hPos.getY(i), vz = hPos.getZ(i);
    const chinTap = vy < 0 ? 1 - Math.min(0.32, (-vy / 0.14) * 0.30) : 1.0;
    const jawFwd = vy < -0.04 && vx > 0 ? 1.08 : 1.0;
    hPos.setXYZ(i, vx * 0.96 * jawFwd, vy * 1.12, vz * 0.88 * chinTap);
  }
  headGeo.computeVertexNormals();
  // IMPORTANT: In Three.js SphereGeometry, u=0.5 faces straight +X at rotation.y = 0!
  const headMesh = addMesh(head, headGeo, mats.faceHD, [0, 0.055, 0], 1.055);
  headMesh.rotation.y = 0;

  // Sculpted 3D Hair Crown + Framing Sideburns + Swept Anime Bangs + Topknot + Flowing Hair Tails!
  const hairCap = addMesh(head, new THREE.SphereGeometry(0.149, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), mats.hair, [-0.018, 0.08, 0], 1.05);
  hairCap.rotation.z = 0.28;
  // Back hair shell
  const backShell = addMesh(head, new THREE.SphereGeometry(0.146, 14, 12, Math.PI * 0.55, Math.PI * 0.9, Math.PI * 0.2, Math.PI * 0.72), mats.hair, [-0.02, 0.06, 0], 1.05);
  backShell.rotation.y = Math.PI;
  // Front swept bangs (positioned slightly high on forehead so they frame eyes cleanly without covering them!)
  for (let i = -2; i <= 2; i++) {
    const bang = addMesh(head, new THREE.ConeGeometry(0.032, 0.11, 6), mats.hair, [0.105, 0.155 - Math.abs(i) * 0.012, i * 0.038], 1.04);
    bang.rotation.z = -2.65; bang.rotation.x = i * 0.28;
  }
  // Framing martial temple sideburns along left & right cheeks
  for (const s of [-1, 1] as const) {
    const sb = addMesh(head, new THREE.ConeGeometry(0.028, 0.20, 6), mats.hair, [0.02, 0.02, s * 0.115], 1.04);
    sb.rotation.x = Math.PI; sb.rotation.z = 0.12;
  }
  // Topknot Bun + Hairpin
  addMesh(head, new THREE.SphereGeometry(0.066, 10, 8), mats.hair, [-0.045, 0.235, 0]);
  addMesh(head, new THREE.CylinderGeometry(0.008, 0.008, 0.22, 6), mats.trim, [-0.045, 0.235, 0], 1.0).rotation.x = Math.PI / 2;

  // 3 Articulated Flowing Back Hair Strands
  const hairTails: THREE.Group[] = [];
  for (let i = -1; i <= 1; i++) {
    const tg = new THREE.Group();
    tg.position.set(-0.125, 0.08, i * 0.052);
    head.add(tg);
    addMesh(tg, new THREE.ConeGeometry(0.042, 0.38, 7), mats.hair, [0, -0.19, 0]).rotation.x = Math.PI;
    hairTails.push(tg);
  }

  // 4 Swappable 3D Headgear Sets!
  const hatBand = new THREE.Group();
  addMesh(hatBand, new THREE.TorusGeometry(0.142, 0.016, 6, 18), mkToon('#e2e8f0'), [0, 0.145, 0]).rotation.x = Math.PI / 2;
  const hatCrown = new THREE.Group();
  addMesh(hatCrown, new THREE.CylinderGeometry(0.05, 0.072, 0.09, 8), mats.trim, [-0.045, 0.26, 0]);
  addMesh(hatCrown, new THREE.OctahedronGeometry(0.032), mats.glow, [0.015, 0.27, 0], 1.0);
  const hatHelm = new THREE.Group();
  addMesh(hatHelm, new THREE.ConeGeometry(0.085, 0.14, 6), mats.trim, [-0.035, 0.29, 0]);
  const hatBamboo = new THREE.Group();
  addMesh(hatBamboo, new THREE.ConeGeometry(0.36, 0.15, 18), mkToon('#66472c'), [0, 0.23, 0], 1.04);
  addMesh(hatBamboo, new THREE.TorusGeometry(0.355, 0.015, 6, 20), mats.trim, [0, 0.158, 0]).rotation.x = Math.PI / 2;
  head.add(hatBand, hatCrown, hatHelm, hatBamboo);

  // === 4. ARTICULATED 3D LIMB FACTORY (SLIM 1:6 PROPORTIONS + ZERO-GAP SPHERE JOINTS!) ===
  const makeLeg = (zOff: number) => {
    const hip = new THREE.Group(); hip.position.set(0, -0.02, zOff); pelvis.add(hip);
    const thigh = new THREE.Group(); hip.add(thigh);
    addMesh(thigh, new THREE.SphereGeometry(0.070, 10, 8), mats.pants, [0, 0, 0]);
    addMesh(thigh, new THREE.CylinderGeometry(0.072, 0.056, 0.44, 10), mats.pants, [0, -0.22, 0]);
    const knee = new THREE.Group(); knee.position.set(0, -0.44, 0); thigh.add(knee);
    addMesh(knee, new THREE.SphereGeometry(0.056, 10, 8), mats.wrap, [0, 0, 0]);
    const shin = new THREE.Group(); knee.add(shin);
    addMesh(shin, new THREE.CylinderGeometry(0.055, 0.040, 0.42, 10), mats.wrap, [0, -0.21, 0]);
    const foot = new THREE.Group(); foot.position.set(0, -0.42, 0); shin.add(foot);
    addMesh(foot, new THREE.BoxGeometry(0.19, 0.068, 0.088), mats.boot, [0.048, -0.032, 0]);
    return { hip, thigh, knee, shin, foot };
  };
  const legL = makeLeg(0.095);
  const legR = makeLeg(-0.095);

  const makeArm = (zOff: number) => {
    const sh = new THREE.Group(); sh.position.set(0, 0.41, zOff); spine.add(sh);
    const uarm = new THREE.Group(); sh.add(uarm);
    addMesh(uarm, new THREE.SphereGeometry(0.060, 10, 8), mats.robe, [0, 0, 0]);
    addMesh(uarm, new THREE.CylinderGeometry(0.058, 0.052, 0.30, 10), mats.robe, [0, -0.15, 0]);
    const elbow = new THREE.Group(); elbow.position.set(0, -0.30, 0); uarm.add(elbow);
    addMesh(elbow, new THREE.SphereGeometry(0.050, 10, 8), mats.robe, [0, 0, 0]);
    const farm = new THREE.Group(); elbow.add(farm);
    addMesh(farm, new THREE.CylinderGeometry(0.048, 0.038, 0.28, 10), mats.wrap, [0, -0.14, 0]);
    const hand = new THREE.Group(); hand.position.set(0, -0.29, 0); farm.add(hand);
    addMesh(hand, new THREE.SphereGeometry(0.042, 8, 8), mats.skin, [0, 0, 0]);
    return { sh, uarm, elbow, farm, hand };
  };
  const armL = makeArm(0.195);  // Near/Main Arm (+Z)
  const armR = makeArm(-0.195); // Far/Lead Arm (-Z)

  // === 5. REAL-TIME 3D VERLET CLOTH CAPE MESH (5 cols × 7 rows) ===
  const capeCols = 5, capeRows = 7;
  const capeNodes: ClothNode3D[] = [];
  for (let r = 0; r < capeRows; r++) {
    for (let c = 0; c < capeCols; c++) {
      const p = new THREE.Vector3(-0.14 - r * 0.05, 1.36 - r * 0.16, (c / (capeCols - 1) - 0.5) * 0.34);
      capeNodes.push({ pos: p.clone(), old: p.clone() });
    }
  }
  const capeGeo = new THREE.BufferGeometry();
  const posArr = new Float32Array(capeCols * capeRows * 3);
  const idxArr: number[] = [];
  for (let r = 0; r < capeRows - 1; r++) {
    for (let c = 0; c < capeCols - 1; c++) {
      const a = r * capeCols + c, b = a + 1, d = a + capeCols, e = d + 1;
      idxArr.push(a, d, b, b, d, e);
    }
  }
  capeGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  capeGeo.setIndex(idxArr);
  const capeMesh = new THREE.Mesh(capeGeo, mats.cape);
  capeMesh.frustumCulled = false;
  root.add(capeMesh);

  // === 6. 3 SCULPTED 3D WEAPONS (KIẾM · CUNG + LIVE 3D BOWSTRING · 2-HAND LOCKED GIÁO) ===
  const sword = new THREE.Group();
  const bladeGeo = new THREE.ConeGeometry(0.036, 1.08, 4);
  bladeGeo.scale(1.1, 1, 0.30);
  addMesh(sword, bladeGeo, mkToon('#e2e8f0', outfit.glow, 0.28), [0, 0.60, 0], 1.05);
  addMesh(sword, new THREE.BoxGeometry(0.014, 0.94, 0.018), mats.glow, [0, 0.52, 0], 1.0);
  addMesh(sword, new THREE.BoxGeometry(0.18, 0.042, 0.050), mats.trim, [0, 0.06, 0]);
  addMesh(sword, new THREE.CylinderGeometry(0.020, 0.024, 0.22, 8), mats.inner, [0, -0.07, 0]);
  armL.hand.add(sword);

  const bow = new THREE.Group();
  const bowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.18, 0.60, 0),
    new THREE.Vector3(0.11, 0.35, 0),
    new THREE.Vector3(0.02, 0.0, 0),
    new THREE.Vector3(0.11, -0.35, 0),
    new THREE.Vector3(-0.18, -0.60, 0),
  ]);
  addMesh(bow, new THREE.TubeGeometry(bowCurve, 20, 0.018, 8, false), mkToon('#8c5a32'), [0, 0, 0], 1.12);
  const bowTopTip = new THREE.Object3D(); bowTopTip.position.set(-0.18, 0.60, 0); bow.add(bowTopTip);
  const bowBotTip = new THREE.Object3D(); bowBotTip.position.set(-0.18, -0.60, 0); bow.add(bowBotTip);
  armR.hand.add(bow);

  const bowStringGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
  const bowStringLine = new THREE.Line(bowStringGeo, new THREE.LineBasicMaterial({ color: 0xfef9c3 }));
  root.add(bowStringLine);

  const mkArrow = () => {
    const ag = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.85, 6), mats.glow);
    shaft.rotation.z = -Math.PI / 2; shaft.position.x = 0.42; ag.add(shaft);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.14, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    tip.rotation.z = -Math.PI / 2; tip.position.x = 0.88; ag.add(tip);
    return ag;
  };
  const nockedArrow = mkArrow();
  root.add(nockedArrow);
  const flyingArrows = [mkArrow(), mkArrow(), mkArrow()];
  flyingArrows.forEach((a) => { a.visible = false; root.add(a); });

  const spear = new THREE.Group();
  addMesh(spear, new THREE.CylinderGeometry(0.020, 0.020, 1.98, 8), mkToon('#334155'), [0, 0, 0], 1.1);
  addMesh(spear, new THREE.ConeGeometry(0.062, 0.36, 4), mats.glow, [0, 1.14, 0], 1.06);
  addMesh(spear, new THREE.ConeGeometry(0.052, 0.18, 8), mkToon('#dc2626'), [0, 0.86, 0]).rotation.x = Math.PI;
  root.add(spear);

  // === 7. MỨC 2 RAZOR-TAPERED CRESCENT SWORD-WAVE RIBBON (NOT A THICK DONUT!) ===
  const segs = 28;
  const rPos: number[] = [];
  const rIdx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const ang = -Math.PI * 0.62 + t * Math.PI * 1.24;
    const taper = Math.sin(t * Math.PI); // 0 at tips -> full blade width at center!
    const rOut = 0.96;
    const rIn = rOut - (0.04 + taper * 0.24);
    rPos.push(Math.cos(ang) * rOut, Math.sin(ang) * rOut, 0);
    rPos.push(Math.cos(ang) * rIn, Math.sin(ang) * rIn, 0.04 * taper);
    if (i < segs) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      rIdx.push(a, b, c, b, d, c);
    }
  }
  const slashGeo = new THREE.BufferGeometry();
  slashGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  slashGeo.setIndex(rIdx);
  slashGeo.computeVertexNormals();
  const slashRibbon = new THREE.Mesh(
    slashGeo,
    new THREE.MeshBasicMaterial({ color: new THREE.Color(outfit.glow), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  slashRibbon.position.set(0.24, 1.08, 0.06);
  root.add(slashRibbon);

  const auraRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.68, 32),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(outfit.glow), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  auraRing.rotation.x = -Math.PI / 2;
  auraRing.position.y = 0.015;
  root.add(auraRing);

  // 3 Floating Mini Spirit Swords orbiting behind Cấp 5 hero!
  const orbitSwords = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const sg = new THREE.Group();
    const ang = (i / 3) * Math.PI * 2;
    sg.position.set(Math.cos(ang) * 0.55, 1.35 + Math.sin(ang) * 0.24, -0.35);
    sg.rotation.z = -0.35 + i * 0.35;
    const b = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.42, 4), mats.glow);
    sg.add(b);
    orbitSwords.add(sg);
  }
  root.add(orbitSwords);

  // Skeleton Inspector dots (for `Soi Khung Xương` toggle!)
  const skeletonHelperGroup = new THREE.Group();
  const jointDots: THREE.Mesh[] = [];
  const dotGeo = new THREE.SphereGeometry(0.036, 8, 6);
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xfde047, depthTest: false });
  for (let i = 0; i < 16; i++) {
    const d = new THREE.Mesh(dotGeo, dotMat);
    d.renderOrder = 999;
    skeletonHelperGroup.add(d);
    jointDots.push(d);
  }
  skeletonHelperGroup.visible = false;
  root.add(skeletonHelperGroup);

  return {
    root, flipPivot, pelvis, spine, neck, head, headMesh, gourd, pauldrons, skirtFront, skirtBack,
    hats: { band: hatBand, crown: hatCrown, helm: hatHelm, bamboo: hatBamboo },
    hairTails,
    hipL: legL.hip, thighL: legL.thigh, kneeL: legL.knee, shinL: legL.shin, footL: legL.foot,
    hipR: legR.hip, thighR: legR.thigh, kneeR: legR.knee, shinR: legR.shin, footR: legR.foot,
    shL: armL.sh, uarmL: armL.uarm, elbowL: armL.elbow, farmL: armL.farm, handL: armL.hand,
    shR: armR.sh, uarmR: armR.uarm, elbowR: armR.elbow, farmR: armR.farm, handR: armR.hand,
    sword, bow, bowTopTip, bowBotTip, bowStringGeo, bowStringLine, nockedArrow, flyingArrows, spear,
    slashRibbon, auraRing, orbitSwords,
    capeGeo, capeMesh, capeNodes, capeCols, capeRows,
    mats, faceCanvas, faceCtx, faceTex, outlineMeshes, skeletonHelperGroup, jointDots,
  };
}
