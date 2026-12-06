import * as THREE from 'three';

export interface DragonTheme {
  scaleTop: string;
  scaleMid: string;
  belly: string;
  horn: string;
  mane: string;
  eye: string;
  glow: string;
}

const LOI_THEME: DragonTheme = {
  scaleTop: '#6b3fa0',
  scaleMid: '#9d72e8',
  belly: '#d8b4fe',
  horn: '#e9d5ff',
  mane: '#4c1d95',
  eye: '#f0abfc',
  glow: '#c084fc',
};

const BACH_THEME: DragonTheme = {
  scaleTop: '#60a5fa',
  scaleMid: '#bae6fd',
  belly: '#f8fafc',
  horn: '#facc15',
  mane: '#38bdf8',
  eye: '#0ea5e9',
  glow: '#7dd3fc',
};

function makeCelRamp(): THREE.DataTexture {
  const data = new Uint8Array([
    72, 78, 108, 255,
    136, 146, 178, 255,
    214, 222, 238, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

interface DragonRig {
  group: THREE.Group;
  segments: THREE.Group[];
  whiskers: THREE.Mesh[];
  legs: { group: THREE.Group; segIdx: number; phase: number }[];
  facing: 1 | -1; // 1 = faces right (Loi Long on left), -1 = faces left (Bach Long on right)
}

interface Hero3DRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armF: THREE.Group;
  armB: THREE.Group;
  legF: THREE.Group;
  legB: THREE.Group;
  cape: THREE.Mesh;
  scarf: THREE.Mesh;
  aura: THREE.Mesh;
}

function buildDragon3D(theme: DragonTheme, ramp: THREE.DataTexture, facing: 1 | -1): DragonRig {
  const group = new THREE.Group();
  const mkMat = (hex: string, emissive = '#000000', ei = 0) =>
    new THREE.MeshToonMaterial({
      color: new THREE.Color(hex),
      gradientMap: ramp,
      emissive: new THREE.Color(emissive),
      emissiveIntensity: ei,
    });

  const mTop = mkMat(theme.scaleTop, theme.glow, 0.14);
  const mMid = mkMat(theme.scaleMid, theme.glow, 0.10);
  const mBelly = mkMat(theme.belly, theme.glow, 0.22);
  const mHorn = mkMat(theme.horn, theme.horn, 0.25);
  const mMane = mkMat(theme.mane, theme.glow, 0.18);
  const mEye = new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.eye) });
  const mGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(theme.glow) });

  const segments: THREE.Group[] = [];
  const whiskers: THREE.Mesh[] = [];
  const legs: { group: THREE.Group; segIdx: number; phase: number }[] = [];

  const SEG_COUNT = 30;
  for (let i = 0; i < SEG_COUNT; i++) {
    const seg = new THREE.Group();
    const u = i / (SEG_COUNT - 1);

    if (i === 0) {
      // Sculpted Eastern Dragon Head!
      const skull = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.30), mTop);
      seg.add(skull);
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.17, 0.22), mMid);
      snout.position.set(0.32, 0.02, 0);
      seg.add(snout);
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.18), mBelly);
      jaw.position.set(0.28, -0.10, 0);
      jaw.rotation.z = -0.18;
      seg.add(jaw);
      // Glowing dragon eyes
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.06), mEye);
        eye.position.set(0.14, 0.07, s * 0.14);
        seg.add(eye);
        // Swept-back branching stag antlers
        const horn1 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.44, 5), mHorn);
        horn1.position.set(-0.14, 0.28, s * 0.12);
        horn1.rotation.z = 0.62;
        horn1.rotation.x = s * 0.25;
        seg.add(horn1);
        const horn2 = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.24, 5), mHorn);
        horn2.position.set(-0.18, 0.36, s * 0.18);
        horn2.rotation.z = 0.25;
        horn2.rotation.x = s * 0.45;
        seg.add(horn2);
        // Long flowing dragon whiskers
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.035), mHorn);
        w.position.set(0.42, -0.04, s * 0.13);
        seg.add(w);
        whiskers.push(w);
      }
      // Lush swept dragon mane spikes around neck
      for (let m = 0; m < 6; m++) {
        const ang = (m / 5 - 0.5) * 1.4;
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 4), mMane);
        sp.position.set(-0.22, 0.12 + Math.cos(ang) * 0.10, Math.sin(ang) * 0.18);
        sp.rotation.z = 0.95;
        seg.add(sp);
      }
    } else {
      // Tapered armored dragon body segment with dorsal ridge fins & bright belly plates!
      const radius = Math.sin(Math.pow(1 - u, 0.68) * Math.PI * 0.88) * 0.21 + 0.045;
      const body = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.94, radius, 0.23, 8), i % 2 === 0 ? mTop : mMid);
      body.rotation.z = Math.PI / 2;
      seg.add(body);

      // Luminous lower belly scales
      const belly = new THREE.Mesh(new THREE.BoxGeometry(0.20, radius * 0.72, radius * 1.35), mBelly);
      belly.position.y = -radius * 0.52;
      seg.add(belly);

      // Serrated dorsal spine fin
      const finH = (1 - u * 0.65) * 0.24 + (i % 3 === 0 ? 0.08 : 0);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.055, finH, 4), i % 3 === 0 ? mGlow : mMane);
      fin.position.set(-0.02, radius + finH * 0.36, 0);
      fin.rotation.z = 0.55;
      seg.add(fin);

      // Tail plume on last segment
      if (i === SEG_COUNT - 1) {
        const plume = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.56, 5), mGlow);
        plume.position.set(-0.26, 0.04, 0);
        plume.rotation.z = Math.PI / 2;
        seg.add(plume);
      }

      // 4 Clawed Eastern Dragon Limbs at shoulders (seg 6) and hindquarters (seg 17)
      if (i === 6 || i === 17) {
        for (const s of [-1, 1]) {
          const lg = new THREE.Group();
          lg.position.set(0, -radius * 0.65, s * radius * 0.9);
          const upper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.10), mTop);
          upper.position.set(-0.05, -0.11, 0);
          upper.rotation.z = -0.35;
          lg.add(upper);
          const claw = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.20, 4), mHorn);
          claw.position.set(0.06, -0.25, 0);
          claw.rotation.z = 0.75;
          lg.add(claw);
          seg.add(lg);
          legs.push({ group: lg, segIdx: i, phase: (i === 6 ? 0 : Math.PI) + (s > 0 ? 0 : 1.1) });
        }
      }
    }

    group.add(seg);
    segments.push(seg);
  }

  return { group, segments, whiskers, legs, facing };
}

