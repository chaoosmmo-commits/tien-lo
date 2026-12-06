import { LongDaiAudio } from './audio';
import { FighterRenderState } from './heroes';
import { PixelParticlePool } from './vfxEngine';

export type PlayMode = 'cinema' | 'sandbox';
export type HeroVisualStyle = 'master' | 'chibi' | 'hero3d';
export type SandboxSkillId = 'dragons' | 'clash' | 'flurry' | 'beam' | 'chains' | 'rift';

export interface DialogueCue {
  cx: number;
  y: number;
  text: string;
  reveal: number;
  style: 'loi' | 'bach';
}

export interface SceneSnapshot {
  time: number;
  timelineT: number;
  beatName: string;
  camZoom: number;
  camFocusX: number;
  camFocusY: number;
  shakeX: number;
  shakeY: number;
  flashAlpha: number;

  cometProgress: number;
  dragonEntry: number;
  dragonDissolve: number;

  loi: FighterRenderState;
  bach: FighterRenderState;

  weaponClashProgress: number;
  weaponClashX: number;
  weaponClashY: number;

  flurryIntensity: number;
  flurryX: number;

  magicSealsCharge: number;

  beamIntensity: number;
  beamBalance: number;

  chainProgress: number;
  riftOpen: number;

  dialogues: DialogueCue[];
  openingTitleAlpha: number;
  endingTitleAlpha: number;
}

export const CINEMA_DURATION = 36.0;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

/**
 * Dual-Mode Choreographer:
 * - 'cinema': Full 36-second shot-for-shot recreation of Thượng Cổ Long Đài (all 7 beats + camera zooms + dialogue + hitstop!)
 * - 'sandbox': Interactive combat mode — trigger any of the 6 skills (1..6), move with A/D, and mash Space to win the Beam Struggle!
 */
export class LongDaiDirector {
  mode: PlayMode = 'cinema';
  heroStyle: HeroVisualStyle = 'master';
  showMirror = true;
  showBloom = true;
  slowMo = false;

  timelineT = 0;
  totalTime = 0;

  // Sandbox interactive state
  activeSkill: SandboxSkillId = 'beam';
  skillTimer = 0;
  sandboxLoiX = 148;
  sandboxBachX = 332;
  beamPower = 0;
  keysDown = new Set<string>();

  readonly particles = new PixelParticlePool();
  readonly audio = new LongDaiAudio();

  private lastBeatTag = '';
  private shakeMag = 0;
  private flashAlpha = 0;
  private ambientAccum = 0;

  triggerSandboxSkill(skill: SandboxSkillId): void {
    this.mode = 'sandbox';
    this.activeSkill = skill;
    this.skillTimer = 0;
    this.beamPower = 0;
    this.shakeMag = skill === 'beam' || skill === 'clash' ? 5 : 2.5;
    this.flashAlpha = skill === 'clash' || skill === 'chains' ? 0.5 : 0.25;

    if (skill === 'dragons') {
      this.audio.play('roar');
      this.particles.burst(240, 110, 32, ['#c084fc', '#67e8f9', '#ffffff'], 25, 110, 2);
    } else if (skill === 'clash') {
      this.audio.play('clang');
      this.particles.burst(240, 150, 36, ['#fde047', '#ffffff', '#38bdf8', '#c084fc'], 40, 150, 2);
    } else if (skill === 'flurry') {
      this.audio.play('punch');
    } else if (skill === 'beam') {
      this.audio.play('beam');
    } else if (skill === 'chains') {
      this.audio.play('chain');
      this.particles.burst(this.sandboxBachX, 158, 28, ['#f43f5e', '#ffffff', '#fda4af'], 30, 110, 2);
    } else if (skill === 'rift') {
      this.audio.play('rift');
      this.particles.burst(190, 92, 28, ['#a855f7', '#e9d5ff', '#ffffff'], 20, 90, 2);
    }
  }

  mashBeamPush(): void {
    if (this.mode === 'sandbox' && this.activeSkill === 'beam') {
      this.beamPower = Math.min(1.0, this.beamPower + 0.14);
      this.shakeMag = Math.max(this.shakeMag, 4.5);
      this.audio.play('lightning');
      this.particles.burst(240 + this.beamPower * 45, 156, 12, ['#c084fc', '#ffffff', '#fde047'], 40, 140, 2);
    }
  }

