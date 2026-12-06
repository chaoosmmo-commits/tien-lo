import * as THREE from 'three';
import { ResolvedHero } from './catalog';
import { ActionState } from './physics';

// =========================================================================
// MỨC 3 — 72×72 3D-TO-PIXEL DEAD CELLS CHÍNH GỐC (SCULPTED 3D XIANXIA RIG)
// Sculpted tapered low-poly anatomy (NOT boxes!) + 4-band Quantized Cel Shader
// + True 3D Normal-Lit Dynamic Point Lights + 1px #0d0b10 Pixel Ink Outline!
// =========================================================================

function createToonGradient(): THREE.DataTexture {
  const data = new Uint8Array([
    52, 54, 72, 255,
    126, 130, 148, 255,
    206, 210, 222, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export class Level3DeadCellsRenderer {
  readonly width = 72;
  readonly height = 72;
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private gradientMap: THREE.DataTexture;

  private ambientLight: THREE.AmbientLight;
  private dirLight: THREE.DirectionalLight;
  private dynLight: THREE.PointLight;
  private rimLight: THREE.DirectionalLight;
  private slashLight: THREE.PointLight;

  // Articulated 3D Character Skeleton
  private rigRoot = new THREE.Group();
  private pelvis = new THREE.Group();
  private torso = new THREE.Group();
  private head = new THREE.Group();
  private hairTailPivot = new THREE.Group();
  private hairTailSeg2 = new THREE.Group();
  private hatGroup = new THREE.Group();
  private capePivot = new THREE.Group();
  private capeSeg1 = new THREE.Group();
  private capeSeg2 = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private forearmR = new THREE.Group();
  private weaponMountR = new THREE.Group();
  private weaponMountL = new THREE.Group();
  private legL = new THREE.Group();
  private shinL = new THREE.Group();
  private legR = new THREE.Group();
  private shinR = new THREE.Group();

  private lastSignature = '';

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
    this.ctx.imageSmoothingEnabled = false;

    this.renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.setPixelRatio(1);
    this.renderer.setClearColor(0x000000, 0);

    this.scene = new THREE.Scene();
    const viewH = 2.68;
    this.camera = new THREE.OrthographicCamera(-viewH * 0.5, viewH * 0.5, viewH * 0.5, -viewH * 0.5, 0.1, 20);
    this.camera.position.set(0.06, 1.06, 5.2);
    this.camera.lookAt(0, 0.98, 0);

    this.gradientMap = createToonGradient();

    this.ambientLight = new THREE.AmbientLight(0x88a4d4, 0.68);
    this.dirLight = new THREE.DirectionalLight(0xfff4d8, 1.38);
    this.dirLight.position.set(2.4, 3.8, 2.8);
    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    this.rimLight.position.set(-2.5, 1.8, -1.6);
    this.dynLight = new THREE.PointLight(0xffb454, 2.6, 6.5);
    this.dynLight.position.set(1.4, 1.4, 1.6);
    this.slashLight = new THREE.PointLight(0x5eead4, 0, 5.8);
    this.slashLight.position.set(1.1, 1.1, 1.1);
    this.scene.add(this.ambientLight, this.dirLight, this.rimLight, this.dynLight, this.slashLight);

    // Wire up Sculpted 3D Skeleton
    this.rigRoot.add(this.pelvis);
    this.pelvis.position.set(0, 0.78, 0);
    this.pelvis.add(this.torso, this.legL, this.legR);

    this.torso.position.set(0, 0.08, 0);
    this.torso.add(this.head, this.armL, this.armR, this.capePivot);

    this.head.position.set(0, 0.66, 0);
    this.head.add(this.hairTailPivot, this.hatGroup);
    this.hairTailPivot.position.set(-0.16, 0.16, 0);
    this.hairTailPivot.add(this.hairTailSeg2);
    this.hairTailSeg2.position.set(-0.04, -0.32, 0);

    this.capePivot.position.set(-0.16, 0.58, 0);
    this.capePivot.add(this.capeSeg1);
    this.capeSeg1.position.set(-0.08, -0.34, 0);
    this.capeSeg1.add(this.capeSeg2);
    this.capeSeg2.position.set(-0.07, -0.36, 0);

    this.armL.position.set(0.03, 0.55, -0.22);
    this.armL.add(this.weaponMountL);
    this.weaponMountL.position.set(0, -0.44, 0);

    this.armR.position.set(0.03, 0.55, 0.22);
    this.armR.add(this.forearmR);
    this.forearmR.position.set(0, -0.24, 0);
    this.forearmR.add(this.weaponMountR);
    this.weaponMountR.position.set(0.03, -0.22, 0);

    this.legL.position.set(0, 0, -0.10);
    this.legL.add(this.shinL);
    this.shinL.position.set(0, -0.36, 0);

    this.legR.position.set(0, 0, 0.10);
    this.legR.add(this.shinR);
    this.shinR.position.set(0, -0.36, 0);

    this.scene.add(this.rigRoot);
  }

  private toonMat(hex: string, emissiveHex?: string, emissiveIntensity = 0): THREE.MeshToonMaterial {
    return new THREE.MeshToonMaterial({
      color: new THREE.Color(hex),
      gradientMap: this.gradientMap,
      emissive: emissiveHex ? new THREE.Color(emissiveHex) : new THREE.Color(0x000000),
      emissiveIntensity,
    });
  }

  private clearMeshes(group: THREE.Group): void {
    for (let i = group.children.length - 1; i >= 0; i--) {
      const ch = group.children[i];
      if (ch instanceof THREE.Mesh) {
        ch.geometry.dispose();
        if (Array.isArray(ch.material)) ch.material.forEach((m) => m.dispose());
        else ch.material.dispose();
        group.remove(ch);
      }
    }
  }

  private place(
    parent: THREE.Group,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    x: number, y: number, z: number,
    rx = 0, ry = 0, rz = 0,
    sx = 1, sy = 1, sz = 1,
  ): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.scale.set(sx, sy, sz);
    parent.add(m);
    return m;
  }

  private rebuildRig(hero: ResolvedHero): void {
    const groups = [
      this.pelvis, this.torso, this.head, this.hairTailPivot, this.hairTailSeg2,
      this.hatGroup, this.capePivot, this.capeSeg1, this.capeSeg2, this.armL,
      this.armR, this.forearmR, this.weaponMountR, this.weaponMountL,
      this.legL, this.shinL, this.legR, this.shinR,
    ];
    groups.forEach((g) => this.clearMeshes(g));

    const isF = hero.cfg.gender === 'female';
    const mSkin = this.toonMat(hero.skin.mid);
    const mHair = this.toonMat(hero.hairCol.mid);
    const mHairHi = this.toonMat(hero.hairCol.hi, hero.hairCol.hi, 0.08);
    const mTop = this.toonMat(hero.top.mid, hero.top.metal ? hero.top.hi : undefined, hero.top.metal ? 0.14 : 0);
    const mTopTrim = this.toonMat(hero.top.trim, hero.top.metal ? hero.top.trim : undefined, 0.25);
    const mBot = this.toonMat(hero.bottom.mid);
    const mBoot = this.toonMat(hero.bottom.boot);

    // 1. Sculpted Tapered Torso (Heroic V-taper for Male, graceful waist for Female!)
    const chestTop = isF ? 0.18 : 0.23;
    const waist = isF ? 0.12 : 0.15;
    this.place(this.torso, new THREE.CylinderGeometry(chestTop, waist, 0.56, 8), mTop, 0, 0.30, 0, 0, 0, 0, 0.9, 1, 1.15);
    // Waist sash + front jade ornament
    this.place(this.torso, new THREE.CylinderGeometry(waist + 0.03, waist + 0.04, 0.11, 8), mTopTrim, 0, 0.06, 0, 0, 0, 0, 0.95, 1, 1.18);
    this.place(this.torso, new THREE.OctahedronGeometry(0.06, 0), this.toonMat('#f8fafc', '#5eead4', 0.45), 0.15, 0.06, 0);
    // Crossed Xianxia Collar & Sash Trim
    this.place(this.torso, new THREE.CylinderGeometry(0.04, 0.04, 0.44, 6), mTopTrim, 0.15, 0.34, 0.04, 0.2, 0, -0.32);
    this.place(this.torso, new THREE.CylinderGeometry(0.07, 0.08, 0.14, 7), mSkin, 0, 0.61, 0);

    // Sculpted Curved Armored Pauldrons & Chest Plate (when armor!)
    if (hero.top.metal) {
      const dome = new THREE.SphereGeometry(0.16, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.65);
      this.place(this.armR, dome, mTopTrim, 0, 0.03, 0.04, 0.2, 0, -0.25, 1.15, 0.9, 1.0);
      this.place(this.armL, dome.clone(), mTopTrim, 0, 0.03, -0.04, -0.2, 0, -0.25, 1.1, 0.85, 0.95);
      this.place(this.torso, new THREE.CylinderGeometry(0.14, 0.10, 0.22, 6), mTopTrim, 0.09, 0.40, 0, 0, 0, -0.15, 0.7, 1, 1.1);
    }

    // 2. Sculpted Cylindrical Limbs, Armored Greaves & Flared Xianxia Robe Skirt
    const addLeg = (legG: THREE.Group, shinG: THREE.Group) => {
      this.place(legG, new THREE.CylinderGeometry(0.095, 0.075, 0.38, 7), mBot, 0, -0.18, 0);
      this.place(shinG, new THREE.CylinderGeometry(0.075, 0.065, 0.26, 7), mBot, 0, -0.13, 0);
      this.place(shinG, new THREE.CapsuleGeometry(0.065, 0.11, 4, 6), mBoot, 0.04, -0.32, 0, 0, 0, Math.PI * 0.48);
    };
    addLeg(this.legL, this.shinL);
    addLeg(this.legR, this.shinR);

    if (hero.bottom.skirt) {
      // Flared pleated lower Xianxia robe cone!
      this.place(this.pelvis, new THREE.CylinderGeometry(waist + 0.02, 0.26, 0.46, 8, 1, false), mBot, -0.01, -0.22, 0, 0, 0, 0, 0.92, 1, 1.05);
      this.place(this.pelvis, new THREE.BoxGeometry(0.04, 0.46, 0.10), mTopTrim, 0.18, -0.24, 0, 0, 0, 0.12);
    }

    // 3. Sculpted Arms & Flared Wide Xianxia Sleeves
    const isWide = hero.top.sleeve === 'wide';
    this.place(this.armL, new THREE.CylinderGeometry(0.07, isWide ? 0.12 : 0.06, 0.40, 7), mTop, 0, -0.19, 0);
    this.place(this.armL, new THREE.SphereGeometry(0.065, 6, 5), mSkin, 0, -0.43, 0);

    this.place(this.armR, new THREE.CylinderGeometry(0.08, 0.065, 0.26, 7), mTop, 0, -0.12, 0);
    this.place(this.forearmR, new THREE.CylinderGeometry(0.065, isWide ? 0.135 : 0.06, 0.25, 7), mTop, 0, -0.11, 0);
    if (isWide) this.place(this.forearmR, new THREE.CylinderGeometry(0.13, 0.14, 0.05, 7), mTopTrim, 0, -0.22, 0);
    this.place(this.forearmR, new THREE.SphereGeometry(0.065, 6, 5), mSkin, 0.02, -0.24, 0);

    // 4. Sculpted Rounded 3D Anime-Xianxia Head + Glowing Eye + Hair!
    this.place(this.head, new THREE.SphereGeometry(0.20, 10, 8), mSkin, 0, 0.18, 0, 0, 0, 0, 0.95, 1.06, 0.96);
    // Crisp side-profile glowing eye & brow
    this.place(this.head, new THREE.SphereGeometry(0.048, 6, 5), this.toonMat('#ffffff', '#ffffff', 0.35), 0.165, 0.18, 0.075, 0, 0, 0, 0.5, 1.1, 1.0);
    this.place(this.head, new THREE.SphereGeometry(0.036, 6, 5), this.toonMat(hero.eyeCol.col, hero.eyeCol.hi, 0.55), 0.18, 0.18, 0.082, 0, 0, 0, 0.5, 1.1, 1.0);
    if (hero.mark.id !== 'none') {
      this.place(this.head, new THREE.OctahedronGeometry(0.038, 0), this.toonMat(hero.mark.col, hero.mark.col, 0.8), 0.185, 0.27, 0);
    }

    // Sculpted Hair Cap + Flowing Swept Locks (NOT cubes!)
    this.place(this.head, new THREE.SphereGeometry(0.22, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.62), mHair, -0.02, 0.20, 0, 0, 0, 0.16);
    this.place(this.head, new THREE.ConeGeometry(0.12, 0.24, 6), mHairHi, 0.14, 0.25, 0.07, 0, 0, -2.5);
    this.place(this.head, new THREE.ConeGeometry(0.12, 0.24, 6), mHair, -0.10, 0.12, 0.12, 0, 0, 2.9);

    if (hero.cfg.hairStyle === 'topknot') {
      this.place(this.head, new THREE.SphereGeometry(0.10, 7, 6), mHairHi, -0.02, 0.45, 0);
      this.place(this.head, new THREE.CylinderGeometry(0.022, 0.022, 0.38, 6), this.toonMat('#2dd4bf', '#5eead4', 0.6), -0.02, 0.44, 0, Math.PI * 0.5, 0, 0);
    } else if (hero.cfg.hairStyle === 'wild') {
      for (let i = 0; i < 4; i++) {
        this.place(this.head, new THREE.ConeGeometry(0.10, 0.30, 5), i % 2 === 0 ? mHair : mHairHi, -0.10 - i * 0.04, 0.30 - i * 0.04, (i - 1.5) * 0.08, 0, 0, 1.1 + i * 0.25);
      }
    } else if (hero.cfg.hairStyle === 'ponytail' || hero.cfg.hairStyle === 'flowing' || hero.cfg.hairStyle === 'twintails') {
      const wTop = hero.cfg.hairStyle === 'flowing' ? 0.16 : 0.09;
      this.place(this.hairTailPivot, new THREE.CylinderGeometry(wTop, wTop * 0.72, 0.36, 7), mHair, -0.03, -0.16, 0, 0, 0, -0.15, 0.85, 1, hero.cfg.hairStyle === 'flowing' ? 1.55 : 0.9);
      this.place(this.hairTailSeg2, new THREE.ConeGeometry(wTop * 0.72, 0.34, 7), mHairHi, -0.03, -0.16, 0, 0, 0, Math.PI - 0.15, 0.85, 1, hero.cfg.hairStyle === 'flowing' ? 1.45 : 0.85);
    }

    // 5. Sculpted 3D Hat / Crown / Conical Bamboo Hat / Plumed Helm
    const h = hero.hat;
    if (h.id === 'crown_jade' || h.id === 'crown_gold') {
      this.place(this.hatGroup, new THREE.CylinderGeometry(0.11, 0.14, 0.18, 6), this.toonMat(h.mid, h.hi, 0.25), -0.01, 0.46, 0);
      this.place(this.hatGroup, new THREE.OctahedronGeometry(0.06, 0), this.toonMat(h.trim, h.trim, 0.65), 0.11, 0.46, 0);
    } else if (h.id === 'bamboo') {
      this.place(this.hatGroup, new THREE.ConeGeometry(0.56, 0.25, 12), this.toonMat(h.mid), 0, 0.41, 0);
      this.place(this.hatGroup, new THREE.CylinderGeometry(0.22, 0.26, 0.06, 10), this.toonMat(h.trim), 0, 0.41, 0);
    } else if (h.id === 'headband') {
      this.place(this.hatGroup, new THREE.TorusGeometry(0.20, 0.042, 6, 12), this.toonMat(h.mid), 0, 0.28, 0, Math.PI * 0.5, 0, 0);
      this.place(this.hatGroup, new THREE.OctahedronGeometry(0.045, 0), this.toonMat(h.trim, h.trim, 0.7), 0.20, 0.28, 0);
    } else if (h.id === 'helm') {
      this.place(this.hatGroup, new THREE.SphereGeometry(0.23, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.65), this.toonMat(h.mid, h.hi, 0.18), 0, 0.22, 0);
      // Sweeping Crimson/Gold War Plume Crest!
      this.place(this.hatGroup, new THREE.ConeGeometry(0.08, 0.38, 6), this.toonMat(h.trim, h.trim, 0.55), -0.06, 0.48, 0, 0, 0, 0.62);
    }

    // 6. Sculpted Flowing 3D Cape / Silk Ribbons / Feathered Spirit Wings!
    const c = hero.cape;
    if (c.style === 'cape' || c.style === 'tattered') {
      const mC = this.toonMat(c.mid);
      const mCT = this.toonMat(c.trim, c.trim, 0.35);
      this.place(this.capePivot, new THREE.CylinderGeometry(0.18, 0.23, 0.38, 6), mC, -0.04, -0.18, 0, 0, 0, -0.15, 0.26, 1, 1.0);
      this.place(this.capeSeg1, new THREE.CylinderGeometry(0.23, 0.27, 0.38, 6), mC, -0.04, -0.18, 0, 0, 0, -0.18, 0.24, 1, 1.05);
      this.place(this.capeSeg2, new THREE.CylinderGeometry(0.27, 0.31, 0.28, 6), mC, -0.03, -0.14, 0, 0, 0, -0.12, 0.22, 1, 1.1);
      this.place(this.capeSeg2, new THREE.CylinderGeometry(0.31, 0.32, 0.06, 6), mCT, -0.04, -0.28, 0, 0, 0, -0.12, 0.26, 1, 1.12);
    } else if (c.style === 'ribbon') {
      const mR = this.toonMat(c.mid, c.hi, 0.55);
      this.place(this.capePivot, new THREE.TorusGeometry(0.32, 0.036, 5, 12, Math.PI * 1.1), mR, -0.16, 0.05, 0.14, 0.3, 0.2, 0.6);
      this.place(this.capeSeg1, new THREE.TorusGeometry(0.28, 0.032, 5, 10, Math.PI), this.toonMat(c.trim, c.trim, 0.65), -0.18, 0.08, -0.14, -0.3, -0.2, -2.4);
    } else if (c.style === 'wings') {
      const mW = this.toonMat(c.mid, c.hi, 0.65);
      const mWT = this.toonMat(c.trim, c.trim, 0.75);
      for (const side of [1, -1]) {
        for (let f = 0; f < 3; f++) {
          const len = 0.68 - f * 0.14;
          this.place(this.capePivot, new THREE.ConeGeometry(0.085, len, 5), f === 0 ? mWT : mW, -0.28 - f * 0.04, 0.22 - f * 0.14, side * (0.14 + f * 0.04), side * 0.28, side * 0.32, 0.95 + f * 0.38, 1.0, 1.0, 0.35);
        }
      }
    }

    // 7. True 3D Beveled Weapons (pointed cleanly along +Y local axis, gripped accurately!)
    const w = hero.weapon;
    const mBlade = this.toonMat(w.blade, w.glow, 0.58);
    const mEdge = this.toonMat(w.edge, w.edge, 0.72);
    const mGuard = this.toonMat(w.guard, w.guard, 0.30);
    const mHilt = this.toonMat(w.hilt);

    const buildBeveledSword = (mount: THREE.Group, bladeLen: number, wide: boolean) => {
      this.place(mount, new THREE.CylinderGeometry(0.032, 0.032, 0.24, 6), mHilt, 0, -0.10, 0);
      this.place(mount, new THREE.BoxGeometry(0.24, 0.055, 0.10), mGuard, 0, 0.04, 0);
      // Diamond-beveled blade body + pointed tip!
      this.place(mount, new THREE.CylinderGeometry(wide ? 0.095 : 0.048, wide ? 0.11 : 0.055, bladeLen * 0.78, 4), mBlade, 0, 0.04 + bladeLen * 0.39, 0, 0, Math.PI * 0.25, 0, 1.0, 1.0, 0.45);
      this.place(mount, new THREE.ConeGeometry(wide ? 0.095 : 0.048, bladeLen * 0.28, 4), mEdge, 0, 0.04 + bladeLen * 0.91, 0, 0, Math.PI * 0.25, 0, 1.0, 1.0, 0.45);
    };

    if (w.kind === 'spear') {
      this.place(this.weaponMountR, new THREE.CylinderGeometry(0.028, 0.028, 1.55, 6), mHilt, 0, 0.24, 0);
      this.place(this.weaponMountR, new THREE.ConeGeometry(0.08, 0.44, 4), mBlade, 0, 1.18, 0, 0, Math.PI * 0.25, 0, 1.0, 1.0, 0.45);
      this.place(this.weaponMountR, new THREE.SphereGeometry(0.075, 6, 5), this.toonMat('#ef4444', '#f87171', 0.45), 0, 0.94, 0);
    } else if (w.kind === 'greatsword') {
      buildBeveledSword(this.weaponMountR, 1.16, true);
    } else if (w.kind === 'dual') {
      buildBeveledSword(this.weaponMountR, 0.80, false);
      buildBeveledSword(this.weaponMountL, 0.74, false);
    } else {
      buildBeveledSword(this.weaponMountR, 0.98, false);
    }
  }

  private addPixelOutline(): void {
    const img = this.ctx.getImageData(0, 0, this.width, this.height);
    const d = img.data;
    const out = new Uint8ClampedArray(d);
    const w = this.width, h = this.height;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        if (d[i + 3] > 35) {
          out[i + 3] = 255;
          continue;
        }
        out[i + 3] = 0;
        if (
          d[((y - 1) * w + x) * 4 + 3] > 90 ||
          d[((y + 1) * w + x) * 4 + 3] > 90 ||
          d[(y * w + x - 1) * 4 + 3] > 90 ||
          d[(y * w + x + 1) * 4 + 3] > 90
        ) {
          out[i] = 13; out[i + 1] = 11; out[i + 2] = 16; out[i + 3] = 255;
        }
      }
    }
    img.data.set(out);
    this.ctx.putImageData(img, 0, 0);
  }

  render(
    hero: ResolvedHero,
    action: ActionState,
    actionTime: number,
    time: number,
    isDay: boolean,
    lightX: number,
    lightY: number,
    lightHex: string,
    lightPower: number,
    slashFlash: number,
    slashHex: string,
  ): HTMLCanvasElement {
    const sig = JSON.stringify(hero.cfg);
    if (sig !== this.lastSignature) {
      this.lastSignature = sig;
      this.rebuildRig(hero);
    }

    this.ambientLight.intensity = isDay ? 1.05 : 0.62;
    this.dirLight.intensity = isDay ? 1.55 : 0.98;
    this.dynLight.position.set(lightX * 2.2, 1.1 + lightY * 1.4, 1.85);
    this.dynLight.color.set(lightHex);
    this.dynLight.intensity = lightPower * 3.1;
    this.slashLight.color.set(slashHex);
    this.slashLight.intensity = slashFlash * 5.6;

    // Heroic Dead Cells 3/4 stance
    this.rigRoot.position.set(0, 0, 0);
    this.rigRoot.rotation.set(0, 0.30, 0);
    this.pelvis.position.set(0, 0.78, 0);
    this.pelvis.rotation.set(0, 0, 0);
    this.torso.rotation.set(0, 0, 0);
    this.head.rotation.set(0, 0, 0);
    this.legL.rotation.set(0, 0, 0); this.shinL.rotation.set(0, 0, 0);
    this.legR.rotation.set(0, 0, 0); this.shinR.rotation.set(0, 0, 0);
    this.armL.rotation.set(0, 0, 0.28);
    this.armR.rotation.set(0, 0, 0.25);
    this.forearmR.rotation.set(0, 0, 0.55);
    // Point sword/spear cleanly forward-upward!
    this.weaponMountR.rotation.set(0, 0, -1.05);
    this.weaponMountL.rotation.set(0, 0, -0.75);

    const capeWave = 0.34 + Math.sin(time * 5.8) * 0.16;
    this.capePivot.rotation.set(0, 0, -capeWave);
    this.capeSeg1.rotation.set(0, 0, -capeWave * 0.65);
    this.capeSeg2.rotation.set(0, 0, -capeWave * 0.55);
    this.hairTailPivot.rotation.set(0, 0, -0.25 - Math.sin(time * 6.2) * 0.14);
    this.hairTailSeg2.rotation.set(0, 0, -0.18 - Math.cos(time * 6.2) * 0.12);

    if (action === 'idle') {
      const b = Math.sin(time * 3.8);
      this.pelvis.position.y = 0.78 + b * 0.03;
      this.torso.rotation.z = -0.05 + b * 0.03;
      this.armR.rotation.z = 0.20 + b * 0.06;
      this.weaponMountR.rotation.z = -1.18;
    } else if (action === 'run') {
      const p = time * 13.0;
      const s = Math.sin(p), c = Math.cos(p);
      this.pelvis.position.y = 0.78 + Math.abs(s) * 0.09;
      this.torso.rotation.z = -0.28;
      this.torso.rotation.y = s * 0.26;
      this.legR.rotation.z = s * 0.92;
      this.shinR.rotation.z = Math.min(0, -c * 0.85 - 0.2);
      this.legL.rotation.z = -s * 0.92;
      this.shinL.rotation.z = Math.min(0, c * 0.85 - 0.2);
      this.armR.rotation.z = -0.55 - s * 0.30;
      this.armL.rotation.z = 0.75 + s * 0.65;
      this.weaponMountR.rotation.z = -1.55;
      this.capePivot.rotation.z = -0.82 - Math.sin(p * 2) * 0.18;
      this.hairTailPivot.rotation.z = -0.78;
    } else if (action === 'jump' || action === 'doubleJump') {
      this.pelvis.position.y = 0.84;
      this.legR.rotation.z = 0.65; this.shinR.rotation.z = -0.95;
      this.legL.rotation.z = -0.35; this.shinL.rotation.z = -0.55;
      this.armR.rotation.z = 0.95; this.armL.rotation.z = -0.7;
      this.capePivot.rotation.z = -0.65;
      if (action === 'doubleJump' && actionTime < 0.30) {
        this.pelvis.rotation.z = -(actionTime / 0.30) * Math.PI * 2;
      }
    } else if (action === 'fall') {
      this.torso.rotation.z = 0.12;
      this.legR.rotation.z = 0.35; this.shinR.rotation.z = -0.45;
      this.legL.rotation.z = -0.45; this.shinL.rotation.z = -0.35;
      this.armR.rotation.z = 2.0; this.armL.rotation.z = 1.7;
      this.capePivot.rotation.z = -1.25;
      this.hairTailPivot.rotation.z = -1.1;
    } else if (action === 'wallSlide') {
      this.torso.rotation.z = 0.18;
      this.torso.rotation.y = -0.35;
      this.legR.rotation.z = 0.55; this.shinR.rotation.z = -0.8;
      this.armL.rotation.z = 2.2;
      this.armR.rotation.z = -0.7;
    } else if (action === 'roll') {
      const p = Math.min(1, actionTime / 0.34);
      this.pelvis.position.y = 0.58;
      this.pelvis.rotation.z = -p * Math.PI * 2;
      this.torso.rotation.z = -0.55;
      this.legR.rotation.z = 1.25; this.shinR.rotation.z = -1.75;
      this.legL.rotation.z = 1.15; this.shinL.rotation.z = -1.65;
      this.armR.rotation.z = 0.85; this.forearmR.rotation.z = 1.2;
    } else if (action === 'attack1') {
      const p = Math.min(1, actionTime / 0.24);
      const e = 1 - Math.pow(1 - p, 3);
      this.torso.rotation.y = -0.65 + e * 1.45;
      this.torso.rotation.z = 0.18 - e * 0.45;
      this.legR.rotation.z = 0.55; this.legL.rotation.z = -0.55;
      this.armR.rotation.z = 2.35 - e * 2.15;
      this.forearmR.rotation.z = 0.25;
      this.weaponMountR.rotation.z = -1.1;
      this.capePivot.rotation.z = -0.98;
    } else if (action === 'attack2') {
      const p = Math.min(1, actionTime / 0.24);
      const e = 1 - Math.pow(1 - p, 3);
      this.torso.rotation.y = 0.75 - e * 1.45;
      this.torso.rotation.z = -0.30 + e * 0.25;
      this.legR.rotation.z = 0.65; this.legL.rotation.z = -0.45;
      this.armR.rotation.z = -0.5 + e * 2.4;
      this.weaponMountR.rotation.z = -0.95;
      this.capePivot.rotation.z = -0.92;
    } else if (action === 'attack3' || action === 'skill') {
      const p = Math.min(1, actionTime / (action === 'skill' ? 0.44 : 0.34));
      this.pelvis.position.y = 0.66;
      this.torso.rotation.z = -0.44;
      this.torso.rotation.y = 0.55 + Math.sin(p * Math.PI) * 0.35;
      this.legR.rotation.z = 0.85; this.shinR.rotation.z = -0.55;
      this.legL.rotation.z = -0.85;
      this.armR.rotation.z = 1.45;
      this.forearmR.rotation.z = 0.08;
      this.weaponMountR.rotation.z = -1.52; // Straight horizontal thrust!
      this.armL.rotation.z = -1.1;
      this.capePivot.rotation.z = -1.2;
    } else if (action === 'parry') {
      this.torso.rotation.z = 0.14;
      this.torso.rotation.y = -0.3;
      this.armR.rotation.z = 1.2;
      this.forearmR.rotation.z = 0.6;
      this.weaponMountR.rotation.z = -0.15;
    }

    this.renderer.render(this.scene, this.camera);
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.ctx.drawImage(this.renderer.domElement, 0, 0);
    this.addPixelOutline();
    return this.canvas;
  }
}
