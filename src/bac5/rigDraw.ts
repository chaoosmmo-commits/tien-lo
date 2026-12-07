import { Bac5CharDef, Bac5Pose, HandGripMode } from './characters';
import { dir, ik, lerp, Vec2 } from './math';
import { capsule, poly, Px, setPixelScaled } from './raster';

export interface ArmJoints {
  clav: Vec2; // Sternoclavicular base on upper chest
  sh: Vec2; // Articulated glenohumeral shoulder socket (protracts/retracts!)
  e: Vec2; // Elbow
  w: Vec2; // Wrist
  h: Vec2; // Palm center
  fTip: Vec2; // Articulated finger cluster tip (fist / open_palm / bow_draw / grip)
  thumb: Vec2; // Opposable thumb tip
  ua: number;
  fa: number;
  ha: number;
  grip: HandGripMode;
}

export interface LegJoints {
  hp: Vec2; // Hip socket
  k: Vec2; // Knee
  a: Vec2; // Ankle
  ball: Vec2; // Ball of foot (metatarsal arch)
  t: Vec2; // Articulated toe tip (bends during run & jump push-off!)
  th: number;
  sh: number;
  ft: number;
  toeAng: number;
}

export interface SkeletonPose {
  R: Vec2; // Pelvis center
  S: Vec2; // Mid-spine control
  C: Vec2; // Upper chest
  spine: Vec2[]; // 7 real nodes (R -> S1..S5 -> C = 6 Bézier spine segments!)
  N1: Vec2; // Lower neck (C7)
  N2: Vec2; // Upper neck (C1 — stabilizes head gaze!)
  Hc: Vec2; // Head center
  jaw: Vec2; // Chin / jaw tip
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

export const REAL_BODY_JOINT_COUNT = 37;

function buildHandExt(w: Vec2, h: Vec2, ha: number, grip: HandGripMode, s: number): { fTip: Vec2; thumb: Vec2 } {
  const d = dir(ha);
  const n: Vec2 = [-d[1], d[0]];
  if (grip === 'open_palm') {
    // Extended martial palm fingers + splayed thumb!
    return {
      fTip: [h[0] + d[0] * 2.5 * s - n[0] * 0.4 * s, h[1] + d[1] * 2.5 * s - n[1] * 0.4 * s],
      thumb: [w[0] - n[0] * 1.9 * s + d[0] * 1.2 * s, w[1] - n[1] * 1.9 * s + d[1] * 1.2 * s],
    };
  }
  if (grip === 'fist') {
    // Curled clenched fist!
    return {
      fTip: [h[0] + d[0] * 0.9 * s + n[0] * 0.9 * s, h[1] + d[1] * 0.9 * s + n[1] * 0.9 * s],
      thumb: [h[0] + n[0] * 1.1 * s, h[1] + n[1] * 1.1 * s],
    };
  }
  if (grip === 'bow_draw') {
    // Archer 3-finger string hook!
    return {
      fTip: [h[0] + d[0] * 1.7 * s, h[1] + d[1] * 1.7 * s],
      thumb: [w[0] + n[0] * 1.2 * s, w[1] + n[1] * 1.2 * s],
    };
  }
  // Standard weapon hilt grip
  return {
    fTip: [h[0] + d[0] * 1.4 * s + n[0] * 0.5 * s, h[1] + d[1] * 1.4 * s + n[1] * 0.5 * s],
    thumb: [w[0] - n[0] * 1.1 * s + d[0] * 0.6 * s, w[1] - n[1] * 1.1 * s + d[1] * 0.6 * s],
  };
}

/** Full 37-Joint Real Anatomical FK + 2-Bone IK Skeleton (6-seg Bézier spine, dual clavicles, 2-seg neck, articulated hands & bending heel-ball-toe feet). */
export function buildSkeleton(c: Bac5CharDef, p: Bac5Pose, rx: number): SkeletonPose {
  const s = c.build;
  const sp = -90 + p.sp;
  const ch = sp + p.ch;
  // 2-Segment Neck: lower neck follows chest lean; upper neck counter-stabilizes gaze toward opponent!
  const nk1 = ch + p.nk * 0.55;
  const nk2 = nk1 + p.nk * 0.45 - p.sp * 0.14;
  const hd = nk2 + p.hd;

  const R: Vec2 = [rx, 0];
  const add = (a: Vec2, ang: number, l: number): Vec2 => {
    const d = dir(ang);
    return [a[0] + d[0] * l * s, a[1] + d[1] * l * s];
  };
  const S = add(R, sp, 6.5);
  const C = add(S, ch, 6.5);

  // 6 real quadratic Bézier spine segments (7 nodes)
  const spine: Vec2[] = [R];
  for (let i = 1; i <= 6; i++) {
    const k = i / 6;
    const u = 1 - k;
    spine.push([
      u * u * R[0] + 2 * u * k * S[0] + k * k * C[0],
      u * u * R[1] + 2 * u * k * S[1] + k * k * C[1],
    ]);
  }

  const N1 = add(C, nk1, 1.4);
  const N2 = add(N1, nk2, 1.3);
  const Hc = add(N2, hd, 4.3);
  const dHd = dir(hd);
  const fwHd: Vec2 = [-dHd[1], dHd[0]];
  const jaw: Vec2 = [Hc[0] + fwHd[0] * 4.2 * s - dHd[0] * 1.6 * s, Hc[1] + fwHd[1] * 4.2 * s - dHd[1] * 1.6 * s];

  // Dual Clavicles (Sternum base -> independent protracting/elevating shoulder sockets!)
  const clavBase = add(C, ch, -1.2);
  const chFwd: Vec2 = [-dir(ch)[1], dir(ch)[0]];
  const chUp = dir(ch);
  const clavN: Vec2 = [clavBase[0] + chFwd[0] * 0.5 * s, clavBase[1] + chFwd[1] * 0.5 * s];
  const clavF: Vec2 = [clavBase[0] - chFwd[0] * 0.7 * s, clavBase[1] - chFwd[1] * 0.7 * s + 0.2 * s];
  const shN: Vec2 = [
    clavN[0] + chFwd[0] * (p.clavN * 2.1 * s) + chUp[0] * (Math.abs(p.clavN) * 0.45 * s),
    clavN[1] + chFwd[1] * (p.clavN * 2.1 * s) + chUp[1] * (Math.abs(p.clavN) * 0.45 * s),
  ];
  const shF: Vec2 = [
    clavF[0] - 1.1 * s + chFwd[0] * (p.clavF * 1.8 * s) + chUp[0] * (Math.abs(p.clavF) * 0.35 * s),
    clavF[1] + 0.25 * s + chFwd[1] * (p.clavF * 1.8 * s) + chUp[1] * (Math.abs(p.clavF) * 0.35 * s),
  ];

  const gripN: HandGripMode = p.gripN ?? (c.weapon === 'unarmed' ? 'fist' : 'grip');
  const gripF: HandGripMode = p.gripF ?? (c.weapon === 'bow' ? 'bow_draw' : c.weapon === 'spear' ? 'grip' : 'open_palm');

  const mkArm = (clav: Vec2, sh: Vec2, a: [number, number, number], grip: HandGripMode): ArmJoints => {
    const ua = ch + a[0];
    const fa = ua + a[1];
    const ha = fa + a[2];
    const e = add(sh, ua, 8);
    const w = add(e, fa, 7.2);
    const h = add(w, ha, 1.9);
    const { fTip, thumb } = buildHandExt(w, h, ha, grip, s);
    return { clav, sh, e, w, h, fTip, thumb, ua, fa, ha, grip };
  };
  const aN = mkArm(clavN, shN, p.aN, gripN);
  let aF = mkArm(clavF, shF, p.aF, gripF);

  // Articulated 2-part Foot (Hip -> Knee -> Ankle -> Ball of Foot -> Bending Toe Tip!)
  const mkLeg = (hp: Vec2, l: [number, number, number], toeBend: number): LegJoints => {
    const th = 90 + l[0];
    const sh = th + l[1];
    const ft = sh - 90 + l[2];
    const toeAng = ft - toeBend;
    const k = add(hp, th, 10.5);
    const a = add(k, sh, 10.5);
    const ball = add(a, ft, 3.0);
    const t = add(ball, toeAng, 2.2);
    return { hp, k, a, ball, t, th, sh, ft, toeAng };
  };
  const lN = mkLeg([rx + 1.2 * s, 0], p.lN, p.toeN);
  const lF = mkLeg([rx - 1.2 * s, 0], p.lF, p.toeF);

  const wa = aN.ha + p.w;
  const wb = add(aN.w, aN.ha, 1.2);
  let wt: Vec2 = add(wb, wa, 24);
  let wp: Vec2 = add(wb, wa, -3.2);
  let bowTop: Vec2 | undefined;
  let bowBot: Vec2 | undefined;
  let bowStr: Vec2 | undefined;

  if (c.weapon === 'unarmed') {
    if (p.air > 5) {
      wt = lN.t;
      wp = lN.k;
    } else if (aF.h[0] > aN.h[0] + 2) {
      wt = aF.fTip;
      wp = aF.e;
    } else {
      wt = aN.fTip;
      wp = aN.e;
    }
  } else if (c.weapon === 'spear') {
    wt = add(wb, wa, 25);
    wp = add(wb, wa, -21);
    const gripBack = add(wb, wa, -9);
    const [e, w] = ik(shF, gripBack, 8 * s, 7.2 * s, -1);
    const fa = Math.atan2(w[1] - e[1], w[0] - e[0]) * (180 / Math.PI);
    const ua = Math.atan2(e[1] - shF[1], e[0] - shF[0]) * (180 / Math.PI);
    const h = add(w, fa, 1.6);
    const { fTip, thumb } = buildHandExt(w, h, fa, 'grip', s);
    aF = { clav: clavF, sh: shF, e, w, h, fTip, thumb, ua, fa, ha: fa, grip: 'grip' };
  } else if (c.weapon === 'bow') {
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
      const [e, w] = ik(shF, bowStr, 8 * s, 7.2 * s, -1);
      const fa = Math.atan2(w[1] - e[1], w[0] - e[0]) * (180 / Math.PI);
      const ua = Math.atan2(e[1] - shF[1], e[0] - shF[0]) * (180 / Math.PI);
      const h = add(w, fa, 1.4);
      const { fTip, thumb } = buildHandExt(w, h, fa, 'bow_draw', s);
      aF = { clav: clavF, sh: shF, e, w, h, fTip, thumb, ua, fa, ha: fa, grip: 'bow_draw' };
    }
  }

