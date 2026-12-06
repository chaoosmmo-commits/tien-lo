import {
  GearSetId, getCape, getEyeColor, getHairColor, getMark, getSkin, getWeapon, HeroConfig,
} from './catalog';
import { computeRig18Pose, IKChainResult, solve2BoneIK, Vec2 } from './ikRig';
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
  nockTopX?: number;
  nockTopY?: number;
  nockBotX?: number;
  nockBotY?: number;
}

interface TopRigSet {
  chest: PartMeta;
  pelvis: PartMeta;
  upperArmF: PartMeta;
  forearmF: PartMeta;
  upperArmB: PartMeta;
  forearmB: PartMeta;
  gourd: PartMeta | null;
}

interface BottomRigSet {
  thighF: PartMeta;
  shinF: PartMeta;
  footF: PartMeta;
  thighB: PartMeta;
  shinB: PartMeta;
  footB: PartMeta;
}

interface Manifest18 {
  canvas: { w: number; h: number; footY: number; centerX: number };
  joints: Record<string, [number, number]>;
  head: { base: PartMeta };
  hats: Record<GearSetId, PartMeta>;
  tops: Record<GearSetId, TopRigSet>;
  bottoms: Record<GearSetId, BottomRigSet>;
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

function rotPt(ox: number, oy: number, dx: number, dy: number, ang: number): Vec2 {
  const c = Math.cos(ang), s = Math.sin(ang);
  return { x: ox + dx * c - dy * s, y: oy + dx * s + dy * c };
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
  private manifest: Manifest18 | null = null;
  private images = new Map<string, HTMLImageElement>();
  ready = false;

  private tintedHead = document.createElement('canvas');
  private headCacheKey = '';

  private capeA = makeChain(7, 88, 86);
  private capeB = makeChain(7, 94, 94);
  private hairTail = makeChain(6, 94, 42);

  // Rest bone lengths & rest angles derived straight from manifest18.json
  private rest = {
    a1F: { len: 37.3, ang: 1.705 },
    a2F: { len: 38.2, ang: 1.466 },
    a1B: { len: 31.6, ang: 1.249 },
    a2B: { len: 24.2, ang: 0.427 },
    l1F: { len: 58.1, ang: 1.640 },
    l2F: { len: 53.0, ang: 1.590 },
    l1B: { len: 56.1, ang: 1.517 },
    l2B: { len: 50.0, ang: 1.551 },
  };

  async init(): Promise<void> {
    const res = await fetch('./sprites/rig18/manifest18.json');
    const m: Manifest18 = await res.json();
    this.manifest = m;

    const seg = (a: [number, number], b: [number, number]) => ({
      len: Math.hypot(b[0] - a[0], b[1] - a[1]),
      ang: Math.atan2(b[1] - a[1], b[0] - a[0]),
    });
    const j = m.joints;
    this.rest = {
      a1F: seg(j.shoulderF, j.elbowF),
      a2F: seg(j.elbowF, j.wristF),
      a1B: seg(j.shoulderB, j.elbowB),
      a2B: seg(j.elbowB, j.wristB),
      l1F: seg(j.hipF, j.kneeF),
      l2F: seg(j.kneeF, j.ankleF),
      l1B: seg(j.hipB, j.kneeB),
      l2B: seg(j.kneeB, j.ankleB),
    };

    const files = new Set<string>([m.head.base.file]);
    for (const v of Object.values(m.hats)) files.add(v.file);
    for (const v of Object.values(m.tops)) {
      files.add(v.chest.file); files.add(v.pelvis.file);
      files.add(v.upperArmF.file); files.add(v.forearmF.file);
      files.add(v.upperArmB.file); files.add(v.forearmB.file);
      if (v.gourd) files.add(v.gourd.file);
    }
    for (const v of Object.values(m.bottoms)) {
      files.add(v.thighF.file); files.add(v.shinF.file); files.add(v.footF.file);
      files.add(v.thighB.file); files.add(v.shinB.file); files.add(v.footB.file);
    }
    for (const v of Object.values(m.weapons)) files.add(v.file);

    await Promise.all(
      Array.from(files).map(async (fn) => {
        const im = await loadImg(`./sprites/rig18/${fn}`);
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
    const sr = skin.rgb[0] / 226, sg = skin.rgb[1] / 166, sb = skin.rgb[2] / 128;

    const [neckX, neckY] = this.manifest.joints.neck;
    const exL = this.manifest.joints.eyeLeft[0] - (neckX - meta.ox);
    const eyL = this.manifest.joints.eyeLeft[1] - (neckY - meta.oy);
    const exR = this.manifest.joints.eyeRight[0] - (neckX - meta.ox);
    const eyR = this.manifest.joints.eyeRight[1] - (neckY - meta.oy);

    for (let y = 0; y < meta.h; y++) {
      for (let x = 0; x < meta.w; x++) {
        const i = (y * meta.w + x) * 4;
        if (d[i + 3] < 40) continue;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const luma = r * 0.3 + g * 0.59 + b * 0.11;
        if (luma < 24) continue;
        const inEye = y >= eyL - 3 && y <= eyL + 3 && x >= exL - 4 && x <= exR + 4;
        if (inEye && r > 175 && g > 175 && b > 175) continue;

        const isSkin = r > g + 8 && r - b > 20 && r > 105;
        if (isSkin && cfg.skin !== 'natural') {
          d[i] = Math.min(255, Math.round(r * sr));
          d[i + 1] = Math.min(255, Math.round(g * sg));
          d[i + 2] = Math.min(255, Math.round(b * sb));
          continue;
        }
        const maxC = Math.max(r, g, b), minC = Math.min(r, g, b);
        const isHair = !isSkin && !inEye && maxC - minC < 45 && luma >= 24 && luma <= 145;
        if (isHair && cfg.hairColor !== 'black') {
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

    const ec = getEyeColor(cfg.eyeColor);
    const drawEye = (cx: number, cy: number) => {
      const rx = Math.round(cx), ry = Math.round(cy);
      if (cfg.eyeStyle === 'calm') {
        ctx.fillStyle = '#18141c'; ctx.fillRect(rx - 2, ry, 5, 1);
        ctx.fillStyle = ec.col; ctx.fillRect(rx - 1, ry + 1, 3, 1);
        return;
      }
      if (cfg.eyeColor !== 'ink' || cfg.eyeStyle !== 'default') {
        ctx.fillStyle = ec.col; ctx.fillRect(rx - 1, ry - 1, 3, 2);
        ctx.fillStyle = cfg.eyeStyle === 'fierce' ? '#fef08a' : ec.hi;
        ctx.fillRect(rx, ry - 1, 1, 1);
        if (cfg.eyeStyle === 'phoenix') { ctx.fillStyle = '#14121a'; ctx.fillRect(rx - 3, ry - 2, 2, 1); }
        else if (cfg.eyeStyle === 'sharp') { ctx.fillStyle = '#14121a'; ctx.fillRect(rx - 2, ry - 2, 5, 1); }
      }
    };
    drawEye(exL, eyL);
    drawEye(exR, eyR);

    const mark = getMark(cfg.mark);
    if (mark.id !== 'none') {
      const mx = Math.round(this.manifest.joints.mark[0] - (neckX - meta.ox));
      const my = Math.round(this.manifest.joints.mark[1] - (neckY - meta.oy));
      ctx.fillStyle = mark.col;
      if (mark.id === 'dot') ctx.fillRect(mx, my - 1, 2, 3);
      else if (mark.id === 'lotus') { ctx.fillRect(mx - 1, my, 4, 2); ctx.fillRect(mx, my - 2, 2, 4); }
      else if (mark.id === 'bolt') { ctx.fillRect(mx, my - 2, 2, 2); ctx.fillRect(mx - 1, my, 3, 2); }
      else ctx.fillRect(mx - 1, my, 4, 2);
      ctx.fillStyle = mark.glow; ctx.fillRect(mx, my, 1, 1);
    }
    return this.tintedHead;
  }

  private drawPart(
    ctx: CanvasRenderingContext2D,
    meta: PartMeta | null,
    x: number,
    y: number,
    rot = 0,
    customCanvas?: HTMLCanvasElement,
  ): void {
    if (!meta) return;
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
    neckPos: Vec2,
    shFPos: Vec2,
    vx: number,
    vy: number,
    facing: 1 | -1,
    time: number,
  ): void {
    const localWind = -Math.max(-6, Math.min(8, (vx * facing) / 42 + 1.8 + Math.sin(time * 5.2) * 1.1));
    const localGrav = Math.max(-2.5, Math.min(4.2, 1.8 - vy / 160));
    stepChain(this.capeA, shFPos.x - 6, shFPos.y + 2, 14, localWind * 0.9, localGrav * 0.85);
    stepChain(this.capeB, shFPos.x + 2, shFPos.y + 8, 14.5, localWind * 0.82, localGrav * 0.95);
    stepChain(this.hairTail, neckPos.x - 12, neckPos.y - 28, 11, localWind * 0.8, localGrav * 0.75);

    const drawPoly = (pts: VerletNode[], col: string, width: number, outline = true) => {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (outline) {
        ctx.strokeStyle = '#0d0b10'; ctx.lineWidth = width + 4;
        ctx.beginPath(); pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y))); ctx.stroke();
      }
      ctx.strokeStyle = col; ctx.lineWidth = width;
      ctx.beginPath(); pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y))); ctx.stroke();
    };

    const cape = getCape(cfg.cape);
    if (cape.style === 'cape' || cape.style === 'tattered') {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(this.capeA[0].x, this.capeA[0].y);
      for (let i = 1; i < this.capeA.length; i++) ctx.lineTo(this.capeA[i].x, this.capeA[i].y);
      for (let i = this.capeB.length - 1; i >= 0; i--) ctx.lineTo(this.capeB[i].x, this.capeB[i].y);
      ctx.closePath();
      ctx.fillStyle = cape.mid; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#0d0b10'; ctx.stroke();
      const tA = this.capeA[this.capeA.length - 1], tB = this.capeB[this.capeB.length - 1];
      ctx.strokeStyle = cape.trim; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(tA.x, tA.y); ctx.lineTo(tB.x, tB.y); ctx.stroke();
      ctx.restore();
    } else if (cape.style === 'ribbon') {
      drawPoly(this.capeA, cape.mid, 8, true);
      drawPoly(this.capeA, cape.hi, 3, false);
    }

    if (cfg.hairStyle !== 'bun') {
      const hc = getHairColor(cfg.hairColor);
      const midHex = `rgb(${hc.mid[0]},${hc.mid[1]},${hc.mid[2]})`;
      const hiHex = `rgb(${hc.hi[0]},${hc.hi[1]},${hc.hi[2]})`;
      const w = cfg.hairStyle === 'flowing' ? 16 : (cfg.hairStyle === 'wild' ? 14 : 9);
      drawPoly(this.hairTail, midHex, w, true);
      drawPoly(this.hairTail.slice(0, 4), hiHex, Math.max(3, w * 0.35), false);
    }
  }

  private drawBowAndString(
    ctx: CanvasRenderingContext2D,
    wMeta: WeaponMeta,
    wImg: HTMLImageElement,
    wScale: number,
    glow: string,
    bowGrip: Vec2,
    pullHand: Vec2,
    bowAngle: number,
    bowDraw: number,
    showArrow: boolean,
  ): { nockTop: Vec2; nockBot: Vec2; pullPt: Vec2 } {
    // Transform top & bottom bow nock tips into 224x300 local space!
    const ntDx = ((wMeta.nockTopX ?? 4) - wMeta.gripX) * wScale;
    const ntDy = ((wMeta.nockTopY ?? 8) - wMeta.gripY) * wScale;
    const nbDx = ((wMeta.nockBotX ?? 4) - wMeta.gripX) * wScale;
    const nbDy = ((wMeta.nockBotY ?? wMeta.h - 8) - wMeta.gripY) * wScale;
    const nockTop = rotPt(bowGrip.x, bowGrip.y, ntDx, ntDy, bowAngle);
    const nockBot = rotPt(bowGrip.x, bowGrip.y, nbDx, nbDy, bowAngle);

    const midX = (nockTop.x + nockBot.x) * 0.5;
    const midY = (nockTop.y + nockBot.y) * 0.5;
    const pullPt: Vec2 = {
      x: midX + (pullHand.x - midX) * bowDraw,
      y: midY + (pullHand.y - midY) * bowDraw,
    };

    // 1. Draw Bow Body Sprite at Lead Hand (armB.end)
    ctx.save();
    ctx.translate(bowGrip.x, bowGrip.y);
    ctx.rotate(bowAngle);
    ctx.scale(wScale, wScale);
    ctx.drawImage(wImg, -wMeta.gripX, -wMeta.gripY);
    ctx.restore();

    // 2. Draw LIVE TAUT STRETCHING BOWSTRING connecting nockTop -> pullPt -> nockBot!
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0d0b10';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(nockTop.x, nockTop.y);
    ctx.lineTo(pullPt.x, pullPt.y);
    ctx.lineTo(nockBot.x, nockBot.y);
    ctx.stroke();

    ctx.strokeStyle = bowDraw > 0.35 ? '#fef9c3' : '#e2e8f0';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(nockTop.x, nockTop.y);
    ctx.lineTo(pullPt.x, pullPt.y);
    ctx.lineTo(nockBot.x, nockBot.y);
    ctx.stroke();

    // 3. Draw Nocked Glowing Spirit Arrow aligned strictly from pullPt -> bowGrip!
    if (showArrow) {
      const ang = Math.atan2(bowGrip.y - pullPt.y, bowGrip.x - pullPt.x);
      const len = Math.max(72, Math.hypot(bowGrip.x - pullPt.x, bowGrip.y - pullPt.y) + 22);
      ctx.translate(pullPt.x, pullPt.y);
      ctx.rotate(ang);
      // Fletching feathers
      ctx.fillStyle = glow;
      ctx.fillRect(-4, -4, 12, 3);
      ctx.fillRect(-4, 1, 12, 3);
      // Arrow shaft
      ctx.fillStyle = '#0d0b10';
      ctx.fillRect(0, -2.5, len, 5);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(0, -1, len, 2);
      // Luminous Spirit Arrowhead!
      ctx.globalCompositeOperation = 'lighter';
      const ag = ctx.createRadialGradient(len + 6, 0, 1, len + 6, 0, 18);
      ag.addColorStop(0, '#ffffff');
      ag.addColorStop(0.45, glow);
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.arc(len + 6, 0, 18, 0, Math.PI * 2); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(len + 14, 0); ctx.lineTo(len - 2, -5); ctx.lineTo(len + 2, 0); ctx.lineTo(len - 2, 5);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    return { nockTop, nockBot, pullPt };
  }

  private drawSkeletonOverlay(
    ctx: CanvasRenderingContext2D,
    pelvis: Vec2,
    waist: Vec2,
    neck: Vec2,
    headTop: Vec2,
    gourd: Vec2,
    armF: IKChainResult,
    armB: IKChainResult,
    legF: IKChainResult,
    legB: IKChainResult,
  ): void {
    ctx.save();
    const bone = (a: Vec2, b: Vec2, col: string) => {
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.85)';
      ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    };
    const joint = (p: Vec2, col = '#fde047', r = 3.8) => {
      ctx.fillStyle = '#020617';
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 1.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    };
    const ikTarget = (p: Vec2) => {
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 6); ctx.lineTo(p.x + 6, p.y);
      ctx.lineTo(p.x, p.y + 6); ctx.lineTo(p.x - 6, p.y);
      ctx.closePath(); ctx.stroke();
    };

    // Spine & Gourd
    bone(pelvis, waist, '#38bdf8');
    bone(waist, neck, '#38bdf8');
    bone(neck, headTop, '#38bdf8');
    bone(pelvis, gourd, '#f59e0b');
    // Back Arm & Back Leg (dimmer emerald)
    bone(neck, armB.root, '#34d399');
    bone(armB.root, armB.mid, '#34d399');
    bone(armB.mid, armB.end, '#34d399');
    bone(pelvis, legB.root, '#34d399');
    bone(legB.root, legB.mid, '#34d399');
    bone(legB.mid, legB.end, '#34d399');
    // Front Arm & Front Leg (bright cyan)
    bone(neck, armF.root, '#22d3ee');
    bone(armF.root, armF.mid, '#22d3ee');
    bone(armF.mid, armF.end, '#22d3ee');
    bone(pelvis, legF.root, '#22d3ee');
    bone(legF.root, legF.mid, '#22d3ee');
    bone(legF.mid, legF.end, '#22d3ee');

    // All 18 Articulated Joint Dots!
    [pelvis, waist, neck, headTop, gourd,
      armF.root, armF.mid, armF.end,
      armB.root, armB.mid, armB.end,
      legF.root, legF.mid, legF.end,
      legB.root, legB.mid, legB.end,
    ].forEach((p) => joint(p));

    // Red IK End-Effector Diamonds (Wrists & Ankles)
    [armF.end, armB.end, legF.end, legB.end].forEach(ikTarget);
    ctx.restore();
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
    showSkeleton = false,
  ): void {
    if (!this.ready || !this.manifest) return;
    const m = this.manifest;
    const j = m.joints;
    const topSet = m.tops[cfg.top];
    const botSet = m.bottoms[cfg.bottom];
    const wDef = getWeapon(cfg.weapon);
    const headCanvas = this.ensureTintedHead(cfg);

    // 1. Compute 18-Joint Procedural Pose & Forward Kinematics Spine!
    const pose = computeRig18Pose(wDef.weaponClass, action, actionTime, time, vx);
    const pelvis: Vec2 = { x: pose.pelvisX, y: pose.pelvisY };
    const torsoAng = pose.pelvisRot + pose.chestLean;

    const waist = rotPt(pelvis.x, pelvis.y, j.waist[0] - j.pelvis[0], j.waist[1] - j.pelvis[1], pose.pelvisRot);
    const neck = rotPt(waist.x, waist.y, j.neck[0] - j.waist[0], j.neck[1] - j.waist[1], torsoAng);
    const shF = rotPt(waist.x, waist.y, j.shoulderF[0] - j.waist[0], j.shoulderF[1] - j.waist[1], torsoAng);
    const shB = rotPt(waist.x, waist.y, j.shoulderB[0] - j.waist[0], j.shoulderB[1] - j.waist[1], torsoAng);
    const hipF = rotPt(pelvis.x, pelvis.y, j.hipF[0] - j.pelvis[0], j.hipF[1] - j.pelvis[1], pose.pelvisRot);
    const hipB = rotPt(pelvis.x, pelvis.y, j.hipB[0] - j.pelvis[0], j.hipB[1] - j.pelvis[1], pose.pelvisRot);
    const gourdPos = rotPt(pelvis.x, pelvis.y, j.gourd[0] - j.pelvis[0], j.gourd[1] - j.pelvis[1], pose.pelvisRot);

    // 2. Solve Analytic 2-Bone IK for ALL 4 LIMBS (Both Knees & Both Elbows!)
    const legF = solve2BoneIK(hipF.x, hipF.y, pose.ankleF.x, pose.ankleF.y, this.rest.l1F.len, this.rest.l2F.len, -1);
    const legB = solve2BoneIK(hipB.x, hipB.y, pose.ankleB.x, pose.ankleB.y, this.rest.l1B.len, this.rest.l2B.len, -1);
    const armF = solve2BoneIK(shF.x, shF.y, pose.handF.x, pose.handF.y, this.rest.a1F.len, this.rest.a2F.len, pose.elbowFBend);
    const armB = solve2BoneIK(shB.x, shB.y, pose.handB.x, pose.handB.y, this.rest.a1B.len, this.rest.a2B.len, pose.elbowBBend);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(footScreenX), Math.round(footScreenY));
    ctx.scale(facing * scale, scale);
    ctx.translate(-m.canvas.centerX, -m.canvas.footY);

