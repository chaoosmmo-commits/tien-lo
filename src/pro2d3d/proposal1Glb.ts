import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { BladeRibbonTrail } from '../upgrade3d/springs';

export type GlbPresetId = 'xbot' | 'soldier' | 'custom';
export type GlbActionId = 'idle' | 'run' | 'sword' | 'bow' | 'spear' | 'beam';
export type GlbViewChannel = 'split' | 'pixel' | 'hd' | 'normal';

const POST_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * Multi-Pass Dead Cells 3D-to-Pixel + Normal Map + Mirror Floor + Split-Screen Wipe Shader!
 * Turns ANY real 67-bone Mixamo / Tripo3D / Meshy / VRoid .GLB model into razor-crisp Dead Cells Pixel Art!
 */
const GLB_DEADCELLS_FRAG = `
precision highp float;
uniform sampler2D tHD;
uniform sampler2D tPixCol;
uniform sampler2D tPixDepth;
uniform sampler2D tPixNorm;
uniform vec2 uTexel;
uniform vec3 uLightDir;
uniform float uSplit;
uniform int uChannel; // 0 = Pixel, 1 = Split (3D HD Left | Pixel Right), 2 = Normal Map, 3 = Full 3D HD
varying vec2 vUv;

float bayer4(vec2 p) {
  vec2 m = mod(floor(p), 4.0);
  int idx = int(m.x) + int(m.y) * 4;
  float v = 0.0;
  if (idx == 0) v = 0.0; else if (idx == 1) v = 8.0; else if (idx == 2) v = 2.0; else if (idx == 3) v = 10.0;
  else if (idx == 4) v = 12.0; else if (idx == 5) v = 4.0; else if (idx == 6) v = 14.0; else if (idx == 7) v = 6.0;
  else if (idx == 8) v = 3.0; else if (idx == 9) v = 11.0; else if (idx == 10) v = 1.0; else if (idx == 11) v = 9.0;
  else if (idx == 12) v = 15.0; else if (idx == 13) v = 7.0; else if (idx == 14) v = 13.0; else v = 5.0;
  return (v / 16.0) - 0.5;
}

void main() {
  if (uChannel == 3) {
    gl_FragColor = texture2D(tHD, vUv);
    return;
  }

  vec2 pxCoord = floor(vUv / uTexel);
  vec2 snapUv = (pxCoord + 0.5) * uTexel;

  vec4 pCol = texture2D(tPixCol, snapUv);
  float d0 = texture2D(tPixDepth, snapUv).r;
  vec3 n0 = texture2D(tPixNorm, snapUv).rgb * 2.0 - 1.0;

  if (uChannel == 2) {
    vec3 nVis = d0 < 0.995 ? texture2D(tPixNorm, snapUv).rgb : vec3(0.5, 0.5, 1.0);
    gl_FragColor = vec4(nVis, 1.0);
    return;
  }

  float dL = texture2D(tPixDepth, snapUv - vec2(uTexel.x, 0.0)).r;
  float dR = texture2D(tPixDepth, snapUv + vec2(uTexel.x, 0.0)).r;
  float dU = texture2D(tPixDepth, snapUv + vec2(0.0, uTexel.y)).r;
  float dD = texture2D(tPixDepth, snapUv - vec2(0.0, uTexel.y)).r;

  vec3 nL = texture2D(tPixNorm, snapUv - vec2(uTexel.x, 0.0)).rgb * 2.0 - 1.0;
  vec3 nR = texture2D(tPixNorm, snapUv + vec2(uTexel.x, 0.0)).rgb * 2.0 - 1.0;
  vec3 nU = texture2D(tPixNorm, snapUv + vec2(0.0, uTexel.y)).rgb * 2.0 - 1.0;
  vec3 nD = texture2D(tPixNorm, snapUv - vec2(0.0, uTexel.y)).rgb * 2.0 - 1.0;

  float isFg = step(d0, 0.985);
  float minNd = min(min(dL, dR), min(dU, dD));
  float outerOutline = step(0.985, d0) * step(minNd, 0.982);

  float normDiff = (1.0 - dot(n0, nL)) + (1.0 - dot(n0, nR)) + (1.0 - dot(n0, nU)) + (1.0 - dot(n0, nD));
  float innerCrease = step(0.72, normDiff) * isFg;

  float rim = clamp(dot(normalize(n0), normalize(uLightDir)), 0.0, 1.0);
  float dither = bayer4(pxCoord) * 0.04;

  // Deep Xianxia Arena Sky + Subtle Cyan Waterline Glow
  vec3 skyBot = vec3(0.05, 0.09, 0.19);
  vec3 skyTop = vec3(0.02, 0.04, 0.09);
  vec3 sky = mix(skyBot, skyTop, smoothstep(0.18, 0.95, snapUv.y));
  float horizonGlow = exp(-abs(snapUv.y - 0.17) * 28.0) * 0.35;
  sky += vec3(0.16, 0.65, 0.95) * horizonGlow;

  vec3 shaded = pCol.rgb + vec3(0.20, 0.18, 0.10) * step(0.66, rim + dither) * isFg;
  shaded = floor(shaded * 15.0 + 0.5) / 15.0;
  shaded = mix(shaded, shaded * 0.48, innerCrease * 0.68);
  vec3 pixFinal = mix(sky, shaded, isFg);
  pixFinal = mix(pixFinal, vec3(0.04, 0.03, 0.08), outerOutline);

  if (uChannel == 1) {
    vec3 hdCol = texture2D(tHD, vUv).rgb;
    float divider = smoothstep(0.0045, 0.0, abs(vUv.x - uSplit));
    vec3 mixed = vUv.x < uSplit ? hdCol : pixFinal;
    mixed = mix(mixed, vec3(0.99, 0.86, 0.28), divider);
    gl_FragColor = vec4(mixed, 1.0);
    return;
  }

  gl_FragColor = vec4(pixFinal, 1.0);
}
`;

