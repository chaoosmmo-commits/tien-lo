import { LongDaiAudio } from './audio';
import { FighterRenderState, MasterWeaponKind } from './heroes';
import { MasterArchetype, TienLoWeapon } from './masterHeroes';
import { PixelParticlePool } from './vfxEngine';
import { WaterRipple2D } from './webglPost';

export type PlayMode = 'duel' | 'cinema' | 'sandbox';
export type HeroVisualStyle = 'master' | 'chibi' | 'hero3d';
export type SandboxSkillId = 'dragons' | 'clash' | 'flurry' | 'beam' | 'chains' | 'rift' | 'swords3d' | 'avatar3d';

export interface DialogueCue {
  cx: number;
  y: number;
  text: string;
  reveal: number;
  style: 'loi' | 'bach';
}

export interface DuelHudState {
  active: boolean;
  playerHp: number;
  playerMaxHp: number;
  bossHp: number;
  bossMaxHp: number;
  bossPosture: number;
  bossMaxPosture: number;
  bossStaggered: boolean;
  comboCount: number;
  parryCount: number;
  calloutText: string;
  calloutTimer: number;
  calloutColor: string;
  weapon: TienLoWeapon;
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
  impactFlash: number;

  cometProgress: number;
  dragonEntry: number;
  dragonDissolve: number;

  swordSwarmProgress: number;
  swordSwarmX: number;
  swordSwarmFacing: 1 | -1;

  avatarProgress: number;
  avatarX: number;
  avatarFacing: 1 | -1;

  loi: FighterRenderState;
  loiArch: MasterArchetype;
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
  ripples: WaterRipple2D[];
  duelHud: DuelHudState;
}

export const CINEMA_DURATION = 36.0;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

/**
 * Tri-Mode Choreographer & Combat Director for Thượng Cổ Long Đài (Combo A):
 *  - 'duel': Playable Katana ZERO / Sekiro Boss Duel (Tiên Lộ 70px Hand-Held Sword/Bow/Spear vs Boss Bạch Long AI, Parry Impact Frame, Vạn Kiếm & Pháp Tướng 3D→2D!)
 *  - 'cinema': Full 36-second 7-beat Cinema starring 70px Tall Heroic Hand-Held Weapon Fighters + 3D→2D Song Long!
 *  - 'sandbox': 8-Skill Instant Showcase (including [7] Vạn Kiếm 3D→2D & [8] Pháp Tướng 3D→2D!)
 */
export class LongDaiDirector {
  mode: PlayMode = 'duel';
  heroStyle: HeroVisualStyle = 'master';
  showMirror = true;
  showBloom = true;
  shaderL2 = true;
  slowMo = false;
  useBambooHat = true;
  playerWeapon: TienLoWeapon = 'sword';

  timelineT = 0;
  totalTime = 0;

  // Sandbox interactive state
  activeSkill: SandboxSkillId = 'swords3d';
  skillTimer = 0;
  sandboxLoiX = 148;
  sandboxBachX = 332;
  beamPower = 0;
  keysDown = new Set<string>();

  // === PLAYABLE BOSS DUEL COMBAT STATE ===
  private pX = 152;
  private pVx = 0;
  private pFacing: 1 | -1 = 1;
  private pHp = 100;
  private pAction: 'idle' | 'slash' | 'dash' | 'parry' | 'beam' = 'idle';
  private pTimer = 0;
  private pDuration = 0.35;
  private pCombo: 0 | 1 | 2 = 0;
  private pHitSent = false;
  private pFlash = 0;
  private pStepAccum = 0;

  private bX = 328;
  private bFacing: 1 | -1 = -1;
  private bHp = 1000;
  private bPosture = 0;
  private bAiState: 'pace' | 'windup_yellow' | 'strike' | 'windup_red' | 'dash_strike' | 'stagger' | 'recover' = 'pace';
  private bTimer = 0.9;
  private bHitSent = false;
  private bFlash = 0;

  private duelComboCount = 0;
  private duelParryCount = 0;
  private calloutText = '';
  private calloutTimer = 0;
  private calloutColor = '#fde047';

  private swarmTimer = -1;
  private swarmOriginX = 152;
  private swarmFacing: 1 | -1 = 1;

  private avatarTimer = -1;
  private avatarOriginX = 152;
  private avatarFacing: 1 | -1 = 1;

  private hitStopTimer = 0;
  private impactFlash = 0;
  private duelBeamTimer = 0;

  readonly particles = new PixelParticlePool();
  readonly audio = new LongDaiAudio();
  readonly ripples: WaterRipple2D[] = [];

  private lastBeatTag = '';
  private shakeMag = 0;
  private flashAlpha = 0;
  private ambientAccum = 0;

  addRipple(x: number, strength = 0.85): void {
    this.ripples.unshift({ x, age: 0, strength });
    if (this.ripples.length > 6) this.ripples.pop();
  }

  private showCallout(text: string, color: string, dur = 1.1): void {
    this.calloutText = text;
    this.calloutColor = color;
    this.calloutTimer = dur;
  }

  resetDuel(): void {
    this.mode = 'duel';
    this.pX = 152;
    this.pVx = 0;
    this.pFacing = 1;
    this.pHp = 100;
    this.pAction = 'idle';
    this.pTimer = 0;
    this.pCombo = 0;
    this.bX = 328;
    this.bFacing = -1;
    this.bHp = 1000;
    this.bPosture = 0;
    this.bAiState = 'pace';
    this.bTimer = 0.85;
    this.duelComboCount = 0;
    this.duelParryCount = 0;
    this.swarmTimer = -1;
    this.avatarTimer = -1;
    this.duelBeamTimer = 0;
    this.showCallout('BẮT ĐẦU TỈ THÍ · BẤM [K] PHẢN KIẾM KHI BOSS LÓE VÀNG!', '#5eead4', 2.2);
  }