    if (pose.wholeSpin !== 0) {
      ctx.translate(m.canvas.centerX, pose.spinCenterY);
      ctx.rotate(pose.wholeSpin);
      ctx.translate(-m.canvas.centerX, -pose.spinCenterY);
    }

    // Layer 0: Verlet Flowing Hair Tail & Cape
    this.drawVerletHairAndCape(ctx, cfg, neck, shF, vx, vy, facing, time);

    // Layer 1: Back Arm (2-Bone IK: upperArmB -> elbowB -> forearmB)
    this.drawPart(ctx, topSet.upperArmB, armB.root.x, armB.root.y, armB.ang1 - this.rest.a1B.ang);
    this.drawPart(ctx, topSet.forearmB, armB.mid.x, armB.mid.y, armB.ang2 - this.rest.a2B.ang);

    // Subtle Spirit Root Flame over bare palm when unarmed
    if (cfg.weapon === 'none' && action === 'idle') {
      const fx = armB.end.x + 1, fy = armB.end.y - 24 + Math.sin(time * 4.5) * 4;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(fx, fy, 1, fx, fy, 15);
      fg.addColorStop(0, 'rgba(236, 253, 245, 0.95)');
      fg.addColorStop(0.4, 'rgba(52, 211, 153, 0.72)');
      fg.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(fx, fy, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ecfdf5'; ctx.fillRect(Math.round(fx - 2), Math.round(fy - 3), 4, 6);
      ctx.restore();
    }

    // Layer 2: Back Leg (3-Bone Hierarchy: thighB -> shinB -> footB)
    this.drawPart(ctx, botSet.thighB, legB.root.x, legB.root.y, legB.ang1 - this.rest.l1B.ang);
    this.drawPart(ctx, botSet.shinB, legB.mid.x, legB.mid.y, legB.ang2 - this.rest.l2B.ang);
    this.drawPart(ctx, botSet.footB, legB.end.x, legB.end.y, pose.footBAng);

    // Layer 3: Front Leg (3-Bone Hierarchy: thighF -> shinF -> footF)
    this.drawPart(ctx, botSet.thighF, legF.root.x, legF.root.y, legF.ang1 - this.rest.l1F.ang);
    this.drawPart(ctx, botSet.shinF, legF.mid.x, legF.mid.y, legF.ang2 - this.rest.l2F.ang);
    this.drawPart(ctx, botSet.footF, legF.end.x, legF.end.y, pose.footFAng);

    // Layer 4: Pelvis Belt/Hem + Chest Torso + Head + Hat
    this.drawPart(ctx, topSet.pelvis, pelvis.x, pelvis.y, pose.pelvisRot);
    this.drawPart(ctx, topSet.chest, waist.x, waist.y, torsoAng);

    // Pendulum Wooden Gourd on mortal belt!
    if (topSet.gourd) {
      this.drawPart(ctx, topSet.gourd, gourdPos.x, gourdPos.y, pose.pelvisRot + pose.gourdRot);
    }

    // Head + Optional Hat
    ctx.save();
    ctx.translate(neck.x, neck.y);
    ctx.rotate(torsoAng * 0.55 + pose.headNod);
    if (headCanvas) this.drawPart(ctx, m.head.base, 0, 0, 0, headCanvas);
    if (!cfg.hideHat && cfg.hat !== 'none') this.drawPart(ctx, m.hats[cfg.hat], 0, 0, 0);
    ctx.restore();

    // Layer 5: Equipped Weapon (100% Locked to IK Hands!)
    const wMeta = wDef.id !== 'none' ? m.weapons[wDef.id] : undefined;
    const wImg = wMeta ? this.images.get(wMeta.file) : undefined;
    if (wMeta && wImg) {
      if (wDef.kind === 'bow') {
        this.drawBowAndString(ctx, wMeta, wImg, wDef.scale, wDef.glow, armB.end, armF.end, pose.bowAngle, pose.bowDraw, pose.showNockedArrow);
      } else if (wDef.kind === 'spear') {
        // TWO-HANDED SPEAR LOCK: shaft strictly follows vector armF.end -> armB.end!
        const shaftAng = pose.spearSpinAngle ?? Math.atan2(armB.end.y - armF.end.y, armB.end.x - armF.end.x);
        const anchorX = armF.end.x + (armB.end.x - armF.end.x) * 0.42;
        const anchorY = armF.end.y + (armB.end.y - armF.end.y) * 0.42;
        ctx.save();
        ctx.translate(anchorX, anchorY);
        ctx.rotate(shaftAng + Math.PI / 2);
        ctx.scale(wDef.scale, wDef.scale);
        ctx.drawImage(wImg, -wMeta.gripX, -wMeta.gripY);
        ctx.restore();
      } else {
        // SWORD / GREATSWORD locked cleanly at near wrist armF.end
        ctx.save();
        ctx.translate(armF.end.x, armF.end.y);
        ctx.rotate(pose.swordWristTilt);
        ctx.scale(wDef.scale, wDef.scale);
        ctx.drawImage(wImg, -wMeta.gripX, -wMeta.gripY);
        ctx.restore();
      }
    }

    // Layer 6: Front Arm (2-Bone IK: upperArmF -> elbowF -> forearmF drawn cleanly OVER weapon grip!)
    this.drawPart(ctx, topSet.upperArmF, armF.root.x, armF.root.y, armF.ang1 - this.rest.a1F.ang);
    this.drawPart(ctx, topSet.forearmF, armF.mid.x, armF.mid.y, armF.ang2 - this.rest.a2F.ang);

    // Optional Layer 7: Interactive 18-Joint Skeleton & IK Target Overlay!
    if (showSkeleton) {
      const headTop = rotPt(neck.x, neck.y, 0, -34, torsoAng * 0.55 + pose.headNod);
      this.drawSkeletonOverlay(ctx, pelvis, waist, neck, headTop, gourdPos, armF, armB, legF, legB);
    }

    ctx.restore();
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
    const sc = 1.25;
    ctx.translate(w * 0.5 - 109 * sc, h * 0.86 - 78 * sc);
    ctx.scale(sc, sc);
    this.drawPart(ctx, topSet.chest, m.joints.waist[0], m.joints.waist[1], 0);
    if (headCanvas) this.drawPart(ctx, m.head.base, m.joints.neck[0], m.joints.neck[1], 0, headCanvas);
    if (!cfg.hideHat && cfg.hat !== 'none') this.drawPart(ctx, m.hats[cfg.hat], m.joints.neck[0], m.joints.neck[1], 0);
    ctx.restore();
  }
}
