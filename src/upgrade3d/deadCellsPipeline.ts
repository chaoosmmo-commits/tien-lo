import * as THREE from 'three';
import { computeMasterPose, MasterPose } from '../code5/choreography';
import { MOVE_DURATIONS, MoveId, OUTFITS, OutfitPalette, WeaponKind } from '../code5/types';
import { Motion48Controller } from './motion48';
import { buildSkinnedHero48, SkinnedHero48, UpgradeStage } from './skinnedHero';

export type PixelChannel = 'pixel' | 'split' | 'normal';

const POST_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * True Dead Cells 3D-to-Pixel + Normal Map + Live Split-Screen Wipe Shader!
 * - Uses BOTH Depth Silhouette Edge (1px crisp #0b0914 outline) AND Normal Crease Edge (subtle armor fold lines)!
 * - Applies Normal-Driven Dynamic Rim-Light + 4x4 Bayer Subtle Dither!
 * - Supports uChannel: 0 = Final Pixel Art, 1 = Live Split-Screen (3D 4.2 HD Left ↔ Dead Cells Pixel Right), 2 = Raw Normal Map!
 */
const DEADCELLS_FRAG = `
precision highp float;
uniform sampler2D tHD;
uniform sampler2D tPixCol;
uniform sampler2D tPixDepth;
uniform sampler2D tPixNorm;
uniform vec2 uTexel;
uniform vec3 uLightDir;
uniform float uSplit;
uniform int uChannel;
uniform float uIsDay;
varying vec2 vUv;

float bayer4(vec2 p) {
  vec2 m = mod(floor(p), 4.0);
  int idx = int(m.x) + int(m.y) * 4;
  float val = 0.0;
  if (idx == 0) val = 0.0; else if (idx == 1) val = 8.0; else if (idx == 2) val = 2.0; else if (idx == 3) val = 10.0;
  else if (idx == 4) val = 12.0; else if (idx == 5) val = 4.0; else if (idx == 6) val = 14.0; else if (idx == 7) val = 6.0;
  else if (idx == 8) val = 3.0; else if (idx == 9) val = 11.0; else if (idx == 10) val = 1.0; else if (idx == 11) val = 9.0;
  else if (idx == 12) val = 15.0; else if (idx == 13) val = 7.0; else if (idx == 14) val = 13.0; else val = 5.0;
  return (val / 16.0) - 0.5;
}

void main() {
  // Snap UV to exact pixel texel centers for razor-crisp Dead Cells look!
  vec2 pxCoord = floor(vUv / uTexel);
  vec2 snapUv = (pxCoord + 0.5) * uTexel;

  vec4 pCol = texture2D(tPixCol, snapUv);
  float d0 = texture2D(tPixDepth, snapUv).r;
  vec3 n0 = texture2D(tPixNorm, snapUv).rgb * 2.0 - 1.0;

  // Channel 2: Pure 3D View-Space Normal Map (Dead Cells lighting pass!)
  if (uChannel == 2) {
    vec3 nVis = d0 < 0.995 ? texture2D(tPixNorm, snapUv).rgb : vec3(0.5, 0.5, 1.0);
    gl_FragColor = vec4(nVis, 1.0);
    return;
  }

  // Neighbor sampling for 1px Silhouette & Smart Inner Normal Creases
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
  float outerOutline = step(0.985, d0) * step(minNd, 0.982); // 1px crisp dark silhouette border!

  // Smart Normal Crease Line (darkens cloth/armor seams by 48%, never makes face muddy!)
  float normDiff = (1.0 - dot(n0, nL)) + (1.0 - dot(n0, nR)) + (1.0 - dot(n0, nU)) + (1.0 - dot(n0, nD));
  float innerCrease = step(0.75, normDiff) * isFg;

  // Normal-Driven Dynamic Rim-Light from orbiting lantern + subtle Bayer 4x4 dither!
  float rim = clamp(dot(normalize(n0), normalize(uLightDir)), 0.0, 1.0);
  float dither = bayer4(pxCoord) * 0.045;
  vec3 skyBot = mix(vec3(0.04, 0.07, 0.14), vec3(0.24, 0.44, 0.48), uIsDay);
  vec3 skyTop = mix(vec3(0.10, 0.17, 0.29), vec3(0.48, 0.72, 0.74), uIsDay);
  vec3 sky = mix(skyBot, skyTop, smoothstep(0.0, 0.9, snapUv.y));

  vec3 shaded = pCol.rgb + vec3(0.18, 0.15, 0.08) * step(0.68, rim + dither) * isFg;
  shaded = floor(shaded * 14.0 + 0.5) / 14.0;
  shaded = mix(shaded, shaded * 0.45, innerCrease * 0.72);
  vec3 pixelFinal = mix(sky, shaded, isFg);
  pixelFinal = mix(pixelFinal, vec3(0.045, 0.035, 0.08), outerOutline);

  if (uChannel == 1) {
    // Live Split-Screen Wipe: Left = 48-Bone 3D Full HD (4.2), Right = Dead Cells Pixel Art (4.3)!
    vec3 hdCol = texture2D(tHD, vUv).rgb;
    float divider = smoothstep(0.004, 0.0, abs(vUv.x - uSplit));
    vec3 mixed = vUv.x < uSplit ? hdCol : pixelFinal;
    mixed = mix(mixed, vec3(0.99, 0.88, 0.28), divider);
    gl_FragColor = vec4(mixed, 1.0);
    return;
  }

  gl_FragColor = vec4(pixelFinal, 1.0);
}
`;

export class DeadCellsUpgradeEngine {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  perspCam: THREE.PerspectiveCamera;
  orthoCam: THREE.OrthographicCamera;
  hero: SkinnedHero48;
  motion: Motion48Controller;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.PointLight;
  private lanternOrb: THREE.Mesh;
  private floorDisc: THREE.Mesh;
  private normalMat = new THREE.MeshNormalMaterial();

  private rtHD: THREE.WebGLRenderTarget;
  private rtPixCol: THREE.WebGLRenderTarget;
  private rtPixNorm: THREE.WebGLRenderTarget;
  private postScene: THREE.Scene;
  private postCam: THREE.OrthographicCamera;
  private postMat: THREE.ShaderMaterial;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(canvas.width, canvas.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    const asp = canvas.width / canvas.height;
    this.perspCam = new THREE.PerspectiveCamera(32, asp, 0.8, 22);
    const orthoH = 1.42;
    this.orthoCam = new THREE.OrthographicCamera(-orthoH * asp, orthoH * asp, orthoH, -orthoH, 0.5, 20);

    this.hemiLight = new THREE.HemisphereLight(0x99f6e4, 0x0f172a, 0.80);
    this.scene.add(this.hemiLight);
    this.keyLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    this.keyLight.position.set(2.8, 4.2, 3.2);
    this.scene.add(this.keyLight);
    this.rimLight = new THREE.PointLight(0xfbbf24, 3.6, 7.0);
    this.scene.add(this.rimLight);
    this.lanternOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    this.scene.add(this.lanternOrb);

    this.floorDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.85, 1.95, 0.14, 36),
      new THREE.MeshToonMaterial({ color: 0x162238 }),
    );
    this.floorDisc.position.y = -0.07;
    this.scene.add(this.floorDisc);

    this.hero = buildSkinnedHero48(OUTFITS.mortal);
    this.scene.add(this.hero.root);
    this.motion = new Motion48Controller();

    this.rtHD = new THREE.WebGLRenderTarget(canvas.width, canvas.height, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.rtPixCol = this.makePixelRT(220, 128, true);
    this.rtPixNorm = this.makePixelRT(220, 128, false);

    this.postScene = new THREE.Scene();
    this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.postMat = new THREE.ShaderMaterial({
      vertexShader: POST_VERT,
      fragmentShader: DEADCELLS_FRAG,
      uniforms: {
        tHD: { value: this.rtHD.texture },
        tPixCol: { value: this.rtPixCol.texture },
        tPixDepth: { value: this.rtPixCol.depthTexture },
        tPixNorm: { value: this.rtPixNorm.texture },
        uTexel: { value: new THREE.Vector2(1 / 220, 1 / 128) },
        uLightDir: { value: new THREE.Vector3(0.6, 0.5, 0.6) },
        uSplit: { value: 0.5 },
        uChannel: { value: 0 },
        uIsDay: { value: 0 },
      },
    });
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat));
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
    const ph = Math.max(80, Math.round(pixelH));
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

  renderFrame(
    pose: MasterPose,
    outfit: OutfitPalette,
    weapon: WeaponKind,
    stage: UpgradeStage,
    channel: PixelChannel,
    pixelH: number,
    splitPos: number,
    orbitYaw: number,
    orbitPitch: number,
    isDay: boolean,
    showSkeleton: boolean,
    dt: number,
    time: number,
  ): void {
    this.motion.step(this.hero, pose, outfit, weapon, stage, dt, time);

    const bgHex = isDay ? '#568d94' : '#080e1d';
    this.scene.background = new THREE.Color(bgHex);
    this.hemiLight.intensity = isDay ? 0.88 : 0.72;
    this.keyLight.intensity = isDay ? 1.24 : 1.14;
    (this.floorDisc.material as THREE.MeshToonMaterial).color.set(isDay ? '#366155' : '#141f35');

    const lAng = time * 1.4;
    this.rimLight.position.set(Math.cos(lAng) * 1.9, 1.35 + Math.sin(lAng) * 0.45, Math.sin(lAng) * 1.9);
    this.rimLight.intensity = isDay ? 1.8 : 3.2 + pose.slashArc * 2.0;
    this.lanternOrb.position.copy(this.rimLight.position);

    const dist = 4.15;
    const cp = Math.max(-0.22, Math.min(0.58, orbitPitch));
    const camX = Math.sin(orbitYaw) * Math.cos(cp) * dist;
    const camY = 0.98 + Math.sin(cp) * dist;
    const camZ = Math.cos(orbitYaw) * Math.cos(cp) * dist;

    this.perspCam.position.set(camX, camY, camZ);
    this.perspCam.lookAt(0, 0.96, 0);
    this.orthoCam.position.set(camX, camY, camZ);
    this.orthoCam.lookAt(0, 0.96, 0);

    // Stage 4.0, 4.1, 4.2 -> Pure Full-HD 3D Render!
    if (stage !== '4.3') {
      this.motion.applyStageVisibility(this.hero, stage, true, showSkeleton);
      this.floorDisc.visible = true;
      this.lanternOrb.visible = true;
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.perspCam);
      return;
    }

    // === STAGE 4.3: PUSH 48-BONE 3D 4.2 -> DEAD CELLS PIXEL ART + NORMAL MAP! ===
    const asp = this.perspCam.aspect;
    this.ensurePixelSize(pixelH, asp);
    const activeCam = channel === 'split' ? this.perspCam : this.orthoCam;

    // If Split-Screen Wipe, render full HD 4.2 first into rtHD!
    if (channel === 'split') {
      this.motion.applyStageVisibility(this.hero, '4.2', true, showSkeleton);
      this.floorDisc.visible = true;
      this.lanternOrb.visible = true;
      this.renderer.setRenderTarget(this.rtHD);
      this.renderer.render(this.scene, activeCam);
    }

    // Pixel Pass A: Clean Color + Depth (without inverse-hull outlines so GLSL draws true 1px outline!)
    this.motion.applyStageVisibility(this.hero, '4.3', false, showSkeleton);
    this.floorDisc.visible = false; // Keep pixel silhouette crisp & clean against sky gradient!
    this.lanternOrb.visible = false;
    this.renderer.setRenderTarget(this.rtPixCol);
    this.renderer.render(this.scene, activeCam);

    // Pixel Pass B: View-Space 3D Normal Map (exact Dead Cells lighting pass!)
    const prevBg = this.scene.background;
    this.scene.background = new THREE.Color(0x8080ff);
    const prevTrail = this.hero.bladeTrail.mesh.visible;
    const prevRing = this.hero.auraRing.visible;
    this.hero.bladeTrail.mesh.visible = false;
    this.hero.auraRing.visible = false;
    this.scene.overrideMaterial = this.normalMat;
    this.renderer.setRenderTarget(this.rtPixNorm);
    this.renderer.render(this.scene, activeCam);
    this.scene.overrideMaterial = null;
    this.hero.bladeTrail.mesh.visible = prevTrail;
    this.hero.auraRing.visible = prevRing;
    this.scene.background = prevBg;

    // Composite Final Dead Cells Pixel / Split / Normal Output!
    this.postMat.uniforms.uLightDir.value.copy(this.rimLight.position).normalize();
    this.postMat.uniforms.uSplit.value = splitPos;
    this.postMat.uniforms.uChannel.value = channel === 'pixel' ? 0 : (channel === 'split' ? 1 : 2);
    this.postMat.uniforms.uIsDay.value = isDay ? 1.0 : 0.0;

    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCam);
  }

  /**
   * Live 1-Click Dead Cells Sprite Sheet Baker!
   * Steps the 48-bone 3D hero across 8 exact animation keyframes and outputs BOTH
   * an 8-frame Crisp Pixel Art Diffuse Sheet AND an 8-frame Normal Map Sheet!
   */
  bake8FrameSheet(
    diffuseCanvas: HTMLCanvasElement,
    normalCanvas: HTMLCanvasElement,
    move: MoveId,
    outfit: OutfitPalette,
    weapon: WeaponKind,
    pixelH: number,
    isDay: boolean,
  ): void {
    const frames = 8;
    const cell = 128;
    diffuseCanvas.width = cell * frames;
    diffuseCanvas.height = cell;
    normalCanvas.width = cell * frames;
    normalCanvas.height = cell;
    const dCtx = diffuseCanvas.getContext('2d')!;
    const nCtx = normalCanvas.getContext('2d')!;
    dCtx.imageSmoothingEnabled = false;
    nCtx.imageSmoothingEnabled = false;
    dCtx.clearRect(0, 0, diffuseCanvas.width, diffuseCanvas.height);
    nCtx.clearRect(0, 0, normalCanvas.width, normalCanvas.height);

    const dur = MOVE_DURATIONS[move];
    const srcW = this.renderer.domElement.width;
    const srcH = this.renderer.domElement.height;
    const cropS = Math.min(srcW, srcH);
    const sx = Math.round((srcW - cropS) * 0.5);
    const sy = Math.round((srcH - cropS) * 0.5);

    this.hero.bladeTrail.reset();
    this.orthoCam.zoom = 1.24;
    this.orthoCam.updateProjectionMatrix();

    for (let f = 0; f < frames; f++) {
      const t = (f / frames) * dur;
      const pose = computeMasterPose(weapon, move, t, t);
      // Warm up spring & cloth 2 steps for crisp frame silhouette
      this.motion.step(this.hero, pose, outfit, weapon, '4.3', 0.016, t);
      this.renderFrame(pose, outfit, weapon, '4.3', 'pixel', pixelH, 0.5, 0.22, 0.08, isDay, false, 0.001, t);
      dCtx.drawImage(this.renderer.domElement, sx, sy, cropS, cropS, f * cell, 0, cell, cell);

      this.renderFrame(pose, outfit, weapon, '4.3', 'normal', pixelH, 0.5, 0.22, 0.08, isDay, false, 0.001, t);
      nCtx.drawImage(this.renderer.domElement, sx, sy, cropS, cropS, f * cell, 0, cell, cell);
    }

    this.orthoCam.zoom = 1.0;
    this.orthoCam.updateProjectionMatrix();
  }
}