  // === PLAYABLE DUEL PLAYER COMMANDS (KEYBOARD & CLICKABLE BUTTONS!) ===
  duelSlash(): void {
    if (this.mode !== 'duel') this.mode = 'duel';
    if (this.pAction === 'dash' && this.pTimer < 0.14) return;
    this.pAction = 'slash';
    this.pTimer = 0;
    this.pDuration = this.playerWeapon === 'bow' ? 0.42 : (this.playerWeapon === 'spear' ? 0.38 : 0.34);
    this.pCombo = ((this.pCombo + 1) % 3) as 0 | 1 | 2;
    this.pHitSent = false;
    this.pFacing = this.bX >= this.pX ? 1 : -1;
    this.audio.play('slash');
    this.addRipple(this.pX, 0.72);
  }

  duelParry(): void {
    if (this.mode !== 'duel') this.mode = 'duel';
    this.pAction = 'parry';
    this.pTimer = 0;
    this.pDuration = 0.32;
    this.pFacing = this.bX >= this.pX ? 1 : -1;
    this.audio.play('clang');
    this.addRipple(this.pX, 0.8);

    // Check immediate Perfect Parry window if Boss is mid-windup late or striking!
    const bossIncoming = (this.bAiState === 'windup_yellow' && this.bTimer < 0.24) || this.bAiState === 'strike';
    if (bossIncoming && Math.abs(this.bX - this.pX) < 125) {
      this.triggerPerfectParry();
    }
  }

  duelDash(): void {
    if (this.mode !== 'duel') this.mode = 'duel';
    this.pAction = 'dash';
    this.pTimer = 0;
    this.pDuration = 0.24;
    const moveDir = this.keysDown.has('a') || this.keysDown.has('arrowleft')
      ? -1
      : (this.keysDown.has('d') || this.keysDown.has('arrowright') ? 1 : this.pFacing);
    this.pFacing = moveDir;
    this.pVx = moveDir * 320;
    this.audio.play('slash');
    this.addRipple(this.pX, 0.95);
    this.particles.burst(this.pX, 174, 14, ['#2dd4bf', '#99f6e4', '#ffffff'], 25, 95, 2);
  }

  duelCastSwords3D(): void {
    if (this.mode !== 'duel') this.mode = 'duel';
    this.swarmTimer = 0;
    this.swarmOriginX = this.pX;
    this.swarmFacing = this.bX >= this.pX ? 1 : -1;
    this.pFacing = this.swarmFacing;
    this.audio.play('roar');
    this.shakeMag = Math.max(this.shakeMag, 4.2);
    this.addRipple(this.pX, 1.0);
    this.showCallout('✦ VẠN KIẾM QUY TÔNG (28 PHI KIẾM 3D→2D)!', '#5eead4', 1.6);
  }

  duelCastAvatar3D(): void {
    if (this.mode !== 'duel') this.mode = 'duel';
    this.avatarTimer = 0;
    this.avatarOriginX = this.pX;
    this.avatarFacing = this.bX >= this.pX ? 1 : -1;
    this.pFacing = this.avatarFacing;
    this.audio.play('beam');
    this.shakeMag = Math.max(this.shakeMag, 6.2);
    this.flashAlpha = 0.42;
    this.addRipple(this.pX, 1.0);
    this.showCallout('👑 PHÁP TƯỚNG KIẾM ĐẾ GIÁNG THẾ (3D→2D)!', '#fde047', 1.8);
  }

  duelCastBeam(): void {
    if (this.mode !== 'duel') this.mode = 'duel';
    this.pAction = 'beam';
    this.pTimer = 0;
    this.pDuration = 1.35;
    this.duelBeamTimer = 1.35;
    this.pFacing = this.bX >= this.pX ? 1 : -1;
    this.audio.play('beam');
    this.shakeMag = Math.max(this.shakeMag, 5.0);
    this.addRipple(this.pX, 1.0);
    this.showCallout('⚡ TUYỆT KỸ CHƯỞNG KIẾM KHÍ!', '#67e8f9', 1.4);
  }

  triggerPerfectParry(): void {
    this.hitStopTimer = 0.085;
    this.impactFlash = 1.0; // Katana ZERO 3-frame stark B&W impact flash!
    this.shakeMag = 7.5;
    this.duelParryCount++;
    this.duelComboCount += 2;
    this.bPosture = Math.min(100, this.bPosture + 38);
    this.bHp = Math.max(10, this.bHp - 48);
    this.bFlash = 1.0;
    this.bHitSent = true;
    this.audio.play('parry');
    const midX = (this.pX + this.bX) * 0.5;
    this.addRipple(midX, 1.0);
    this.particles.burst(midX, 138, 48, ['#fde047', '#ffffff', '#2dd4bf', '#38bdf8'], 55, 195, 2, 110);

    if (this.bPosture >= 100) {
      this.bAiState = 'stagger';
      this.bTimer = 2.4;
      this.bPosture = 100;
      this.showCallout('💥 PHÁ THẾ KIẾM THÁNH! CHÉM KẾT LIỄU NGAY!', '#fde047', 2.0);
    } else {
      this.bAiState = 'recover';
      this.bTimer = 0.85;
      this.showCallout(`⚡ PHẢN KIẾM TUYỆT ĐỈNH! (PARRY ×${this.duelParryCount})`, '#fde047', 1.35);
    }
  }