function buildHero3D(isLoi: boolean, ramp: THREE.DataTexture): Hero3DRig {
  const root = new THREE.Group();
  const mk = (c: string, e = '#000000', ei = 0) =>
    new THREE.MeshToonMaterial({ color: new THREE.Color(c), gradientMap: ramp, emissive: new THREE.Color(e), emissiveIntensity: ei });

  const mRobe = mk(isLoi ? '#2a1c42' : '#e2f2ff', isLoi ? '#581c87' : '#38bdf8', 0.14);
  const mTrim = mk(isLoi ? '#f59e0b' : '#38bdf8', isLoi ? '#f59e0b' : '#7dd3fc', 0.30);
  const mSkin = mk('#f5d0b5');
  const mHair = mk(isLoi ? '#c4b5fd' : '#f8fafc', isLoi ? '#a855f7' : '#bae6fd', 0.12);
  const mCrown = mk(isLoi ? '#dc2626' : '#7dd3fc', isLoi ? '#f87171' : '#e0f2fe', 0.35);
  const mAura = new THREE.MeshBasicMaterial({
    color: new THREE.Color(isLoi ? '#c084fc' : '#67e8f9'),
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });

  const torso = new THREE.Group();
  torso.position.y = 0.92;
  root.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 0.56, 10), mRobe);
  chest.position.y = 0.24;
  torso.add(chest);
  const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.11, 10), mTrim);
  sash.position.y = 0.04;
  torso.add(sash);
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.52, 10, 1, true), mRobe);
  skirt.position.y = -0.22;
  torso.add(skirt);

  const head = new THREE.Group();
  head.position.y = 0.62;
  torso.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), mSkin);
  head.add(skull);
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.175, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), mHair);
  hairCap.position.set(-0.02, 0.03, 0);
  hairCap.rotation.z = 0.22;
  head.add(hairCap);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.20, 5), mCrown);
  crown.position.set(-0.02, 0.22, 0);
  head.add(crown);
  // Crisp glowing eyes on +X face
  const eyeMat = new THREE.MeshBasicMaterial({ color: isLoi ? 0xf0abfc : 0x38bdf8 });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.05), eyeMat);
  eyeL.position.set(0.145, 0.01, 0.055);
  const eyeR = eyeL.clone();
  eyeR.position.z = -0.055;
  head.add(eyeL, eyeR);

  const mkLimb = (y: number, z: number, len: number, r: number, mat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(0, y, z);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.85, len, 8), mat);
    m.position.y = -len * 0.5;
    g.add(m);
    return g;
  };
  const armF = mkLimb(0.46, 0.20, 0.48, 0.065, mRobe);
  const armB = mkLimb(0.46, -0.20, 0.48, 0.065, mRobe);
  const legF = mkLimb(0.0, 0.09, 0.62, 0.075, mRobe);
  const legB = mkLimb(0.0, -0.09, 0.62, 0.075, mRobe);
  torso.add(armF, armB, legF, legB);

  const cape = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.92, 0.36), mRobe);
  cape.position.set(-0.20, 0.04, 0);
  cape.rotation.z = 0.24;
  torso.add(cape);

  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.04), mTrim);
  scarf.position.set(-0.34, 0.42, 0.14);
  torso.add(scarf);

  const aura = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.024, 6, 22), mAura);
  aura.position.set(-0.10, 0.34, 0);
  aura.rotation.y = Math.PI / 2;
  torso.add(aura);

  return { root, torso, head, armF, armB, legF, legB, cape, scarf, aura };
}

