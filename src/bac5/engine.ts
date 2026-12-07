import {
  Bac5Action,
  Bac5CharDef,
  Bac5Pose,
  blendPose,
  COMBO,
  comboPose,
  ComboKeyframe,
  procPose,
} from './characters';
import { Chain, clamp, dir, E, GROUND, H, lerp, ramp, Vec2, W } from './math';
import { capsule, compositeSilhouetteAndShadow, drawBg, drawDummy, Px } from './raster';
import { buildSkeleton, drawCharTier5, LocalChains, SkeletonPose } from './rigDraw';

interface TrailSample {
  t: Vec2;
  b: Vec2;
}
interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  t: number;
}
interface ShockRing {
  x: number;
  y: number;
  t: number;
  big: number;
}
interface DmgNum {
  x: number;
  y: number;
  t: number;
  n: number;
  big: number;
}
interface ArrowShot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  big: number;
  life: number;
  hit: boolean;
}

const SMEAR_RAMP = ramp('#e8f4f8');
const AUTO_SEQ: ['idle' | 'run' | 'combo', number][] = [
  ['idle', 2.2],
  ['run', 2.4],
  ['combo', 4.3],
];

/** Exact Tier-5 Character Arena Actor with underdamped springs, 9 Verlet chain groups, smear frames & soft additive VFX. */
export class Bac5ActorCell {
  readonly c: Bac5CharDef;
  readonly el: HTMLDivElement;
  readonly cv: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly off: HTMLCanvasElement;
  readonly octx: CanvasRenderingContext2D;
  readonly px = new Px();
  readonly rp: Record<string, number[]> = {};
  readonly jcEl: HTMLElement;

  t = 0;
  act: 'idle' | 'run' | 'combo' = 'idle';
  prev: Bac5Pose | null = null;
  blendT = 1;
  lastPose: Bac5Pose | null = null;
  comboT = 0;
  autoT = 0;

  // Tier-5 Verlet secondary physics chains
  hair: Chain;
  rib: Chain[];
  sash: Chain[];
  lock: Chain[];
  pend: Chain;
  cloth: Chain[];
  slc: Chain[];
  tassel: Chain;

  // Tier-5 underdamped joint spring state
  sm: Bac5Pose | null = null;
  sv: Record<string, number> = {};
  prevJ: { w: Vec2; t: Vec2 } | null = null;
  blink = 0;

  // High-res soft additive VFX & hit feedback
  trail: TrailSample[] = [];
  sparks: Spark[] = [];
  rings: ShockRing[] = [];
  nums: DmgNum[] = [];
  arrows: ArrowShot[] = [];
  stop = 0;
  shake = 0;
  dummy = { a: 0, v: 0, flash: 0 };
  scroll = 0;
  lastRoot: number | null = null;

  constructor(c: Bac5CharDef, container: HTMLElement, onFocus?: () => void) {
    this.c = c;
    for (const k of Object.keys(c.mat)) this.rp[k] = ramp(c.mat[k]);

    this.el = document.createElement('div');
    this.el.className = 'cell';
    this.el.dataset.char = c.id;
    this.el.innerHTML = `<canvas></canvas><div class="tag" style="color:rgb(${c.fx.join(',')})">${c.name} · <b class="jc"></b><small>${c.sub}</small></div>`;
    if (onFocus) this.el.addEventListener('dblclick', onFocus);
    container.appendChild(this.el);

    this.cv = this.el.querySelector('canvas')!;
    this.ctx = this.cv.getContext('2d')!;
    this.jcEl = this.el.querySelector('.jc')!;
    this.off = document.createElement('canvas');
    this.off.width = W;
    this.off.height = H;
    this.octx = this.off.getContext('2d')!;

    this.hair = new Chain(9, 2.3, 1000);
    this.rib = [new Chain(6, 2.1, 450), new Chain(6, 2.1, 450)];
    this.sash = [new Chain(6, 2.4, 650), new Chain(6, 2.4, 650)];
    this.lock = [new Chain(5, 1.8, 900), new Chain(5, 1.8, 900), new Chain(6, 1.9, 900)];
    this.pend = new Chain(4, 1.5, 1100);
    const clothSeg = c.weapon === 'unarmed' ? 1.5 : 1.9;
    this.cloth = [new Chain(7, clothSeg, 700), new Chain(7, clothSeg, 700), new Chain(7, clothSeg, 700)];
    this.slc = [new Chain(5, 1.5, 800), new Chain(5, 1.5, 800)];
    this.tassel = new Chain(6, 1.35, 420);
  }