  return { R, S, C, spine, N1, N2, Hc, jaw, hd, ch, sp, aN, aF, lN, lF, wa, wb, wt, wp, bowTop, bowBot, bowStr };
}

/** High-Detail Tier-5+ SDF Pixel Renderer — shines crisply at 128×90, 192×135 (~70px), AND 256×180 (~92px)! */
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
  const hdRes = px.scale >= 1.45;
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
    // Clavicle/deltoid shoulder cap!
    C(A.clav, A.sh, 1.85, 2.25, 'robe', far, hdRes && c.weapon === 'spear' ? 'armor' : '');
    if (hdRes && c.weapon !== 'unarmed') {
      const trimPt: Vec2 = [lerp(A.clav[0], A.sh[0], 0.75), lerp(A.clav[1], A.sh[1], 0.75) - 0.5];
      C(trimPt, [A.sh[0], A.sh[1] - 0.3], 1.25, 1.35, 'trim', far);
    }
    C(A.sh, A.e, 2.1 * mb, 1.85, 'robe', far, '');
    C(A.e, A.w, 1.8, 1.48, c.weapon === 'unarmed' ? 'band' : 'skin', far, c.weapon === 'unarmed' ? 'band' : '');
    const sc = isN ? chains.slc[0] : chains.slc[1];
    if (sc && sc.p.length) {
      const q = sc.p;
      if (c.weapon === 'unarmed') {
        for (let i = 0; i < q.length - 1; i++) C(q[i], q[i + 1], 0.85 - i * 0.12, 0.72 - i * 0.12, 'band', far);
      } else {
        for (let i = 0; i < q.length - 1; i++) C(q[i], q[i + 1], 2.0 - i * 0.35, 1.7 - i * 0.35, 'robe2', far);
      }
    }
    C(A.w, A.w, 1.75, 1.75, 'trim', far);
    // Articulated palm, fingers (open_palm vs fist vs bow_draw vs grip) & opposable thumb!
    C(A.w, A.h, 1.55, 1.35, 'skin', far);
    C(A.h, A.fTip, A.grip === 'open_palm' ? 0.78 : 0.92, A.grip === 'open_palm' ? 0.45 : 0.72, 'skin', far);
    if (hdRes && A.grip === 'open_palm') {
      // Secondary splayed finger line on open martial palm at HD 192/256!
      const dn = dir(A.ha + 18);
      C(A.h, [A.h[0] + dn[0] * 2.1, A.h[1] + dn[1] * 2.1], 0.52, 0.35, 'skin', far);
    }
    C(A.w, A.thumb, 0.65, 0.52, 'skin', far);
  };

  const legDraw = (Lg: LegJoints, far: number) => {
    const kb = 1 + 0.22 * bend(Lg.sh - Lg.th);
    C(Lg.hp, Lg.k, 2.9, 2.3, 'pants', far);
    C(Lg.k, Lg.a, 2.3 * kb, 1.78, 'pants', far);
    if (hdRes) {
      // Tailored shin boot rim & leg-wrap cuff at 192x135 & 256x180!
      const shinMid: Vec2 = [lerp(Lg.k[0], Lg.a[0], 0.64), lerp(Lg.k[1], Lg.a[1], 0.64)];
      const nLeg = dir(Lg.sh - 90);
      C(shinMid, Lg.a, 1.98, 1.9, 'boot', far, c.weapon === 'unarmed' ? 'band' : '');
      C(
        [shinMid[0] - nLeg[0] * 1.1, shinMid[1] - nLeg[1] * 1.1],
        [shinMid[0] + nLeg[0] * 1.1, shinMid[1] + nLeg[1] * 1.1],
        0.95,
        0.95,
        'trim',
        far,
      );
    } else {
      C([Lg.a[0], Lg.a[1] - 2], Lg.a, 2.1, 2.0, 'boot', far);
    }
    // Articulated 2-part foot: Ankle -> Ball of Foot -> Bending Toe Tip!
    C(Lg.a, Lg.ball, 1.78, 1.48, 'boot', far);
    C(Lg.ball, Lg.t, 1.35, 0.95, 'boot', far);
  };

  const weaponDraw = () => {
    if (c.weapon === 'unarmed') return;
    if (c.weapon === 'sword') {
      const d = dir(J.wa);
      const n: Vec2 = [-d[1], d[0]];
      C(J.wp, J.wb, 0.9, 0.9, 'grip', 0);
      if (hdRes) C(J.wp, J.wp, 1.15, 1.15, 'gold', 0); // Pommel jewel
      C([J.wb[0] + n[0] * 2.8, J.wb[1] + n[1] * 2.8], [J.wb[0] - n[0] * 2.8, J.wb[1] - n[1] * 2.8], 0.9, 0.9, 'gold', 0);
      C([J.wb[0] + d[0] * 1.2, J.wb[1] + d[1] * 1.2], J.wt, 1.05, 0.34, 'steel', 0, 'steel');
      if (hdRes) {
        // Subtle jade fuller line near hilt on HD 192/256!
        C([J.wb[0] + d[0] * 2.2, J.wb[1] + d[1] * 2.2], [J.wb[0] + d[0] * 9.5, J.wb[1] + d[1] * 9.5], 0.42, 0.25, 'ribbon', 0);
      }
      return;
    }
    if (c.weapon === 'spear') {
      const d = dir(J.wa);
      const n: Vec2 = [-d[1], d[0]];
      const neck: Vec2 = [J.wt[0] - d[0] * 7.2, J.wt[1] - d[1] * 7.2];
      C(J.wp, neck, 0.95, 0.95, 'grip', 0);
      C(J.wp, [J.wp[0] + d[0] * 2.6, J.wp[1] + d[1] * 2.6], 1.35, 1.2, 'gold', 0);
      C(neck, [neck[0] + d[0] * 2.0, neck[1] + d[1] * 2.0], 1.5, 1.35, 'gold', 0);
      L(
        [
          [neck[0] + d[0] * 1.4 + n[0] * 1.8, neck[1] + d[1] * 1.4 + n[1] * 1.8],
          J.wt,
          [neck[0] + d[0] * 1.4 - n[0] * 1.8, neck[1] + d[1] * 1.4 - n[1] * 1.8],
        ],
        'steel',
        0,
        0,
      );
      C(neck, J.wt, 0.72, 0.28, 'steel', 0, 'steel');
      chainDraw(chains.tassel, 'ribbon', 0.95, 0.45, 0);
      return;
    }
    if (c.weapon === 'bow' && J.bowTop && J.bowBot && J.bowStr) {
      const d = dir(p.w);
      const n: Vec2 = [-d[1], d[0]];
      const midTop: Vec2 = [J.wb[0] + d[0] * 1.8 - n[0] * 6.0, J.wb[1] + d[1] * 1.8 - n[1] * 6.0];
      const midBot: Vec2 = [J.wb[0] + d[0] * 1.8 + n[0] * 6.0, J.wb[1] + d[1] * 1.8 + n[1] * 6.0];
      C(J.bowTop, J.bowStr, 0.42, 0.42, 'trim', 0);
      C(J.bowBot, J.bowStr, 0.42, 0.42, 'trim', 0);
      C(J.wb, midTop, 1.05, 0.88, 'grip', 0);
      C(midTop, J.bowTop, 0.88, 0.62, 'grip', 0);
      C(J.wb, midBot, 1.05, 0.88, 'grip', 0);
      C(midBot, J.bowBot, 0.88, 0.62, 'grip', 0);
      C(J.bowTop, J.bowTop, 0.85, 0.85, 'gold', 0);
      C(J.bowBot, J.bowBot, 0.85, 0.85, 'gold', 0);
      if ((p.draw ?? 0) > 0.14) {
        const tip: Vec2 = J.wt;
        C(J.bowStr, tip, 0.5, 0.5, 'steel', 0, 'steel');
        C([tip[0] - d[0] * 2.4, tip[1] - d[1] * 2.4], tip, 1.05, 0.32, 'ribbon', 0);
        if (hdRes) {
          // Crisp arrow feather fletching near drawing hand!
          C(
            [J.bowStr[0] + d[0] * 0.5 - n[0] * 1.1, J.bowStr[1] + d[1] * 0.5 - n[1] * 1.1],
            [J.bowStr[0] + d[0] * 2.8, J.bowStr[1] + d[1] * 2.8],
            0.48,
            0.35,
            'trim',
            0,
          );
        }
      }
    }
  };

  // 1) Behind body: ponytail, ribbon, 2 back hair locks, sash, quiver, far arm, far leg, back robe cloth
  chainDraw(chains.hair, 'hair', 2.0, 0.8, 0);
  chainDraw(chains.rib[0], 'ribbon', 0.7, 0.5, 1);
  chainDraw(chains.lock[1], 'hair', 0.9, 0.5, 1);
  chainDraw(chains.lock[2], 'hair', 1.2, 0.6, 0);
  chainDraw(chains.sash[0], 'trim', 0.9, 0.6, 1);

  if (c.weapon === 'bow') {
    const qTop: Vec2 = [J.C[0] - 4.6, J.C[1] - 3.0];
    const qBot: Vec2 = [J.S[0] - 2.6, J.S[1] + 2.8];
    C(qTop, qBot, 1.7, 1.3, 'grip', 1);
    C([qTop[0] - 1.2, qTop[1] - 2.4], qTop, 0.6, 0.6, 'ribbon', 1);
    C([qTop[0] + 0.5, qTop[1] - 2.6], qTop, 0.6, 0.6, 'trim', 1);
  }

  armDraw(J.aF, 1, 0);
  legDraw(J.lF, 1);
  L([...chains.cloth[0].p, ...chains.cloth[1].p.slice().reverse()], 'robe2', 1, 0.9);

  // 2) Torso: 6 real Bézier spine segments + breathing ribcage expansion!
  const br = 1 + Math.sin(t * 2.4) * 0.05;
  for (let i = 1; i < J.spine.length; i++) {
    const k = i / 6;
    C(
      J.spine[i - 1],
      J.spine[i],
      lerp(4.0, 4.3, k - 1 / 6) * (k > 0.5 ? br : 1),
      lerp(4.0, 4.6, k) * (k > 0.5 ? br : 1),
      k < 0.4 ? 'pants' : 'robe',
      0,
    );
  }
  C([J.S[0] - 0.2, J.S[1] + 2.4], [J.S[0] + 0.2, J.S[1] + 2.4], 4.4, 4.4, 'trim', 0);
  if (hdRes) {
    // Belt buckle accent on waist!
    C([J.S[0] + 2.4, J.S[1] + 2.4], [J.S[0] + 3.0, J.S[1] + 2.4], 1.0, 1.0, 'gold', 0);
  }
  const dCh = dir(J.ch);
  C([J.C[0] - dCh[0] * 5 + 1.6, J.C[1] - dCh[1] * 5], [J.C[0] + 1.2, J.C[1] + 0.6], 0.85, 0.85, 'trim', 0);

  // Near leg + front 3x7 Verlet robe + waist jade pendant
  legDraw(J.lN, 0);
  L([...chains.cloth[1].p, ...chains.cloth[2].p.slice().reverse()], 'robe', 0, 0.8);
  const aHem = chains.cloth[1].p[chains.cloth[1].p.length - 1];
  const bHem = chains.cloth[2].p[chains.cloth[2].p.length - 1];
  C(aHem, bHem, 0.8, 0.8, 'trim', 0);
  chainDraw(chains.pend, 'ribbon', 0.45, 0.45, 0);
  const pEnd = chains.pend.p[chains.pend.p.length - 1];
  C(pEnd, pEnd, 1.1, 1.1, 'gold', 0);

  // 3) 2-Segment Neck (C -> N1 -> N2) + Head + HD Eyes & Blink!
  C(J.C, J.N1, 1.8, 1.65, 'skin', 0);
  C(J.N1, J.N2, 1.65, 1.55, 'skin', 0);
  const hc = J.Hc;
  const hd = dir(J.hd);
  const fw: Vec2 = [-hd[1], hd[0]];
  const F = (k: number, u: number): Vec2 => [hc[0] + fw[0] * k + hd[0] * u, hc[1] + fw[1] * k + hd[1] * u];
  C(F(0, 0), F(0, 0), 4.6, 4.6, 'skin', 0);
  C(F(3.6, -0.8), J.jaw, 1.2, 0.85, 'skin', 0);
  C(F(-1.2, 0.9), F(-0.8, 1.4), 4.7, 4.7, 'hair', 0);
  C(F(1.6, 2.6), F(3.8, 1.6), 1.5, 1.0, 'hair', 0);
  C(F(-0.5, -2.2), F(-0.5, -4.4), 1.7, 1.1, 'hair', 0);
  C(F(-2.4, 3.4), F(-2.4, 3.4), 2.0, 2.0, 'hair', 0);
  C(F(-2.4, 5.2), F(-2.4, 5.2), 0.9, 0.9, c.hair === 'mortal_pony' ? 'ribbon' : 'gold', 0);

  // Resolution-aware Eyes, Specular Glint, Eyebrow & Blink!
  const eye = F(2.6, 0.9);
  const sc = px.scale;
  const sox = ox * sc;
  const soy = Math.round(oy * sc);
  const ex = fl ? Math.round(2 * sox - eye[0] * sc - 1) : Math.floor(eye[0] * sc);
  const ey = Math.floor(eye[1] * sc) + soy;
  const dirX = fl ? 1 : -1;
  if (blink < 0.12) {
    setPixelScaled(px, ex, ey, rp.skin[1]);
    setPixelScaled(px, ex, ey - 1, rp.skin[2]);
    setPixelScaled(px, ex + dirX, ey, rp.hair[0]);
    setPixelScaled(px, ex + dirX, ey - 2, rp.hair[0]);
    if (hdRes) setPixelScaled(px, ex - dirX, ey, rp.hair[0]);
  } else {
    setPixelScaled(px, ex, ey, rp.hair[0]);
    setPixelScaled(px, ex, ey - 1, rp.hair[0]);
    setPixelScaled(px, ex + dirX, ey - 2, rp.hair[0]);
    if (hdRes) {
      // Crisp 2-pixel eye + sharp brow + 1px highlight glint at 192x135 / 256x180!
      setPixelScaled(px, ex + dirX, ey, rp.hair[0]);
      setPixelScaled(px, ex, ey - 1, rp.steel[6]); // subtle iris glint
      setPixelScaled(px, ex, ey - 2, rp.hair[1]);
      setPixelScaled(px, ex + dirX * 2, ey - 2, rp.hair[0]);
    }
  }
  chainDraw(chains.lock[0], 'hair', 0.9, 0.5, 0);

  // 4) Front layer: off-hand on 2-handed weapons + weapon + near arm!
  if (c.weapon === 'spear' || (c.weapon === 'bow' && (p.draw ?? 0) > 0.12)) {
    armDraw(J.aF, 0, 0);
  }
  weaponDraw();
  armDraw(J.aN, 0, 1);
}