  jumpToCinemaTime(sec: number): void {
    this.mode = 'cinema';
    this.timelineT = ((sec % CINEMA_DURATION) + CINEMA_DURATION) % CINEMA_DURATION;
    this.lastBeatTag = '';
    this.particles.items.length = 0;
  }

  private fireCueOnce(tag: string, fn: () => void): void {
    if (this.lastBeatTag !== tag) {
      this.lastBeatTag = tag;
      fn();
    }
  }

  step(rawDt: number): SceneSnapshot {
    const dt = this.slowMo ? rawDt * 0.35 : rawDt;
    this.totalTime += dt;
    this.shakeMag = Math.max(0, this.shakeMag - dt * 14);
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.8);

    // Subtle ambient drifting spirit dust across the abyss
    this.ambientAccum += dt;
    if (this.ambientAccum > 0.08) {
      this.ambientAccum = 0;
      this.particles.spawn({
        x: Math.random() * 480,
        y: 20 + Math.random() * 155,
        vx: (Math.random() - 0.5) * 10,
        vy: -6 - Math.random() * 10,
        life: 1.4,
        maxLife: 1.4,
        size: Math.random() > 0.7 ? 2 : 1,
        color: Math.random() > 0.5 ? '#c084fc' : '#67e8f9',
        gravity: 0,
      });
    }

    const snap = this.mode === 'cinema' ? this.evalCinema(dt) : this.evalSandbox(dt);
    this.particles.step(dt, 180);

