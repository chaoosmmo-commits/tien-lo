import {
  GearSetId, getCape, getEyeColor, getHairColor, getMark, getSkin, getWeapon, HeroConfig,
} from './catalog';
import { ActionState } from './physics';

interface PartMeta {
  file: string;
  w: number;
  h: number;
  ox: number;
  oy: number;
}

interface WeaponMeta {
  file: string;
  w: number;
  h: number;
  gripX: number;
  gripY: number;
}

interface Manifest {
  canvas: { w: number; h: number; footY: number; centerX: number };
  joints: Record<string, [number, number]>;
  head: { base: PartMeta };
  hats: Record<GearSetId, PartMeta>;
  tops: Record<GearSetId, { torso: PartMeta; armFront: PartMeta; armBack: PartMeta }>;
  bottoms: Record<GearSetId, { legFront: PartMeta; legBack: PartMeta }>;
  weapons: Record<string, WeaponMeta>;
}

interface VerletNode {
  x: number;
  y: number;
  ox: number;
  oy: number;
}

function makeChain(n: number, x: number, y: number): VerletNode[] {
  return Array.from({ length: n }, (_, i) => ({ x: x - i * 8, y: y + i * 6, ox: x - i * 8, oy: y + i * 6 }));
}

function stepChain(chain: VerletNode[], ax: number, ay: number, segLen: number, windX: number, gravY: number): void {
  chain[0].x = ax;
  chain[0].y = ay;
  for (let i = 1; i < chain.length; i++) {
    const p = chain[i];
    const vx = (p.x - p.ox) * 0.84;
    const vy = (p.y - p.oy) * 0.84;
    p.ox = p.x;
    p.oy = p.y;
    p.x += vx + windX;
    p.y += vy + gravY;
  }
  for (let it = 0; it < 3; it++) {
    chain[0].x = ax;
    chain[0].y = ay;
    for (let i = 1; i < chain.length; i++) {
      const a = chain[i - 1], b = chain[i];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const diff = (d - segLen) / d;
      b.x -= dx * diff;
      b.y -= dy * diff;
    }
  }
}

function loadImg(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = url;
  });
}

export class Hd2dPuppetRenderer {
  private manifest: Manifest | null = null;
  private images = new Map<string, HTMLImageElement>();
  ready = false;

  // Cached recolored head (rebuilt only when skin/hair/eyes/mark changes — 0 FPS cost!)
  private tintedHead = document.createElement('canvas');
  private headCacheKey = '';

  // Verlet physics chains in 224x300 puppet local space
  private capeA = makeChain(7, 88, 86);
  private capeB = makeChain(7, 94, 94);
  private hairTail = makeChain(6, 94, 42);

  async init(): Promise<void> {
    const res = await fetch('./sprites/hd2d/manifest.json');
    const m: Manifest = await res.json();
    this.manifest = m;

    const files = new Set<string>([m.head.base.file]);
    for (const v of Object.values(m.hats)) files.add(v.file);
    for (const v of Object.values(m.tops)) {
      files.add(v.torso.file); files.add(v.armFront.file); files.add(v.armBack.file);
    }
    for (const v of Object.values(m.bottoms)) {
      files.add(v.legFront.file); files.add(v.legBack.file);
    }
    for (const v of Object.values(m.weapons)) files.add(v.file);

    await Promise.all(
      Array.from(files).map(async (fn) => {
        const im = await loadImg(`./sprites/hd2d/${fn}`);
        this.images.set(fn, im);
      }),
    );
    this.ready = true;
  }

  private ensureTintedHead(cfg: HeroConfig): HTMLCanvasElement | null {
    if (!this.manifest) return null;
    const key = `${cfg.skin}|${cfg.hairColor}|${cfg.eyeStyle}|${cfg.eyeColor}|${cfg.mark}`;
    if (key === this.headCacheKey) return this.tintedHead;
    this.headCacheKey = key;

    const meta = this.manifest.head.base;
    const src = this.images.get(meta.file);
    if (!src) return null;

    this.tintedHead.width = meta.w;
    this.tintedHead.height = meta.h;
    const ctx = this.tintedHead.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, meta.w, meta.h);
    ctx.drawImage(src, 0, 0);

    const img = ctx.getImageData(0, 0, meta.w, meta.h);
    const d = img.data;
    const skin = getSkin(cfg.skin);
    const hair = getHairColor(cfg.hairColor);

    // Reference mortal skin midtone from Ảnh 2: [226, 166, 128]
    const sr = skin.rgb[0] / 226;
    const sg = skin.rgb[1] / 166;
    const sb = skin.rgb[2] / 128;