  triggerSandboxSkill(skill: SandboxSkillId): void {
    this.mode = 'sandbox';
    this.activeSkill = skill;
    this.skillTimer = 0;
    this.beamPower = 0;
    this.shakeMag = skill === 'beam' || skill === 'clash' || skill === 'avatar3d' ? 5.2 : 2.8;
    this.flashAlpha = skill === 'clash' || skill === 'chains' || skill === 'avatar3d' ? 0.48 : 0.22;
    this.addRipple(240, 1.0);

    if (skill === 'dragons' || skill === 'swords3d') {
      this.audio.play('roar');
      this.particles.burst(240, 110, 32, ['#2dd4bf', '#67e8f9', '#ffffff'], 25, 110, 2);
    } else if (skill === 'clash') {
      this.audio.play('parry');
      this.impactFlash = 0.75;
      this.particles.burst(240, 140, 36, ['#fde047', '#ffffff', '#38bdf8', '#c084fc'], 40, 150, 2);
    } else if (skill === 'flurry') {
      this.audio.play('punch');
    } else if (skill === 'beam' || skill === 'avatar3d') {
      this.audio.play('beam');
    } else if (skill === 'chains') {
      this.audio.play('chain');
      this.particles.burst(this.sandboxBachX, 150, 28, ['#f43f5e', '#ffffff', '#fda4af'], 30, 110, 2);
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
      this.addRipple(240 + this.beamPower * 45, 0.85);
      this.particles.burst(240 + this.beamPower * 45, 148, 12, ['#c084fc', '#ffffff', '#fde047'], 40, 140, 2);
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

    // Katana ZERO / Sekiro Hit-Stop Freeze!
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
      this.impactFlash = Math.max(0, this.impactFlash - rawDt * 12);
      const frozen = this.mode === 'duel' ? this.evalDuel(0.0001) : (this.mode === 'cinema' ? this.evalCinema(0.0001) : this.evalSandbox(0.0001));
      frozen.shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
      frozen.shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
      frozen.impactFlash = this.impactFlash;
      return frozen;
    }

    this.totalTime += dt;
    this.shakeMag = Math.max(0, this.shakeMag - dt * 15);
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 3.0);
    this.impactFlash = Math.max(0, this.impactFlash - dt * 9.5);
    this.calloutTimer = Math.max(0, this.calloutTimer - dt);