    snap.shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
    snap.shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
    snap.flashAlpha = this.flashAlpha;
    return snap;
  }

  private makeDefaultSnap(): SceneSnapshot {
    return {
      time: this.totalTime,
      timelineT: this.timelineT,
      beatName: 'SONG LONG XUẤT THẾ',
      camZoom: 1,
      camFocusX: 240,
      camFocusY: 135,
      shakeX: 0,
      shakeY: 0,
      flashAlpha: 0,
      cometProgress: 0,
      dragonEntry: 0,
      dragonDissolve: 0,
      loi: { x: 134, y: 180, facing: 1, state: 'hidden', weaponAngle: -0.35, weaponOffsetX: -16, weaponOffsetY: -20, weaponVisible: false, flash: 0 },
      bach: { x: 346, y: 180, facing: -1, state: 'hidden', weaponAngle: 0.35, weaponOffsetX: 16, weaponOffsetY: -20, weaponVisible: false, flash: 0 },
      weaponClashProgress: 0,
      weaponClashX: 240,
      weaponClashY: 152,
      flurryIntensity: 0,
      flurryX: 240,
      magicSealsCharge: 0,
      beamIntensity: 0,
      beamBalance: 0,
      chainProgress: 0,
      riftOpen: 0,
      dialogues: [],
      openingTitleAlpha: 0,
      endingTitleAlpha: 0,
    };
  }

  private evalCinema(dt: number): SceneSnapshot {
    this.timelineT = (this.timelineT + dt) % CINEMA_DURATION;
    const t = this.timelineT;
    const s = this.makeDefaultSnap();

    if (t < 1.1) {
      // BEAT 1A: Twin Comets Streaking In!
      s.beatName = '1/7 · SONG LONG GIÁNG THẾ (SAO BĂNG)';
      s.cometProgress = t / 1.1;
      s.openingTitleAlpha = clamp01(t / 0.45);
      this.fireCueOnce('b1a', () => { this.audio.play('roar'); });
    } else if (t < 4.2) {
      // BEAT 1B: 3D->2D Sine-Wave Eastern Dragons Undulating Face-to-Face!
      s.beatName = '1/7 · LÔI LONG & BẠCH LONG (3D → 2D SÓNG SIN)';
      s.dragonEntry = clamp01((t - 1.1) / 0.75);
      s.dragonDissolve = t > 3.55 ? clamp01((t - 3.55) / 0.65) : 0;
      s.openingTitleAlpha = t < 3.4 ? 1 : clamp01((4.0 - t) / 0.6);
      if (Math.random() < 0.4) {
        this.particles.burst(165 + Math.random() * 40, 95 + Math.random() * 35, 1, ['#c084fc', '#f0abfc'], 8, 28, 2);
        this.particles.burst(275 + Math.random() * 40, 95 + Math.random() * 35, 1, ['#67e8f9', '#fef08a'], 8, 28, 2);
      }
      this.fireCueOnce('b1b', () => {
        this.flashAlpha = 0.55;
        this.shakeMag = 3.5;
        this.particles.burst(175, 108, 26, ['#c084fc', '#ffffff'], 25, 95, 2);
        this.particles.burst(305, 108, 26, ['#67e8f9', '#fde047'], 25, 95, 2);
      });
    } else if (t < 7.2) {
      // BEAT 2A: Zoom-In on Lôi Long Dialogue
      s.beatName = '2/7 · HÓA HÌNH · LÔI LONG KHAI THOẠI';
      s.loi.state = 'idle';
      s.bach.state = 'idle';
      const zIn = clamp01((t - 4.2) / 0.55);
      s.camZoom = lerp(1.0, 1.38, zIn);
      s.camFocusX = lerp(240, s.loi.x + 16, zIn);
      s.camFocusY = lerp(135, 152, zIn);
      s.dialogues.push({
        cx: s.loi.x + 16, y: 112,
        text: 'Vẫn là ngươi ra mặt... Bạch Long.',
        reveal: clamp01((t - 4.5) / 1.4),
        style: 'loi',
      });
      this.fireCueOnce('b2a', () => {
        this.flashAlpha = 0.4;
        this.particles.burst(s.loi.x, 165, 20, ['#a855f7', '#ffffff'], 20, 80, 2);
        this.particles.burst(s.bach.x, 165, 20, ['#67e8f9', '#ffffff'], 20, 80, 2);
      });
    } else if (t < 10.4) {
      // BEAT 2B: Pan to Bạch Long Dripping-Icicle Dialogue!
      s.beatName = '2/7 · BẠCH LONG PHẢN ĐÁP (HỘP THOẠI BĂNG RŨ)';
      s.loi.state = 'idle';
      s.bach.state = 'idle';
      const pan = clamp01((t - 7.2) / 0.55);
      s.camZoom = t > 9.8 ? lerp(1.38, 1.0, (t - 9.8) / 0.6) : 1.38;
      s.camFocusX = t > 9.8 ? lerp(s.bach.x - 12, 240, (t - 9.8) / 0.6) : lerp(s.loi.x + 16, s.bach.x - 12, pan);
      s.camFocusY = t > 9.8 ? lerp(152, 135, (t - 9.8) / 0.6) : 152;
      s.dialogues.push({
        cx: s.bach.x - 12, y: 112,
        text: 'Ngươi phá giới, ta tất phải cản. Đừng nói nhiều.',
        reveal: clamp01((t - 7.45) / 1.5),
        style: 'bach',
      });
    } else if (t < 14.0) {
      // BEAT 3: Floating Spirit Weapons Clash Mid-Air!
      s.beatName = '3/7 · KHỞI CHIẾN · ĐỌ BINH KHÍ (KIẾM - KÍCH)';
      const p = t - 10.4;
      s.loi.weaponVisible = true;
      s.bach.weaponVisible = true;

      if (p < 1.0) {
        const dash = clamp01(p / 0.8);
        s.loi.x = lerp(134, 210, dash);
        s.bach.x = lerp(346, 270, dash);
        s.loi.state = 'dash';
        s.bach.state = 'dash';
        s.loi.weaponOffsetX = lerp(-18, 18, dash);
        s.loi.weaponAngle = lerp(-0.55, 0.72, dash);
        s.bach.weaponOffsetX = lerp(18, -18, dash);
        s.bach.weaponAngle = lerp(0.55, -0.72, dash);
      } else if (p < 1.9) {
        const cp = (p - 1.0) / 0.9;
        s.loi.x = lerp(210, 168, cp);
        s.bach.x = lerp(270, 312, cp);
        s.loi.state = 'clash';
        s.bach.state = 'clash';
        s.loi.weaponOffsetX = -16;
        s.loi.weaponAngle = -0.35 - cp * 0.4;
        s.bach.weaponOffsetX = 16;
        s.bach.weaponAngle = 0.35 + cp * 0.4;
        s.weaponClashProgress = cp;
        s.weaponClashX = 240;
        s.weaponClashY = 152;
        this.fireCueOnce('b3_hit', () => {
          this.audio.play('clang');
          this.shakeMag = 6.5;
          this.flashAlpha = 0.65;
          this.particles.burst(240, 152, 42, ['#fef08a', '#ffffff', '#38bdf8', '#c084fc'], 45, 165, 2, 120);
        });
      } else {
        const rec = clamp01((p - 1.9) / 0.8);
        s.loi.x = lerp(168, 136, rec);
        s.bach.x = lerp(312, 344, rec);
        s.loi.state = 'idle';
        s.bach.state = 'idle';
        s.dialogues.push({
          cx: s.bach.x - 10, y: 118,
          text: 'Nhịp đánh của ngươi... bao năm vẫn vậy.',
          reveal: clamp01((p - 2.0) / 1.1),
          style: 'bach',
        });
      }
    } else if (t < 18.2) {
      // BEAT 4: Rapid Fist Clash ('TỬ QUYỀN!' vs 'VÔ CỰC NHỊP QUYỀN!') + Speed Lines!
      s.beatName = '4/7 · TỬ QUYỀN vs VÔ CỰC NHỊP QUYỀN (SPEED-LINES)';
      const p = t - 14.0;
      const rush = clamp01(p / 0.45);
      const back = p > 3.5 ? clamp01((p - 3.5) / 0.55) : 0;
      s.loi.x = back > 0 ? lerp(218, 120, back) : lerp(136, 218, rush);
      s.bach.x = back > 0 ? lerp(262, 360, back) : lerp(344, 262, rush);
      s.loi.state = p > 0.4 && p < 3.55 ? 'flurry' : 'dash';
      s.bach.state = p > 0.4 && p < 3.55 ? 'flurry' : 'dash';

      if (p > 0.42 && p < 3.55) {
        s.flurryIntensity = 1;
        s.flurryX = 240;
        this.shakeMag = Math.max(this.shakeMag, 2.2);
        if (Math.random() < 0.45) {
          this.particles.burst(240, 158, 3, ['#fef08a', '#38bdf8', '#ef4444', '#ffffff'], 60, 185, 2);
        }
        if (Math.floor(p * 12) !== Math.floor((p - dt) * 12)) {
          this.audio.play('punch');
        }
      }

      if (p < 1.8) {
        s.dialogues.push({ cx: 185, y: 108, text: 'TỬ QUYỀN!', reveal: 1, style: 'loi' });
        if (p > 0.45) s.dialogues.push({ cx: 295, y: 108, text: 'VÔ CỰC NHỊP QUYỀN!', reveal: 1, style: 'bach' });
      } else if (p < 3.6) {
        s.dialogues.push({ cx: 182, y: 108, text: 'Ra tay nặng hơn trước đấy.', reveal: clamp01((p - 1.8) / 0.7), style: 'loi' });
        s.dialogues.push({ cx: 302, y: 108, text: 'Còn ngươi thì đừng nương tay.', reveal: clamp01((p - 2.3) / 0.7), style: 'bach' });
      }
    } else if (t < 24.4) {
      // BEAT 5: Twin Magic Seals + Lightning -> EPIC BEAM STRUGGLE!
      const p = t - 18.2;
      s.loi.x = 104;
      s.bach.x = 376;

      if (p < 1.65) {
        s.beatName = '5/7 · NẠP PHÁP TRẬN & SÉT MIDPOINT-DISPLACEMENT';
        s.loi.state = 'charge';
        s.bach.state = 'charge';
        s.magicSealsCharge = clamp01(p / 1.4);
        s.dialogues.push({ cx: 132, y: 110, text: 'TUYỆT KỸ LONG TỘC · DIỆT THẾ!', reveal: clamp01(p / 0.9), style: 'loi' });
        s.dialogues.push({ cx: 348, y: 110, text: 'TUYỆT KỸ LONG TỘC · BĂNG PHONG!', reveal: clamp01(p / 0.9), style: 'bach' });
        this.fireCueOnce('b5_seal', () => { this.audio.play('lightning'); });
      } else if (p < 5.3) {
        s.beatName = '5/7 · ĐỌ CHƯỞNG BEAM STRUGGLE (SÓNG SIN + BLOOM)';
        const bp = p - 1.65;
        s.loi.state = 'beam';
        s.bach.state = 'beam';
        s.beamIntensity = bp < 0.25 ? bp / 0.25 : (bp > 3.25 ? clamp01((3.65 - bp) / 0.4) : 1);
        s.beamBalance = Math.sin(bp * 2.8) * 0.42 + Math.sin(bp * 7.2) * 0.14;
        this.shakeMag = Math.max(this.shakeMag, 3.6 * s.beamIntensity);
        if (Math.random() < 0.6) {
          const cx = 240 + s.beamBalance * 54;
          this.particles.burst(cx, 152 - Math.random() * 50, 2, ['#ffffff', '#c084fc', '#67e8f9'], 35, 130, 2);
        }
        this.fireCueOnce('b5_beam', () => {
          this.audio.play('beam');
          this.flashAlpha = 0.72;
        });
      } else {
        s.beatName = '5/7 · DƯ CHẤN NỔ CHƯỞNG';
        s.loi.state = 'idle';
        s.bach.state = 'idle';
        s.weaponClashProgress = clamp01((p - 5.3) / 0.9);
        s.weaponClashX = 240;
        s.weaponClashY = 152;
        this.fireCueOnce('b5_end', () => {
          this.audio.play('shatter');
          this.flashAlpha = 0.65;
          this.shakeMag = 7.0;
          this.particles.burst(240, 152, 52, ['#fde047', '#ffffff', '#67e8f9', '#c084fc'], 45, 190, 2);
        });
      }
    } else if (t < 30.2) {
      // BEAT 6: 4-Circle Crimson 'X' Chain Prison ('NGỰ MA XÍCH')!
      s.beatName = '6/7 · TỨ TRỤ XÍCH PHONG ẤN CHỮ X (NGỰ MA XÍCH)';
      const p = t - 24.4;
      s.loi.x = 132;
      s.bach.x = 342;
      s.loi.state = p > 4.6 ? 'hidden' : 'idle';
      s.bach.state = 'chained';
      s.bach.weaponVisible = true;
      s.bach.weaponOffsetX = 14;
      s.bach.weaponOffsetY = -18;
      s.chainProgress = clamp01(p / 0.55);

      if (p < 2.2) {
        s.dialogues.push({ cx: 146, y: 102, text: 'Hết giờ rồi — NGỰ MA XÍCH!', reveal: clamp01(p / 0.7), style: 'loi' });
      } else if (p < 4.5) {
        s.dialogues.push({ cx: 158, y: 102, text: 'Chuyện phía trước không thuộc về ngươi.', reveal: clamp01((p - 2.2) / 1.1), style: 'loi' });
      } else {
        s.riftOpen = clamp01((p - 4.5) / 0.85);
        s.dialogues.push({ cx: 342, y: 74, text: 'Khóa ta lại... rồi tự mình gánh hết sao?!', reveal: clamp01((p - 4.6) / 1.0), style: 'bach' });
      }

      this.fireCueOnce('b6_chain', () => {
        this.audio.play('chain');
        this.shakeMag = 5.5;
        this.flashAlpha = 0.48;
        this.particles.burst(342, 160, 32, ['#f43f5e', '#ffffff', '#fda4af'], 30, 120, 2);
      });
    } else {
      // BEAT 7: Dimensional Space Rift Closes + Bạch Long Shatters Chains + Title Card!
      s.beatName = '7/7 · XÉ RÁCH HƯ KHÔNG · LÔI BẠCH LONG TRANH';
      const p = t - 30.2;
      s.loi.state = 'hidden';
      s.bach.x = 240;
      s.bach.weaponVisible = true;
      s.bach.weaponOffsetX = 20;
      s.bach.weaponOffsetY = -22;
      s.bach.weaponAngle = 0.15;

      if (p < 1.2) {
        s.bach.x = 342;
        s.bach.state = 'chained';
        s.chainProgress = 1;
        s.riftOpen = clamp01(1 - p / 1.1);
        this.fireCueOnce('b7_rift', () => { this.audio.play('rift'); });
      } else {
        s.bach.x = lerp(342, 240, clamp01((p - 1.2) / 0.7));
        s.bach.state = 'idle';
        s.chainProgress = 0;
        this.fireCueOnce('b7_break', () => {
          this.audio.play('shatter');
          this.flashAlpha = 0.65;
          this.shakeMag = 6.5;
          this.particles.burst(342, 158, 48, ['#a855f7', '#f43f5e', '#67e8f9', '#ffffff'], 40, 175, 3, 140);
        });
        s.dialogues.push({
          cx: s.bach.x, y: 112,
          text: 'Lôi Long... món nợ này, ta tự tay đòi lại.',
          reveal: clamp01((p - 1.5) / 1.4),
          style: 'bach',
        });
        if (p > 3.2) {
          s.endingTitleAlpha = clamp01((p - 3.2) / 0.8);
        }
      }
    }

    return s;
  }

  private evalSandbox(dt: number): SceneSnapshot {
    this.skillTimer += dt;
    const s = this.makeDefaultSnap();

    // Player movement with A/D (or ArrowLeft/ArrowRight)
    const speed = 135;
    if (this.keysDown.has('a') || this.keysDown.has('arrowleft')) this.sandboxLoiX = Math.max(54, this.sandboxLoiX - speed * dt);
    if (this.keysDown.has('d') || this.keysDown.has('arrowright')) this.sandboxLoiX = Math.min(220, this.sandboxLoiX + speed * dt);

    s.loi.x = this.sandboxLoiX;
    s.bach.x = this.sandboxBachX;
    s.loi.state = 'idle';
    s.bach.state = 'idle';
    s.loi.weaponVisible = true;
    s.bach.weaponVisible = true;

    const st = this.skillTimer;
    if (this.activeSkill === 'dragons') {
      s.beatName = 'SANDBOX · SONG LONG 3D → 2D SÓNG HÌNH SIN (KÉO/XOAY TỰ DO)';
      s.dragonEntry = clamp01(st / 0.65);
      s.loi.state = 'hidden';
      s.bach.state = 'hidden';
    } else if (this.activeSkill === 'clash') {
      s.beatName = 'SANDBOX · ĐỌ BINH KHÍ (NHẤN [2] ĐỂ CHÉM LẠI!)';
      const cyc = st % 1.4;
      s.loi.x = lerp(this.sandboxLoiX, 214, Math.sin(Math.min(1, cyc / 0.6) * Math.PI));
      s.bach.x = lerp(this.sandboxBachX, 266, Math.sin(Math.min(1, cyc / 0.6) * Math.PI));
      s.loi.state = cyc < 0.6 ? 'clash' : 'idle';
      s.bach.state = cyc < 0.6 ? 'clash' : 'idle';
      s.loi.weaponAngle = cyc < 0.5 ? 0.85 : -0.35;
      s.bach.weaponAngle = cyc < 0.5 ? -0.85 : 0.35;
      s.weaponClashProgress = clamp01((cyc - 0.12) / 0.85);
    } else if (this.activeSkill === 'flurry') {
      s.beatName = 'SANDBOX · LIÊN HOÀN QUYỀN PHÁP + SPEED-LINES!';
      s.loi.x = 216;
      s.bach.x = 264;
      s.loi.state = 'flurry';
      s.bach.state = 'flurry';
      s.loi.weaponVisible = false;
      s.bach.weaponVisible = false;
      s.flurryIntensity = 1;
      s.flurryX = 240;
      if (Math.random() < 0.4) this.particles.burst(240, 158, 2, ['#fde047', '#38bdf8', '#ef4444'], 50, 160, 2);
    } else if (this.activeSkill === 'beam') {
      s.beatName = 'SANDBOX · ĐỌ CHƯỞNG BEAM STRUGGLE — BẤM [SPACE] LIÊN TỤC ĐỂ ĐẨY THẮNG!';
      // Bạch Long pushes gently left; player mashes Space to push right!
      this.beamPower = Math.max(-0.85, this.beamPower - dt * 0.22);
      s.loi.x = 104;
      s.bach.x = 376;
      s.loi.state = 'beam';
      s.bach.state = 'beam';
      s.loi.weaponVisible = false;
      s.bach.weaponVisible = false;
      s.magicSealsCharge = 1;
      s.beamIntensity = clamp01(st / 0.3);
      s.beamBalance = this.beamPower + Math.sin(this.totalTime * 14) * 0.05;
      if (Math.random() < 0.5) {
        this.particles.burst(240 + s.beamBalance * 54, 152 - Math.random() * 45, 2, ['#ffffff', '#c084fc', '#67e8f9'], 35, 130, 2);
      }
      if (this.beamPower > 0.88) {
        s.dialogues.push({ cx: 240, y: 92, text: 'LÔI LONG ÁP ĐẢO THẮNG CHƯỞNG!!', reveal: 1, style: 'loi' });
      }
    } else if (this.activeSkill === 'chains') {
      s.beatName = 'SANDBOX · TỨ TRỤ XÍCH PHONG ẤN CHỮ X (NGỰ MA XÍCH)';
      s.bach.state = 'chained';
      s.chainProgress = clamp01(st / 0.5);
      s.dialogues.push({ cx: s.bach.x, y: 100, text: 'NGỰ MA XÍCH — PHONG ẤN!', reveal: 1, style: 'loi' });
    } else if (this.activeSkill === 'rift') {
      s.beatName = 'SANDBOX · XÉ RÁCH HƯ KHÔNG (KHE NỨT KHÔNG GIAN)';
      s.riftOpen = 0.65 + Math.sin(this.totalTime * 2.4) * 0.35;
      s.loi.state = 'idle';
    }

    return s;
  }
}