    const neckOx = meta.ox;
    const neckOy = meta.oy;
    // Eye box in trimmed head coordinates (protects sclera & brows from skin/hair recolor!)
    const exL = this.manifest.joints.eyeLeft[0] - (108 - neckOx);
    const eyL = this.manifest.joints.eyeLeft[1] - (66 - neckOy);
    const exR = this.manifest.joints.eyeRight[0] - (108 - neckOx);
    const eyR = this.manifest.joints.eyeRight[1] - (66 - neckOy);

    for (let y = 0; y < meta.h; y++) {
      for (let x = 0; x < meta.w; x++) {
        const i = (y * meta.w + x) * 4;
        if (d[i + 3] < 40) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const luma = (r * 0.3 + g * 0.59 + b * 0.11);

        // Protect pure 1px black ink outline
        if (luma < 24) continue;
        // Protect eye area sclera
        const inEye = y >= eyL - 3 && y <= eyL + 3 && x >= exL - 4 && x <= exR + 4;
        if (inEye && r > 175 && g > 175 && b > 175) continue;

        // Skin classification (warm orange/peach hue)
        const isSkin = r > g + 8 && r - b > 20 && r > 105;
        if (isSkin && cfg.skin !== 'natural') {
          d[i] = Math.min(255, Math.round(r * sr));
          d[i + 1] = Math.min(255, Math.round(g * sg));
          d[i + 2] = Math.min(255, Math.round(b * sb));
          continue;
        }

        // Hair classification (neutral dark blue-grey/charcoal outside skin & eyes)
        const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
        const isHair = !isSkin && !inEye && maxC - minC < 45 && luma >= 24 && luma <= 145;
        if (isHair && cfg.hairColor !== 'black') {
          // Remap original hair brightness (24..135) onto target 3-tone hair palette!
          const t = Math.max(0, Math.min(1, (luma - 28) / 88));
          const c0 = t < 0.5 ? hair.sh : hair.mid;
          const c1 = t < 0.5 ? hair.mid : hair.hi;
          const f = t < 0.5 ? t * 2 : (t - 0.5) * 2;
          d[i] = Math.round(c0[0] + (c1[0] - c0[0]) * f);
          d[i + 1] = Math.round(c0[1] + (c1[1] - c0[1]) * f);
          d[i + 2] = Math.round(c0[2] + (c1[2] - c0[2]) * f);
        }
      }
    }
    ctx.putImageData(img, 0, 0);

    // Paint customized Eye Color & Eye Style cleanly onto both eye sockets!
    const ec = getEyeColor(cfg.eyeColor);
    const drawEye = (cx: number, cy: number) => {
      const rx = Math.round(cx), ry = Math.round(cy);
      if (cfg.eyeStyle === 'calm') {
        ctx.fillStyle = '#18141c';
        ctx.fillRect(rx - 2, ry, 5, 1);
        ctx.fillStyle = ec.col;
        ctx.fillRect(rx - 1, ry + 1, 3, 1);
        return;
      }
      if (cfg.eyeColor !== 'ink' || cfg.eyeStyle !== 'default') {
        ctx.fillStyle = ec.col;
        ctx.fillRect(rx - 1, ry - 1, 3, 2);
        ctx.fillStyle = cfg.eyeStyle === 'fierce' ? '#fef08a' : ec.hi;
        ctx.fillRect(rx, ry - 1, 1, 1);
        if (cfg.eyeStyle === 'phoenix') {
          ctx.fillStyle = '#14121a';
          ctx.fillRect(rx - 3, ry - 2, 2, 1);
        } else if (cfg.eyeStyle === 'sharp') {
          ctx.fillStyle = '#14121a';
          ctx.fillRect(rx - 2, ry - 2, 5, 1);
        }
      }
    };
    drawEye(exL, eyL);
    drawEye(exR, eyR);

    // Paint Forehead Cultivation Mark!
    const mark = getMark(cfg.mark);
    if (mark.id !== 'none') {
      const mx = Math.round(this.manifest.joints.mark[0] - (108 - neckOx));
      const my = Math.round(this.manifest.joints.mark[1] - (66 - neckOy));
      ctx.fillStyle = mark.col;
      if (mark.id === 'dot') {
        ctx.fillRect(mx, my - 1, 2, 3);
      } else if (mark.id === 'lotus') {
        ctx.fillRect(mx - 1, my, 4, 2);
        ctx.fillRect(mx, my - 2, 2, 4);
      } else if (mark.id === 'bolt') {
        ctx.fillRect(mx, my - 2, 2, 2);
        ctx.fillRect(mx - 1, my, 3, 2);
      } else {
        ctx.fillRect(mx - 1, my, 4, 2);
      }
      ctx.fillStyle = mark.glow;
      ctx.fillRect(mx, my, 1, 1);
    }