export interface Hero3DPoseInput {
  x: number; // pixel x (0..480)
  y: number; // pixel y (horizon = 180)
  facing: 1 | -1;
  state: string;
  t: number;
}

/**
 * Real Three.js 3D-to-2D Pixel Art Offscreen Engine!
 * Renders BOTH 30-segment Sinusoidal 3D Eastern Dragons AND upgraded 3D->Pixel Immortal Cultivators
 * into crisp transparent pixel canvases ready to composite onto the 480x270 stage + mirror floor!
 */
export class LongDai3DPixelizer {
  private renderer: THREE.WebGLRenderer;
  private dragonScene: THREE.Scene;
  private dragonCam: THREE.OrthographicCamera;
  private loiDragon: DragonRig;
  private bachDragon: DragonRig;

  private heroScene: THREE.Scene;
  private heroCam: THREE.OrthographicCamera;
  private loiHero: Hero3DRig;
  private bachHero: Hero3DRig;

  readonly dragonCanvas: HTMLCanvasElement;
  readonly heroCanvas: HTMLCanvasElement;
  readonly swordSwarmCanvas: HTMLCanvasElement;
  readonly avatarCanvas: HTMLCanvasElement;

  private swarmScene: THREE.Scene;
  private swarmCam: THREE.OrthographicCamera;
  private swarmSwords: THREE.Group[] = [];

  private avatarScene: THREE.Scene;
  private avatarCam: THREE.OrthographicCamera;
  private avatarRoot = new THREE.Group();
  private avatarArmR = new THREE.Group();
  private avatarArmL = new THREE.Group();
  private avatarBagua = new THREE.Group();

