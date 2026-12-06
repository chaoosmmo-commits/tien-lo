import { ResolvedHero } from './catalog';
import { ActionState } from './physics';

// =========================================================================
// MỨC 2 — 64×64 HD-2D PIXEL THANH THOÁT + VẬT LÝ DẢI LỤA VERLET + ĐÈN RIM
// Tall Xianxia hero proportions (~50px), flowing physics hair/cape/ribbon,
// dynamic edge rim-lighting & crisp 1px #0d0b10 ink silhouette.
// =========================================================================

interface VerletNode {
  x: number;
  y: number;
  ox: number;
  oy: number;
}

function makeChain(n: number, x: number, y: number): VerletNode[] {
  return Array.from({ length: n }, (_, i) => ({ x: x - i * 3, y: y + i * 2, ox: x - i * 3, oy: y + i * 2 }));
}

function stepChain(
  chain: VerletNode[],
  ax: number,
  ay: number,
  segLen: number,
  windX: number,
  gravY: number,
): void {
  chain[0].x = ax;
  chain[0].y = ay;
  for (let i = 1; i < chain.length; i++) {
    const p = chain[i];
    const vx = (p.x - p.ox) * 0.82;
    const vy = (p.y - p.oy) * 0.82;
    p.ox = p.x;
    p.oy = p.y;
    p.x += vx + windX;
    p.y += vy + gravY;
  }
  for (let iter = 0; iter < 3; iter++) {
    chain[0].x = ax;
    chain[0].y = ay;
    for (let i = 1; i < chain.length; i++) {
      const a = chain[i - 1];
      const b = chain[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.001;
      const diff = (d - segLen) / d;
      b.x -= dx * diff;
      b.y -= dy * diff;
    }
  }
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class Level2Hd2dRenderer {
  readonly width = 64;
  readonly height = 64;
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private capeChainA = makeChain(6, 28, 30);
  private capeChainB = makeChain(6, 26, 33);
  private hairChain = makeChain(5, 28, 18);

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
    this.ctx.imageSmoothingEnabled = false;
  }

  private px(x: number, y: number, w: number, h: number, col: string): void {
    this.ctx.fillStyle = col;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  private line(x0: number, y0: number, x1: number, y1: number, col: string, thick = 2): void {
    let ax = Math.round(x0), ay = Math.round(y0);
    const bx = Math.round(x1), by = Math.round(y1);
    const dx = Math.abs(bx - ax), dy = Math.abs(by - ay);
    const sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
    let err = dx - dy;
    this.ctx.fillStyle = col;
    const off = Math.floor(thick / 2);
    while (true) {
      this.ctx.fillRect(ax - off, ay - off, thick, thick);
      if (ax === bx && ay === by) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; ax += sx; }
      if (e2 < dx) { err += dx; ay += sy; }
    }
  }

  private drawLimb(
    x0: number, y0: number, x1: number, y1: number,
    thick: number, mainCol: string, hiCol: string,
  ): void {
    this.line(x0, y0, x1, y1, mainCol, thick);
    this.line(x0 + 1, y0, x1 + 1, y1, hiCol, Math.max(1, thick - 2));
  }

  private applyOutlineAndRimLight(
    lightDirX: number,
    lightDirY: number,
    lightHex: string,
    lightIntensity: number,
    isMetallic: boolean,
  ): void {
    const img = this.ctx.getImageData(0, 0, this.width, this.height);
    const d = img.data;
    const out = new Uint8ClampedArray(d);
    const w = this.width, h = this.height;
    const [lr, lg, lb] = parseHex(lightHex);
    const rimBoost = (isMetallic ? 0.65 : 0.38) * Math.min(1.4, lightIntensity);

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        const a = d[i + 3];
        if (a <= 20) {
          if (
            d[((y - 1) * w + x) * 4 + 3] > 120 ||
            d[((y + 1) * w + x) * 4 + 3] > 120 ||
            d[(y * w + x - 1) * 4 + 3] > 120 ||
            d[(y * w + x + 1) * 4 + 3] > 120
          ) {
            out[i] = 13; out[i + 1] = 11; out[i + 2] = 16; out[i + 3] = 255;
          }
          continue;
        }
        // Pixel-sharp Rim Lighting on silhouette edges facing the dynamic light!
        if (rimBoost > 0.05) {
          const sx = lightDirX >= 0 ? 1 : -1;
          const sy = lightDirY >= 0 ? 1 : -1;
          const edgeX = d[(y * w + x + sx) * 4 + 3] < 80 || d[(y * w + x + sx * 2) * 4 + 3] < 80;
          const edgeY = d[((y + sy) * w + x) * 4 + 3] < 80;
          if (edgeX || edgeY) {
            const m = edgeX && edgeY ? rimBoost * 1.15 : rimBoost * 0.72;
            out[i] = Math.min(255, Math.round(d[i] + lr * m));
            out[i + 1] = Math.min(255, Math.round(d[i + 1] + lg * m));
            out[i + 2] = Math.min(255, Math.round(d[i + 2] + lb * m));
          }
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
    vx: number,
    vy: number,
    facing: 1 | -1,
    lightDirX: number,
    lightDirY: number,
    lightHex: string,
    lightIntensity: number,
  ): HTMLCanvasElement {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Heroic tall Xianxia rig kinematics inside 64x64 cell
    const cx = 31;
    const footY = 60;
    let bodyLean = 0;
    let bobY = Math.sin(time * 4.2) * 0.8;
    let hipX = cx, hipY = footY - 18;
    let lFootX = cx - 4, lFootY = footY - 2;
    let rFootX = cx + 4, rFootY = footY - 2;
    let lKneeX = cx - 2, lKneeY = footY - 10;
    let rKneeX = cx + 3, rKneeY = footY - 10;
    let armAng = -0.35;
    let backArmAng = 0.65;
    let weaponAng = -0.55;
    let tuckRoll = false;
    let rollSpin = 0;

    if (action === 'run') {
      const p = time * 12.5;
      bodyLean = 4;
      bobY = -Math.abs(Math.sin(p)) * 3.5;
      const s = Math.sin(p), c = Math.cos(p);
      rFootX = cx + s * 10; rFootY = footY - 2 - Math.max(0, c) * 6;
      lFootX = cx - s * 10; lFootY = footY - 2 - Math.max(0, -c) * 6;
      rKneeX = (hipX + rFootX) * 0.5 + 3; rKneeY = (hipY + rFootY) * 0.5 - 1;
      lKneeX = (hipX + lFootX) * 0.5 + 3; lKneeY = (hipY + lFootY) * 0.5 - 1;
      armAng = -0.75 + s * 0.35;
      backArmAng = 0.9 - s * 0.45;
      weaponAng = -2.35 + s * 0.15;
    } else if (action === 'jump' || action === 'doubleJump') {
      bodyLean = action === 'doubleJump' ? 5 : 2;
      bobY = -4;
      rFootX = cx + 5; rFootY = footY - 8; rKneeX = cx + 7; rKneeY = footY - 14;
      lFootX = cx - 5; lFootY = footY - 4; lKneeX = cx - 2; lKneeY = footY - 10;
      armAng = -1.2; backArmAng = 1.1; weaponAng = -1.9;
      if (action === 'doubleJump' && actionTime < 0.28) {
        tuckRoll = true;
        rollSpin = (actionTime / 0.28) * Math.PI * 2;
      }
    } else if (action === 'fall') {
      bodyLean = -1; bobY = -2;
      rFootX = cx + 4; rFootY = footY - 4; rKneeX = cx + 5; rKneeY = footY - 12;
      lFootX = cx - 6; lFootY = footY - 7; lKneeX = cx - 3; lKneeY = footY - 14;
      armAng = -1.6; backArmAng = -2.1; weaponAng = -2.2;
    } else if (action === 'wallSlide') {
      bodyLean = -3; bobY = 0;
      rFootX = cx + 6; rFootY = footY - 8; rKneeX = cx + 2; rKneeY = footY - 12;
      lFootX = cx + 4; lFootY = footY - 2; lKneeX = cx - 1; lKneeY = footY - 8;
      armAng = -1.1; backArmAng = 2.4; weaponAng = 1.9;
    } else if (action === 'roll') {
      tuckRoll = true;
      rollSpin = (actionTime / 0.34) * Math.PI * 2;
    } else if (action === 'attack1') {
      const p = Math.min(1, actionTime / 0.24);
      const ease = 1 - Math.pow(1 - p, 3);
      bodyLean = -3 + ease * 10;
      rFootX = cx + 9; lFootX = cx - 8; rKneeX = cx + 7; lKneeX = cx - 4;
      armAng = -2.1 + ease * 2.9;
      weaponAng = armAng + 0.25;
      backArmAng = 2.1;
    } else if (action === 'attack2') {
      const p = Math.min(1, actionTime / 0.24);
      const ease = 1 - Math.pow(1 - p, 3);
      bodyLean = 6 - ease * 3;
      rFootX = cx + 10; lFootX = cx - 7; rKneeX = cx + 8; lKneeX = cx - 4;
      armAng = 0.9 - ease * 2.6;
      weaponAng = armAng - 0.3;
      backArmAng = 2.3;
    } else if (action === 'attack3' || action === 'skill') {
      const p = Math.min(1, actionTime / (action === 'skill' ? 0.44 : 0.34));
      bodyLean = 9;
      bobY = 2;
      rFootX = cx + 12; lFootX = cx - 11; rKneeX = cx + 9; lKneeX = cx - 6;
      armAng = -0.05 + Math.sin(p * Math.PI) * 0.12;
      weaponAng = 0.02;
      backArmAng = 2.6;
    } else if (action === 'parry') {
      bodyLean = -2;
      rFootX = cx + 6; lFootX = cx - 6;
      armAng = -0.85; weaponAng = -1.55; backArmAng = 1.4;
    }

    hipY += bobY;
    const shX = hipX + bodyLean;
    const shY = hipY - 14;
    const headX = shX + (bodyLean > 2 ? 2 : 0);
    const headY = shY - 12;

    // Step Verlet physics cloth chains (Cape / Silk Ribbon + Flowing Hair)!
    const localWind = -Math.max(-3.5, Math.min(4.5, (vx * facing) / 90 + 1.2 + Math.sin(time * 5.2) * 0.7));
    const localGrav = Math.max(-1.8, Math.min(2.4, 0.85 - vy / 260));
    stepChain(this.capeChainA, shX - 4, shY + 1, 4.4, localWind * 0.55, localGrav * 0.42);
    stepChain(this.capeChainB, shX - 2, shY + 4, 4.6, localWind * 0.48, localGrav * 0.48);
    stepChain(this.hairChain, headX - 5, headY + 2, 3.6, localWind * 0.48, localGrav * 0.36);

    if (tuckRoll) {
      // Dynamic curved acrobatic tumble with swirling cape & speed ring!
      const rx = cx, ry = footY - 14;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(rollSpin);
      ctx.fillStyle = hero.top.mid;
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = hero.top.hi;
      ctx.beginPath(); ctx.arc(-2, -3, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = hero.bottom.mid;
      ctx.beginPath(); ctx.arc(3, 4, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = hero.hairCol.mid;
      ctx.beginPath(); ctx.arc(5, -4, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = hero.cape.style !== 'none' ? hero.cape.mid : hero.top.trim;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, 12, 0.4, 2.7); ctx.stroke();
      ctx.strokeStyle = hero.weapon.glow;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 14, -2.5, -0.4); ctx.stroke();
      ctx.restore();
      this.applyOutlineAndRimLight(lightDirX, lightDirY, lightHex, lightIntensity, hero.top.metal);
      return this.canvas;
    }

    // 1. Physics Cape / Silk Ribbon / Spirit Wings (Behind Body)
    const c = hero.cape;
    if (c.style === 'cape' || c.style === 'tattered') {
      for (let i = 0; i < this.capeChainA.length - 1; i++) {
        const a = this.capeChainA[i], a2 = this.capeChainA[i + 1];
        const b = this.capeChainB[i], b2 = this.capeChainB[i + 1];
        this.line(a.x, a.y, a2.x, a2.y, i === 0 ? c.hi : c.mid, 5 + i);
        this.line(b.x, b.y, b2.x, b2.y, c.sh, 4 + i);
      }
      const tailA = this.capeChainA[this.capeChainA.length - 1];
      const tailB = this.capeChainB[this.capeChainB.length - 1];
      this.line(tailA.x, tailA.y, tailB.x, tailB.y, c.trim, 2);
    } else if (c.style === 'ribbon') {
      for (let i = 0; i < this.capeChainA.length - 1; i++) {
        const a = this.capeChainA[i], a2 = this.capeChainA[i + 1];
        this.line(a.x, a.y - 3, a2.x, a2.y - 2, i % 2 === 0 ? c.hi : c.mid, 3);
      }
      const last = this.capeChainA[this.capeChainA.length - 1];
      this.px(last.x - 1, last.y - 2, 3, 2, c.trim);
    } else if (c.style === 'wings') {
      const flap = Math.sin(time * 8.5) * 4;
      this.line(shX - 3, shY + 3, shX - 18, shY - 12 + flap, c.mid, 4);
      this.line(shX - 18, shY - 12 + flap, shX - 22, shY + 4 + flap, c.hi, 3);
      this.line(shX - 5, shY + 6, shX - 16, shY + 12 + flap * 0.6, c.sh, 3);
      this.line(shX - 16, shY - 8 + flap, shX - 12, shY + 3 + flap, c.trim, 1);
    }

    // 2. Back Arm (+ Offhand Dual Blade!)
    const baX = shX + Math.cos(backArmAng) * 9;
    const baY = shY + 2 + Math.sin(backArmAng) * 9;
    this.drawLimb(shX - 1, shY + 2, baX, baY, hero.top.sleeve === 'wide' ? 5 : 4, hero.top.sh, hero.top.mid);
    this.px(baX - 1, baY - 1, 3, 3, hero.skin.sh);
    if (hero.weapon.kind === 'dual') {
      this.line(baX, baY, baX + Math.cos(backArmAng - 0.5) * 14, baY + Math.sin(backArmAng - 0.5) * 14, hero.weapon.blade, 2);
      this.line(baX, baY, baX + Math.cos(backArmAng - 0.5) * 14, baY + Math.sin(backArmAng - 0.5) * 14, hero.weapon.edge, 1);
    }

    // 3. Back Leg & Boot
    const b = hero.bottom;
    this.drawLimb(hipX - 1, hipY, lKneeX, lKneeY, 5, b.sh, b.mid);
    this.drawLimb(lKneeX, lKneeY, lFootX, lFootY, 4, b.sh, b.mid);
    this.px(lFootX - 2, lFootY - 3, 7, 4, b.boot);

    // 4. Verlet Flowing Back Hair
    if (hero.cfg.hairStyle === 'ponytail' || hero.cfg.hairStyle === 'flowing' || hero.cfg.hairStyle === 'twintails') {
      const thick = hero.cfg.hairStyle === 'flowing' ? 5 : 3;
      for (let i = 0; i < this.hairChain.length - 1; i++) {
        const a = this.hairChain[i], n = this.hairChain[i + 1];
        this.line(a.x, a.y, n.x, n.y, i === 0 ? hero.hairCol.hi : hero.hairCol.mid, Math.max(2, thick - Math.floor(i / 2)));
      }
    }

    // 5. Front Leg & Armored/Cloth Boot
    this.drawLimb(hipX + 1, hipY, rKneeX, rKneeY, 5, b.mid, b.hi);
    this.drawLimb(rKneeX, rKneeY, rFootX, rFootY, 4, b.mid, b.hi);
    this.px(rFootX - 2, rFootY - 3, 7, 4, b.boot);
    this.px(rFootX + 2, rFootY - 2, 3, 2, b.hi);

    // Optional Flowing Xianxia Robe Lower Skirt
    if (b.skirt) {
      this.line(hipX - 4, hipY, hipX - 6 - bodyLean * 0.4, hipY + 12, b.sh, 5);
      this.line(hipX, hipY, hipX + 2, hipY + 12, b.mid, 6);
      this.line(hipX + 3, hipY, hipX + 5, hipY + 11, b.hi, 3);
      this.line(hipX + 1, hipY + 1, hipX + 2, hipY + 13, hero.top.trim, 2);
    }

    // 6. Torso, Crossed Xianxia Lapel, Waist Belt & Pauldron
    const t = hero.top;
    const torsoW = hero.cfg.gender === 'female' ? 8 : 10;
    this.line(hipX, hipY, shX, shY, t.mid, torsoW);
    this.line(hipX + 2, hipY - 1, shX + 2, shY + 1, t.hi, Math.max(3, torsoW - 5));
    // Crossed robe collar / trim
    this.line(shX - 2, shY, shX + 3, shY + 8, t.trim, 2);
    // Waist belt + jade token
    this.px(hipX - 5, hipY - 3, torsoW + 1, 3, t.trim);
    this.px(hipX + 1, hipY - 2, 2, 3, '#f8fafc');
    // Neck
    this.px(shX - 1, shY - 3, 4, 4, hero.skin.sh);

    // 7. Expressive HD-2D Head, Eyes, Blush & Forehead Cultivation Mark
    this.px(headX - 5, headY - 1, 11, 11, hero.skin.mid);
    this.px(headX - 4, headY - 2, 9, 12, hero.skin.mid);
    this.px(headX - 1, headY, 6, 4, hero.skin.hi);
    this.px(headX - 5, headY + 7, 10, 3, hero.skin.sh);

    // Detailed 3x3 anime-pixel side eye with specular sparkle
    const ex = headX + 2, ey = headY + 4;
    if (hero.cfg.eyeStyle === 'calm') {
      this.px(ex, ey + 1, 3, 1, '#0f172a');
      this.px(ex + 1, ey + 2, 2, 1, hero.eyeCol.col);
    } else {
      this.px(ex, ey, 3, 3, '#ffffff');
      this.px(ex + 1, ey + 1, 2, 2, hero.eyeCol.col);
      this.px(ex + 1, ey + 1, 1, 1, hero.eyeCol.hi);
      this.px(ex, ey - 1, 3, 1, '#0f172a');
      if (hero.cfg.eyeStyle === 'fierce') this.px(ex + 1, ey + 1, 1, 1, '#fef08a');
    }
    if (hero.cfg.gender === 'female') this.px(ex - 1, ey + 3, 2, 1, '#f472b6');
    if (hero.mark.id !== 'none') {
      this.px(headX + 3, headY + 1, 2, 2, hero.mark.col);
      this.px(headX + 3, headY + 1, 1, 1, '#ffffff');
    }

    // 8. Front Hair Crown & Side Bangs
    const hc = hero.hairCol;
    this.px(headX - 6, headY - 4, 13, 5, hc.mid);
    this.px(headX - 4, headY - 5, 9, 2, hc.hi);
    this.px(headX - 6, headY, 5, 8, hc.mid);
    this.px(headX - 4, headY, 2, 6, hc.hi);
    this.px(headX + 2, headY, 4, 2, hc.mid);
    if (hero.cfg.hairStyle === 'topknot') {
      this.px(headX - 3, headY - 8, 6, 4, hc.mid);
      this.px(headX - 2, headY - 8, 4, 2, hc.hi);
      this.px(headX - 6, headY - 6, 11, 1, '#2dd4bf');
    } else if (hero.cfg.hairStyle === 'assassin') {
      this.px(headX + 1, headY + 1, 5, 4, hc.mid);
    } else if (hero.cfg.hairStyle === 'wild') {
      this.px(headX - 8, headY - 6, 6, 4, hc.mid);
      this.px(headX + 1, headY - 6, 5, 3, hc.hi);
    }

    // 9. Hat / Crown / Bamboo Hat / Battle Helm
    const h = hero.hat;
    if (h.id === 'crown_jade' || h.id === 'crown_gold') {
      this.px(headX - 4, headY - 8, 8, 4, h.mid);
      this.px(headX - 3, headY - 9, 6, 2, h.hi);
      this.px(headX - 1, headY - 8, 2, 2, h.trim);
      this.px(headX - 6, headY - 5, 12, 1, h.trim);
    } else if (h.id === 'bamboo') {
      this.px(headX - 13, headY - 2, 26, 3, h.mid);
      this.px(headX - 10, headY - 5, 20, 3, h.hi);
      this.px(headX - 6, headY - 8, 12, 3, h.mid);
      this.px(headX - 2, headY - 10, 5, 2, h.hi);
      this.px(headX - 7, headY - 5, 14, 1, h.trim);
    } else if (h.id === 'headband') {
      this.px(headX - 6, headY - 1, 13, 3, h.mid);
      this.px(headX + 2, headY - 1, 3, 2, h.trim);
      this.line(headX - 6, headY, headX - 12, headY + 4, h.hi, 2);
    } else if (h.id === 'helm') {
      this.px(headX - 6, headY - 6, 13, 7, h.mid);
      this.px(headX - 4, headY - 7, 9, 2, h.hi);
      this.px(headX - 1, headY - 12, 3, 6, h.trim);
      this.px(headX - 6, headY, 3, 6, h.sh);
    }

    // 10. Front Arm, Pauldron / Wide Sleeve & Beveled Weapon
    const handX = shX + 1 + Math.cos(armAng) * 10;
    const handY = shY + 2 + Math.sin(armAng) * 10;
    if (t.metal) {
      this.px(shX - 3, shY - 1, 7, 5, t.trim);
      this.px(shX - 2, shY - 1, 4, 2, t.hi);
    }
    this.drawLimb(shX, shY + 2, handX, handY, t.sleeve === 'wide' ? 6 : 4, t.mid, t.hi);
    if (t.sleeve === 'wide') this.px(handX - 3, handY - 1, 5, 3, t.trim);
    this.px(handX - 1, handY - 1, 3, 3, hero.skin.mid);

    const w = hero.weapon;
    const len = w.kind === 'spear' ? 27 : (w.kind === 'greatsword' ? 25 : (w.kind === 'dual' ? 16 : 21));
    const backLen = w.kind === 'spear' ? 13 : 5;
    const tx = handX + Math.cos(weaponAng) * len;
    const ty = handY + Math.sin(weaponAng) * len;
    const bx = handX - Math.cos(weaponAng) * backLen;
    const by = handY - Math.sin(weaponAng) * backLen;
    this.line(bx, by, handX, handY, w.hilt, 2);
    if (w.kind === 'spear') {
      const tipStart = handX + Math.cos(weaponAng) * (len - 9);
      const tipStartY = handY + Math.sin(weaponAng) * (len - 9);
      this.line(handX, handY, tipStart, tipStartY, w.hilt, 2);
      this.line(tipStart, tipStartY, tx, ty, w.blade, 4);
      this.line(tipStart, tipStartY, tx, ty, w.edge, 1);
      this.px(tipStart - 1, tipStartY - 1, 3, 3, '#ef4444'); // Red tassel
    } else {
      this.line(handX, handY, tx, ty, w.blade, w.kind === 'greatsword' ? 5 : 3);
      this.line(handX, handY, tx, ty, w.edge, 1);
      const pAng = weaponAng + Math.PI / 2;
      this.line(handX - Math.cos(pAng) * 4, handY - Math.sin(pAng) * 4, handX + Math.cos(pAng) * 4, handY + Math.sin(pAng) * 4, w.guard, 2);
    }

    this.applyOutlineAndRimLight(lightDirX, lightDirY, lightHex, lightIntensity, hero.top.metal || hero.hat.metal === true);
    return this.canvas;
  }
}

// =========================================================================
// HIGH-DETAIL 2D CLOSE-UP PORTRAIT (64×64) — SHARED ACROSS ALL 3 LEVELS!
// Syncs Skin, Eye Style, Eye Color, Forehead Mark, Hair, Hat & Robe Collar!
// =========================================================================
export function renderPortrait64(targetCanvas: HTMLCanvasElement, hero: ResolvedHero): void {
  const ctx = targetCanvas.getContext('2d')!;
  const w = targetCanvas.width, h = targetCanvas.height;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);

  // Subtle Xianxia aura backdrop
  const g = ctx.createRadialGradient(w * 0.5, h * 0.35, 4, w * 0.5, h * 0.5, w * 0.65);
  g.addColorStop(0, '#1e3a5f');
  g.addColorStop(1, '#090f1e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const px = (x: number, y: number, rw: number, rh: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(rw), Math.round(rh));
  };

  // Back hair silhouette
  const hc = hero.hairCol;
  px(14, 14, 36, 44, hc.sh);
  px(16, 12, 32, 38, hc.mid);

  // Shoulders & Robe Collar
  const t = hero.top;
  px(10, 48, 44, 16, t.mid);
  px(14, 49, 14, 15, t.hi);
  px(38, 49, 14, 15, t.sh);
  px(22, 48, 20, 16, t.trim);
  px(25, 48, 14, 10, hero.skin.sh); // Neck

  // Face oval (crisp 32-bit portrait proportions)
  const sk = hero.skin;
  px(19, 19, 26, 27, sk.mid);
  px(21, 17, 22, 30, sk.mid);
  px(24, 45, 16, 4, sk.mid);
  px(22, 20, 11, 10, sk.hi);
  px(21, 41, 22, 5, sk.sh);

  // Expressive Eyes (6x5 each!)
  const ec = hero.eyeCol;
  const drawEye = (ex: number, flip: boolean) => {
    const ey = 31;
    if (hero.cfg.eyeStyle === 'calm') {
      px(ex, ey + 2, 6, 2, '#0f172a');
      px(ex + 2, ey + 3, 3, 1, ec.col);
    } else {
      px(ex, ey, 6, 5, '#ffffff');
      px(ex + (flip ? 1 : 2), ey + 1, 3, 4, ec.col);
      px(ex + (flip ? 2 : 3), ey + 2, 2, 2, '#0f172a');
      px(ex + (flip ? 1 : 2), ey + 1, 1, 1, ec.hi);
      px(ex + (flip ? 3 : 4), ey + 3, 1, 1, '#ffffff');
      // Brows
      px(ex - 1, ey - 2, 7, 2, '#0f172a');
      if (hero.cfg.eyeStyle === 'phoenix' || hero.cfg.eyeStyle === 'fox') {
        px(flip ? ex - 2 : ex + 6, ey - 3, 2, 2, '#0f172a');
      }
      if (hero.cfg.eyeStyle === 'fierce') {
        px(ex + (flip ? 2 : 3), ey + 2, 1, 1, '#fde047');
      }
    }
  };
  drawEye(22, true);
  drawEye(36, false);

  if (hero.cfg.gender === 'female') {
    px(20, 37, 4, 2, 'rgba(244,114,182,0.55)');
    px(40, 37, 4, 2, 'rgba(244,114,182,0.55)');
  }
  // Nose & Mouth
  px(31, 37, 2, 2, sk.sh);
  px(29, 42, 6, 2, hero.cfg.gender === 'female' ? '#be185d' : sk.sh);

  // Forehead Cultivation Mark
  if (hero.mark.id !== 'none') {
    px(30, 24, 4, 4, hero.mark.col);
    px(31, 25, 2, 2, '#ffffff');
  }

  // Front Hair Bangs & Locks
  px(17, 13, 30, 10, hc.mid);
  px(21, 11, 22, 4, hc.hi);
  px(16, 20, 4, 24, hc.mid);
  px(44, 20, 4, 24, hc.mid);
  if (hero.cfg.hairStyle === 'assassin') {
    px(18, 21, 15, 11, hc.mid);
    px(20, 22, 5, 8, hc.hi);
  } else {
    px(19, 21, 7, 5, hc.mid);
    px(38, 21, 7, 5, hc.mid);
    px(29, 20, 5, 4, hc.hi);
  }

  // Hat / Crown on Portrait
  const hat = hero.hat;
  if (hat.id === 'crown_jade' || hat.id === 'crown_gold') {
    px(24, 5, 16, 8, hat.mid);
    px(26, 3, 12, 4, hat.hi);
    px(30, 6, 4, 4, hat.trim);
    px(18, 10, 28, 2, hat.trim);
  } else if (hat.id === 'bamboo') {
    px(4, 12, 56, 5, hat.mid);
    px(10, 7, 44, 5, hat.hi);
    px(20, 3, 24, 4, hat.mid);
    px(16, 11, 32, 2, hat.trim);
  } else if (hat.id === 'headband') {
    px(17, 18, 30, 5, hat.mid);
    px(28, 18, 8, 4, hat.trim);
  } else if (hat.id === 'helm') {
    px(16, 7, 32, 13, hat.mid);
    px(20, 5, 24, 4, hat.hi);
    px(30, 1, 4, 8, hat.trim);
  }
}