function makeToonRamp4(): THREE.DataTexture {
  const data = new Uint8Array([
    68, 76, 108, 255,
    132, 146, 178, 255,
    210, 220, 238, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export interface GlbRigMetadata {
  name: string;
  boneCount: number;
  triangleCount: number;
  clipNames: string[];
  hasMixamoRig: boolean;
}

/**
 * PROPOSAL 1 ENGINE — True 67-Bone Mixamo / Custom .GLB Loader -> Dead Cells 3D-to-Pixel + Normal Map!
 * Attaches real 3D Xianxia Gear (Bamboo Hat / Dragon Crown / Silk Cape / Halo / 3D Sword, Bow, Spear)
 * directly onto real Mixamo skeleton sockets + overlays martial arts animations on real mocap clips!
 */
export class Proposal1GlbEngine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly perspCam: THREE.PerspectiveCamera;
  readonly orthoCam: THREE.OrthographicCamera;

  private loader = new GLTFLoader();
  private ramp = makeToonRamp4();
  private normalMat = new THREE.MeshNormalMaterial();

  private modelPivot = new THREE.Group();
  private activeModel: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private clips: THREE.AnimationClip[] = [];
  private activeAction: THREE.AnimationAction | null = null;
  private currentClipKey = '';
  private skeletonHelper: THREE.SkeletonHelper | null = null;

  // Named bone sockets discovered automatically on ANY Mixamo/VRM/GLB skeleton!
  private bones = new Map<string, THREE.Bone>();
  private attachedGear: THREE.Object3D[] = [];

  // Attached 3D Xianxia Weapons & Props
  private swordGroup = new THREE.Group();
  private swordBase = new THREE.Object3D();
  private swordTip = new THREE.Object3D();
  private bowGroup = new THREE.Group();
  private spearGroup = new THREE.Group();
  private spearBase = new THREE.Object3D();
  private spearTip = new THREE.Object3D();
  private crownGroup = new THREE.Group();
  private hatGroup = new THREE.Group();
  private haloMesh: THREE.Mesh;
  private capeMesh: THREE.Mesh;
  private pauldronL = new THREE.Group();
  private pauldronR = new THREE.Group();
  private waistSkirtGroup = new THREE.Group();
  private beamGroup = new THREE.Group();
  private bladeTrail = new BladeRibbonTrail(14, '#2dd4bf');

  // Lights & Mirror Pedestal
  private rimLight: THREE.PointLight;
  private lanternOrb: THREE.Mesh;
  private floorDisc: THREE.Mesh;

  // Multi-pass Dead Cells Render Targets
  private rtHD: THREE.WebGLRenderTarget;
  private rtPixCol: THREE.WebGLRenderTarget;
  private rtPixNorm: THREE.WebGLRenderTarget;
  private postScene: THREE.Scene;
  private postCam: THREE.OrthographicCamera;
  private postMat: THREE.ShaderMaterial;

  // Scratch vectors & constants (zero per-frame allocs)
  private vA = new THREE.Vector3();
  private vB = new THREE.Vector3();
  private qTmp = new THREE.Quaternion();
  private qParent = new THREE.Quaternion();
  private vAxis = new THREE.Vector3();
  private readonly normBgColor = new THREE.Color(0x8080ff);
  private readonly AXIS_X = new THREE.Vector3(1, 0, 0);
  private readonly AXIS_Y = new THREE.Vector3(0, 1, 0);
  private readonly AXIS_Z = new THREE.Vector3(0, 0, 1);
  private lastTime = 0;

  meta: GlbRigMetadata = { name: 'Đang tải...', boneCount: 0, triangleCount: 0, clipNames: [], hasMixamoRig: false };
  preset: GlbPresetId = 'xbot';
  action: GlbActionId = 'sword';
  channel: GlbViewChannel = 'split';
  pixelH = 128;
  splitPos = 0.5;
  orbitYaw = 0.46;
  orbitPitch = 0.10;
  showSkeleton = false;
  showXianxiaGear = true;
  useBambooHat = false;
  celShadeModel = true;

  onMetaChange?: (meta: GlbRigMetadata) => void;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(canvas.width, canvas.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#070d1c');
    const asp = canvas.width / canvas.height;
    this.perspCam = new THREE.PerspectiveCamera(32, asp, 0.4, 30);
    const orthoH = 1.44;
    this.orthoCam = new THREE.OrthographicCamera(-orthoH * asp, orthoH * asp, orthoH, -orthoH, 0.2, 30);

    this.scene.add(new THREE.HemisphereLight(0xbaf2ef, 0x161b33, 0.96));
    const key = new THREE.DirectionalLight(0xfffbeb, 1.35);
    key.position.set(2.8, 4.5, 3.6);
    this.scene.add(key);

    this.rimLight = new THREE.PointLight(0x38bdf8, 3.8, 7.5);
    this.scene.add(this.rimLight);
    this.lanternOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9 }),
    );
    this.scene.add(this.lanternOrb);

    // Glossy cyan-ringed mirror arena pedestal
    this.floorDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.85, 0.12, 40),
      new THREE.MeshToonMaterial({ color: 0x10203a, gradientMap: this.ramp }),
    );
    this.floorDisc.position.y = -0.06;
    const edgeRing = new THREE.Mesh(
      new THREE.RingGeometry(1.70, 1.77, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
    );
    edgeRing.rotation.x = -Math.PI / 2;
    edgeRing.position.y = 0.064;
    this.floorDisc.add(edgeRing);
    this.scene.add(this.floorDisc);

    this.scene.add(this.modelPivot);
    this.scene.add(this.bladeTrail.mesh);
    this.scene.add(this.beamGroup);

    // Build attachable 3D Xianxia Props, Armor & Weapons (all in 1:1 human meters!)
    this.haloMesh = this.buildXianxiaProps();
    this.capeMesh = this.buildXianxiaCape();

    this.rtHD = new THREE.WebGLRenderTarget(canvas.width, canvas.height, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.rtPixCol = this.makePixelRT(220, 128, true);
    this.rtPixNorm = this.makePixelRT(220, 128, false);

    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postMat = new THREE.ShaderMaterial({
      vertexShader: POST_VERT,
      fragmentShader: GLB_DEADCELLS_FRAG,
      uniforms: {
        tHD: { value: this.rtHD.texture },
        tPixCol: { value: this.rtPixCol.texture },
        tPixDepth: { value: this.rtPixCol.depthTexture },
        tPixNorm: { value: this.rtPixNorm.texture },
        uTexel: { value: new THREE.Vector2(1 / 220, 1 / 128) },
        uLightDir: { value: new THREE.Vector3(0.6, 0.5, 0.6) },
        uSplit: { value: 0.5 },
        uChannel: { value: 1 },
      },
    });
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat));
  }

  private buildXianxiaProps(): THREE.Mesh {
    const mkToon = (hex: string, em = '#000000', ei = 0) =>
      new THREE.MeshToonMaterial({ color: new THREE.Color(hex), gradientMap: this.ramp, emissive: new THREE.Color(em), emissiveIntensity: ei });

    // 1. Ornate 3D Jade-Gold Immortal Sword (1.26m tall, grip at y=0, tip at +Y)
    const bGeo = new THREE.ConeGeometry(0.052, 1.18, 4);
    bGeo.scale(1.3, 1, 0.28);
    const blade = new THREE.Mesh(bGeo, mkToon('#e0f2fe', '#38bdf8', 0.35));
    blade.position.y = 0.66;
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.94, 0.022), new THREE.MeshBasicMaterial({ color: 0x5eead4 }));
    fuller.position.y = 0.56;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.055, 0.064), mkToon('#eab308', '#f59e0b', 0.25));
    guard.position.y = 0.08;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), new THREE.MeshBasicMaterial({ color: 0x2dd4bf }));
    gem.position.set(0, 0.08, 0.036);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.024, 0.26, 8), mkToon('#134e4a'));
    hilt.position.y = -0.06;
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), mkToon('#eab308'));
    pommel.position.y = -0.20;
    this.swordBase.position.set(0, 0.14, 0);
    this.swordTip.position.set(0, 1.24, 0);
    this.swordGroup.add(blade, fuller, guard, gem, hilt, pommel, this.swordBase, this.swordTip);

    // 2. Ornate 3D Golden Spirit Bow + Glowing Energy Bowstring + Arrow
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.66, -0.20),
      new THREE.Vector3(0, 0.36, 0.14),
      new THREE.Vector3(0, 0, 0.02),
      new THREE.Vector3(0, -0.36, 0.14),
      new THREE.Vector3(0, -0.66, -0.20),
    ]);
    const bowLimb = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.024, 8, false), mkToon('#eab308', '#f59e0b', 0.25));
    const strGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.66, -0.20),
      new THREE.Vector3(0, 0, -0.48),
      new THREE.Vector3(0, -0.66, -0.20),
    ]);
    const bowStr = new THREE.Line(strGeo, new THREE.LineBasicMaterial({ color: 0xfef08a }));
    const arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 1.05, 6), new THREE.MeshBasicMaterial({ color: 0x5eead4 }));
    arrow.rotation.x = Math.PI / 2;
    arrow.position.set(0, 0, 0.08);
    this.bowGroup.add(bowLimb, bowStr, arrow);

    // 3. Ornate 3D Dragon Spear
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 2.15, 8), mkToon('#334155'));
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.44, 4), mkToon('#99f6e4', '#2dd4bf', 0.40));
    tip.position.y = 1.24;
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.09, 8), mkToon('#eab308'));
    collar.position.y = 1.00;
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.26, 8), mkToon('#dc2626', '#991b1b', 0.22));
    tassel.position.y = 0.86;
    tassel.rotation.x = Math.PI;
    this.spearBase.position.set(0, 0.72, 0);
    this.spearTip.position.set(0, 1.46, 0);
    this.spearGroup.add(shaft, tip, collar, tassel, this.spearBase, this.spearTip);

    // 4. Immortal Jade Hair Crown & Dark Wuxia Bamboo Hat (`Nón Lá U Minh`)
    const crownBase = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.086, 0.11, 8), mkToon('#eab308', '#f59e0b', 0.25));
    crownBase.position.set(0, 0.21, -0.02);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.30, 6), mkToon('#5eead4', '#2dd4bf', 0.45));
    pin.rotation.z = Math.PI / 2;
    pin.position.set(0, 0.24, -0.02);
    this.crownGroup.add(crownBase, pin);

    const bamboo = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.17, 24), mkToon('#2b211c'));
    bamboo.position.set(0, 0.22, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.415, 0.016, 6, 24), mkToon('#eab308', '#f59e0b', 0.22));
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, 0.135, 0);
    const hatCrown = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 12), mkToon('#eab308'));
    hatCrown.position.set(0, 0.31, 0);
    this.hatGroup.add(bamboo, rim, hatCrown);

    // 5. 3D Crimson-Gold Dragon Pauldrons for Left & Right Shoulders!
    const buildPauldron = (side: 1 | -1): THREE.Group => {
      const g = new THREE.Group();
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.135, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
        mkToon('#b91c1c', '#7f1d1d', 0.18),
      );
      dome.scale.set(1.05, 0.85, 1.15);
      const goldTrim = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.015, 6, 18), mkToon('#eab308', '#f59e0b', 0.2));
      goldTrim.rotation.x = Math.PI / 2;
      goldTrim.position.y = 0.01;
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.16, 4), mkToon('#eab308'));
      fin.position.set(side * 0.08, 0.08, 0);
      fin.rotation.z = -side * 0.65;
      g.add(dome, goldTrim, fin);
      g.position.set(0, 0.05, 0);
      return g;
    };
    this.pauldronL.add(buildPauldron(1));
    this.pauldronR.add(buildPauldron(-1));

    // 6. 3D Jade-Gold Waist Belt + Flowing Martial Tassets (attached to hips!)
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.205, 0.11, 16), mkToon('#eab308', '#b45309', 0.18));
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.045), mkToon('#2dd4bf', '#14b8a6', 0.45));
    buckle.position.set(0, 0, 0.195);
    const frontTab = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.50, 0.025), mkToon('#e2f2ee', '#0f766e', 0.14));
    frontTab.position.set(0, -0.26, 0.175);
    frontTab.rotation.x = -0.14;
    const frontGold = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.05, 0.03), mkToon('#eab308'));
    frontGold.position.set(0, -0.49, 0.21);
    const sideTabL = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.44, 0.22), mkToon('#165e63'));
    sideTabL.position.set(0.20, -0.24, 0);
    sideTabL.rotation.z = 0.16;
    const sideTabR = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.44, 0.22), mkToon('#165e63'));
    sideTabR.position.set(-0.20, -0.24, 0);
    sideTabR.rotation.z = -0.16;
    this.waistSkirtGroup.add(belt, buckle, frontTab, frontGold, sideTabL, sideTabR);

    // 7. 3D Spirit Energy Beam Mesh (for 'beam' action!)
    const beamOuter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.24, 2.8, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    );
    beamOuter.rotation.x = Math.PI / 2;
    beamOuter.position.z = 1.4;
    const beamCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.10, 2.8, 10),
      new THREE.MeshBasicMaterial({ color: 0xe0f2fe }),
    );
    beamCore.rotation.x = Math.PI / 2;
    beamCore.position.z = 1.4;
    const beamOrb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshBasicMaterial({ color: 0x99f6e4 }));
    this.beamGroup.add(beamOuter, beamCore, beamOrb);
    this.beamGroup.visible = false;

    // 8. Rotating Sacred Xianxia Back Halo Ring!
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.020, 6, 32),
      new THREE.MeshBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.88 }),
    );
    const innerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.35, 0.012, 6, 8),
      new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.85 }),
    );
    halo.add(innerRing);
    halo.position.set(0, 0.20, -0.24);
    return halo;
  }

  private buildXianxiaCape(): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(0.66, 1.24, 6, 10);
    geo.translate(0, -0.60, 0);
    const mat = new THREE.MeshToonMaterial({
      color: 0x0f766e,
      gradientMap: this.ramp,
      emissive: 0x0b3b3c,
      emissiveIntensity: 0.22,
      side: THREE.DoubleSide,
    });
    const m = new THREE.Mesh(geo, mat);
    m.position.set(0, 0.18, -0.17);
    return m;
  }

  /** Creates a 1:1-meter child socket inside ANY Mixamo/VRoid/Blender bone (cancels 0.01 cm->m armature scale!) */
  private makeBoneSocket(bone: THREE.Object3D): THREE.Group {
    const ws = new THREE.Vector3();
    bone.getWorldScale(ws);
    const avg = Math.max(0.0001, (ws.x + ws.y + ws.z) / 3);
    const sock = new THREE.Group();
    sock.scale.setScalar(1 / avg);
    bone.add(sock);
    this.attachedGear.push(sock);
    return sock;
  }

  /** Applies a world-space incremental rotation onto ANY Mixamo/custom bone reliably across all .GLB rigs! */
  private rotateBoneWorld(bone: THREE.Bone, worldAxis: THREE.Vector3, angle: number): void {
    if (!bone.parent) return;
    bone.parent.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(this.qParent);
    this.vAxis.copy(worldAxis).applyQuaternion(this.qParent.invert()).normalize();
    this.qTmp.setFromAxisAngle(this.vAxis, angle);
    bone.quaternion.premultiply(this.qTmp);
  }

  private makePixelRT(w: number, h: number, withDepth: boolean): THREE.WebGLRenderTarget {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
    });
    if (withDepth) rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    return rt;
  }

  private ensurePixelSize(pixelH: number, aspect: number): void {
    const pw = Math.max(96, Math.round(pixelH * aspect));
    const ph = Math.max(64, Math.round(pixelH));
    if (this.rtPixCol.width !== pw || this.rtPixCol.height !== ph) {
      this.rtPixCol.dispose();
      this.rtPixNorm.dispose();
      this.rtPixCol = this.makePixelRT(pw, ph, true);
      this.rtPixNorm = this.makePixelRT(pw, ph, false);
      this.postMat.uniforms.tPixCol.value = this.rtPixCol.texture;
      this.postMat.uniforms.tPixDepth.value = this.rtPixCol.depthTexture;
      this.postMat.uniforms.tPixNorm.value = this.rtPixNorm.texture;
      this.postMat.uniforms.uTexel.value.set(1 / pw, 1 / ph);
    }
  }

  private clearActiveModel(): void {
    for (const g of this.attachedGear) g.removeFromParent();
    this.attachedGear = [];
    this.swordGroup.removeFromParent();
    this.spearGroup.removeFromParent();
    this.bowGroup.removeFromParent();
    this.crownGroup.removeFromParent();
    this.hatGroup.removeFromParent();
    this.haloMesh.removeFromParent();
    this.capeMesh.removeFromParent();
    this.pauldronL.removeFromParent();
    this.pauldronR.removeFromParent();
    this.waistSkirtGroup.removeFromParent();

    if (this.skeletonHelper) {
      this.skeletonHelper.removeFromParent();
      this.skeletonHelper = null;
    }
    if (this.activeModel) {
      this.activeModel.removeFromParent();
      this.activeModel = null;
    }
    this.mixer = null;
    this.activeAction = null;
    this.currentClipKey = '';
    this.clips = [];
    this.bones.clear();
    this.bladeTrail.reset();
    this.beamGroup.visible = false;
  }

  async loadPreset(preset: 'xbot' | 'soldier'): Promise<void> {
    this.preset = preset;
    const url = preset === 'xbot' ? './models/Xbot.glb' : './models/Soldier.glb';
    const label = preset === 'xbot' ? 'Xbot.glb (67 Xương Mixamo + Giáp Tiên Hiệp)' : 'Soldier.glb (49 Xương Mixamo Chiến Binh)';
    await this.loadFromUrl(url, label);
  }

  async loadCustomFile(file: File): Promise<void> {
    this.preset = 'custom';
    const url = URL.createObjectURL(file);
    try {
      await this.loadFromUrl(url, `${file.name} (Model .GLB Tự Nạp)`);
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  private async loadFromUrl(url: string, displayName: string): Promise<void> {
    const gltf = await this.loader.loadAsync(url);
    this.clearActiveModel();

    const root = gltf.scene;
    // Soldier.glb faces -Z by default; turn it cleanly toward +Z camera!
    if (this.preset === 'soldier') {
      root.rotation.y = Math.PI;
    }

    // Normalize ANY loaded .glb cleanly to 1.82m tall standing on y=0!
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const targetH = 1.82;
    const sc = size.y > 0.01 ? targetH / size.y : 1;
    root.scale.setScalar(sc);
    root.position.set(-center.x * sc, -box.min.y * sc, -center.z * sc);

    // Count real bones & triangles and map normalized bone names (Mixamo/VRM/Blender friendly!)
    let boneCount = 0;
    let triangleCount = 0;
    root.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        boneCount++;
        const normName = obj.name.toLowerCase().replace(/^mixamorig:?/, '');
        this.bones.set(normName, obj as THREE.Bone);
      }
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.frustumCulled = false;
        const geo = mesh.geometry;
        triangleCount += geo.index ? Math.round(geo.index.count / 3) : Math.round((geo.attributes.position?.count || 0) / 3);

        // Apply crisp Xianxia Jade-Obsidian Cel-Shading onto Xbot so it reads like an Immortal Cultivator!
        if (this.preset === 'xbot' && this.celShadeModel) {
          const isSurface = mesh.name.toLowerCase().includes('surface');
          mesh.material = new THREE.MeshToonMaterial({
            color: new THREE.Color(isSurface ? '#e6f5f0' : '#112c3c'),
            gradientMap: this.ramp,
            emissive: new THREE.Color(isSurface ? '#0f766e' : '#081a28'),
            emissiveIntensity: isSurface ? 0.16 : 0.14,
          });
        } else if (this.celShadeModel && mesh.material) {
          const orig = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
          const map = (orig as THREE.MeshStandardMaterial).map ?? null;
          const col = (orig as THREE.MeshStandardMaterial).color?.clone() ?? new THREE.Color('#dbeafe');
          mesh.material = new THREE.MeshToonMaterial({ color: col, map, gradientMap: this.ramp });
        }
      }
    });

    this.modelPivot.add(root);
    this.activeModel = root;
    root.updateMatrixWorld(true);

    // Attach 3D Xianxia Weapons & Armor via exact 1:1-meter Bone World-Scale Sockets!
    const rHand = this.bones.get('righthand');
    const lHand = this.bones.get('lefthand');
    const headB = this.bones.get('head');
    const spine2 = this.bones.get('spine2') || this.bones.get('spine1') || this.bones.get('spine');
    const hips = this.bones.get('hips');
    const lArmB = this.bones.get('leftarm');
    const rArmB = this.bones.get('rightarm');

    if (rHand) {
      const sock = this.makeBoneSocket(rHand);
      this.swordGroup.position.set(0, 0.08, 0.04);
      this.swordGroup.rotation.set(Math.PI * 0.5, 0, 0);
      sock.add(this.swordGroup);

      this.spearGroup.position.set(0, 0.08, 0.04);
      this.spearGroup.rotation.set(Math.PI * 0.5, 0, 0);
      sock.add(this.spearGroup);
    }
    if (lHand) {
      const sock = this.makeBoneSocket(lHand);
      this.bowGroup.position.set(0, 0.08, 0.05);
      this.bowGroup.rotation.set(0, 0, 0);
      sock.add(this.bowGroup);
    }
    if (headB) {
      const sock = this.makeBoneSocket(headB);
      sock.add(this.crownGroup, this.hatGroup);
    }
    if (spine2) {
      const sock = this.makeBoneSocket(spine2);
      sock.add(this.haloMesh, this.capeMesh);
    }
    if (hips) {
      const sock = this.makeBoneSocket(hips);
      sock.add(this.waistSkirtGroup);
    }
    if (lArmB) {
      const sock = this.makeBoneSocket(lArmB);
      sock.add(this.pauldronL);
    }
    if (rArmB) {
      const sock = this.makeBoneSocket(rArmB);
      sock.add(this.pauldronR);
    }

    this.skeletonHelper = new THREE.SkeletonHelper(root);
    this.skeletonHelper.visible = this.showSkeleton;
    this.scene.add(this.skeletonHelper);

    this.clips = gltf.animations || [];
    this.mixer = new THREE.AnimationMixer(root);
    this.playMatchingClip('idle');

    this.meta = {
      name: displayName,
      boneCount,
      triangleCount,
      clipNames: this.clips.map((c) => c.name),
      hasMixamoRig: Boolean(rHand && spine2),
    };
    this.onMetaChange?.(this.meta);
  }

  private playMatchingClip(want: 'idle' | 'run'): void {
    if (!this.mixer || this.clips.length === 0) return;
    if (this.currentClipKey === want && this.activeAction) return;
    this.currentClipKey = want;
    const clip =
      this.clips.find((c) => c.name.toLowerCase().includes(want)) ||
      this.clips.find((c) => c.name.toLowerCase().includes(want === 'run' ? 'walk' : 'idle')) ||
      this.clips[0];
    const next = this.mixer.clipAction(clip);
    next.reset().play();
    if (this.activeAction && this.activeAction !== next) {
      this.activeAction.crossFadeTo(next, 0.25, false);
    }
    this.activeAction = next;
  }

  /** Applies smooth world-space procedural martial poses directly onto real 67-bone Mixamo skeletons! */
  private applyMartialLayer(time: number): void {
    const rArm = this.bones.get('rightarm');
    const rFore = this.bones.get('rightforearm');
    const lArm = this.bones.get('leftarm');
    const lFore = this.bones.get('leftforearm');
    const spine = this.bones.get('spine2') || this.bones.get('spine1');
    const rHand = this.bones.get('righthand');

    const wantClip = this.action === 'run' ? 'run' : 'idle';
    this.playMatchingClip(wantClip);

    const gearOn = this.showXianxiaGear && this.meta.hasMixamoRig;
    this.swordGroup.visible = gearOn && (this.action === 'sword' || this.action === 'idle' || this.action === 'run');
    this.bowGroup.visible = gearOn && this.action === 'bow';
    this.spearGroup.visible = gearOn && this.action === 'spear';
    this.crownGroup.visible = gearOn && !this.useBambooHat;
    this.hatGroup.visible = gearOn && this.useBambooHat;
    this.haloMesh.visible = gearOn;
    this.capeMesh.visible = gearOn;
    this.pauldronL.visible = gearOn && this.preset === 'xbot';
    this.pauldronR.visible = gearOn && this.preset === 'xbot';
    this.waistSkirtGroup.visible = gearOn && this.preset === 'xbot';
    this.beamGroup.visible = this.action === 'beam';

    // Gentle wind wave on 3D cape vertices + sacred halo rotation
    this.haloMesh.rotation.z = time * 1.4;
    const cPos = this.capeMesh.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cPos.count; i++) {
      const py = cPos.getY(i);
      const px = cPos.getX(i);
      const frac = Math.min(1, Math.max(0, -py / 1.24));
      const windZ = -0.06 - frac * (this.action === 'run' || this.action === 'beam' ? 0.56 : 0.24) + Math.sin(time * 7.2 + py * 5 + px * 4) * 0.08 * frac;
      cPos.setZ(i, windZ);
    }
    cPos.needsUpdate = true;
    this.capeMesh.geometry.computeVertexNormals();

    // Universal World-Space Martial Layer directly on real Mixamo bones!
    if (this.action === 'idle' && rArm && rFore && lArm) {
      const br = Math.sin(time * 2.6);
      this.rotateBoneWorld(rArm, this.AXIS_X, -0.45 + br * 0.06);
      this.rotateBoneWorld(rArm, this.AXIS_Z, -0.22);
      this.rotateBoneWorld(rFore, this.AXIS_X, -0.45);
      this.rotateBoneWorld(lArm, this.AXIS_X, -0.55 - br * 0.06);
      this.rotateBoneWorld(lArm, this.AXIS_Y, -0.35);
      if (lFore) this.rotateBoneWorld(lFore, this.AXIS_X, -0.65);
    } else if (this.action === 'sword' && rArm && rFore && spine) {
      const cyc = (time * 1.25) % 1;
      const swing = Math.sin(cyc * Math.PI * 2);
      this.rotateBoneWorld(spine, this.AXIS_Y, swing * 0.52);
      this.rotateBoneWorld(rArm, this.AXIS_X, -1.45 + swing * 0.65);
      this.rotateBoneWorld(rArm, this.AXIS_Y, 0.35 + swing * 0.95);
      this.rotateBoneWorld(rFore, this.AXIS_X, -0.55);
      if (lArm) {
        this.rotateBoneWorld(lArm, this.AXIS_X, -0.65);
        this.rotateBoneWorld(lArm, this.AXIS_Z, 0.45);
      }
      this.swordGroup.rotation.set(Math.PI * 0.5 + swing * 0.35, 0, 0);
    } else if (this.action === 'bow' && lArm && rArm && rFore && spine) {
      const draw = 0.5 + 0.5 * Math.sin(time * 3.0);
      this.rotateBoneWorld(spine, this.AXIS_Y, -0.55);
      this.rotateBoneWorld(lArm, this.AXIS_X, -1.45);
      this.rotateBoneWorld(lArm, this.AXIS_Y, -0.15);
      this.rotateBoneWorld(rArm, this.AXIS_X, -1.35);
      this.rotateBoneWorld(rArm, this.AXIS_Y, -0.55 - draw * 0.35);
      this.rotateBoneWorld(rFore, this.AXIS_Y, 1.05 + draw * 0.55);
    } else if (this.action === 'spear' && rArm && lArm && spine) {
      const thrust = Math.pow(Math.max(0, Math.sin(time * 4.5)), 2);
      this.rotateBoneWorld(spine, this.AXIS_Y, 0.35 - thrust * 0.65);
      this.rotateBoneWorld(rArm, this.AXIS_X, -1.25 - thrust * 0.32);
      this.rotateBoneWorld(rArm, this.AXIS_Y, 0.25);
      if (rFore) this.rotateBoneWorld(rFore, this.AXIS_X, -0.35);
      this.rotateBoneWorld(lArm, this.AXIS_X, -1.35);
      this.rotateBoneWorld(lArm, this.AXIS_Y, -0.25);
      this.spearGroup.position.set(0, 0.08 + thrust * 0.48, 0.04);
    } else if (this.action === 'beam' && rArm && lArm && spine) {
      this.rotateBoneWorld(spine, this.AXIS_X, 0.14);
      this.rotateBoneWorld(rArm, this.AXIS_X, -1.48);
      this.rotateBoneWorld(rArm, this.AXIS_Y, 0.26);
      this.rotateBoneWorld(lArm, this.AXIS_X, -1.48);
      this.rotateBoneWorld(lArm, this.AXIS_Y, -0.26);
    }

    // Real-World-Space Blade Smear Ribbon & Beam Placement!
    if (this.activeModel) {
      this.activeModel.updateMatrixWorld(true);
      if (this.action === 'beam' && rHand) {
        rHand.getWorldPosition(this.vA);
        const pulse = 0.88 + Math.sin(time * 28) * 0.16;
        this.beamGroup.position.set(0, this.vA.y, this.vA.z + 0.18);
        this.beamGroup.scale.set(pulse, pulse, 1);
      }
      if (this.swordGroup.visible && this.action === 'sword') {
        this.swordBase.getWorldPosition(this.vA);
        this.swordTip.getWorldPosition(this.vB);
        this.bladeTrail.push(this.vA, this.vB, true, '#2dd4bf');
      } else if (this.spearGroup.visible && this.action === 'spear') {
        this.spearBase.getWorldPosition(this.vA);
        this.spearTip.getWorldPosition(this.vB);
        this.bladeTrail.push(this.vA, this.vB, true, '#38bdf8');
      } else {
        this.bladeTrail.reset();
      }
    }
  }

  renderFrame(dt: number, time: number): void {
    this.lastTime = time;
    if (this.mixer) this.mixer.update(dt);
    this.applyMartialLayer(time);

    if (this.skeletonHelper) this.skeletonHelper.visible = this.showSkeleton;

    const lAng = time * 1.5;
    this.rimLight.position.set(Math.cos(lAng) * 2.0, 1.35 + Math.sin(lAng) * 0.35, Math.sin(lAng) * 2.0);
    this.lanternOrb.position.copy(this.rimLight.position);

    const dist = 4.25;
    const cp = Math.max(-0.20, Math.min(0.55, this.orbitPitch));
    const camX = Math.sin(this.orbitYaw) * Math.cos(cp) * dist;
    const camY = 1.00 + Math.sin(cp) * dist;
    const camZ = Math.cos(this.orbitYaw) * Math.cos(cp) * dist;

    this.perspCam.position.set(camX, camY, camZ);
    this.perspCam.lookAt(0, 0.96, 0);
    this.orthoCam.position.set(camX, camY, camZ);
    this.orthoCam.lookAt(0, 0.96, 0);

    const asp = this.perspCam.aspect;
    this.ensurePixelSize(this.pixelH, asp);
    const activeCam = this.channel === 'split' || this.channel === 'hd' ? this.perspCam : this.orthoCam;

    // Pass 1: Full-HD 3D render (for Full 3D HD & Split-Screen Left!)
    if (this.channel === 'split' || this.channel === 'hd') {
      this.floorDisc.visible = true;
      this.lanternOrb.visible = true;
      this.renderer.setRenderTarget(this.rtHD);
      this.renderer.render(this.scene, activeCam);
    }

    // Pass 2: Crisp Low-Res Pixel Color + Depth
    if (this.channel !== 'hd') {
      this.floorDisc.visible = false;
      this.lanternOrb.visible = false;
      this.renderer.setRenderTarget(this.rtPixCol);
      this.renderer.render(this.scene, activeCam);

      // Pass 3: True 3D View-Space Normal Map!
      const prevBg = this.scene.background;
      const prevTrail = this.bladeTrail.mesh.visible;
      const prevBeam = this.beamGroup.visible;
      this.scene.background = this.normBgColor;
      this.bladeTrail.mesh.visible = false;
      this.beamGroup.visible = false;
      this.scene.overrideMaterial = this.normalMat;
      this.renderer.setRenderTarget(this.rtPixNorm);
      this.renderer.render(this.scene, activeCam);
      this.scene.overrideMaterial = null;
      this.bladeTrail.mesh.visible = prevTrail;
      this.beamGroup.visible = prevBeam;
      this.scene.background = prevBg;
    }

    this.postMat.uniforms.uLightDir.value.copy(this.rimLight.position).normalize();
    this.postMat.uniforms.uSplit.value = this.splitPos;
    this.postMat.uniforms.uChannel.value =
      this.channel === 'pixel' ? 0 : (this.channel === 'split' ? 1 : (this.channel === 'normal' ? 2 : 3));

    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCam);
  }

  /** Bakes 8 crisp Dead Cells Pixel Art + 8 Normal Map frames directly from the loaded 67-bone .GLB model! */
  bake8Frames(diffCanvas: HTMLCanvasElement, normCanvas: HTMLCanvasElement): void {
    const frames = 8;
    const cell = 128;
    diffCanvas.width = cell * frames;
    diffCanvas.height = cell;
    normCanvas.width = cell * frames;
    normCanvas.height = cell;
    const dCtx = diffCanvas.getContext('2d')!;
    const nCtx = normCanvas.getContext('2d')!;
    dCtx.imageSmoothingEnabled = false;
    nCtx.imageSmoothingEnabled = false;

    const prevCh = this.channel;
    const prevYaw = this.orbitYaw;
    const prevSkel = this.showSkeleton;
    const prevTime = this.lastTime;
    this.showSkeleton = false;
    this.orbitYaw = 0.55;
    this.orthoCam.zoom = 1.18;
    this.orthoCam.updateProjectionMatrix();

    const srcW = this.renderer.domElement.width;
    const srcH = this.renderer.domElement.height;
    const cropS = Math.min(srcW, srcH);
    const sx = Math.round((srcW - cropS) * 0.5);
    const sy = Math.round((srcH - cropS) * 0.5);

    for (let f = 0; f < frames; f++) {
      const t = f * 0.14;
      this.channel = 'pixel';
      this.renderFrame(0.11, t);
      dCtx.drawImage(this.renderer.domElement, sx, sy, cropS, cropS, f * cell, 0, cell, cell);
      this.channel = 'normal';
      this.renderFrame(0.001, t);
      nCtx.drawImage(this.renderer.domElement, sx, sy, cropS, cropS, f * cell, 0, cell, cell);
    }

    this.orthoCam.zoom = 1.0;
    this.orthoCam.updateProjectionMatrix();
    this.channel = prevCh;
    this.orbitYaw = prevYaw;
    this.showSkeleton = prevSkel;
    // Immediately redraw main canvas back to the user's selected view channel!
    this.renderFrame(0.0001, prevTime);
  }
}