  setAct(a: 'idle' | 'run' | 'combo'): void {
    if (this.act === a) return;
    this.prev = this.lastPose;
    this.blendT = 0;
    this.act = a;
    this.comboT = 0;
  }

  resetCombo(): void {
    this.comboT = 0;
    this.trail.length = 0;
    this.arrows.length = 0;
    this.sparks.length = 0;
    this.rings.length = 0;
    this.nums.length = 0;
    this.stop = 0;
    this.shake = 0;
    this.dummy = { a: 0, v: 0, flash: 0 };
  }

  private burst(x: number, y: number, big: number): void {
    for (let i = 0; i < (big ? 26 : 16); i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 40 + Math.random() * 90 * (big ? 1.4 : 1);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * v + 30,
        vy: Math.sin(a) * v - 40,
        life: 0.35 + Math.random() * 0.3,
        t: 0,
      });
    }
    this.rings.push({ x, y, t: 0, big });
    this.stop = big ? 0.13 : 0.075;
    this.shake = big ? 3 : 1.8;
    this.dummy.v += big ? 5 : 3;
    this.dummy.flash = 0.08;
    const mult = this.c.weapon === 'spear' ? 1.25 : this.c.weapon === 'unarmed' ? 0.9 : 1.0;
    const xStagger = (this.nums.length % 2 === 0 ? -5 : 6) + (Math.random() * 4 - 2);
    this.nums.push({
      x: x + xStagger,
      y: y - 8,
      t: 0,
      n: Math.round((big ? 320 : 140) * (0.85 + Math.random() * 0.3) * mult),
      big,
    });
  }

  private drawGlowTrail(ctx: CanvasRenderingContext2D, S: number, big: boolean): void {
    const tr = this.trail;
    if (tr.length < 3) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let pass = 0; pass < 3; pass++) {
      ctx.beginPath();
      for (let i = 0; i < tr.length; i++) {
        const q = tr[i];
        ctx.lineTo(q.t[0] * S, q.t[1] * S);
      }
      for (let i = tr.length - 1; i >= 0; i--) {
        const q = tr[i];
        const k = pass === 0 ? 0.15 : pass === 1 ? 0.45 : 0.8;
        ctx.lineTo(lerp(q.t[0], q.b[0], k) * S, lerp(q.t[1], q.b[1], k) * S);
      }
      ctx.closePath();
      const g = ctx.createLinearGradient(
        tr[0].t[0] * S,
        tr[0].t[1] * S,
        tr[tr.length - 1].t[0] * S,
        tr[tr.length - 1].t[1] * S,
      );
      const a = [0.6, 0.32, 0.16][pass] * (big ? 1.2 : 1);
      const cc = pass === 0 ? '255,255,255' : this.c.fx.join(',');
      g.addColorStop(0, `rgba(${cc},0)`);
      g.addColorStop(1, `rgba(${cc},${a})`);
      ctx.fillStyle = g;
      ctx.fill();
    }
    ctx.restore();
  }

  update(dt: number, globalAct: Bac5Action, showBones: boolean): void {
    if (globalAct === 'auto') {
      this.autoT += dt;
      let T = 0;
      const tot = AUTO_SEQ.reduce((a, b) => a + b[1], 0);
      const at = this.autoT % tot;
      for (const [a, d] of AUTO_SEQ) {
        if (at < T + d) {
          this.setAct(a);
          break;
        }
        T += d;
      }
    } else {
      this.setAct(globalAct);
    }

    // Hit-stop freeze frames (0.04x speed!)
    let sdt = dt;
    if (this.stop > 0) {
      this.stop -= dt;
      sdt = dt * 0.04;
    }
    this.t += sdt;
    this.blendT = Math.min(1, this.blendT + sdt / 0.16);

    let p: Bac5Pose;
    const hitNow: ComboKeyframe[] = [];
    const shootNow: ComboKeyframe[] = [];

    if (this.act === 'combo') {
      const prevT = this.comboT;
      this.comboT += sdt;
      const r = comboPose(this.c, this.comboT);
      p = r.p;
      const ks = COMBO[this.c.weapon];
      const T = r.T;
      const a = prevT % T;
      const b = this.comboT % T;
      for (const k of ks) {
        const crossed = (a < k.t && b >= k.t) || (b < a && k.t <= b);
        if (crossed && k.hit) hitNow.push(k);
        if (crossed && k.shoot) shootNow.push(k);
      }
    } else {
      p = procPose(this.c, this.act, this.t);
    }

    if (this.prev && this.blendT < 1) {
      p = Object.assign(blendPose(this.prev, p, E.io(this.blendT)), { trail: p.trail });
    }
    this.lastPose = p;

    // Exact Tier-5 underdamped joint springs (overshoot & settle hierarchy!)
    if (!this.sm) {
      this.sm = JSON.parse(JSON.stringify(p)) as Bac5Pose;
      this.sv = {};
    }
    const sm = this.sm;
    const sv = this.sv;
    const sprScalar = (key: 'sp' | 'ch' | 'nk' | 'hd' | 'w', tv: number, k: number, d: number) => {
      const id = `${key}-1`;
      let x = sm[key];
      let v = sv[id] || 0;
      const h = Math.min(sdt, 1 / 60);
      const n = Math.max(1, Math.ceil(sdt / Math.max(h, 1e-4)));
      const sub = sdt / n;
      for (let q = 0; q < n; q++) {
        v += ((tv - x) * k - v * d) * sub;
        x += v * sub;
      }
      sv[id] = v;
      sm[key] = x;
    };
    const sprArr = (key: 'aN' | 'aF' | 'lN' | 'lF', i: number, tv: number, k: number, d: number) => {
      const id = `${key}${i}`;
      let x = sm[key][i];
      let v = sv[id] || 0;
      const h = Math.min(sdt, 1 / 60);
      const n = Math.max(1, Math.ceil(sdt / Math.max(h, 1e-4)));
      const sub = sdt / n;
      for (let q = 0; q < n; q++) {
        v += ((tv - x) * k - v * d) * sub;
        x += v * sub;
      }
      sv[id] = v;
      sm[key][i] = x;
    };
    sprScalar('sp', p.sp, 700, 30);
    sprScalar('ch', p.ch, 520, 24);
    sprScalar('nk', p.nk, 380, 20);
    sprScalar('hd', p.hd, 260, 16);
    sprScalar('w', p.w, 620, 26);
    for (const k of ['aN', 'aF'] as const) {
      const cfg: [number, number][] = [
        [900, 36],
        [620, 26],
        [380, 18],
      ];
      cfg.forEach(([K, D], i) => sprArr(k, i, p[k][i], K, D));
    }
    for (const k of ['lN', 'lF'] as const) {
      [0, 1, 2].forEach((i) => sprArr(k, i, p[k][i], 1400, 52));
    }
    p = {
      ...p,
      sp: sm.sp,
      ch: sm.ch,
      nk: sm.nk,
      hd: sm.hd,
      w: sm.w,
      aN: [...sm.aN] as [number, number, number],
      aF: [...sm.aF] as [number, number, number],
      lN: [...sm.lN] as [number, number, number],
      lF: [...sm.lF] as [number, number, number],
    };

    if (this.act === 'run') this.scroll += sdt * 70;

    // Build FK + IK skeleton & ground feet accurately
    const rx = 34 + p.x;
    const J: SkeletonPose = buildSkeleton(this.c, p, rx);
    const fy = Math.max(
      J.lN.a[1] + 1.8 * this.c.build,
      J.lN.t[1] + 1.4 * this.c.build,
      J.lF.a[1] + 1.8 * this.c.build,
      J.lF.t[1] + 1.4 * this.c.build,
    );
    const oy = Math.round(GROUND - fy - p.air);
    const fl = p.face < 0 ? 1 : 0;
    const ox = rx;
    const wx = (q: Vec2) => (fl ? 2 * ox - q[0] : q[0]);
    const Wp = (q: Vec2): Vec2 => [wx(q), q[1] + oy];
    const toLocal = (q: Vec2): Vec2 => [fl ? 2 * ox - q[0] : q[0], q[1] - oy];

    // Step Verlet chains in world coordinates
    const vel = this.lastRoot !== null ? (rx - this.lastRoot) / Math.max(1e-4, sdt) : 0;
    this.lastRoot = rx;
    const wind = -(this.act === 'run' ? 260 : 0) - vel * 25 - 30 + Math.sin(this.t * 1.7) * 30;
    const hd = dir(J.hd);
    const fw: Vec2 = [-hd[1], hd[0]];
    const Fh = (k: number, u: number): Vec2 => [J.Hc[0] + fw[0] * k + hd[0] * u, J.Hc[1] + fw[1] * k + hd[1] * u];
    const stepCh = (ch: Chain, anc: Vec2) => ch.step(Wp(anc), Math.max(sdt, 1e-4), wind);

    stepCh(this.hair, Fh(-2.4, 3.2));
    stepCh(this.rib[0], Fh(-2.6, 3.8));
    stepCh(this.sash[0], [J.S[0] - 3.5, J.S[1] + 2.6]);
    stepCh(this.lock[0], Fh(2.2, 1.0));
    stepCh(this.lock[1], Fh(-0.4, 0.6));
    stepCh(this.lock[2], Fh(-3.4, 2.0));
    stepCh(this.pend, [J.S[0] + 3.2, J.S[1] + 3.2]);

    // 3x7 Verlet robe cloth pulled gently toward near/far leg knees + wind + gravity!
    const kn = (Lg: SkeletonPose['lN']) => Wp([lerp(Lg.k[0], Lg.a[0], 0.6), lerp(Lg.k[1], Lg.a[1], 0.6)]);
    const kF = kn(J.lF);
    const kN = kn(J.lN);
    const ancCloth: Vec2[] = [
      [J.R[0] - 3.4, J.R[1] - 0.5],
      [J.R[0] + 0.4, J.R[1] - 0.5],
      [J.R[0] + 3.6, J.R[1] - 0.5],
    ];
    const tgtCloth: Vec2[] = [
      [kF[0] - 3, kF[1]],
      [(kF[0] + kN[0]) / 2, (kF[1] + kN[1]) / 2 + 1],
      [kN[0] + 3.5, kN[1]],
    ];
    this.cloth.forEach((ch, j) => {
      stepCh(ch, ancCloth[j]);
      const a0 = ch.p[0];
      for (let i = 1; i < ch.p.length; i++) {
        const k = i / (ch.p.length - 1);
        const tx = lerp(a0[0], tgtCloth[j][0], k);
        const ty = lerp(a0[1], tgtCloth[j][1], k);
        const q = ch.p[i];
        q[0] = lerp(q[0], tx, 0.18);
        q[1] = lerp(q[1], ty, 0.18);
      }
    });
    const slcAncN: Vec2 =
      this.c.weapon === 'unarmed' ? J.aN.w : [lerp(J.aN.e[0], J.aN.w[0], 0.5), lerp(J.aN.e[1], J.aN.w[1], 0.5)];
    const slcAncF: Vec2 =
      this.c.weapon === 'unarmed' ? J.aF.w : [lerp(J.aF.e[0], J.aF.w[0], 0.5), lerp(J.aF.e[1], J.aF.w[1], 0.5)];
    stepCh(this.slc[0], slcAncN);
    stepCh(this.slc[1], slcAncF);

    if (this.c.weapon === 'spear') {
      const sd = dir(J.wa);
      const collar: Vec2 = [J.wt[0] - sd[0] * 6.5, J.wt[1] - sd[1] * 6.5];
      stepCh(this.tassel, collar);
    }

    // Joint count readout matching Tier-5 formula!
    const extraTassel = this.c.weapon === 'spear' ? this.tassel.p.length : 0;
    const nJoints = 46 + this.hair.p.length + this.rib[0].p.length + this.sash[0].p.length + 10 + 6 + 4 + 21 + 10 + extraTassel;
    if (this.jcEl.textContent !== `${nJoints} khớp`) this.jcEl.textContent = `${nJoints} khớp`;

    // Pixel raster pass
    drawBg(this.px, this.scroll);
    this.px.ch.fill(0);
    if (this.act !== 'run') drawDummy(this.px, this.dummy.a, this.dummy.flash);

    const loc = (ch: Chain) => ({ p: ch.p.map(toLocal) });
    const chainsLocal: LocalChains = {
      hair: loc(this.hair),
      rib: this.rib.map(loc),
      sash: this.sash.map(loc),
      lock: this.lock.map(loc),
      pend: loc(this.pend),
      cloth: this.cloth.map(loc),
      slc: this.slc.map(loc),
      tassel: loc(this.tassel),
    };
    this.blink = (this.blink + sdt) % 3.4;

    // Tier-5 High-Velocity Smear Frames when weapon/limb speed > 260 px/s!
    const smearOrigin: Vec2 =
      this.c.weapon === 'unarmed'
        ? J.wp
        : this.c.weapon === 'spear'
          ? [lerp(J.wb[0], J.wt[0], 0.56), lerp(J.wb[1], J.wt[1], 0.56)]
          : J.aN.w;
    if (this.prevJ && this.c.weapon !== 'bow') {
      const pw = this.prevJ.w;
      const pt = this.prevJ.t;
      const cw = smearOrigin;
      const ct = J.wt;
      const sp = Math.hypot(ct[0] - pt[0], ct[1] - pt[1]) / Math.max(sdt, 1e-3);
      if (sp > 260) {
        const n = 4;
        for (let i = 1; i < n; i++) {
          const k = i / n;
          const a: Vec2 = [lerp(pw[0], cw[0], k), lerp(pw[1], cw[1], k)];
          const b: Vec2 = [lerp(pt[0], ct[0], k), lerp(pt[1], ct[1], k)];
          capsule(this.px, ox, oy, fl, a, b, 0.9, 0.4, SMEAR_RAMP, 0, '');
          if (this.c.weapon === 'sword') {
            capsule(
              this.px,
              ox,
              oy,
              fl,
              [lerp(J.aN.e[0], a[0], 0.5), lerp(J.aN.e[1], a[1], 0.5)],
              a,
              1.6,
              1.4,
              this.rp.robe,
              0,
              '',
            );
          }
        }
      }
    }
    this.prevJ = { w: [...smearOrigin], t: [...J.wt] };

    drawCharTier5(this.px, this.c, this.rp, chainsLocal, p, J, ox, oy, fl, this.t, this.blink);
    compositeSilhouetteAndShadow(this.px, rx, p.air);
    this.octx.putImageData(this.px.img, 0, 0);

    // Weapon trail samples (world space)
    const tip = Wp(J.wt);
    const bas = Wp(
      this.c.weapon === 'spear'
        ? [lerp(J.wb[0], J.wt[0], 0.48), lerp(J.wb[1], J.wt[1], 0.48)]
        : this.c.weapon === 'unarmed'
          ? J.wp
          : J.wb,
    );
    if (p.trail && this.c.weapon !== 'bow') {
      this.trail.push({ t: tip, b: bas });
      while (this.trail.length > 9) this.trail.shift();
    } else {
      this.trail.length = Math.max(0, this.trail.length - 2);
    }

    // Spawn flying spirit arrows for Bow Class + bowstring release pulse!
    for (const k of shootNow) {
      const startW = Wp(J.wt);
      const count = k.big ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const spread = k.big ? (i - 1) * 18 : 0;
        const speed = k.big ? 220 : 200;
        this.arrows.push({
          x: startW[0],
          y: startW[1] + (k.big ? (i - 1) * 2.5 : 0),
          vx: speed,
          vy: spread + (k.big ? 16 : 0),
          big: k.big ? 1 : 0,
          life: 0.7,
          hit: false,
        });
      }
      this.rings.push({ x: startW[0] - 2, y: startW[1], t: 0.16, big: 0 });
      this.shake = Math.max(this.shake, k.big ? 1.8 : 0.9);
    }

    // Update flying arrows & collide with Dummy!
    for (const ar of this.arrows) {
      ar.x += ar.vx * sdt;
      ar.y += ar.vy * sdt;
      ar.life -= sdt;
      if (!ar.hit && this.act !== 'run' && ar.x >= 94 && ar.x <= 108) {
        ar.hit = true;
        ar.life = 0;
        this.burst(98, clamp(ar.y, 44, 68), ar.big);
      }
    }
    this.arrows = this.arrows.filter((a) => a.life > 0 && a.x < W + 16);

    for (const k of hitNow) {
      this.burst(Math.min(Math.max(tip[0], 92), 106), clamp(tip[1], 40, 66), k.big || 0);
    }

    // Display composite + High-Res Soft Additive VFX (ZERO shadowBlur, ZERO ctx.filter!)
    const ctx = this.ctx;
    const cv = this.cv;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(128, Math.round(cv.clientWidth * dpr));
    const chh = Math.max(90, Math.round(cv.clientHeight * dpr));
    if (cv.width !== cw || cv.height !== chh) {
      cv.width = cw;
      cv.height = chh;
    }
    const S = cw / W;
    this.shake = Math.max(0, this.shake - dt * 14);
    const shx = (Math.random() - 0.5) * this.shake * S * 0.7;
    const shy = (Math.random() - 0.5) * this.shake * S * 0.7;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#05080c';
    ctx.fillRect(0, 0, cw, chh);
    ctx.drawImage(this.off, shx, shy, cw, chh);
    ctx.setTransform(1, 0, 0, 1, shx, shy);

    this.drawGlowTrail(ctx, S, p.air > 5);

    // Soft additive Bow charge aura + spirit arrows + rings + bouncing sparks
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (this.c.weapon === 'bow' && (p.draw ?? 0) > 0.55) {
      const charge = clamp(((p.draw ?? 0) - 0.55) / 0.45, 0, 1);
      const R = (4 + charge * 7.5) * S;
      const g = ctx.createRadialGradient(tip[0] * S, tip[1] * S, 0, tip[0] * S, tip[1] * S, R);
      g.addColorStop(0, `rgba(255,255,255,${charge * 0.85})`);
      g.addColorStop(0.45, `rgba(${this.c.fx.join(',')},${charge * 0.48})`);
      g.addColorStop(1, `rgba(${this.c.fx.join(',')},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(tip[0] * S, tip[1] * S, R, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const ar of this.arrows) {
      const ang = Math.atan2(ar.vy, ar.vx);
      ctx.save();
      ctx.translate(ar.x * S, ar.y * S);
      ctx.rotate(ang);
      const len = (ar.big ? 24 : 18) * S;
      const thick = (ar.big ? 2.4 : 1.5) * S;
      const g = ctx.createLinearGradient(-len, 0, 3 * S, 0);
      g.addColorStop(0, `rgba(${this.c.fx.join(',')},0)`);
      g.addColorStop(0.62, `rgba(${this.c.fx.join(',')},0.78)`);
      g.addColorStop(1, 'rgba(255,255,255,0.98)');
      ctx.fillStyle = g;
      ctx.fillRect(-len, -thick, len + 3 * S, thick * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-len * 0.45, -thick * 0.35, len * 0.45 + 3 * S, thick * 0.7);
      ctx.restore();
    }

    for (const r of this.rings) {
      r.t += dt;
      const k = r.t / 0.35;
      const R = (6 + k * (r.big ? 28 : 18)) * S;
      ctx.strokeStyle = `rgba(${this.c.fx.join(',')},${(1 - k) * 0.8})`;
      ctx.lineWidth = S * (r.big ? 2.2 : 1.4) * (1 - k);
      ctx.beginPath();
      ctx.ellipse(r.x * S, r.y * S, R, R * 0.75, 0, 0, Math.PI * 2);
      ctx.stroke();
      const g = ctx.createRadialGradient(r.x * S, r.y * S, 0, r.x * S, r.y * S, R * 0.8);
      g.addColorStop(0, `rgba(255,255,255,${(1 - k) * 0.6})`);
      g.addColorStop(0.4, `rgba(${this.c.fx.join(',')},${(1 - k) * 0.35})`);
      g.addColorStop(1, `rgba(${this.c.fx.join(',')},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(r.x * S, r.y * S, R * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    this.rings = this.rings.filter((r) => r.t < 0.35);

    for (const s of this.sparks) {
      s.t += sdt;
      s.vy += 260 * sdt;
      s.vx *= 0.98;
      s.x += s.vx * sdt;
      s.y += s.vy * sdt;
      if (s.y > GROUND) {
        s.y = GROUND;
        s.vy *= -0.35;
        s.vx *= 0.6;
      }
      const k = s.t / s.life;
      const cool = k < 0.3 ? '255,255,240' : this.c.fx.join(',');
      ctx.fillStyle = `rgba(${cool},${1 - k})`;
      const z = Math.max(1, S * (1 - k * 0.5));
      ctx.fillRect(Math.round((s.x * S) / z) * z, Math.round((s.y * S) / z) * z, z, z);
    }
    this.sparks = this.sparks.filter((s) => s.t < s.life);
    ctx.restore();

    // Crisp damage numbers
    ctx.textAlign = 'center';
    for (const n of this.nums) {
      n.t += dt;
      const k = n.t / 0.9;
      const y = (n.y - k * 14) * S;
      const sc = n.big ? 1.3 : 1;
      ctx.font = `800 ${Math.round(S * (6 + (1 - Math.min(1, k * 4)) * 3) * sc)}px system-ui, sans-serif`;
      ctx.lineWidth = S * 1.25;
      ctx.strokeStyle = `rgba(10,6,4,${1 - k})`;
      ctx.strokeText(String(n.n), n.x * S, y);
      ctx.fillStyle = n.big ? `rgba(255,220,120,${1 - k})` : `rgba(255,255,255,${1 - k})`;
      ctx.fillText(String(n.n), n.x * S, y);
    }
    this.nums = this.nums.filter((n) => n.t < 0.9);
    ctx.textAlign = 'left';

    // Spring-loaded dummy recovery
    this.dummy.v += (-this.dummy.a * 60 - this.dummy.v * 6) * dt;
    this.dummy.a += this.dummy.v * dt * 0.05;
    this.dummy.flash = Math.max(0, this.dummy.flash - dt);

    // Optional Skeleton & Verlet Debug Overlay (including 6-segment Bézier spine!)
    if (showBones) {
      ctx.save();
      ctx.lineWidth = Math.max(1, S * 0.35);
      ctx.strokeStyle = 'rgba(255,230,120,.9)';
      ctx.fillStyle = '#ff5a8a';
      const Q = (q: Vec2): Vec2 => [wx(q) * S, (q[1] + oy) * S];
      const spineSegs: [Vec2, Vec2][] = [];
      let spPrev = J.R;
      for (let i = 1; i <= 6; i++) {
        const k = i / 6;
        const u = 1 - k;
        const q: Vec2 = [
          u * u * J.R[0] + 2 * u * k * J.S[0] + k * k * J.C[0],
          u * u * J.R[1] + 2 * u * k * J.S[1] + k * k * J.C[1],
        ];
        spineSegs.push([spPrev, q]);
        spPrev = q;
      }
      const segs: [Vec2, Vec2][] = [
        ...spineSegs,
        [J.C, J.N],
        [J.N, J.Hc],
        [J.aN.sh, J.aN.e],
        [J.aN.e, J.aN.w],
        [J.aN.w, J.aN.h],
        [J.aF.sh, J.aF.e],
        [J.aF.e, J.aF.w],
        [J.lN.hp, J.lN.k],
        [J.lN.k, J.lN.a],
        [J.lN.a, J.lN.t],
        [J.lF.hp, J.lF.k],
        [J.lF.k, J.lF.a],
        [J.lF.a, J.lF.t],
        [J.wb, J.wt],
      ];
      for (const [a, b] of segs) {
        const A = Q(a);
        const B = Q(b);
        ctx.beginPath();
        ctx.moveTo(A[0], A[1]);
        ctx.lineTo(B[0], B[1]);
        ctx.stroke();
      }
      for (const [a, b] of segs) {
        for (const q of [a, b]) {
          const A = Q(q);
          ctx.fillRect(A[0] - S * 0.55, A[1] - S * 0.55, S * 1.1, S * 1.1);
        }
      }
      ctx.fillStyle = '#5ef2d4';
      const chainsDbg = [this.hair, this.rib[0], this.sash[0], ...this.lock, this.pend, ...this.cloth];
      if (this.c.weapon === 'spear') chainsDbg.push(this.tassel);
      for (const ch of chainsDbg) {
        if (ch.init) {
          for (const q of ch.p) {
            ctx.fillRect(q[0] * S - S * 0.4, q[1] * S - S * 0.4, S * 0.8, S * 0.8);
          }
        }
      }
      ctx.restore();
    }
  }
}