    // Step expanding mirror water ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].age += dt;
      if (this.ripples[i].age > 1.45) this.ripples.splice(i, 1);
    }

    // Subtle ambient drifting spirit dust across the abyss
    this.ambientAccum += dt;
    if (this.ambientAccum > 0.08) {
      this.ambientAccum = 0;
      this.particles.spawn({
        x: Math.random() * 480,
        y: 18 + Math.random() * 155,
        vx: (Math.random() - 0.5) * 10,
        vy: -6 - Math.random() * 10,
        life: 1.4,
        maxLife: 1.4,
        size: Math.random() > 0.7 ? 2 : 1,
        color: Math.random() > 0.5 ? '#2dd4bf' : '#67e8f9',
        gravity: 0,
      });
    }

    const snap =
      this.mode === 'duel'
        ? this.evalDuel(dt)
        : (this.mode === 'cinema' ? this.evalCinema(dt) : this.evalSandbox(dt));

    this.particles.step(dt, 180);

    snap.shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
    snap.shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
    snap.flashAlpha = this.flashAlpha;
    snap.impactFlash = this.impactFlash;
    snap.ripples = this.ripples;
    return snap;
  }

  private getPlayerWeaponKind(): MasterWeaponKind {
    return this.playerWeapon === 'sword'
      ? 'tienlo_sword'
      : (this.playerWeapon === 'bow' ? 'tienlo_bow' : 'tienlo_spear');
  }

  private makeDefaultSnap(): SceneSnapshot {
    return {
      time: this.totalTime,
      timelineT: this.timelineT,
      beatName: 'THƯỢNG CỔ LONG ĐÀI',
      camZoom: 1,
      camFocusX: 240,
      camFocusY: 135,
      shakeX: 0,
      shakeY: 0,
      flashAlpha: 0,
      impactFlash: 0,
      cometProgress: 0,
      dragonEntry: 0,
      dragonDissolve: 0,
      swordSwarmProgress: 0,
      swordSwarmX: 152,
      swordSwarmFacing: 1,
      avatarProgress: 0,
      avatarX: 152,
      avatarFacing: 1,
      loi: {
        x: 134, y: 180, facing: 1, state: 'hidden', weaponAngle: -0.35, weaponOffsetX: -16, weaponOffsetY: -20,
        weaponVisible: true, flash: 0, weaponKind: 'loi_halberd', verletId: 'arena_loi',
      },
      loiArch: 'loi',
      bach: {
        x: 346, y: 180, facing: -1, state: 'hidden', weaponAngle: 0.35, weaponOffsetX: 16, weaponOffsetY: -20,
        weaponVisible: true, flash: 0, weaponKind: 'bach_sword', verletId: 'arena_bach',
      },
      weaponClashProgress: 0,
      weaponClashX: 240,
      weaponClashY: 146,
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
      ripples: this.ripples,
      duelHud: {
        active: false,
        playerHp: this.pHp,
        playerMaxHp: 100,
        bossHp: this.bHp,
        bossMaxHp: 1000,
        bossPosture: this.bPosture,
        bossMaxPosture: 100,
        bossStaggered: this.bAiState === 'stagger',
        comboCount: this.duelComboCount,
        parryCount: this.duelParryCount,
        calloutText: this.calloutText,
        calloutTimer: this.calloutTimer,
        calloutColor: this.calloutColor,
        weapon: this.playerWeapon,
      },
    };
  }

  /** === PLAYABLE KATANA ZERO / SEKIRO BOSS DUEL ON THƯỢNG CỔ LONG ĐÀI! === */
  private evalDuel(dt: number): SceneSnapshot {
    const s = this.makeDefaultSnap();
    s.beatName = '⚔️ ĐẤU BOSS · TIÊN LỘ 70PX vs BẠCH BÀO KIẾM THÁNH';
    s.loiArch = 'tienlo';
    s.duelHud.active = true;

    this.pFlash = Math.max(0, this.pFlash - dt * 4.5);
    this.bFlash = Math.max(0, this.bFlash - dt * 4.5);

    // 1. Player Physics & Action Resolution
    let moveDir = 0;
    if (this.keysDown.has('a') || this.keysDown.has('arrowleft')) moveDir -= 1;
    if (this.keysDown.has('d') || this.keysDown.has('arrowright')) moveDir += 1;

    if (this.pAction === 'dash') {
      this.pTimer += dt;
      this.pX = Math.max(46, Math.min(434, this.pX + this.pVx * dt));
      if (this.pTimer >= this.pDuration) {
        this.pAction = 'idle';
        this.pVx = 0;
      }
    } else if (this.pAction === 'slash') {
      this.pTimer += dt;
      const ph = clamp01(this.pTimer / this.pDuration);
      // Slight forward martial lunge on melee strike
      if (this.playerWeapon !== 'bow' && ph > 0.25 && ph < 0.60) {
        this.pX = Math.max(46, Math.min(434, this.pX + this.pFacing * 95 * dt));
      }
      // Hit check at peak swing!
      if (!this.pHitSent && ph >= 0.42) {
        this.pHitSent = true;
        const reach = this.playerWeapon === 'bow' ? 285 : (this.playerWeapon === 'spear' ? 115 : 86);
        const dist = Math.abs(this.bX - this.pX);
        const facingBoss = (this.bX - this.pX) * this.pFacing >= -12;
        if (dist <= reach && facingBoss) {
          const dmg = this.bAiState === 'stagger' ? 95 : (this.playerWeapon === 'spear' ? 46 : 38);
          this.bHp = Math.max(0, this.bHp - dmg);
          this.bPosture = Math.min(100, this.bPosture + (this.bAiState === 'stagger' ? 0 : 12));
          this.bFlash = 0.9;
          this.duelComboCount++;
          this.shakeMag = Math.max(this.shakeMag, this.bAiState === 'stagger' ? 5.5 : 3.2);
          this.hitStopTimer = this.bAiState === 'stagger' ? 0.055 : 0.025;
          this.audio.play('clang');
          this.addRipple(this.bX, 0.78);
          this.particles.burst(this.bX - this.pFacing * 10, 142, 18, ['#5eead4', '#ffffff', '#fde047'], 40, 145, 2);
          if (this.bHp <= 0) {
            this.bHp = 1000;
            this.bPosture = 0;
            this.bAiState = 'pace';
            this.bTimer = 1.1;
            this.showCallout('🏆 TRẢM THẮNG KIẾM THÁNH! BOSS TÁI SINH HIỆP MỚI!', '#fde047', 2.4);
          }
        }
      }
      if (this.pTimer >= this.pDuration) this.pAction = 'idle';
    } else if (this.pAction === 'parry') {
      this.pTimer += dt;
      if (this.pTimer >= this.pDuration) this.pAction = 'idle';
    } else if (this.pAction === 'beam') {
      this.pTimer += dt;
      this.duelBeamTimer = Math.max(0, this.pDuration - this.pTimer);
      s.beamIntensity = clamp01(Math.min(this.pTimer / 0.18, this.duelBeamTimer / 0.25));
      s.beamBalance = 0.55;
      if (Math.random() < 0.45) {
        this.bHp = Math.max(10, this.bHp - 4);
        this.bFlash = 0.45;
        this.particles.burst(this.bX, 142, 3, ['#5eead4', '#ffffff', '#38bdf8'], 35, 130, 2);
      }
      if (this.pTimer >= this.pDuration) {
        this.pAction = 'idle';
        this.duelBeamTimer = 0;
      }
    } else {
      // Free run movement with crisp footstep water ripples!
      this.pVx = moveDir * 155;
      this.pX = Math.max(46, Math.min(434, this.pX + this.pVx * dt));
      if (moveDir !== 0) {
        this.pFacing = moveDir > 0 ? 1 : -1;
        this.pStepAccum += dt;
        if (this.pStepAccum > 0.24) {
          this.pStepAccum = 0;
          this.addRipple(this.pX, 0.45);
        }
      } else {
        this.pFacing = this.bX >= this.pX ? 1 : -1;
      }
    }

    // 2. Active 3D->2D Ultimate Skills (Vạn Kiếm Quy Tông & Pháp Tướng Kiếm Đế!)
    if (this.swarmTimer >= 0) {
      this.swarmTimer += dt;
      const sp = this.swarmTimer / 2.1;
      if (sp >= 1) {
        this.swarmTimer = -1;
      } else {
        s.swordSwarmProgress = sp;
        s.swordSwarmX = this.swarmOriginX;
        s.swordSwarmFacing = this.swarmFacing;
        if (sp > 0.48 && sp < 0.88 && Math.random() < 0.35) {
          this.bHp = Math.max(10, this.bHp - 6);
          this.bPosture = Math.min(100, this.bPosture + 2);
          this.bFlash = 0.5;
          this.particles.burst(this.bX, 142, 3, ['#5eead4', '#fde047', '#ffffff'], 45, 150, 2);
        }
      }
    }
    if (this.avatarTimer >= 0) {
      this.avatarTimer += dt;
      const ap = this.avatarTimer / 2.4;
      if (ap >= 1) {
        this.avatarTimer = -1;
      } else {
        s.avatarProgress = ap;
        s.avatarX = this.avatarOriginX;
        s.avatarFacing = this.avatarFacing;
        if (ap > 0.50 && ap < 0.62 && Math.random() < 0.55) {
          this.bHp = Math.max(10, this.bHp - 18);
          this.bPosture = Math.min(100, this.bPosture + 5);
          this.bFlash = 0.8;
          this.shakeMag = Math.max(this.shakeMag, 6.0);
          this.addRipple(this.bX, 1.0);
          this.particles.burst(this.bX, 140, 8, ['#fde047', '#5eead4', '#ffffff'], 50, 175, 2);
        }
      }
    }

    // 3. Boss AI State Machine (Bạch Bào Kiếm Thánh — Parryable Yellow Slash & Red Dash!)
    this.bTimer -= dt;
    this.bFacing = this.pX < this.bX ? -1 : 1;
    let bState: FighterRenderState['state'] = 'idle';
    let bTelegraph: 'none' | 'yellow' | 'red' = 'none';
    let bAttackPhase = 0;

    if (this.bAiState === 'stagger') {
      bState = 'chained';
      if (this.bTimer <= 0) {
        this.bPosture = 0;
        this.bAiState = 'pace';
        this.bTimer = 0.7;
      }
    } else if (this.bAiState === 'recover') {
      bState = 'idle';
      if (this.bTimer <= 0) {
        this.bAiState = 'pace';
        this.bTimer = 0.75;
      }
    } else if (this.bAiState === 'pace') {
      const dist = Math.abs(this.bX - this.pX);
      if (dist > 82) {
        this.bX += this.bFacing * 88 * dt;
        bState = 'run';
      } else {
        bState = 'idle';
      }
      if (this.bTimer <= 0) {
        if (dist < 115) {
          this.bAiState = 'windup_yellow';
          this.bTimer = 0.56;
          this.bHitSent = false;
          this.audio.play('lightning');
        } else {
          this.bAiState = 'windup_red';
          this.bTimer = 0.50;
          this.bHitSent = false;
        }
      }
    } else if (this.bAiState === 'windup_yellow') {
      bState = 'slash';
      bAttackPhase = 0.14;
      bTelegraph = 'yellow';
      if (this.bTimer <= 0) {
        this.bAiState = 'strike';
        this.bTimer = 0.34;
        this.audio.play('slash');
      }
    } else if (this.bAiState === 'strike') {
      bState = 'slash';
      bAttackPhase = clamp01(0.32 + (1 - this.bTimer / 0.34) * 0.68);
      if (!this.bHitSent && bAttackPhase > 0.42) {
        this.bHitSent = true;
        if (Math.abs(this.bX - this.pX) < 92) {
          if (this.pAction === 'parry') {
            this.triggerPerfectParry();
          } else if (this.pAction !== 'dash') {
            this.pHp = Math.max(15, this.pHp - 12);
            this.pFlash = 0.85;
            this.duelComboCount = 0;
            this.shakeMag = 4.5;
            this.audio.play('punch');
            this.particles.burst(this.pX, 146, 16, ['#38bdf8', '#ffffff'], 40, 120, 2);
          }
        }
      }
      if (this.bTimer <= 0) {
        this.bAiState = 'recover';
        this.bTimer = 0.72;
      }
    } else if (this.bAiState === 'windup_red') {
      bState = 'dash';
      bTelegraph = 'red';
      if (this.bTimer <= 0) {
        this.bAiState = 'dash_strike';
        this.bTimer = 0.36;
        this.audio.play('slash');
        this.addRipple(this.bX, 0.9);
      }
    } else if (this.bAiState === 'dash_strike') {
      bState = 'dash';
      this.bX = Math.max(54, Math.min(426, this.bX + this.bFacing * 270 * dt));
      if (!this.bHitSent && Math.abs(this.bX - this.pX) < 55) {
        this.bHitSent = true;
        if (this.pAction === 'parry') {
          this.triggerPerfectParry();
        } else if (this.pAction !== 'dash') {
          this.pHp = Math.max(15, this.pHp - 14);
          this.pFlash = 0.9;
          this.duelComboCount = 0;
          this.shakeMag = 5.0;
          this.audio.play('punch');
        }
      }
      if (this.bTimer <= 0) {
        this.bAiState = 'recover';
        this.bTimer = 0.78;
      }
    }

    // Build Fighter Snapshots (100% HAND-LOCKED WEAPONS!)
    s.loi = {
      x: this.pX,
      y: 180,
      facing: this.pFacing,
      state: this.pAction === 'idle' ? (moveDir !== 0 ? 'run' : 'idle') : this.pAction,
      weaponAngle: 0,
      weaponOffsetX: 0,
      weaponOffsetY: 0,
      weaponVisible: true,
      flash: this.pFlash,
      weaponKind: this.getPlayerWeaponKind(),
      comboStep: this.pCombo,
      attackPhase: clamp01(this.pTimer / Math.max(0.01, this.pDuration)),
      vx: this.pVx,
      useHat: this.useBambooHat,
      verletId: 'duel_player',
    };

    s.bach = {
      x: this.bX,
      y: 180,
      facing: this.bFacing,
      state: bState,
      weaponAngle: 0,
      weaponOffsetX: 0,
      weaponOffsetY: 0,
      weaponVisible: true,
      flash: this.bFlash,
      weaponKind: 'bach_sword',
      comboStep: 0,
      attackPhase: bAttackPhase,
      telegraph: bTelegraph,
      verletId: 'duel_boss',
    };

    s.duelHud.playerHp = this.pHp;
    s.duelHud.bossHp = this.bHp;
    s.duelHud.bossPosture = this.bPosture;
    s.duelHud.bossStaggered = this.bAiState === 'stagger';
    s.duelHud.comboCount = this.duelComboCount;
    s.duelHud.parryCount = this.duelParryCount;
    s.duelHud.calloutText = this.calloutText;
    s.duelHud.calloutTimer = this.calloutTimer;
    s.duelHud.calloutColor = this.calloutColor;
    s.duelHud.weapon = this.playerWeapon;
    return s;
  }

  private evalCinema(dt: number): SceneSnapshot {
    this.timelineT = (this.timelineT + dt) % CINEMA_DURATION;
    const t = this.timelineT;
    const s = this.makeDefaultSnap();

    if (t < 1.1) {
      s.beatName = '1/7 · SONG LONG GIÁNG THẾ (SAO BĂNG)';
      s.cometProgress = t / 1.1;
      s.openingTitleAlpha = clamp01(t / 0.45);
      this.fireCueOnce('b1a', () => { this.audio.play('roar'); });
    } else if (t < 4.2) {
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
        this.addRipple(180, 0.9);
        this.addRipple(300, 0.9);
        this.particles.burst(175, 108, 26, ['#c084fc', '#ffffff'], 25, 95, 2);
        this.particles.burst(305, 108, 26, ['#67e8f9', '#fde047'], 25, 95, 2);
      });
    } else if (t < 7.2) {
      s.beatName = '2/7 · HÓA HÌNH · LÔI LONG KHAI THOẠI (CAO 70PX · CẦM KÍCH 2 TAY)';
      s.loi.state = 'idle';
      s.bach.state = 'idle';
      const zIn = clamp01((t - 4.2) / 0.55);
      s.camZoom = lerp(1.0, 1.32, zIn);
      s.camFocusX = lerp(240, s.loi.x + 16, zIn);
      s.camFocusY = lerp(135, 152, zIn);
      s.dialogues.push({
        cx: s.loi.x + 16, y: 92,
        text: 'Vẫn là ngươi ra mặt... Bạch Long.',
        reveal: clamp01((t - 4.5) / 1.4),
        style: 'loi',
      });
      this.fireCueOnce('b2a', () => {
        this.flashAlpha = 0.4;
        this.addRipple(s.loi.x, 0.85);
        this.addRipple(s.bach.x, 0.85);
        this.particles.burst(s.loi.x, 155, 20, ['#a855f7', '#ffffff'], 20, 80, 2);
        this.particles.burst(s.bach.x, 155, 20, ['#67e8f9', '#ffffff'], 20, 80, 2);
      });
    } else if (t < 10.4) {
      s.beatName = '2/7 · BẠCH LONG PHẢN ĐÁP (HỘP THOẠI BĂNG RŨ)';
      s.loi.state = 'idle';
      s.bach.state = 'idle';
      const pan = clamp01((t - 7.2) / 0.55);
      s.camZoom = t > 9.8 ? lerp(1.32, 1.0, (t - 9.8) / 0.6) : 1.32;
      s.camFocusX = t > 9.8 ? lerp(s.bach.x - 12, 240, (t - 9.8) / 0.6) : lerp(s.loi.x + 16, s.bach.x - 12, pan);
      s.camFocusY = t > 9.8 ? lerp(152, 135, (t - 9.8) / 0.6) : 152;
      s.dialogues.push({
        cx: s.bach.x - 12, y: 92,
        text: 'Ngươi phá giới, ta tất phải cản. Đừng nói nhiều.',
        reveal: clamp01((t - 7.45) / 1.5),
        style: 'bach',
      });
    } else if (t < 14.0) {
      s.beatName = '3/7 · KHỞI CHIẾN · ĐỌ BINH KHÍ CẦM TAY (KIẾM - KÍCH)';
      const p = t - 10.4;
      s.loi.weaponVisible = true;
      s.bach.weaponVisible = true;

      if (p < 1.0) {
        const dash = clamp01(p / 0.8);
        s.loi.x = lerp(134, 210, dash);
        s.bach.x = lerp(346, 270, dash);
        s.loi.state = 'dash';
        s.bach.state = 'dash';
      } else if (p < 1.9) {
        const cp = (p - 1.0) / 0.9;
        s.loi.x = lerp(210, 168, cp);
        s.bach.x = lerp(270, 312, cp);
        s.loi.state = 'clash';
        s.bach.state = 'clash';
        s.weaponClashProgress = cp;
        s.weaponClashX = 240;
        s.weaponClashY = 142;
        this.fireCueOnce('b3_hit', () => {
          this.audio.play('parry');
          this.shakeMag = 6.5;
          this.impactFlash = 0.82;
          this.addRipple(240, 1.0);
          this.particles.burst(240, 142, 42, ['#fef08a', '#ffffff', '#38bdf8', '#c084fc'], 45, 165, 2, 120);
        });
      } else {
        const rec = clamp01((p - 1.9) / 0.8);
        s.loi.x = lerp(168, 136, rec);
        s.bach.x = lerp(312, 344, rec);
        s.loi.state = 'idle';
        s.bach.state = 'idle';
        s.dialogues.push({
          cx: s.bach.x - 10, y: 94,
          text: 'Nhịp đánh của ngươi... bao năm vẫn vậy.',
          reveal: clamp01((p - 2.0) / 1.1),
          style: 'bach',
        });
      }
    } else if (t < 18.2) {
      s.beatName = '4/7 · TỬ QUYỀN vs VÔ CỰC NHỊP QUYỀN (SPEED-LINES)';
      const p = t - 14.0;
      const rush = clamp01(p / 0.45);
      const back = p > 3.5 ? clamp01((p - 3.5) / 0.55) : 0;
      s.loi.x = back > 0 ? lerp(214, 120, back) : lerp(136, 214, rush);
      s.bach.x = back > 0 ? lerp(266, 360, back) : lerp(344, 266, rush);
      s.loi.state = p > 0.4 && p < 3.55 ? 'flurry' : 'dash';
      s.bach.state = p > 0.4 && p < 3.55 ? 'flurry' : 'dash';

      if (p > 0.42 && p < 3.55) {
        s.flurryIntensity = 1;
        s.flurryX = 240;
        this.shakeMag = Math.max(this.shakeMag, 2.2);
        if (Math.random() < 0.45) {
          this.particles.burst(240, 145, 3, ['#fef08a', '#38bdf8', '#ef4444', '#ffffff'], 60, 185, 2);
        }
        if (Math.floor(p * 12) !== Math.floor((p - dt) * 12)) {
          this.audio.play('punch');
          this.addRipple(240, 0.55);
        }
      }

      if (p < 1.8) {
        s.dialogues.push({ cx: 185, y: 88, text: 'TỬ QUYỀN!', reveal: 1, style: 'loi' });
        if (p > 0.45) s.dialogues.push({ cx: 295, y: 88, text: 'VÔ CỰC NHỊP QUYỀN!', reveal: 1, style: 'bach' });
      } else if (p < 3.6) {
        s.dialogues.push({ cx: 182, y: 88, text: 'Ra tay nặng hơn trước đấy.', reveal: clamp01((p - 1.8) / 0.7), style: 'loi' });
        s.dialogues.push({ cx: 302, y: 88, text: 'Còn ngươi thì đừng nương tay.', reveal: clamp01((p - 2.3) / 0.7), style: 'bach' });
      }
    } else if (t < 24.4) {
      const p = t - 18.2;
      s.loi.x = 104;
      s.bach.x = 376;

      if (p < 1.65) {
        s.beatName = '5/7 · NẠP PHÁP TRẬN & SÉT MIDPOINT-DISPLACEMENT';
        s.loi.state = 'charge';
        s.bach.state = 'charge';
        s.magicSealsCharge = clamp01(p / 1.4);
        s.dialogues.push({ cx: 132, y: 90, text: 'TUYỆT KỸ LONG TỘC · DIỆT THẾ!', reveal: clamp01(p / 0.9), style: 'loi' });
        s.dialogues.push({ cx: 348, y: 90, text: 'TUYỆT KỸ LONG TỘC · BĂNG PHONG!', reveal: clamp01(p / 0.9), style: 'bach' });
        this.fireCueOnce('b5_seal', () => { this.audio.play('lightning'); this.addRipple(240, 0.9); });
      } else if (p < 5.3) {
        s.beatName = '5/7 · ĐỌ CHƯỞNG BEAM STRUGGLE (ĐÈN MỨC 2 + SÓNG NƯỚC)';
        const bp = p - 1.65;
        s.loi.state = 'beam';
        s.bach.state = 'beam';
        s.beamIntensity = bp < 0.25 ? bp / 0.25 : (bp > 3.25 ? clamp01((3.65 - bp) / 0.4) : 1);
        s.beamBalance = Math.sin(bp * 2.8) * 0.42 + Math.sin(bp * 7.2) * 0.14;
        this.shakeMag = Math.max(this.shakeMag, 3.6 * s.beamIntensity);
        if (Math.random() < 0.6) {
          const cx = 240 + s.beamBalance * 54;
          this.particles.burst(cx, 144 - Math.random() * 44, 2, ['#ffffff', '#c084fc', '#67e8f9'], 35, 130, 2);
        }
        this.fireCueOnce('b5_beam', () => {
          this.audio.play('beam');
          this.flashAlpha = 0.72;
          this.addRipple(240, 1.0);
        });
      } else {
        s.beatName = '5/7 · DƯ CHẤN NỔ CHƯỞNG';
        s.loi.state = 'idle';
        s.bach.state = 'idle';
        s.weaponClashProgress = clamp01((p - 5.3) / 0.9);
        s.weaponClashX = 240;
        s.weaponClashY = 144;
        this.fireCueOnce('b5_end', () => {
          this.audio.play('shatter');
          this.flashAlpha = 0.65;
          this.shakeMag = 7.0;
          this.addRipple(240, 1.0);
          this.particles.burst(240, 144, 52, ['#fde047', '#ffffff', '#67e8f9', '#c084fc'], 45, 190, 2);
        });
      }
    } else if (t < 30.2) {
      s.beatName = '6/7 · TỨ TRỤ XÍCH PHONG ẤN CHỮ X (NGỰ MA XÍCH)';
      const p = t - 24.4;
      s.loi.x = 132;
      s.bach.x = 342;
      s.loi.state = p > 4.6 ? 'hidden' : 'idle';
      s.bach.state = 'chained';
      s.chainProgress = clamp01(p / 0.55);

      if (p < 2.2) {
        s.dialogues.push({ cx: 146, y: 88, text: 'Hết giờ rồi — NGỰ MA XÍCH!', reveal: clamp01(p / 0.7), style: 'loi' });
      } else if (p < 4.5) {
        s.dialogues.push({ cx: 158, y: 88, text: 'Chuyện phía trước không thuộc về ngươi.', reveal: clamp01((p - 2.2) / 1.1), style: 'loi' });
      } else {
        s.riftOpen = clamp01((p - 4.5) / 0.85);
        s.dialogues.push({ cx: 342, y: 72, text: 'Khóa ta lại... rồi tự mình gánh hết sao?!', reveal: clamp01((p - 4.6) / 1.0), style: 'bach' });
      }

      this.fireCueOnce('b6_chain', () => {
        this.audio.play('chain');
        this.shakeMag = 5.5;
        this.flashAlpha = 0.48;
        this.addRipple(342, 1.0);
        this.particles.burst(342, 150, 32, ['#f43f5e', '#ffffff', '#fda4af'], 30, 120, 2);
      });
    } else {
      s.beatName = '7/7 · XÉ RÁCH HƯ KHÔNG · LÔI BẠCH LONG TRANH';
      const p = t - 30.2;
      s.loi.state = 'hidden';
      s.bach.x = 240;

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
          this.addRipple(342, 1.0);
          this.particles.burst(342, 148, 48, ['#a855f7', '#f43f5e', '#67e8f9', '#ffffff'], 40, 175, 3, 140);
        });
        s.dialogues.push({
          cx: s.bach.x, y: 92,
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
      s.beatName = 'SANDBOX · SONG LONG 3D → 2D SÓNG HÌNH SIN';
      s.dragonEntry = clamp01(st / 0.65);
      s.loi.state = 'hidden';
      s.bach.state = 'hidden';
    } else if (this.activeSkill === 'swords3d') {
      s.beatName = 'SANDBOX · VẠN KIẾM QUY TÔNG (28 PHI KIẾM 3D → 2D XOẮN ỐC HÌNH SIN)';
      s.loiArch = 'tienlo';
      s.loi.weaponKind = this.getPlayerWeaponKind();
      s.loi.useHat = this.useBambooHat;
      const cyc = (st % 2.4) / 2.4;
      s.loi.state = cyc < 0.45 ? 'charge' : 'slash';
      s.swordSwarmProgress = cyc;
      s.swordSwarmX = s.loi.x;
      s.swordSwarmFacing = 1;
    } else if (this.activeSkill === 'avatar3d') {
      s.beatName = 'SANDBOX · PHÁP TƯỚNG KIẾM ĐẾ + TRẬN BÁT QUÁI 3D → 2D';
      s.loiArch = 'tienlo';
      s.loi.weaponKind = this.getPlayerWeaponKind();
      s.loi.useHat = this.useBambooHat;
      const cyc = (st % 2.8) / 2.8;
      s.loi.state = cyc < 0.35 ? 'charge' : 'slash';
      s.avatarProgress = cyc;
      s.avatarX = s.loi.x;
      s.avatarFacing = 1;
    } else if (this.activeSkill === 'clash') {
      s.beatName = 'SANDBOX · ĐỌ BINH KHÍ CẦM TAY + PARRY IMPACT FRAME';
      const cyc = st % 1.4;
      s.loi.x = lerp(this.sandboxLoiX, 214, Math.sin(Math.min(1, cyc / 0.6) * Math.PI));
      s.bach.x = lerp(this.sandboxBachX, 266, Math.sin(Math.min(1, cyc / 0.6) * Math.PI));
      s.loi.state = cyc < 0.6 ? 'clash' : 'idle';
      s.bach.state = cyc < 0.6 ? 'clash' : 'idle';
      s.weaponClashProgress = clamp01((cyc - 0.12) / 0.85);
    } else if (this.activeSkill === 'flurry') {
      s.beatName = 'SANDBOX · LIÊN HOÀN QUYỀN PHÁP + SPEED-LINES!';
      s.loi.x = 216;
      s.bach.x = 264;
      s.loi.state = 'flurry';
      s.bach.state = 'flurry';
      s.flurryIntensity = 1;
      s.flurryX = 240;
      if (Math.random() < 0.4) this.particles.burst(240, 146, 2, ['#fde047', '#38bdf8', '#ef4444'], 50, 160, 2);
    } else if (this.activeSkill === 'beam') {
      s.beatName = 'SANDBOX · ĐỌ CHƯỞNG BEAM STRUGGLE — BẤM [SPACE] ĐỂ ĐẨY THẮNG!';
      this.beamPower = Math.max(-0.85, this.beamPower - dt * 0.22);
      s.loi.x = 104;
      s.bach.x = 376;
      s.loi.state = 'beam';
      s.bach.state = 'beam';
      s.magicSealsCharge = 1;
      s.beamIntensity = clamp01(st / 0.3);
      s.beamBalance = this.beamPower + Math.sin(this.totalTime * 14) * 0.05;
      if (Math.random() < 0.5) {
        this.particles.burst(240 + s.beamBalance * 54, 144 - Math.random() * 42, 2, ['#ffffff', '#c084fc', '#67e8f9'], 35, 130, 2);
      }
      if (this.beamPower > 0.88) {
        s.dialogues.push({ cx: 240, y: 84, text: 'LÔI LONG ÁP ĐẢO THẮNG CHƯỞNG!!', reveal: 1, style: 'loi' });
      }
    } else if (this.activeSkill === 'chains') {
      s.beatName = 'SANDBOX · TỨ TRỤ XÍCH PHONG ẤN CHỮ X (NGỰ MA XÍCH)';
      s.bach.state = 'chained';
      s.chainProgress = clamp01(st / 0.5);
      s.dialogues.push({ cx: s.bach.x, y: 84, text: 'NGỰ MA XÍCH — PHONG ẤN!', reveal: 1, style: 'loi' });
    } else if (this.activeSkill === 'rift') {
      s.beatName = 'SANDBOX · XÉ RÁCH HƯ KHÔNG (KHE NỨT KHÔNG GIAN)';
      s.riftOpen = 0.65 + Math.sin(this.totalTime * 2.4) * 0.35;
      s.loi.state = 'idle';
    }

    return s;
  }
}