    return this.tintedHead;
  }

  private drawPart(
    ctx: CanvasRenderingContext2D,
    meta: PartMeta,
    x: number,
    y: number,
    rot = 0,
    customCanvas?: HTMLCanvasElement,
  ): void {
    const img = customCanvas ?? this.images.get(meta.file);
    if (!img) return;
    ctx.save();
    ctx.translate(x, y);
    if (rot !== 0) ctx.rotate(rot);
    ctx.drawImage(img, -meta.ox, -meta.oy);
    ctx.restore();
  }

  private drawVerletHairAndCape(
    ctx: CanvasRenderingContext2D,
    cfg: HeroConfig,
    neckX: number,
    neckY: number,
    shX: number,
    shY: number,
    vx: number,
    vy: number,
    facing: 1 | -1,
    time: number,
  ): void {
    const localWind = -Math.max(-6, Math.min(8, (vx * facing) / 42 + 1.8 + Math.sin(time * 5.2) * 1.1));
    const localGrav = Math.max(-2.5, Math.min(4.2, 1.8 - vy / 160));
    stepChain(this.capeA, shX - 6, shY + 2, 14, localWind * 0.9, localGrav * 0.85);
    stepChain(this.capeB, shX + 2, shY + 8, 14.5, localWind * 0.82, localGrav * 0.95);
    stepChain(this.hairTail, neckX - 12, neckY - 28, 11, localWind * 0.8, localGrav * 0.75);

    const drawPolyline = (pts: VerletNode[], col: string, width: number, outline = true) => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (outline) {
        ctx.strokeStyle = '#0d0b10';
        ctx.lineWidth = width + 4;
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
      }
      ctx.strokeStyle = col;
      ctx.lineWidth = width;
      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
    };

    // 1. Physics Cape / Silk Ribbon behind body
    const cape = getCape(cfg.cape);
    if (cape.style === 'cape' || cape.style === 'tattered') {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(this.capeA[0].x, this.capeA[0].y);
      for (let i = 1; i < this.capeA.length; i++) ctx.lineTo(this.capeA[i].x, this.capeA[i].y);
      for (let i = this.capeB.length - 1; i >= 0; i--) ctx.lineTo(this.capeB[i].x, this.capeB[i].y);
      ctx.closePath();
      ctx.fillStyle = cape.mid;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#0d0b10';
      ctx.stroke();
      // Trim edge at bottom
      const tA = this.capeA[this.capeA.length - 1];
      const tB = this.capeB[this.capeB.length - 1];
      ctx.strokeStyle = cape.trim;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(tA.x, tA.y); ctx.lineTo(tB.x, tB.y); ctx.stroke();
      ctx.restore();
    } else if (cape.style === 'ribbon') {
      drawPolyline(this.capeA, cape.mid, 8, true);
      drawPolyline(this.capeA, cape.hi, 3, false);
    }

    // 2. Flowing Verlet Hair Tail for ponytail / flowing / wild!
    if (cfg.hairStyle !== 'bun') {
      const hc = getHairColor(cfg.hairColor);
      const midHex = `rgb(${hc.mid[0]},${hc.mid[1]},${hc.mid[2]})`;
      const hiHex = `rgb(${hc.hi[0]},${hc.hi[1]},${hc.hi[2]})`;
      const w = cfg.hairStyle === 'flowing' ? 16 : (cfg.hairStyle === 'wild' ? 14 : 9);
      drawPolyline(this.hairTail, midHex, w, true);
      drawPolyline(this.hairTail.slice(0, 4), hiHex, Math.max(3, w * 0.35), false);
    }
  }

  render(
    ctx: CanvasRenderingContext2D,
    cfg: HeroConfig,
    action: ActionState,
    actionTime: number,
    time: number,
    footScreenX: number,
    footScreenY: number,
    scale: number,
    facing: 1 | -1,
    vx: number,
    vy: number,
    alpha = 1,
  ): void {
    if (!this.ready || !this.manifest) return;
    const m = this.manifest;
    const topSet = m.tops[cfg.top];
    const botSet = m.bottoms[cfg.bottom];
    const headCanvas = this.ensureTintedHead(cfg);

    // 60 FPS Articulated Skeletal Pose Parameters (in 224x300 puppet coordinates!)
    let bobY = Math.sin(time * 3.8) * 2.2;
    let bodyLean = 0;
    let headNod = Math.sin(time * 3.8 - 0.5) * 0.03;
    let legFAng = 0, legBAng = 0;
    let armFAng = 0, armBAng = 0;
    let wpnTilt = 0.85;
    let wholeSpin = 0;
    let spinCenterY = 175;

    if (action === 'run') {
      const p = time * 12.2;
      const s = Math.sin(p);
      bobY = -Math.abs(s) * 9 - 2;
      bodyLean = 0.16;
      headNod = -0.08;
      legFAng = s * 0.52;
      legBAng = -s * 0.52;
      armFAng = 0.38 - s * 0.28;
      armBAng = -0.35 + s * 0.35;
      wpnTilt = 1.65; // Trailing heroic Xianxia sword angle while sprinting!
    } else if (action === 'jump' || action === 'doubleJump') {
      bobY = -8;
      bodyLean = 0.10;
      legFAng = -0.32;
      legBAng = 0.28;
      armFAng = -0.55;
      armBAng = -0.75;
      if (action === 'doubleJump' && actionTime < 0.30) {
        wholeSpin = (actionTime / 0.30) * Math.PI * 2;
      }
    } else if (action === 'fall') {
      bobY = -4;
      bodyLean = -0.05;
      legFAng = 0.18;
      legBAng = -0.22;
      armFAng = -0.95;
      armBAng = -0.95;
    } else if (action === 'wallSlide') {
      bodyLean = -0.12;
      legFAng = -0.25;
      legBAng = 0.2;
      armFAng = 0.45;
      armBAng = -1.25;
    } else if (action === 'roll') {
      const p = Math.min(1, actionTime / 0.34);
      bobY = 38;
      bodyLean = 0.45;
      legFAng = -0.55;
      legBAng = 0.55;
      wholeSpin = p * Math.PI * 2;
      spinCenterY = 195;
    } else if (action === 'attack1') {
      // Overhead Dead Cells Cleave!
      const p = Math.min(1, actionTime / 0.24);
      const e = 1 - Math.pow(1 - p, 3);
      bodyLean = -0.14 + e * 0.36;
      legFAng = 0.28; legBAng = -0.32;
      armFAng = -2.45 + e * 2.15;
      armBAng = 0.55;
      wpnTilt = 1.55;
    } else if (action === 'attack2') {
      // Reverse Rising Slash!
      const p = Math.min(1, actionTime / 0.24);
      const e = 1 - Math.pow(1 - p, 3);
      bodyLean = 0.22 - e * 0.18;
      legFAng = 0.32; legBAng = -0.26;
      armFAng = -0.15 - e * 2.15;
      armBAng = 0.65;
      wpnTilt = 1.45;
    } else if (action === 'attack3' || action === 'skill') {
      // Deep Piercing Finisher Thrust!
      const p = Math.min(1, actionTime / (action === 'skill' ? 0.44 : 0.34));
      bodyLean = 0.30;
      bobY = 8;
      legFAng = 0.42; legBAng = -0.45;
      armFAng = -1.52 + Math.sin(p * Math.PI) * 0.12;
      armBAng = 0.85;
      wpnTilt = 3.09; // Locks sword/spear razor-horizontal forward!
    } else if (action === 'parry') {
      bodyLean = -0.08;
      armFAng = -1.18;
      armBAng = -0.45;
      wpnTilt = 0.65;
    }

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(footScreenX), Math.round(footScreenY));
    ctx.scale(facing * scale, scale);
    // Align canonical foot line (y=284) & centerX (111) to (0, 0)
    ctx.translate(-m.canvas.centerX, -m.canvas.footY);

    if (wholeSpin !== 0) {
      ctx.translate(m.canvas.centerX, spinCenterY);
      ctx.rotate(wholeSpin);
      ctx.translate(-m.canvas.centerX, -spinCenterY);
    }

    const [waistX, waistY] = m.joints.waist;
    const [neckX, neckY] = m.joints.neck;
    const [shFX, shFY] = m.joints.shoulderFront;
    const [shBX, shBY] = m.joints.shoulderBack;
    const [hipFX, hipFY] = m.joints.hipFront;
    const [hipBX, hipBY] = m.joints.hipBack;

    // Step Verlet cloth/hair behind character
    this.drawVerletHairAndCape(
      ctx, cfg,
      neckX + bodyLean * 50, neckY + bobY,
      shFX + bodyLean * 35, shFY + bobY,
      vx, vy, facing, time,
    );

    // 1. Back Arm (rotated around torso lean + back shoulder)
    ctx.save();
    ctx.translate(waistX, waistY + bobY);
    ctx.rotate(bodyLean);
    this.drawPart(ctx, topSet.armBack, shBX - waistX, shBY - waistY, armBAng);

    // Subtle Living Spirit Root Flame floating above mortal's bare outstretched palm when unarmed!
    if (cfg.weapon === 'none' && action === 'idle') {
      const fx = m.joints.handBack[0] - waistX + 1;
      const fy = m.joints.handBack[1] - waistY - 26 + Math.sin(time * 4.5) * 4;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, 15);
      fg.addColorStop(0, 'rgba(236, 253, 245, 0.95)');
      fg.addColorStop(0.4, 'rgba(52, 211, 153, 0.72)');
      fg.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(fx, fy, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(Math.round(fx - 2), Math.round(fy - 3), 4, 6);
      ctx.fillStyle = '#6ee7b7';
      ctx.fillRect(Math.round(fx - 1), Math.round(fy - 7 + Math.sin(time * 9) * 2), 2, 4);
      ctx.restore();
    }
    ctx.restore();

    // 2. Back Leg & Front Leg (pivoted at hips)
    this.drawPart(ctx, botSet.legBack, hipBX, hipBY + bobY * 0.45, legBAng);
    this.drawPart(ctx, botSet.legFront, hipFX, hipFY + bobY * 0.45, legFAng);

    // 3. Upper Body Group (Torso + Head + Hat + Front Arm + Real HD-2D Weapon!)
    ctx.save();
    ctx.translate(waistX, waistY + bobY);
    ctx.rotate(bodyLean);

    // Torso
    this.drawPart(ctx, topSet.torso, 0, 0, 0);

    // Head + Optional Hat
    ctx.save();
    ctx.translate(neckX - waistX, neckY - waistY);
    ctx.rotate(headNod);
    if (headCanvas) this.drawPart(ctx, m.head.base, 0, 0, 0, headCanvas);
    if (!cfg.hideHat && cfg.hat !== 'none') {
      this.drawPart(ctx, m.hats[cfg.hat], 0, 0, 0);
    }
    ctx.restore();

    // Front Arm + Real HD-2D Weapon anchored strictly inside palm socket!
    ctx.save();
    ctx.translate(shFX - waistX, shFY - waistY);
    ctx.rotate(armFAng);

    const wDef = getWeapon(cfg.weapon);
    if (wDef.id !== 'none') {
      const wMeta = m.weapons[wDef.id];
      const wImg = wMeta ? this.images.get(wMeta.file) : undefined;
      if (wMeta && wImg) {
        const handRelX = m.joints.handFront[0] - shFX;
        const handRelY = m.joints.handFront[1] - shFY;
        ctx.save();
        ctx.translate(handRelX, handRelY);
        ctx.rotate(wpnTilt);
        ctx.scale(wDef.scale, wDef.scale);
        ctx.drawImage(wImg, -wMeta.gripX, -wMeta.gripY);
        ctx.restore();
      }
    }
    this.drawPart(ctx, topSet.armFront, 0, 0, 0);
    ctx.restore();

    ctx.restore(); // End upper body
    ctx.restore(); // End hero
  }

  renderPortrait(canvas: HTMLCanvasElement, cfg: HeroConfig): void {
    if (!this.ready || !this.manifest) return;
    const ctx = canvas.getContext('2d')!;
    const w = canvas.width, h = canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);

    const g = ctx.createRadialGradient(w * 0.5, h * 0.35, 6, w * 0.5, h * 0.5, w * 0.72);
    g.addColorStop(0, '#1e3a5f');
    g.addColorStop(1, '#080e1c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    const m = this.manifest;
    const headCanvas = this.ensureTintedHead(cfg);
    const topSet = m.tops[cfg.top];

    ctx.save();
    // Zoom right onto Head + Hat + Upper Robe Collar!
    const sc = 1.25;
    ctx.translate(w * 0.5 - 109 * sc, h * 0.86 - 78 * sc);
    ctx.scale(sc, sc);
    this.drawPart(ctx, topSet.torso, m.joints.waist[0], m.joints.waist[1], 0);
    if (headCanvas) this.drawPart(ctx, m.head.base, m.joints.neck[0], m.joints.neck[1], 0, headCanvas);
    if (!cfg.hideHat && cfg.hat !== 'none') {
      this.drawPart(ctx, m.hats[cfg.hat], m.joints.neck[0], m.joints.neck[1], 0);
    }
    ctx.restore();
  }
}
