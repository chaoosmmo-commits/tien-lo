import { ResolvedHero } from './catalog';
import { ActionState } from './physics';

// =========================================================================
// MỨC 1 — 32×48 PIXEL CỔ ĐIỂN (CHUẨN TERRARIA / STARBOUND)
// Chibi proportions, crisp 3-tone shading, rapid equipment compositing.
// =========================================================================

export class Level1TerrariaRenderer {
  readonly width = 32;
  readonly height = 48;
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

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

  private line(x0: number, y0: number, x1: number, y1: number, col: string, thick = 1): void {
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

  private outline(): void {
    const img = this.ctx.getImageData(0, 0, this.width, this.height);
    const d = img.data;
    const out = new Uint8ClampedArray(d);
    const w = this.width, h = this.height;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = (y * w + x) * 4;
        if (d[i + 3] > 20) continue;
        if (
          d[((y - 1) * w + x) * 4 + 3] > 120 ||
          d[((y + 1) * w + x) * 4 + 3] > 120 ||
          d[(y * w + x - 1) * 4 + 3] > 120 ||
          d[(y * w + x + 1) * 4 + 3] > 120
        ) {
          out[i] = 13; out[i + 1] = 11; out[i + 2] = 16; out[i + 3] = 255;
        }
      }
    }
    img.data.set(out);
    this.ctx.putImageData(img, 0, 0);
  }

  render(hero: ResolvedHero, action: ActionState, actionTime: number, time: number): HTMLCanvasElement {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const fRun = Math.floor(time * 10) % 4;
    const fIdle = Math.floor(time * 3.5) % 2;
    const cx = 15;
    let bob = 0;
    let legL = 0, legR = 0, legLy = 0, legRy = 0;
    let armAng = -0.35, swordLen = hero.weapon.kind === 'greatsword' || hero.weapon.kind === 'spear' ? 14 : 11;
    let capeSway = fIdle;

    if (action === 'idle') {
      bob = fIdle === 1 ? -1 : 0;
    } else if (action === 'run') {
      const cyc = [0, 1, 0, -1][fRun];
      bob = (fRun === 1 || fRun === 3) ? -1 : 0;
      legL = cyc * 3; legR = -cyc * 3;
      legLy = cyc > 0 ? -1 : 0; legRy = cyc < 0 ? -1 : 0;
      capeSway = 2 + (fRun % 2);
      armAng = -0.55 + cyc * 0.25;
    } else if (action === 'jump' || action === 'doubleJump' || action === 'fall') {
      bob = -2; legL = 2; legR = -2; legLy = -2; capeSway = 3;
      armAng = action === 'fall' ? -1.2 : -0.6;
    } else if (action === 'wallSlide') {
      bob = 0; legL = 1; legR = -1; legLy = -2; capeSway = -1;
      armAng = -1.4;
    } else if (action === 'roll') {
      // Classic Terraria compact tumble ball
      const spin = Math.floor(actionTime * 24) % 4;
      const ry = 32;
      this.px(cx - 5, ry - 5, 11, 11, hero.top.mid);
      this.px(cx - 3, ry - 4, 7, 4, hero.top.hi);
      if (hero.cape.style !== 'none') this.px(cx - 7, ry - 2 + (spin % 2), 4, 6, hero.cape.mid);
      this.px(cx - 3 + (spin % 2), ry - 2, 5, 5, hero.hairCol.mid);
      this.outline();
      return this.canvas;
    } else if (action === 'attack1') {
      const p = Math.min(1, actionTime / 0.24);
      armAng = -2.1 + p * 2.8;
      bob = 0; capeSway = 3;
    } else if (action === 'attack2') {
      const p = Math.min(1, actionTime / 0.24);
      armAng = 0.85 - p * 2.4;
      bob = -1; capeSway = 3;
    } else if (action === 'attack3' || action === 'skill') {
      armAng = 0.0;
      swordLen += 3;
      bob = 1; legL = 3; legR = -3; capeSway = 4;
    } else if (action === 'parry') {
      armAng = -1.25;
      bob = 1;
    }

    const footY = 44;
    const hipY = footY - 8 + bob;
    const torsoY = hipY - 9;
    const headY = torsoY - 10;

    // 1. Cape / Wings behind back
    const c = hero.cape;
    if (c.style === 'cape' || c.style === 'tattered') {
      this.px(cx - 7 - capeSway, torsoY + 1, 6 + capeSway, 15, c.mid);
      this.px(cx - 6 - capeSway, torsoY + 1, 3, 5, c.hi);
      this.px(cx - 7 - capeSway, torsoY + 14, 6 + capeSway, 2, c.trim);
    } else if (c.style === 'ribbon') {
      this.line(cx - 3, torsoY + 1, cx - 9 - capeSway, torsoY - 3, c.mid, 2);
      this.line(cx - 9 - capeSway, torsoY - 3, cx - 10 - capeSway, torsoY + 11, c.hi, 1);
    } else if (c.style === 'wings') {
      const flap = Math.round(Math.sin(time * 9) * 2);
      this.line(cx - 3, torsoY + 3, cx - 11, torsoY - 5 + flap, c.mid, 2);
      this.line(cx - 11, torsoY - 5 + flap, cx - 9, torsoY + 8 + flap, c.hi, 2);
    }

    // 2. Back hair tail
    if (hero.cfg.hairStyle === 'ponytail' || hero.cfg.hairStyle === 'flowing' || hero.cfg.hairStyle === 'twintails') {
      this.px(cx - 7 - Math.floor(capeSway / 2), headY + 3, 4, hero.cfg.hairStyle === 'flowing' ? 12 : 8, hero.hairCol.mid);
    }

    // 3. Legs & Pants (Back then Front)
    const b = hero.bottom;
    this.px(cx - 2 + legR, hipY + legRy, 4, 5, b.sh);
    this.px(cx - 2 + legR, hipY + 5 + legRy, 5, 3, b.boot);
    this.px(cx - 1 + legL, hipY + legLy, 4, 5, b.mid);
    this.px(cx + 1 + legL, hipY + legLy, 2, 4, b.hi);
    this.px(cx - 1 + legL, hipY + 5 + legLy, 5, 3, b.boot);
    if (b.skirt) {
      this.px(cx - 4, hipY, 9, 6, b.mid);
      this.px(cx, hipY, 4, 5, b.hi);
    }

    // 4. Torso & Top
    const t = hero.top;
    const tw = hero.cfg.gender === 'female' ? 7 : 8;
    this.px(cx - Math.floor(tw / 2), torsoY, tw, 9, t.mid);
    this.px(cx, torsoY + 1, Math.floor(tw / 2) - 1, 7, t.hi);
    this.px(cx - Math.floor(tw / 2), torsoY + 7, tw, 2, t.trim);
    if (t.metal) this.px(cx - 2, torsoY, 5, 3, t.trim);

    // 5. Head, Eye, Forehead Mark
    this.px(cx - 4, headY, 9, 9, hero.skin.mid);
    this.px(cx - 2, headY + 1, 5, 3, hero.skin.hi);
    this.px(cx - 4, headY + 7, 9, 2, hero.skin.sh);
    // Side-profile eye (Terraria 2x3 iconic crisp eye)
    this.px(cx + 2, headY + 3, 2, 3, '#ffffff');
    this.px(cx + 3, headY + 4, 1, 2, hero.eyeCol.col);
    if (hero.mark.id !== 'none') this.px(cx + 3, headY + 1, 1, 1, hero.mark.col);

    // 6. Front Hair
    this.px(cx - 5, headY - 2, 10, 4, hero.hairCol.mid);
    this.px(cx - 3, headY - 2, 6, 2, hero.hairCol.hi);
    this.px(cx - 5, headY + 1, 3, 6, hero.hairCol.mid);
    if (hero.cfg.hairStyle === 'topknot') this.px(cx - 2, headY - 5, 4, 3, hero.hairCol.mid);
    if (hero.cfg.hairStyle === 'wild') this.px(cx - 6, headY - 3, 12, 3, hero.hairCol.mid);

    // 7. Hat
    const h = hero.hat;
    if (h.id === 'crown_jade' || h.id === 'crown_gold') {
      this.px(cx - 3, headY - 5, 6, 3, h.mid);
      this.px(cx - 1, headY - 5, 2, 2, h.trim);
    } else if (h.id === 'bamboo') {
      this.px(cx - 9, headY - 1, 18, 2, h.mid);
      this.px(cx - 6, headY - 3, 12, 2, h.hi);
      this.px(cx - 3, headY - 5, 6, 2, h.mid);
    } else if (h.id === 'headband') {
      this.px(cx - 5, headY, 10, 2, h.mid);
      this.px(cx + 2, headY, 2, 2, h.trim);
    } else if (h.id === 'helm') {
      this.px(cx - 5, headY - 3, 10, 5, h.mid);
      this.px(cx - 1, headY - 6, 2, 3, h.trim);
    }

    // 8. Front Arm & Weapon
    const hx = cx + 2;
    const hy = torsoY + 5;
    this.px(cx - 1, torsoY + 1, 4, 5, t.mid);
    this.px(hx - 1, hy, 2, 2, hero.skin.mid);

    const w = hero.weapon;
    const bx = hx + Math.cos(armAng) * swordLen;
    const by = hy + Math.sin(armAng) * swordLen;
    const sx = hx - Math.cos(armAng) * (w.kind === 'spear' ? 7 : 3);
    const sy = hy - Math.sin(armAng) * (w.kind === 'spear' ? 7 : 3);
    this.line(sx, sy, hx, hy, w.hilt, 1);
    this.line(hx, hy, bx, by, w.blade, w.kind === 'greatsword' ? 3 : 2);
    this.line(hx, hy, bx, by, w.edge, 1);
    this.px(hx - 1, hy - 1, 2, 2, w.guard);

    this.outline();
    return this.canvas;
  }
}