  constructor(width = 480, height = 190) {
    this.dragonCanvas = document.createElement('canvas');
    this.dragonCanvas.width = width;
    this.dragonCanvas.height = height;

    this.heroCanvas = document.createElement('canvas');
    this.heroCanvas.width = width;
    this.heroCanvas.height = height;

    this.swordSwarmCanvas = document.createElement('canvas');
    this.swordSwarmCanvas.width = width;
    this.swordSwarmCanvas.height = height;

    this.avatarCanvas = document.createElement('canvas');
    this.avatarCanvas.width = width;
    this.avatarCanvas.height = height;

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(width, height, false);
    this.renderer.setPixelRatio(1);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    const ramp = makeCelRamp();
    const asp = width / height;

    // 1. 3D Dragon Scene
    this.dragonScene = new THREE.Scene();
    const dH = 2.4;
    this.dragonCam = new THREE.OrthographicCamera(-dH * asp, dH * asp, dH, -dH, 0.1, 30);
    this.dragonCam.position.set(0, 0.1, 10);
    this.dragonCam.lookAt(0, 0.1, 0);

    const addLights = (sc: THREE.Scene) => {
      sc.add(new THREE.HemisphereLight(0xdbeafe, 0x1e1b4b, 1.15));
      const key = new THREE.DirectionalLight(0xffffff, 1.55);
      key.position.set(2.5, 4.5, 6.0);
      sc.add(key);
      const rim = new THREE.DirectionalLight(0x67e8f9, 0.95);
      rim.position.set(-3.0, -1.5, 2.5);
      sc.add(rim);
    };
    addLights(this.dragonScene);

    this.loiDragon = buildDragon3D(LOI_THEME, ramp, 1);
    this.bachDragon = buildDragon3D(BACH_THEME, ramp, -1);
    this.dragonScene.add(this.loiDragon.group, this.bachDragon.group);

    // 2. Upgraded 3D->Pixel Hero Scene
    this.heroScene = new THREE.Scene();
    this.heroCam = new THREE.OrthographicCamera(-dH * asp, dH * asp, dH, -dH, 0.1, 30);
    this.heroCam.position.set(0, 0, 10);
    this.heroCam.lookAt(0, 0, 0);
    addLights(this.heroScene);

    this.loiHero = buildHero3D(true, ramp);
    this.bachHero = buildHero3D(false, ramp);
    this.heroScene.add(this.loiHero.root, this.bachHero.root);

    // 3. 3D->2D Vạn Kiếm Quy Tông (28 Sinusoidal Double-Helix Spirit Swords!)
    this.swarmScene = new THREE.Scene();
    this.swarmCam = new THREE.OrthographicCamera(-dH * asp, dH * asp, dH, -dH, 0.1, 30);
    this.swarmCam.position.set(0, 0, 10);
    this.swarmCam.lookAt(0, 0, 0);
    addLights(this.swarmScene);

    const swBladeMat = new THREE.MeshToonMaterial({ color: 0xe0f2fe, emissive: 0x2dd4bf, emissiveIntensity: 0.55, gradientMap: ramp });
    const swGuardMat = new THREE.MeshToonMaterial({ color: 0xfacc15, emissive: 0xb45309, emissiveIntensity: 0.35, gradientMap: ramp });
    const swHiltMat = new THREE.MeshToonMaterial({ color: 0x134e4a, gradientMap: ramp });
    const bladeGeo = new THREE.ConeGeometry(0.055, 0.82, 4);
    bladeGeo.scale(1.2, 1, 0.28);
    const guardGeo = new THREE.BoxGeometry(0.24, 0.055, 0.06);
    const hiltGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6);

    for (let i = 0; i < 28; i++) {
      const sg = new THREE.Group();
      const b = new THREE.Mesh(bladeGeo, swBladeMat);
      b.position.y = 0.42;
      const g = new THREE.Mesh(guardGeo, swGuardMat);
      g.position.y = 0.02;
      const h = new THREE.Mesh(hiltGeo, swHiltMat);
      h.position.y = -0.10;
      sg.add(b, g, h);
      this.swarmScene.add(sg);
      this.swarmSwords.push(sg);
    }

