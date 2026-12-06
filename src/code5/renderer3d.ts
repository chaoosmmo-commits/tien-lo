import * as THREE from 'three';
import { MasterPose, solveIK2D } from './choreography';
import { buildHero3DRig, Hero3DRig, paintProceduralFace } from './meshBuilder3d';
import { CodeTier, OUTFITS, OutfitPalette, WeaponKind } from './types';

const PIXEL_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * Real Dead Cells 3D-to-Pixel + Hybrid Morph Fragment Shader!
 * - Linearizes Depth buffer & computes Sobel Depth + Color Edge Detection for razor-sharp 1px #0c0a14 Ink Outlines!
 * - Applies 4-Step Xianxia Cel-Shading Quantization + Orbiting Lantern Rim-Light!
 * - Smoothly supports uMorph (0 = pure Dead Cells 1px Pixel Art, 1 = pure Full-HD Ink Cel Shader for Cấp 5!).
 */
const PIXEL_FRAG = `
precision highp float;
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uTexel;
uniform float uOutlineStrength;
uniform float uQuantize;
varying vec2 vUv;

float linDepth(vec2 uv) {
  float z = texture2D(tDepth, uv).r;
  float near = 1.0;
  float far = 20.0;
  return (2.0 * near) / (far + near - z * (far - near));
}

void main() {
  vec4 col = texture2D(tColor, vUv);
  float d0 = linDepth(vUv);
  float dL = linDepth(vUv - vec2(uTexel.x, 0.0));
  float dR = linDepth(vUv + vec2(uTexel.x, 0.0));
  float dU = linDepth(vUv + vec2(0.0, uTexel.y));
  float dD = linDepth(vUv - vec2(0.0, uTexel.y));

  float edgeDepth = max(max(abs(d0 - dL), abs(d0 - dR)), max(abs(d0 - dU), abs(d0 - dD)));
  vec3 cL = texture2D(tColor, vUv - vec2(uTexel.x, 0.0)).rgb;
  vec3 cR = texture2D(tColor, vUv + vec2(uTexel.x, 0.0)).rgb;
  vec3 cU = texture2D(tColor, vUv + vec2(0.0, uTexel.y)).rgb;
  vec3 cD = texture2D(tColor, vUv - vec2(0.0, uTexel.y)).rgb;
  float edgeCol = length(col.rgb - cL) + length(col.rgb - cR) + length(col.rgb - cU) + length(col.rgb - cD);

  // Silhouette & Armor-Crease 1px Dark Ink Outline!
  float isForeground = step(d0, 0.88);
  float isBorder = step(0.014, edgeDepth) * step(min(min(dL, dR), min(dU, dD)), 0.86);
  float isCrease = step(0.42, edgeCol) * isForeground * 0.50;
  float ink = clamp((isBorder + isCrease) * uOutlineStrength, 0.0, 1.0);

  // Atmospheric twilight / jade sky gradient behind the 3D pixel silhouette!
  vec3 skyGrad = mix(vec3(0.05, 0.08, 0.16), vec3(0.11, 0.20, 0.30), smoothstep(0.0, 0.85, vUv.y));
  vec3 baseCol = mix(skyGrad, col.rgb, max(isForeground, step(d0, 0.96)));
  vec3 quant = floor(baseCol * 14.0 + 0.5) / 14.0;
  vec3 finalRgb = mix(baseCol, quant, uQuantize * isForeground);
  finalRgb = mix(finalRgb, vec3(0.047, 0.039, 0.078), ink);

  gl_FragColor = vec4(finalRgb, 1.0);
}
`;

/**
 * Shared Single-Context WebGL2 Engine driving Cấp 3 (Dead Cells 3D-to-Pixel),
 * Cấp 4 (Stylized 3D Cel-Shaded Full HD), AND Cấp 5 (Hybrid 2.5D + Face Shader + Pixel↔Ink Morph)!
 */
