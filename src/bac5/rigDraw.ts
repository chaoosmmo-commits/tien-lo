import { Bac5CharDef, Bac5Pose } from './characters';
import { dir, H, ik, lerp, Vec2, W } from './math';
import { capsule, poly, Px } from './raster';

export interface ArmJoints {
  sh: Vec2;
  e: Vec2;
  w: Vec2;
  h: Vec2;
  ua: number;
  fa: number;
  ha: number;
}

export interface LegJoints {
  hp: Vec2;
  k: Vec2;
  a: Vec2;
  t: Vec2;
  th: number;
  sh: number;
  ft: number;
}

export interface SkeletonPose {
  R: Vec2;
  S: Vec2;
  C: Vec2;
  N: Vec2;
  Hc: Vec2;
  hd: number;
  ch: number;
  sp: number;
  aN: ArmJoints;
  aF: ArmJoints;
  lN: LegJoints;
  lF: LegJoints;
  wa: number;
  wb: Vec2;
  wt: Vec2;
  wp: Vec2;
  bowTop?: Vec2;
  bowBot?: Vec2;
  bowStr?: Vec2;
}

export interface LocalChains {
  hair: { p: Vec2[] };
  rib: { p: Vec2[] }[];
  sash: { p: Vec2[] }[];
  lock: { p: Vec2[] }[];
  pend: { p: Vec2[] };
  cloth: { p: Vec2[] }[];
  slc: { p: Vec2[] }[];
  tassel: { p: Vec2[] };
}

/** Exact Tier-5 FK Skeleton + 2-Bone IK off-hand for 2-handed weapons (Bow string draw & Spear rear grip). */
export function buildSkeleton(c: Bac5CharDef, p: Bac5Pose, rx: number): SkeletonPose {
  const s = c.build;
  const sp = -90 + p.sp;
  const ch = sp + p.ch;
  const nk = ch + p.nk;
  const hd = nk + p.hd;
  const R: Vec2 = [rx, 0];
  const add = (a: Vec2, ang: number, l: number): Vec2 => {
    const d = dir(ang);
    return [a[0] + d[0] * l * s, a[1] + d[1] * l * s];
  };
  const S = add(R, sp, 6.5);
  const C = add(S, ch, 6.5);
  const N = add(C, nk, 2.6);
  const Hc = add(N, hd, 4.4);
  const shN = add(C, ch, -1.4);
  const shF: Vec2 = [shN[0] - 1.6 * s, shN[1] + 0.3];

  const mkArm = (sh: Vec2, a: [number, number, number]): ArmJoints => {
    const ua = ch + a[0];
    const fa = ua + a[1];
    const ha = fa + a[2];
    const e = add(sh, ua, 8);
    const w = add(e, fa, 7.2);
    const h = add(w, ha, 2);
    return { sh, e, w, h, ua, fa, ha };
  };
  const aN = mkArm(shN, p.aN);
  let aF = mkArm(shF, p.aF);

  const mkLeg = (hp: Vec2, l: [number, number, number]): LegJoints => {
    const th = 90 + l[0];
    const sh = th + l[1];
    const ft = sh - 90 + l[2];
    const k = add(hp, th, 10.5);
    const a = add(k, sh, 10.5);
    const t = add(a, ft, 4.6);
    return { hp, k, a, t, th, sh, ft };
  };
  const lN = mkLeg([rx + 1.2 * s, 0], p.lN);
  const lF = mkLeg([rx - 1.2 * s, 0], p.lF);

  const wa = aN.ha + p.w;
  const wb = add(aN.w, aN.ha, 1.2);
  let wt: Vec2 = add(wb, wa, 24);
  let wp: Vec2 = add(wb, wa, -3.2);
  let bowTop: Vec2 | undefined;
  let bowBot: Vec2 | undefined;
  let bowStr: Vec2 | undefined;

  if (c.weapon === 'unarmed') {
    // Tip tracks active striking fist or flying snap-kick foot!
    if (p.air > 5) {
      wt = lN.t;
      wp = lN.k;
    } else if (aF.h[0] > aN.h[0] + 2) {
      wt = aF.h;
      wp = aF.e;
    } else {
      wt = aN.h;
      wp = aN.e;
    }
  } else if (c.weapon === 'spear') {
    wt = add(wb, wa, 25);
    wp = add(wb, wa, -21);
    const gripBack = add(wb, wa, -9);
    const [e, w] = ik(shF, gripBack, 8 * s, 7.2 * s, -1);
    const fa = Math.atan2(w[1] - e[1], w[0] - e[0]) * (180 / Math.PI);
    aF = { sh: shF, e, w, h: w, ua: Math.atan2(e[1] - shF[1], e[0] - shF[0]) * (180 / Math.PI), fa, ha: fa };
  } else if (c.weapon === 'bow') {
    // Bow riser locked in front hand (aN); off-hand (aF) uses 2-bone IK to pull the bowstring!
    const bowAng = p.w;
    const d = dir(bowAng);
    const n: Vec2 = [-d[1], d[0]];
    const pull = p.draw ?? 0.25;
    const flex = 1 + pull * 0.14;
    bowTop = [wb[0] - d[0] * (3.2 * flex) - n[0] * 11.2, wb[1] - d[1] * (3.2 * flex) - n[1] * 11.2];
    bowBot = [wb[0] - d[0] * (3.2 * flex) + n[0] * 11.2, wb[1] - d[1] * (3.2 * flex) + n[1] * 11.2];
    bowStr = [wb[0] - d[0] * (2.6 + pull * 10.5), wb[1] - d[1] * (2.6 + pull * 10.5)];
    wt = [bowStr[0] + d[0] * 18.5, bowStr[1] + d[1] * 18.5];
    wp = bowStr;
    if (pull > 0.12) {
      // Authentic archer draw elbow bends high/back (-1) aligned with the arrow shaft!
      const [e, w] = ik(shF, bowStr, 8 * s, 7.2 * s, -1);
      const fa = Math.atan2(w[1] - e[1], w[0] - e[0]) * (180 / Math.PI);
      aF = { sh: shF, e, w, h: w, ua: Math.atan2(e[1] - shF[1], e[0] - shF[0]) * (180 / Math.PI), fa, ha: fa };
    }
  }

  return { R, S, C, N, Hc, hd, ch, sp, aN, aF, lN, lF, wa, wb, wt, wp, bowTop, bowBot, bowStr };
}