    // 4. 3D->2D Pháp Tướng Kiếm Đế (Colossal Celestial Jade-Obsidian Emperor + Twin Crown Horns + Tilted 3D Bagua!)
    this.avatarScene = new THREE.Scene();
    this.avatarCam = new THREE.OrthographicCamera(-dH * asp, dH * asp, dH, -dH, 0.1, 30);
    this.avatarCam.position.set(0, 0, 10);
    this.avatarCam.lookAt(0, 0, 0);
    addLights(this.avatarScene);

    const avBodyMat = new THREE.MeshToonMaterial({
      color: 0x0d5c63, emissive: 0x063842, emissiveIntensity: 0.55, gradientMap: ramp, transparent: true, opacity: 0.72,
    });
    const avRimMat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.85 });
    const avGoldMat = new THREE.MeshToonMaterial({
      color: 0xeab308, emissive: 0x92400e, emissiveIntensity: 0.45, gradientMap: ramp, transparent: true, opacity: 0.88,
    });
    const avEyeMat = new THREE.MeshBasicMaterial({ color: 0x99f6e4 });
    const avBladeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.92 });

    // Colossal Armored Celestial Torso + Glowing Rune Core & Ribs
    const chestM = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.50, 1.60, 8), avBodyMat);
    chestM.position.y = 0.52;
    const chestPlate = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), avRimMat);
    chestPlate.position.set(0, 0.74, 0.68);
    chestPlate.scale.set(0.95, 1.35, 0.35);
    const collarRim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 6, 16), avGoldMat);
    collarRim.rotation.x = Math.PI * 0.45;
    collarRim.position.set(0, 1.24, 0.05);

    const headM = new THREE.Mesh(new THREE.OctahedronGeometry(0.40, 1), avBodyMat);
    headM.position.set(0, 1.66, 0.08);
    const visorL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.14), avEyeMat);
    visorL.position.set(-0.14, 1.70, 0.40);
    visorL.rotation.z = -0.22;
    const visorR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.14), avEyeMat);
    visorR.position.set(0.14, 1.70, 0.40);
    visorR.rotation.z = 0.22;
    // Twin Swept Golden Emperor Crown Horns!
    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.72, 5), avGoldMat);
    hornL.position.set(-0.34, 2.15, 0.04);
    hornL.rotation.z = 0.36;
    const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.72, 5), avGoldMat);
    hornR.position.set(0.34, 2.15, 0.04);
    hornR.rotation.z = -0.36;
    const crownCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), avRimMat);
    crownCrest.position.set(0, 2.08, 0.16);

    // Sharp Layered Winged Pauldrons
    const shL = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.72, 5), avGoldMat);
    shL.position.set(-1.12, 1.16, 0);
    shL.rotation.z = 0.78;
    const shR = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.72, 5), avGoldMat);
    shR.position.set(1.12, 1.16, 0);
    shR.rotation.z = -0.78;

    // Twin Giant Arms + Colossal 3D Heavenly Greatsword!
    this.avatarArmR.position.set(1.06, 1.02, 0.15);
    const armGeo = new THREE.CylinderGeometry(0.21, 0.15, 1.25, 7);
    armGeo.translate(0, -0.58, 0);
    const armRMesh = new THREE.Mesh(armGeo, avBodyMat);
    const giantBlade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 3.6, 4), avBladeMat);
    giantBlade.scale.set(1.3, 1, 0.24);
    giantBlade.position.set(0, -1.15, 1.75);
    giantBlade.rotation.x = Math.PI * 0.5;
    const giantCore = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 2.9), avRimMat);
    giantCore.position.set(0, -1.15, 1.45);
    const giantGuard = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 0.16), avGoldMat);
    giantGuard.position.set(0, -1.15, 0.18);
    this.avatarArmR.add(armRMesh, giantBlade, giantCore, giantGuard);

    this.avatarArmL.position.set(-1.06, 1.02, 0.15);
    const armLMesh = new THREE.Mesh(armGeo, avBodyMat);
    this.avatarArmL.add(armLMesh);

    // Tilted Rotating 3D Bagua Formation Ring at base!
    const baguaOut = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.055, 6, 32),
      new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.85 }),
    );
    const baguaIn = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.045, 6, 8),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.90 }),
    );
    this.avatarBagua.add(baguaOut, baguaIn);
    this.avatarBagua.rotation.x = Math.PI * 0.39;
    this.avatarBagua.position.set(0, -1.35, -0.5);

    // Sacred Halo Ring behind Avatar Head
    const avHalo = new THREE.Mesh(
      new THREE.TorusGeometry(1.22, 0.045, 6, 32),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85 }),
    );
    avHalo.position.set(0, 1.56, -0.55);

    this.avatarRoot.add(chestM, chestPlate, collarRim, headM, visorL, visorR, hornL, hornR, crownCrest, shL, shR, this.avatarArmR, this.avatarArmL, avHalo);
    this.avatarScene.add(this.avatarRoot, this.avatarBagua);
  }

  /**
   * Updates both 3D dragons with continuous traveling Sine Waves:
   *   y_i(t) = baseY + A * sin(omega * t - k * i)
   *   z_i(t) = 0.34 * cos(omega * t - k * i * 0.85)
   * and renders to this.dragonCanvas at exact low-res pixel resolution!
   */
  renderDragons(time: number, entryProgress: number, dissolve: number): void {
    const updateDragon = (rig: DragonRig, headX: number, baseY: number, phaseOffset: number) => {
      const dir = rig.facing;
      const amp = 0.29;
      const freq = 5.4;
      const waveK = 0.40;
      const stepX = 0.185;
      const sc = Math.max(0.01, 1 - dissolve);

      rig.group.visible = entryProgress > 0.01 && dissolve < 0.99;
      rig.group.scale.setScalar(sc);

      for (let i = 0; i < rig.segments.length; i++) {
        const seg = rig.segments[i];
        const x = headX - dir * i * stepX;
        const theta = time * freq - i * waveK + phaseOffset;
        const y = baseY + Math.sin(theta) * amp * (0.55 + Math.min(1, i / 5) * 0.45);
        const z = Math.cos(theta * 0.85) * 0.35;

        const nextTheta = time * freq - (i + 1) * waveK + phaseOffset;
        const ny = baseY + Math.sin(nextTheta) * amp * (0.55 + Math.min(1, (i + 1) / 5) * 0.45);
        const slope = Math.atan2(y - ny, dir * stepX);

        seg.position.set(x, y, z);
        seg.rotation.set(Math.sin(theta) * 0.22, dir === 1 ? 0 : Math.PI, dir === 1 ? slope : -slope);
      }

      rig.whiskers.forEach((w, idx) => {
        w.rotation.z = Math.sin(time * 8 + idx * 1.4) * 0.35 - 0.15;
      });
      rig.legs.forEach((l) => {
        l.group.rotation.z = Math.sin(time * 5.2 + l.phase) * 0.45;
      });
    };

    const slide = 1 - Math.pow(1 - Math.min(1, entryProgress), 3);
    const loiHeadX = -6.2 + slide * 5.15;
    const bachHeadX = 6.2 - slide * 5.15;
    updateDragon(this.loiDragon, loiHeadX, -1.08, 0);
    updateDragon(this.bachDragon, bachHeadX, -1.08, 1.8);

    this.renderer.render(this.dragonScene, this.dragonCam);
    const ctx = this.dragonCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, this.dragonCanvas.width, this.dragonCanvas.height);
    ctx.drawImage(this.renderer.domElement, 0, 0);
  }

  /**
   * 3D->2D Vạn Kiếm Quy Tông: 28 real 3D jade-gold swords orbiting in a sinusoidal double-helix
   * around the cultivator, then locking forward and firing in a supersonic barrage!
   */
  renderSwordSwarm3D(time: number, originPxX: number, facing: 1 | -1, progress: number): void {
    const w = this.swordSwarmCanvas.width;
    const h = this.swordSwarmCanvas.height;
    const dH = 2.4;
    const dW = dH * (w / h);
    const ox = ((originPxX / w) * 2 - 1) * dW;

    const launchPhase = Math.max(0, (progress - 0.42) / 0.58);
    const appear = Math.min(1, progress / 0.22);

    for (let i = 0; i < this.swarmSwords.length; i++) {
      const sw = this.swarmSwords[i];
      const frac = i / this.swarmSwords.length;
      const ringAng = time * 4.2 + frac * Math.PI * 2;
      const helixR = (1.15 + Math.sin(time * 5.0 + i * 0.7) * 0.25) * appear;

      if (launchPhase <= 0.01) {
        // Orbiting 3D sinusoidal fan + double helix around cultivator!
        const x = ox + Math.cos(ringAng) * helixR * 0.85 - facing * 0.4;
        const y = -0.35 + Math.sin(ringAng) * helixR * 1.15 + Math.sin(time * 7 + i) * 0.14;
        const z = Math.sin(ringAng * 2) * 1.2;
        sw.position.set(x, y, z);
        sw.rotation.set(0.35 * Math.cos(ringAng), 0, -facing * Math.PI * 0.5 + Math.sin(ringAng) * 0.28);
        sw.scale.setScalar(0.85 + (z + 1.2) * 0.15);
      } else {
        // Staggered supersonic forward launch wave!
        const delay = frac * 0.42;
        const fly = Math.max(0, Math.min(1, (launchPhase - delay) / 0.52));
        const ease = fly * fly * (3 - 2 * fly);
        const startY = -1.25 + frac * 2.55;
        const x = ox - facing * 0.5 + facing * ease * 9.8;
        const y = startY + Math.sin(fly * 10 + i) * 0.18;
        const z = Math.cos(i * 1.7) * 0.8;
        sw.position.set(x, y, z);
        sw.rotation.set(0, 0, -facing * Math.PI * 0.5);
        sw.scale.setScalar(1.05 * (1 - Math.max(0, fly - 0.82) * 4));
      }
    }

    this.renderer.render(this.swarmScene, this.swarmCam);
    const ctx = this.swordSwarmCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.renderer.domElement, 0, 0);
  }

  /**
   * 3D->2D Pháp Tướng Kiếm Đế + Trận Pháp Bát Quái 3D:
   * Colossal Celestial Sword-Emperor rises behind the hero and cleaves across the arena!
   */
  renderAvatarGiant3D(time: number, originPxX: number, facing: 1 | -1, progress: number): void {
    const w = this.avatarCanvas.width;
    const h = this.avatarCanvas.height;
    const dH = 2.4;
    const dW = dH * (w / h);
    const ox = ((originPxX / w) * 2 - 1) * dW;

    const rise = Math.min(1, progress / 0.25);
    const fade = progress > 0.80 ? Math.max(0, (1 - progress) / 0.20) : 1;
    const sc = (0.35 + 0.88 * (1 - Math.pow(1 - rise, 3))) * fade;

    this.avatarRoot.position.set(ox - facing * 0.55, -1.65 + rise * 0.95 + Math.sin(time * 3.5) * 0.08, -1.5);
    this.avatarRoot.scale.setScalar(Math.max(0.01, sc));
    this.avatarRoot.rotation.y = facing === 1 ? 0.38 : Math.PI - 0.38;

    // Dramatic colossal greatsword windup -> devastating downward cleave!
    const swingP = Math.max(0, Math.min(1, (progress - 0.28) / 0.44));
    const swingEase = 1 - Math.pow(1 - swingP, 3);
    this.avatarArmR.rotation.x = -2.1 + swingEase * 2.55;
    this.avatarArmR.rotation.z = -0.35 + Math.sin(swingP * Math.PI) * 0.45;
    this.avatarArmL.rotation.x = -0.55 + Math.sin(time * 4) * 0.12;
    this.avatarArmL.rotation.z = 0.45;

    this.avatarBagua.position.set(ox, -1.88, -0.4);
    this.avatarBagua.scale.setScalar(Math.max(0.01, sc * 0.95));
    this.avatarBagua.rotation.z = time * 1.8;

    this.renderer.render(this.avatarScene, this.avatarCam);
    const ctx = this.avatarCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.renderer.domElement, 0, 0);
  }

  /** Renders the upgraded 3D->2D Pixel Art Immortal Cultivators at exact pixel coordinates! */
  renderHeroes3D(loi: Hero3DPoseInput, bach: Hero3DPoseInput): void {
    const w = this.heroCanvas.width;
    const h = this.heroCanvas.height;
    const dH = 2.4;
    const dW = dH * (w / h);

    const applyPose = (rig: Hero3DRig, p: Hero3DPoseInput) => {
      if (p.state === 'hidden') {
        rig.root.visible = false;
        return;
      }
      rig.root.visible = true;
      const wx = ((p.x / w) * 2 - 1) * dW;
      const wy = (1 - (p.y / h) * 2) * dH;
      rig.root.position.set(wx, wy - 0.25, 0);
      rig.root.scale.set(0.88, 0.88, 0.88);
      rig.root.rotation.y = p.facing === 1 ? 0.25 : Math.PI - 0.25;

      const t = p.t;
      const bob = Math.sin(t * 4.5) * 0.045;
      rig.torso.position.y = 0.92 + bob;
      rig.torso.rotation.set(0, 0, 0);
      rig.armF.rotation.set(0, 0, 0.25 + Math.sin(t * 4) * 0.08);
      rig.armB.rotation.set(0, 0, -0.25 - Math.sin(t * 4) * 0.08);
      rig.legF.rotation.set(0, 0, 0.12);
      rig.legB.rotation.set(0, 0, -0.12);
      rig.cape.rotation.z = 0.26 + Math.sin(t * 6.5) * 0.14;
      rig.scarf.rotation.z = Math.sin(t * 7.5) * 0.24;
      rig.aura.rotation.x = t * 1.8;

      if (p.state === 'dash') {
        rig.torso.rotation.z = -0.36;
        rig.armF.rotation.z = 1.1;
        rig.armB.rotation.z = -1.1;
        rig.legF.rotation.z = 0.65;
        rig.legB.rotation.z = -0.65;
        rig.cape.rotation.z = 0.75;
      } else if (p.state === 'flurry') {
        const fast = Math.sin(t * 58);
        rig.torso.rotation.z = -0.22;
        rig.armF.rotation.z = 1.45 + fast * 0.55;
        rig.armB.rotation.z = 1.45 - fast * 0.55;
        rig.legF.rotation.z = 0.35;
        rig.legB.rotation.z = -0.45;
      } else if (p.state === 'charge' || p.state === 'beam') {
        rig.torso.rotation.z = p.state === 'beam' ? -0.18 : 0.12;
        rig.armF.rotation.z = 1.55;
        rig.armB.rotation.z = 1.35;
        rig.cape.rotation.z = 0.85 + Math.sin(t * 28) * 0.15;
      } else if (p.state === 'chained') {
        rig.torso.position.y = 0.76;
        rig.torso.rotation.z = 0.18 + Math.sin(t * 32) * 0.05;
        rig.armF.rotation.z = -0.6;
        rig.armB.rotation.z = -0.5;
        rig.legF.rotation.z = 0.5;
        rig.legB.rotation.z = -0.5;
      }
    };

    applyPose(this.loiHero, loi);
    applyPose(this.bachHero, bach);

    this.renderer.render(this.heroScene, this.heroCam);
    const ctx = this.heroCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(this.renderer.domElement, 0, 0);
  }
}