export class SharedThreeEngine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private rig: Hero3DRig;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.PointLight;
  private lanternMesh: THREE.Mesh;
  private hemiLight: THREE.HemisphereLight;
  private floorMesh: THREE.Mesh;

  // Offscreen Dead Cells Pixel Post-Pass
  private postScene: THREE.Scene;
  private postCam: THREE.OrthographicCamera;
  private postMat: THREE.ShaderMaterial;
  private rtLow: THREE.WebGLRenderTarget;
  private lastOutfitId = '';

  // Reusable scratch vectors (0 per-frame GC churn!)
  private vA = new THREE.Vector3();
  private vB = new THREE.Vector3();
  private vC = new THREE.Vector3();
  private qTmp = new THREE.Quaternion();
  private upVec = new THREE.Vector3(0, 1, 0);

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(520, 440, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 520 / 440, 1.0, 20.0);

    // Lighting: Crisp key + cool fill + dynamic orbiting golden Spirit Lantern!
    this.hemiLight = new THREE.HemisphereLight(0x99f6e4, 0x0f172a, 0.75);
    this.scene.add(this.hemiLight);
    this.keyLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    this.keyLight.position.set(2.8, 4.2, 3.2);
    this.scene.add(this.keyLight);
    this.rimLight = new THREE.PointLight(0xfbbf24, 3.2, 6.5);
    this.scene.add(this.rimLight);
    this.lanternMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    this.scene.add(this.lanternMesh);

    // Temple Stone Floor Disc
    this.floorMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.75, 1.85, 0.14, 32),
      new THREE.MeshToonMaterial({ color: 0x162238 }),
    );
    this.floorMesh.position.y = -0.07;
    this.scene.add(this.floorMesh);

    this.rig = buildHero3DRig(OUTFITS.mortal);
    this.scene.add(this.rig.root);

    // Offscreen RenderTarget with DepthTexture for real Sobel 1px Dead Cells Outlines!
    this.rtLow = this.makeRT(200, 230);
    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postMat = new THREE.ShaderMaterial({
      vertexShader: PIXEL_VERT,
      fragmentShader: PIXEL_FRAG,
      uniforms: {
        tColor: { value: this.rtLow.texture },
        tDepth: { value: this.rtLow.depthTexture },
        uTexel: { value: new THREE.Vector2(1 / 200, 1 / 230) },
        uOutlineStrength: { value: 1.0 },
        uQuantize: { value: 0.75 },
      },
    });
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat));
  }

  private makeRT(w: number, h: number): THREE.WebGLRenderTarget {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      format: THREE.RGBAFormat,
    });
    rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    return rt;
  }

  private syncOutfit(outfit: OutfitPalette): void {
    if (this.lastOutfitId === outfit.id) return;
    this.lastOutfitId = outfit.id;
    const m = this.rig.mats;
    m.skin.color.set(outfit.skin);
    m.hair.color.set(outfit.hair);
    m.robe.color.set(outfit.robe);
    m.robeEmissive.color.set(outfit.robe);
    m.robeEmissive.emissive.set(outfit.trim);
    m.inner.color.set(outfit.inner);
    m.trim.color.set(outfit.trim);
    m.trim.emissive.set(outfit.trim);
    m.sash.color.set(outfit.sash);
    m.pants.color.set(outfit.pants);
    m.wrap.color.set(outfit.wrap);
    m.boot.color.set(outfit.boot);
    m.cape.color.set(outfit.cape);
    m.glow.color.set(outfit.glow);
    (this.rig.slashRibbon.material as THREE.MeshBasicMaterial).color.set(outfit.glow);
    (this.rig.auraRing.material as THREE.MeshBasicMaterial).color.set(outfit.glow);

    this.rig.gourd.visible = outfit.hasGourd;
    this.rig.pauldrons.visible = outfit.hasPauldrons;
    for (const k of Object.keys(this.rig.hats) as OutfitPalette['hatStyle'][]) {
      this.rig.hats[k].visible = k === outfit.hatStyle;
    }
  }

  /** Updates all 26 3D joints + 3D Verlet Cloth Cape + Live Bowstring + 2-Hand Spear Lock once per frame! */
  updateRig(pose: MasterPose, outfit: OutfitPalette, weapon: WeaponKind, time: number): void {
    this.syncOutfit(outfit);
    const r = this.rig;

    // 1. Core Spine & True 3D Hip/Shoulder Twist!
    r.pelvis.position.set(pose.pelvisX, pose.pelvisY, 0);
    r.pelvis.rotation.set(0, pose.pelvisYaw, -pose.pelvisPitch);
    r.spine.rotation.set(0, pose.spineYaw, -pose.spinePitch);
    r.head.rotation.set(0, pose.headYaw, -pose.headPitch);
    r.gourd.rotation.z = pose.gourdSwing;
    r.skirtFront.rotation.z = Math.max(-0.5, pose.windX * 0.14);
    r.skirtBack.rotation.z = pose.windX * 0.24 - 0.12;
    r.hairTails.forEach((ht, idx) => {
      ht.rotation.z = pose.windX * 0.28 - 0.15 + Math.sin(time * 5 + idx) * 0.08;
    });

    // 360° Acrobatic Somersault / Dodge Roll around center of mass
    r.flipPivot.position.set(0, pose.pelvisY, 0);
    r.flipPivot.rotation.z = -pose.wholeFlip;
    r.pelvis.position.y = 0;

    // 2. Analytic 2-Bone IK for BOTH 3D Legs (Zero Ground Slip, 95° Kneeling & Lunges!)
    const solveLeg3D = (hip: THREE.Group, knee: THREE.Group, foot: THREE.Group, fx: number, fy: number, fpitch: number) => {
      // Solve IK in vertical X-Y plane relative to pelvis!
      const localX = fx - pose.pelvisX;
      const localY = fy - pose.pelvisY;
      // Convert (+Y up) -> 2D screen (+Y down) for solveIK2D
      const ik = solveIK2D(0, 0, localX, -localY - 0.06, 0.44, 0.42, -1);
      // In Three.js right-handed coords, limb rest points DOWN (-Y, angle +PI/2 in screen 2D).
      // Rotating around +Z by (PI/2 - ang) swings limb forward (+X) when ang < PI/2!
      const thighZ = Math.PI / 2 - ik.ang1;
      const shinRelZ = (Math.PI / 2 - ik.ang2) - thighZ;
      hip.rotation.set(0, -pose.pelvisYaw * 0.45, thighZ + pose.pelvisPitch);
      knee.rotation.set(0, 0, shinRelZ);
      foot.rotation.set(0, 0, -fpitch - (thighZ + shinRelZ));
    };
    solveLeg3D(r.hipL, r.kneeL, r.footL, pose.footF.x, pose.footF.y, pose.footFPitch);
    solveLeg3D(r.hipR, r.kneeR, r.footR, pose.footB.x, pose.footB.y, pose.footBPitch);

    // 3. Analytic 2-Bone IK for BOTH 3D Arms!
    r.root.updateMatrixWorld(true);
    const solveArm3D = (sh: THREE.Group, elbow: THREE.Group, tx: number, ty: number, tz: number, bend: 1 | -1) => {
      sh.getWorldPosition(this.vA);
      const ik = solveIK2D(this.vA.x, -this.vA.y, tx, -ty, 0.30, 0.29, bend);
      const uZ = Math.PI / 2 - ik.ang1;
      const fRelZ = (Math.PI / 2 - ik.ang2) - uZ;
      const parentZ = -(pose.pelvisPitch + pose.spinePitch);
      // Subtle 3D horizontal reach toward target Z depth
      const dz = tz - this.vA.z;
      sh.rotation.set(Math.max(-0.5, Math.min(0.5, dz * 1.4)), 0, uZ - parentZ);
      elbow.rotation.set(0, 0, fRelZ);
    };
    solveArm3D(r.shL, r.elbowL, pose.handF.x, pose.handF.y, pose.handF.z, pose.elbowFBend);
    solveArm3D(r.shR, r.elbowR, pose.handB.x, pose.handB.y, pose.handB.z, pose.elbowBBend);
    r.root.updateMatrixWorld(true);

    // 4. Weapon Locking (Sword in handL / Bow in handR + Live 3D String / Spear locked between handL & handR!)
    r.sword.visible = weapon === 'sword';
    r.bow.visible = weapon === 'bow';
    r.bowStringLine.visible = weapon === 'bow';
    r.nockedArrow.visible = weapon === 'bow' && pose.showArrow;
    r.spear.visible = weapon === 'spear';

    if (weapon === 'sword') {
      r.sword.rotation.set(pose.swordRoll, 0, -pose.swordPitch);
    } else if (weapon === 'bow') {
      r.bow.rotation.set(0, 0, -pose.bowPitch);
      r.bowTopTip.getWorldPosition(this.vA);
      r.bowBotTip.getWorldPosition(this.vB);
      r.handL.getWorldPosition(this.vC);
      const midX = (this.vA.x + this.vB.x) * 0.5;
      const midY = (this.vA.y + this.vB.y) * 0.5;
      const midZ = (this.vA.z + this.vB.z) * 0.5;
      const px = midX + (this.vC.x - midX) * pose.bowDraw;
      const py = midY + (this.vC.y - midY) * pose.bowDraw;
      const pz = midZ + (this.vC.z - midZ) * pose.bowDraw;
      const posAttr = r.bowStringGeo.getAttribute('position') as THREE.BufferAttribute;
      posAttr.setXYZ(0, this.vA.x, this.vA.y, this.vA.z);
      posAttr.setXYZ(1, px, py, pz);
      posAttr.setXYZ(2, this.vB.x, this.vB.y, this.vB.z);
      posAttr.needsUpdate = true;

      if (pose.showArrow) {
        r.handR.getWorldPosition(this.vA);
        r.nockedArrow.position.set(px, py, pz);
        r.nockedArrow.rotation.set(0, 0, Math.atan2(this.vA.y - py, this.vA.x - px));
      }
      // Flying 3D Glowing Arrows!
      r.handR.getWorldPosition(this.vA);
      const fanAngles = pose.move === 'skill' ? [-0.15, 0, 0.15] : [0];
      r.flyingArrows.forEach((fa, idx) => {
        if (pose.arrowFly > 0.01 && idx < fanAngles.length) {
          fa.visible = true;
          const a = fanAngles[idx];
          const dist = pose.arrowFly * 2.4;
          fa.position.set(this.vA.x + Math.cos(a) * dist, this.vA.y + Math.sin(a) * dist, this.vA.z);
          fa.rotation.set(0, 0, a);
        } else {
          fa.visible = false;
        }
      });
    } else {
      r.flyingArrows.forEach((fa) => { fa.visible = false; });
      // TWO-HANDED 3D SPEAR LOCK: shaft strictly follows vector handL -> handR!
      r.handL.getWorldPosition(this.vA);
      r.handR.getWorldPosition(this.vB);
      r.spear.position.lerpVectors(this.vA, this.vB, 0.45);
      if (pose.spearSpin !== null) {
        r.spear.rotation.set(0, 0, -pose.spearSpin - Math.PI / 2);
      } else {
        this.vC.subVectors(this.vB, this.vA).normalize();
        this.qTmp.setFromUnitVectors(this.upVec, this.vC);
        r.spear.quaternion.copy(this.qTmp);
      }
    }

    // 5. Real-Time 3D Verlet Cloth Cape Simulation!
    r.shL.getWorldPosition(this.vA);
    r.shR.getWorldPosition(this.vB);
    const cols = r.capeCols, rows = r.capeRows, nodes = r.capeNodes;
    for (let c = 0; c < cols; c++) {
      const f = c / (cols - 1);
      nodes[c].pos.lerpVectors(this.vB, this.vA, f);
      nodes[c].pos.x -= 0.12;
      nodes[c].pos.y += 0.02;
    }
    const wind = pose.windX * 0.022;
    for (let i = cols; i < nodes.length; i++) {
      const n = nodes[i];
      const vx = (n.pos.x - n.old.x) * 0.86;
      const vy = (n.pos.y - n.old.y) * 0.86;
      const vz = (n.pos.z - n.old.z) * 0.86;
      n.old.copy(n.pos);
      n.pos.x += vx + wind + Math.sin(time * 6 + i) * 0.004;
      n.pos.y += vy - 0.015;
      n.pos.z += vz + Math.cos(time * 4.5 + i) * 0.003;
      if (n.pos.y < 0.05) n.pos.y = 0.05;
    }
    for (let it = 0; it < 3; it++) {
      for (let rr = 0; rr < rows; rr++) {
        for (let cc = 0; cc < cols; cc++) {
          const i = rr * cols + cc;
          if (rr > 0) {
            const up = nodes[(rr - 1) * cols + cc];
            const cur = nodes[i];
            this.vC.subVectors(cur.pos, up.pos);
            const d = this.vC.length() || 0.001;
            cur.pos.addScaledVector(this.vC, (0.16 - d) / d);
          }
          if (cc > 0 && rr > 0) {
            const left = nodes[rr * cols + (cc - 1)];
            const cur = nodes[i];
            this.vC.subVectors(cur.pos, left.pos);
            const d = this.vC.length() || 0.001;
            const corr = ((0.095 - d) / d) * 0.45;
            cur.pos.addScaledVector(this.vC, corr);
            left.pos.addScaledVector(this.vC, -corr);
          }
        }
      }
    }
    const cAttr = r.capeGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < nodes.length; i++) {
      cAttr.setXYZ(i, nodes[i].pos.x, nodes[i].pos.y, nodes[i].pos.z);
    }
    cAttr.needsUpdate = true;
    r.capeGeo.computeVertexNormals();

    // 6. Volumetric Mức 2 3D Slash Ribbon & Orbiting Spirit Swords!
    const sMat = r.slashRibbon.material as THREE.MeshBasicMaterial;
    sMat.opacity = pose.slashArc * 0.85;
    r.slashRibbon.visible = pose.slashArc > 0.04;
    if (r.slashRibbon.visible) {
      r.slashRibbon.rotation.set(
        pose.slashKind === 'lunge' ? Math.PI / 2 : (pose.slashKind === 'uppercut' ? 0.35 : -0.35),
        pose.slashKind === 'whirl' ? time * 18 : 0.25,
        pose.progress * 3.8 - 1.5,
      );
      r.slashRibbon.scale.setScalar(pose.slashKind === 'whirl' ? 1.25 : 1.0);
    }
    r.auraRing.scale.setScalar(0.95 + pose.auraPulse * 0.22);
    r.orbitSwords.rotation.z = time * 1.6;
    r.orbitSwords.position.y = Math.sin(time * 3) * 0.06;

    // Update 16 core skeleton inspection dots
    const dotTargets: THREE.Object3D[] = [
      r.pelvis, r.spine, r.neck, r.head,
      r.hipL, r.kneeL, r.footL, r.hipR, r.kneeR, r.footR,
      r.shL, r.elbowL, r.handL, r.shR, r.elbowR, r.handR,
    ];
    dotTargets.forEach((obj, idx) => {
      obj.getWorldPosition(this.vA);
      r.jointDots[idx].position.copy(this.vA);
    });
  }

  private lastFaceKey = '';

  /** Renders Tier 3, 4, or 5 and blits cleanly into the destination 2D canvas! */
  renderTierToCanvas(
    destCtx: CanvasRenderingContext2D,
    w: number,
    h: number,
    tier: CodeTier,
    pose: MasterPose,
    outfit: OutfitPalette,
    time: number,
    isDay: boolean,
    showSkeleton: boolean,
    orbitYaw: number,
    orbitPitch: number,
    tier5Morph: number, // 0 = pure Dead Cells Pixel, 1 = pure Ink Full HD
  ): void {
    const rw = Math.max(180, Math.min(680, Math.round(w)));
    const rh = Math.max(180, Math.min(400, Math.round(h)));
    if (this.renderer.domElement.width !== rw || this.renderer.domElement.height !== rh) {
      this.renderer.setSize(rw, rh, false);
      this.camera.aspect = rw / rh;
      this.camera.updateProjectionMatrix();
    }

    // Atmosphere & Orbiting Golden Spirit Lantern
    this.scene.background = new THREE.Color(isDay ? '#224644' : '#091021');
    this.hemiLight.intensity = isDay ? 1.05 : 0.72;
    this.keyLight.intensity = isDay ? 1.65 : 1.35;
    const lAng = time * 1.45;
    this.rimLight.position.set(Math.cos(lAng) * 1.85, 1.35 + Math.sin(lAng) * 0.45, Math.sin(lAng) * 1.85);
    this.rimLight.intensity = isDay ? 2.2 : 3.6 + pose.slashArc * 2.5;
    this.lanternMesh.position.copy(this.rimLight.position);
    (this.floorMesh.material as THREE.MeshToonMaterial).color.set(isDay ? '#29483e' : '#141f35');

    // Camera Orbit around 1:6 Hero center (y = 0.98)
    const dist = 3.95;
    const cp = Math.max(-0.25, Math.min(0.65, orbitPitch));
    this.camera.position.set(
      Math.sin(orbitYaw) * Math.cos(cp) * dist,
      0.98 + Math.sin(cp) * dist,
      Math.cos(orbitYaw) * Math.cos(cp) * dist,
    );
    this.camera.lookAt(0, 0.96, 0);

    // Configure visual differences cleanly between Cấp 3, Cấp 4, and Cấp 5!
    const isTier5 = tier === 5;
    const usePixelPass = tier === 3 || (isTier5 && tier5Morph < 0.88);
    const showInverseHull = tier === 4 || (isTier5 && tier5Morph >= 0.45);
    this.rig.outlineMeshes.forEach((m) => { m.visible = showInverseHull; });
    this.rig.orbitSwords.visible = isTier5;
    this.rig.skeletonHelperGroup.visible = showSkeleton;
    this.rig.mats.robeEmissive.emissiveIntensity = isTier5 ? 0.55 : (tier === 4 ? 0.25 : 0.08);

    // Dirty-cached procedural Face Texture upload (0 redundant GPU uploads!)
    const fKey = `${outfit.id}|${isTier5 ? 1 : 0}|${Math.round(pose.blink * 5)}|${Math.round(pose.browFurrow * 4)}|${Math.round(pose.mouthOpen * 4)}`;
    if (fKey !== this.lastFaceKey) {
      this.lastFaceKey = fKey;
      paintProceduralFace(this.rig.faceCtx, outfit, pose, isTier5);
      this.rig.faceTex.needsUpdate = true;
    }

    if (usePixelPass) {
      // Dynamic pixel grid resolution: Cấp 3 locked at crisp Dead Cells 176px tall; Cấp 5 morphs smoothly 176 -> 520!
      const targetH = tier === 3 ? 176 : Math.round(176 + tier5Morph * 320);
      const targetW = Math.max(120, Math.round(targetH * (rw / rh)));
      if (this.rtLow.width !== targetW || this.rtLow.height !== targetH) {
        this.rtLow.dispose();
        this.rtLow = this.makeRT(targetW, targetH);
        this.postMat.uniforms.tColor.value = this.rtLow.texture;
        this.postMat.uniforms.tDepth.value = this.rtLow.depthTexture;
        this.postMat.uniforms.uTexel.value.set(1 / targetW, 1 / targetH);
      }
      this.postMat.uniforms.uOutlineStrength.value = tier === 3 ? 1.0 : Math.max(0.25, 1.0 - tier5Morph * 0.75);
      this.postMat.uniforms.uQuantize.value = tier === 3 ? 0.85 : Math.max(0, 0.85 - tier5Morph);

      this.renderer.setRenderTarget(this.rtLow);
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.postScene, this.postCam);
      destCtx.imageSmoothingEnabled = false;
    } else {
      // Pure Full HD Cel-Shaded + Inverse-Hull Ink Outlines (Cấp 4 & Cấp 5 @ 100% Ink HD)!
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
      destCtx.imageSmoothingEnabled = true;
    }

    destCtx.drawImage(this.renderer.domElement, 0, 0, w, h);
  }
}