/** Transparent Anatomical Skeleton + Verlet Debug Renderer: draws EVERY SINGLE ONE of the 37 real body joints + all 72-78 Verlet nodes! */
export function drawAnatomicalBones(
  ctx: CanvasRenderingContext2D,
  J: SkeletonPose,
  verletChains: { p: Vec2[]; init: boolean }[],
  wx: (q: Vec2) => number,
  oy: number,
  S: number,
): void {
  ctx.save();
  const Q = (q: Vec2): Vec2 => [wx(q) * S, (q[1] + oy) * S];

  // Collect all 37 real body + weapon bone segments!
  const segs: [Vec2, Vec2][] = [];
  for (let i = 1; i < J.spine.length; i++) segs.push([J.spine[i - 1], J.spine[i]]);
  segs.push(
    // Pelvis -> Dual Hip Sockets
    [J.R, J.lN.hp],
    [J.R, J.lF.hp],
    // 2-Segment Neck -> Head -> Jaw
    [J.C, J.N1],
    [J.N1, J.N2],
    [J.N2, J.Hc],
    [J.Hc, J.jaw],
    // Near Clavicle -> Shoulder -> Elbow -> Wrist -> Palm -> Fingers & Thumb
    [J.C, J.aN.clav],
    [J.aN.clav, J.aN.sh],
    [J.aN.sh, J.aN.e],
    [J.aN.e, J.aN.w],
    [J.aN.w, J.aN.h],
    [J.aN.h, J.aN.fTip],
    [J.aN.w, J.aN.thumb],
    // Far Clavicle -> Shoulder -> Elbow -> Wrist -> Palm -> Fingers & Thumb
    [J.C, J.aF.clav],
    [J.aF.clav, J.aF.sh],
    [J.aF.sh, J.aF.e],
    [J.aF.e, J.aF.w],
    [J.aF.w, J.aF.h],
    [J.aF.h, J.aF.fTip],
    [J.aF.w, J.aF.thumb],
    // Near Leg: Hip -> Knee -> Ankle -> Ball -> Bending Toe
    [J.lN.hp, J.lN.k],
    [J.lN.k, J.lN.a],
    [J.lN.a, J.lN.ball],
    [J.lN.ball, J.lN.t],
    // Far Leg: Hip -> Knee -> Ankle -> Ball -> Bending Toe
    [J.lF.hp, J.lF.k],
    [J.lF.k, J.lF.a],
    [J.lF.a, J.lF.ball],
    [J.lF.ball, J.lF.t],
    // Weapon axis
    [J.wb, J.wt],
  );

  // Draw bone rods (gold for body skeleton)
  ctx.lineWidth = Math.max(1, S * 0.32);
  ctx.strokeStyle = 'rgba(255, 228, 110, 0.92)';
  for (const [a, b] of segs) {
    const A = Q(a);
    const B = Q(b);
    ctx.beginPath();
    ctx.moveTo(A[0], A[1]);
    ctx.lineTo(B[0], B[1]);
    ctx.stroke();
  }

  // Draw joint pins (coral-pink for all 37 real anatomical joints!)
  ctx.fillStyle = '#ff5a8a';
  const dot = Math.max(2, S * 0.95);
  for (const [a, b] of segs) {
    for (const q of [a, b]) {
      const A = Q(q);
      ctx.fillRect(A[0] - dot * 0.5, A[1] - dot * 0.5, dot, dot);
    }
  }

  // Draw all Verlet soft-physics nodes in jade cyan (#5ef2d4), including sleeves & cloth!
  ctx.fillStyle = '#5ef2d4';
  const vDot = Math.max(1.5, S * 0.65);
  for (const ch of verletChains) {
    if (!ch.init) continue;
    for (const q of ch.p) {
      ctx.fillRect(q[0] * S - vDot * 0.5, q[1] * S - vDot * 0.5, vDot, vDot);
    }
  }
  ctx.restore();
}