/** Exact Tier-5 per-pixel renderer (6-segment Bézier spine, breathing chest, muscle bulge, 3x7 cloth, 2x5 sleeves, 3 locks, pendant, blink). */
export function drawCharTier5(
  px: Px,
  c: Bac5CharDef,
  rp: Record<string, number[]>,
  chains: LocalChains,
  p: Bac5Pose,
  J: SkeletonPose,
  ox: number,
  oy: number,
  fl: number,
  t: number,
  blink: number,
): void {
  const s = c.build;
  const C = (a: Vec2, b: Vec2, ra: number, rb: number, m: string, far: number, tex = '') =>
    capsule(px, ox, oy, fl, a, b, ra * s, rb * s, rp[m], far, tex);
  const L = (pts: Vec2[], m: string, far: number, fold: number) => poly(px, ox, oy, fl, pts, rp[m], far, fold);
  const chainDraw = (ch: { p: Vec2[] }, m: string, r0: number, r1: number, far: number) => {
    for (let i = 0; i < ch.p.length - 1; i++) {
      const k = i / (ch.p.length - 1);
      C(ch.p[i], ch.p[i + 1], lerp(r0, r1, k), lerp(r0, r1, k + 1 / (ch.p.length - 1)), m, far);
    }
  };
  const bend = (a: number) => Math.min(1, Math.abs(a) / 110);

  const armDraw = (A: ArmJoints, far: number, isN: number) => {
    const mb = 1 + 0.28 * bend(((A.fa - A.ua + 540) % 360) - 180);
    C(A.sh, A.e, 2.1 * mb, 1.9, 'robe', far, '');
    C(A.e, A.w, 1.8, 1.5, c.weapon === 'unarmed' ? 'band' : 'skin', far, c.weapon === 'unarmed' ? 'band' : '');
    const sc = isN ? chains.slc[0] : chains.slc[1];
    if (sc && sc.p.length) {
      const q = sc.p;
      if (c.weapon === 'unarmed') {
        // Agile martial wrist-wrap tail fluttering from bandaged wrist!
        for (let i = 0; i < q.length - 1; i++) C(q[i], q[i + 1], 0.85 - i * 0.12, 0.72 - i * 0.12, 'band', far);
      } else {
        for (let i = 0; i < q.length - 1; i++) C(q[i], q[i + 1], 2.0 - i * 0.35, 1.7 - i * 0.35, 'robe2', far);
      }
    }
    C(A.w, A.w, 1.9, 1.9, 'trim', far);
    C(A.w, A.h, 1.6, 1.4, 'skin', far);
    // Tier 3..5 fingers + thumb!
    const d = dir(A.ha || A.fa || 0);
    C([A.h[0] + d[0] * 0.6, A.h[1] + d[1] * 0.6 + 0.6], [A.h[0] + d[0] * 1.4, A.h[1] + d[1] * 1.4 + 0.8], 0.75, 0.6, 'skin', far);
    C([A.w[0] - d[1] * 1.1, A.w[1] + d[0] * 1.1], [A.w[0] - d[1] * 1.1, A.w[1] + d[0] * 1.1], 0.6, 0.6, 'skin', far);
  };

  const legDraw = (Lg: LegJoints, far: number) => {
    const kb = 1 + 0.22 * bend(Lg.sh - Lg.th);
    C(Lg.hp, Lg.k, 2.9, 2.3, 'pants', far);
    C(Lg.k, Lg.a, 2.3 * kb, 1.8, 'pants', far);
    C(Lg.a, Lg.t, 1.8, 1.4, 'boot', far);
    const d = dir(Lg.ft);
    C(Lg.t, [Lg.t[0] + d[0] * 1.2, Lg.t[1] + d[1] * 1.2], 1.2, 0.9, 'boot', far);
    C([Lg.a[0], Lg.a[1] - 2], Lg.a, 2.1, 2.0, 'boot', far);
  };

  const weaponDraw = () => {
    if (c.weapon === 'unarmed') return;
    if (c.weapon === 'sword') {
      const d = dir(J.wa);
      const n: Vec2 = [-d[1], d[0]];
      C(J.wp, J.wb, 0.9, 0.9, 'grip', 0);
      C([J.wb[0] + n[0] * 2.6, J.wb[1] + n[1] * 2.6], [J.wb[0] - n[0] * 2.6, J.wb[1] - n[1] * 2.6], 0.9, 0.9, 'gold', 0);
      C([J.wb[0] + d[0] * 1.2, J.wb[1] + d[1] * 1.2], J.wt, 1.0, 0.35, 'steel', 0, 'steel');
      return;
    }
    if (c.weapon === 'spear') {
      const d = dir(J.wa);
      const n: Vec2 = [-d[1], d[0]];
      const neck: Vec2 = [J.wt[0] - d[0] * 7.2, J.wt[1] - d[1] * 7.2];
      // Shaft + gold collar + sharp spear blade + Verlet crimson tassel!
      C(J.wp, neck, 0.95, 0.95, 'grip', 0);
      C(J.wp, [J.wp[0] + d[0] * 2.6, J.wp[1] + d[1] * 2.6], 1.35, 1.2, 'gold', 0);
      C(neck, [neck[0] + d[0] * 1.8, neck[1] + d[1] * 1.8], 1.45, 1.35, 'gold', 0);
      L(
        [
          [neck[0] + d[0] * 1.4 + n[0] * 1.7, neck[1] + d[1] * 1.4 + n[1] * 1.7],
          J.wt,
          [neck[0] + d[0] * 1.4 - n[0] * 1.7, neck[1] + d[1] * 1.4 - n[1] * 1.7],
        ],
        'steel',
        0,
        0,
      );
      C(neck, J.wt, 0.7, 0.3, 'steel', 0, 'steel');
      chainDraw(chains.tassel, 'ribbon', 0.95, 0.45, 0);
      return;
    }
    if (c.weapon === 'bow' && J.bowTop && J.bowBot && J.bowStr) {
      // Recurve bow limbs + bowstring + nocked arrow!
      const d = dir(p.w);
      const n: Vec2 = [-d[1], d[0]];
      const midTop: Vec2 = [J.wb[0] + d[0] * 1.8 - n[0] * 6.0, J.wb[1] + d[1] * 1.8 - n[1] * 6.0];
      const midBot: Vec2 = [J.wb[0] + d[0] * 1.8 + n[0] * 6.0, J.wb[1] + d[1] * 1.8 + n[1] * 6.0];
      C(J.bowTop, J.bowStr, 0.48, 0.48, 'trim', 0);
      C(J.bowBot, J.bowStr, 0.48, 0.48, 'trim', 0);
      C(J.wb, midTop, 1.05, 0.9, 'grip', 0);
      C(midTop, J.bowTop, 0.9, 0.65, 'grip', 0);
      C(J.wb, midBot, 1.05, 0.9, 'grip', 0);
      C(midBot, J.bowBot, 0.9, 0.65, 'grip', 0);
      C(J.bowTop, J.bowTop, 0.85, 0.85, 'gold', 0);
      C(J.bowBot, J.bowBot, 0.85, 0.85, 'gold', 0);
      if ((p.draw ?? 0) > 0.14) {
        const tip: Vec2 = [J.bowStr[0] + d[0] * 18.5, J.bowStr[1] + d[1] * 18.5];
        C(J.bowStr, tip, 0.55, 0.55, 'steel', 0, 'steel');
        C([tip[0] - d[0] * 2.2, tip[1] - d[1] * 2.2], tip, 1.05, 0.35, 'ribbon', 0);
      }
    }
  };

  // 1) Behind body: ponytail, ribbon, 2 back hair locks, sash, optional quiver, far arm, far leg, back robe cloth
  chainDraw(chains.hair, 'hair', 2.0, 0.8, 0);
  chainDraw(chains.rib[0], 'ribbon', 0.7, 0.5, 1);
  chainDraw(chains.lock[1], 'hair', 0.9, 0.5, 1);
  chainDraw(chains.lock[2], 'hair', 1.2, 0.6, 0);
  chainDraw(chains.sash[0], 'trim', 0.9, 0.6, 1);

  if (c.weapon === 'bow') {
    // Back Quiver with fletched arrows!
    const qTop: Vec2 = [J.C[0] - 4.6, J.C[1] - 3.0];
    const qBot: Vec2 = [J.S[0] - 2.6, J.S[1] + 2.8];
    C(qTop, qBot, 1.7, 1.3, 'grip', 1);
    C([qTop[0] - 1.2, qTop[1] - 2.4], qTop, 0.6, 0.6, 'ribbon', 1);
    C([qTop[0] + 0.5, qTop[1] - 2.6], qTop, 0.6, 0.6, 'trim', 1);
  }

  armDraw(J.aF, 1, 0);
  legDraw(J.lF, 1);
  L([...chains.cloth[0].p, ...chains.cloth[1].p.slice().reverse()], 'robe2', 1, 0.9);

  // 2) Torso: 6-segment quadratic Bézier spine + Tier-5 breathing chest expansion!
  const br = 1 + Math.sin(t * 2.4) * 0.05;
  let prev = J.R;
  for (let i = 1; i <= 6; i++) {
    const k = i / 6;
    const u = 1 - k;
    const q: Vec2 = [
      u * u * J.R[0] + 2 * u * k * J.S[0] + k * k * J.C[0],
      u * u * J.R[1] + 2 * u * k * J.S[1] + k * k * J.C[1],
    ];
    C(prev, q, lerp(4.0, 4.3, k - 1 / 6) * (k > 0.5 ? br : 1), lerp(4.0, 4.6, k) * (k > 0.5 ? br : 1), k < 0.4 ? 'pants' : 'robe', 0);
    prev = q;
  }
  C([J.S[0] - 0.2, J.S[1] + 2.4], [J.S[0] + 0.2, J.S[1] + 2.4], 4.4, 4.4, 'trim', 0); // Waist belt
  const dCh = dir(J.ch);
  C([J.C[0] - dCh[0] * 5 + 1.6, J.C[1] - dCh[1] * 5], [J.C[0] + 1.2, J.C[1] + 0.6], 0.8, 0.8, 'trim', 0); // Giao linh collar

  // Near leg + front robe cloth (3x7 Verlet) + waist jade pendant!
  legDraw(J.lN, 0);
  L([...chains.cloth[1].p, ...chains.cloth[2].p.slice().reverse()], 'robe', 0, 0.8);
  const aHem = chains.cloth[1].p[chains.cloth[1].p.length - 1];
  const bHem = chains.cloth[2].p[chains.cloth[2].p.length - 1];
  C(aHem, bHem, 0.8, 0.8, 'trim', 0);
  chainDraw(chains.pend, 'ribbon', 0.45, 0.45, 0);
  const pEnd = chains.pend.p[chains.pend.p.length - 1];
  C(pEnd, pEnd, 1.1, 1.1, 'gold', 0);

  // 3) Head, hair crown, blinking eye & front hair lock
  C(J.C, J.N, 1.7, 1.6, 'skin', 0);
  const hc = J.Hc;
  const hd = dir(J.hd);
  const fw: Vec2 = [-hd[1], hd[0]];
  const F = (k: number, u: number): Vec2 => [hc[0] + fw[0] * k + hd[0] * u, hc[1] + fw[1] * k + hd[1] * u];
  C(F(0, 0), F(0, 0), 4.6, 4.6, 'skin', 0);
  C(F(3.6, -0.8), F(4.4, -1.6), 1.2, 0.9, 'skin', 0); // crisp profile nose/chin
  C(F(-1.2, 0.9), F(-0.8, 1.4), 4.7, 4.7, 'hair', 0);
  C(F(1.6, 2.6), F(3.8, 1.6), 1.5, 1.0, 'hair', 0);
  C(F(-0.5, -2.2), F(-0.5, -4.4), 1.7, 1.1, 'hair', 0);
  // Topknot + ornament per class!
  C(F(-2.4, 3.4), F(-2.4, 3.4), 2.0, 2.0, 'hair', 0);
  C(F(-2.4, 5.2), F(-2.4, 5.2), 0.9, 0.9, c.hair === 'mortal_pony' ? 'ribbon' : 'gold', 0);

  // Blinking eye + sharp eyebrow
  const eye = F(2.6, 0.9);
  const ex = fl ? Math.round(2 * ox - eye[0] - 1) : Math.floor(eye[0]);
  const ey = Math.floor(eye[1]) + oy;
  if (blink < 0.12 && ex >= 1 && ex < W - 1 && ey >= 2 && ey < H) {
    px.ch[ey * W + ex] = rp.skin[1];
    px.ch[(ey - 1) * W + ex] = rp.skin[2];
    px.ch[ey * W + ex + (fl ? 1 : -1)] = rp.hair[0];
    px.ch[(ey - 2) * W + ex + (fl ? 1 : -1)] = rp.hair[0];
  } else if (ex >= 0 && ex < W && ey >= 2 && ey < H) {
    px.ch[ey * W + ex] = rp.hair[0];
    px.ch[(ey - 1) * W + ex] = rp.hair[0];
    px.ch[(ey - 2) * W + ex + (fl ? 1 : -1)] = rp.hair[0];
  }
  chainDraw(chains.lock[0], 'hair', 0.9, 0.5, 0);

  // 4) Front layer: off-hand on 2-handed weapons + weapon + near arm!
  if (c.weapon === 'spear' || (c.weapon === 'bow' && (p.draw ?? 0) > 0.12)) {
    armDraw(J.aF, 0, 0);
  }
  weaponDraw();
  armDraw(J.aN, 0, 1);
}
