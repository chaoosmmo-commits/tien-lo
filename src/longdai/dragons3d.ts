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
  state: 'idle' | 'dash' | 'clash' | 'flurry' | 'charge' | 'beam' | 'chained' | 'hidden';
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

  constructor(width = 480, height = 190) {
    this.dragonCanvas = document.createElement('canvas');
    this.dragonCanvas.width = width;
    this.dragonCanvas.height = height;

    this.heroCanvas = document.createElement('canvas');
    this.heroCanvas.width = width;
    this.heroCanvas.height = height;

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

    // 2. Upgraded 3D->Pixel Hero Scene (same exact world bounds as 480x190 stage!)
    this.heroScene = new THREE.Scene();
    this.heroCam = new THREE.OrthographicCamera(-dH * asp, dH * asp, dH, -dH, 0.1, 30);
    this.heroCam.position.set(0, 0, 10);
    this.heroCam.lookAt(0, 0, 0);
    addLights(this.heroScene);

    this.loiHero = buildHero3D(true, ramp);
    this.bachHero = buildHero3D(false, ramp);
    this.heroScene.add(this.loiHero.root, this.bachHero.root);
  }

  /**
   * Updates both 3D dragons with continuous traveling Sine Waves:
   *   y_i(t) = baseY + A * sin(omega * t - k * i)
   *   z_i(t) = 0.34 * cos(omega * t - k * i * 0.85)
   * and renders to this.dragonCanvas at exact low-res pixel resolution!
   */
  renderDragons(time: number, entryProgress: number, dissolve: number): void {
    const updateDragon = (rig: DragonRig, headX: number, baseY: number, phaseOffset: number) => {
      const dir = rig.facing; // +1 = Loi (tail extends left), -1 = Bach (tail extends right)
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
    const loiHeadX = -6.2 + slide * 5.15;   // stops at -1.05
    const bachHeadX = 6.2 - slide * 5.15;   // stops at +1.05
    updateDragon(this.loiDragon, loiHeadX, -1.08, 0);
    updateDragon(this.bachDragon, bachHeadX, -1.08, 1.8);

    this.renderer.render(this.dragonScene, this.dragonCam);
    const ctx = this.dragonCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, this.dragonCanvas.width, this.dragonCanvas.height);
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
      // Boots sit at localY ~= 0.30, so offset root slightly down so boots kiss the mirror waterline at y=180!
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
