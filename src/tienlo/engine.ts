import { LongDaiAudio } from '../longdai/audio';
import { LongDai3DPixelizer } from '../longdai/dragons3d';
import { PixelParticlePool } from '../longdai/vfxEngine';
import { DynamicLight2D, LongDaiWebGLPost, WaterRipple2D } from '../longdai/webglPost';
import {
  CLASS_META,
  drawGateGuardian,
  drawMortalHero,
  drawWeaponPedestal,
  MortalAnimState,
  MortalClassId,
  MortalOutfitTier,
} from './mortalHero';

export type GamePhase = 'choose_weapon' | 'awakening' | 'combat';

interface ArrowProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  heavy: boolean;
  life: number;
}

const PEDESTALS: { kind: Exclude<MortalClassId, 'unarmed'>; x: number; keyHint: string }[] = [
  { kind: 'bow', x: 192, keyHint: '[1]' },
  { kind: 'sword', x: 294, keyHint: '[2]' },
  { kind: 'spear', x: 396, keyHint: '[3]' },
];

/**
 * TIÊN LỘ — KHỞI NGUYÊN GAME ENGINE:
 *  Phase 1 ('choose_weapon'): Mortal Hero starts 100% BAREHANDED on the Ancient Mirror Altar facing 3 Weapon Pedestals (Cung · Kiếm · Thương).
 *            Walk freely with A/D, test barehanded punches (J), walk near any Pedestal & press [E] OR click/press 1/2/3 to claim your Class!
 *  Phase 2 ('awakening'):     Dramatic WebGL2 Level-2 light surge + Mirror Water Ripple wave as the weapon snaps permanently into hand!
 *  Phase 3 ('combat'):        Gate Guardian (70px AI) enters to test your chosen Class (Bow Volley, Sword Smear & Parry Impact Frame, Spear Thrust + 3D->2D Class Ultimate!).
 */
export class TienLoOriginEngine {
  readonly W = 480;
  readonly H = 270;
  readonly HORIZON = 180;

  private upperCanvas: HTMLCanvasElement;
  private uCtx: CanvasRenderingContext2D;
  private webglPost: LongDaiWebGLPost;
  private hudCanvas: HTMLCanvasElement;
  private hudCtx: CanvasRenderingContext2D;
  private pixel3d: LongDai3DPixelizer;

  readonly audio = new LongDaiAudio();
  readonly particles = new PixelParticlePool();
  readonly keysDown = new Set<string>();

  phase: GamePhase = 'choose_weapon';
  heroClass: MortalClassId = 'unarmed';
  outfit: MortalOutfitTier = 'mortal';
  useHat = false;
  showMirror = true;
  showBloom = true;
  shaderL2 = true;
  slowMo = false;

  totalTime = 0;

  // Player state (starts cleanly on the left facing all 3 Ancient Weapon Pedestals!)
  pX = 86;
  pVx = 0;
  pFacing: 1 | -1 = 1;
  pHp = 100;
  pAction: MortalAnimState = 'idle';
  pTimer = 0;
  pDuration = 0.34;
  pCombo: 0 | 1 | 2 = 0;
  pHitSent = false;
  pFlash = 0;
  private pStepAccum = 0;

  // Awakening ritual
  private awakenTimer = 0;
  private pendingClass: Exclude<MortalClassId, 'unarmed'> = 'sword';
  nearPedestal: Exclude<MortalClassId, 'unarmed'> | null = null;

  // Gate Guardian AI (Combat Trial)
  private gX = 358;
  private gFacing: 1 | -1 = -1;
  private gHp = 600;
  private gPosture = 0;
  private gState: 'idle' | 'run' | 'windup_yellow' | 'strike' | 'windup_red' | 'dash_strike' | 'stagger' = 'idle';
  private gTimer = 1.0;
  private gHitSent = false;
  private gFlash = 0;

  // Projectiles & Class Ultimates
  private arrows: ArrowProjectile[] = [];
  private ultTimer = -1;
  private ultOriginX = 160;
  private ultFacing: 1 | -1 = 1;

  // Juice: Hit-Stop, Katana ZERO Impact Flash, Water Ripples, Screen Shake
  private hitStop = 0;
  private impactFlash = 0;
  private flashAlpha = 0;
  private shakeMag = 0;
  private ripples: WaterRipple2D[] = [];
  private lights: DynamicLight2D[] = [];
  private ambientAccum = 0;

  comboCount = 0;
  parryCount = 0;
  calloutText = 'PHÀM NHÂN TAY KHÔNG · ĐI TỚI BỆ ĐÁ [E], CLICK BỆ HOẶC BẤM [1/2/3] CHỌN CUNG · KIẾM · THƯƠNG!';
  calloutColor = '#fde68a';
  calloutTimer = 4.0;

  onStateChange?: () => void;

  constructor(displayCanvas: HTMLCanvasElement, hudCanvas: HTMLCanvasElement) {
    this.hudCanvas = hudCanvas;
    this.hudCtx = hudCanvas.getContext('2d')!;

    this.upperCanvas = document.createElement('canvas');
    this.upperCanvas.width = this.W;
    this.upperCanvas.height = this.HORIZON;
    this.uCtx = this.upperCanvas.getContext('2d')!;
    this.uCtx.imageSmoothingEnabled = false;

    this.webglPost = new LongDaiWebGLPost(displayCanvas);
    this.pixel3d = new LongDai3DPixelizer(this.W, this.HORIZON);
  }

  addRipple(x: number, strength = 0.85): void {
    this.ripples.unshift({ x, age: 0, strength });
    if (this.ripples.length > 6) this.ripples.pop();
  }

  private setCallout(text: string, color: string, dur = 1.6): void {
    this.calloutText = text;
    this.calloutColor = color;
    this.calloutTimer = dur;
  }

  /** Resets cleanly back to Barehanded Mortal Hero before the 3 Ancient Weapon Pedestals! */
  resetToBarehanded(): void {
    this.phase = 'choose_weapon';
    this.heroClass = 'unarmed';
    this.pX = 86;
    this.pVx = 0;
    this.pFacing = 1;
    this.pHp = 100;
    this.pAction = 'idle';
    this.pTimer = 0;
    this.pCombo = 0;
    this.nearPedestal = null;
    this.arrows.length = 0;
    this.ultTimer = -1;
    this.comboCount = 0;
    this.parryCount = 0;
    this.gHp = 600;
    this.gPosture = 0;
    this.gX = 362;
    this.gState = 'idle';
    this.addRipple(86, 0.9);
    this.setCallout('PHÀM NHÂN TAY KHÔNG · CHỌN 1 TRONG 3 VŨ KHÍ (CUNG · KIẾM · THƯƠNG) ĐỂ ĐỊNH CLASS!', '#fde68a', 3.5);
    this.onStateChange?.();
  }

  /** Claims 1 of the 3 Weapons & locks in the player's Class! */
  selectClass(cls: Exclude<MortalClassId, 'unarmed'>): void {
    const ped = PEDESTALS.find((it) => it.kind === cls)!;
    this.pendingClass = cls;
    this.heroClass = cls;
    this.phase = 'awakening';
    this.awakenTimer = 0;
    this.pX = ped.x;
    this.pVx = 0;
    this.pFacing = 1;
    this.pAction = 'awaken';
    this.pTimer = 0;
    this.pDuration = 0.85;
    this.arrows.length = 0;
    this.ultTimer = -1;
    this.gHp = 600;
    this.gPosture = 0;
    this.gX = 374;
    this.gState = 'idle';
    this.gTimer = 0.95;

    const meta = CLASS_META[cls];
    this.audio.play('parry');
    this.flashAlpha = 0.55;
    this.shakeMag = 5.5;
    this.addRipple(ped.x, 1.0);
    this.particles.burst(ped.x, 140, 44, [meta.color, '#ffffff', '#fde68a'], 45, 165, 2, 95);
    this.setCallout(`✦ NHẬN ${meta.weaponName.toUpperCase()} — CHÍNH THỨC NHẬP ĐẠO: ${meta.name.toUpperCase()}!`, meta.color, 2.2);
    this.onStateChange?.();
  }

  interactNearestPedestal(): void {
    if (this.phase === 'choose_weapon' && this.nearPedestal) {
      this.selectClass(this.nearPedestal);
    }
  }

  // === COMBAT ACTIONS (Work both Barehanded AND with Chosen Class!) ===
  actionAttack(): void {
    if (this.phase === 'awakening') return;
    if (this.pAction === 'dash' && this.pTimer < 0.12) return;
    this.pAction = 'attack';
    this.pTimer = 0;
    this.pDuration =
      this.heroClass === 'bow' ? 0.40 : (this.heroClass === 'spear' ? 0.36 : (this.heroClass === 'sword' ? 0.32 : 0.30));
    this.pCombo = ((this.pCombo + 1) % 3) as 0 | 1 | 2;
    this.pHitSent = false;
    if (this.phase === 'combat') this.pFacing = this.gX >= this.pX ? 1 : -1;
    this.audio.play(this.heroClass === 'unarmed' ? 'punch' : 'slash');
    this.addRipple(this.pX, 0.65);
  }

  actionParry(): void {
    if (this.phase === 'awakening') return;
    this.pAction = 'parry';
    this.pTimer = 0;
    this.pDuration = 0.32;
    if (this.phase === 'combat') this.pFacing = this.gX >= this.pX ? 1 : -1;
    this.audio.play('clang');
    this.addRipple(this.pX, 0.78);

    if (this.phase === 'combat') {
      const incoming = (this.gState === 'windup_yellow' && this.gTimer < 0.25) || this.gState === 'strike';
      if (incoming && Math.abs(this.gX - this.pX) < 122) {
        this.triggerPerfectParry();
      }
    }
  }

  actionDash(): void {
    if (this.phase === 'awakening') return;
    this.pAction = 'dash';
    this.pTimer = 0;
    this.pDuration = 0.22;
    const moveDir = this.keysDown.has('a') || this.keysDown.has('arrowleft')
      ? -1
      : (this.keysDown.has('d') || this.keysDown.has('arrowright') ? 1 : this.pFacing);
    this.pFacing = moveDir;
    this.pVx = moveDir * 310;
    this.audio.play('slash');
    this.addRipple(this.pX, 0.92);
    const col = this.heroClass === 'unarmed' ? '#cbd5e1' : CLASS_META[this.heroClass].color;
    this.particles.burst(this.pX, 174, 12, [col, '#ffffff'], 25, 90, 2);
  }

  /** Class-Specific Signature Ultimate Skill (`[U]`): Bow Rain / 3D→2D Vạn Kiếm / 3D→2D Hỏa Long Thương! */
  actionClassUltimate(): void {
    if (this.heroClass === 'unarmed' || this.phase === 'awakening') {
      this.setCallout('HÃY CHỌN 1 TRONG 3 VŨ KHÍ (CUNG · KIẾM · THƯƠNG) TRƯỚC KHI DÙNG TUYỆT KỸ!', '#fde68a', 1.8);
      return;
    }
    this.ultTimer = 0;
    this.ultOriginX = this.pX;
    this.ultFacing = this.phase === 'combat' ? (this.gX >= this.pX ? 1 : -1) : this.pFacing;
    this.pFacing = this.ultFacing;
    this.pAction = 'ult';
    this.pTimer = 0;
    this.pDuration = 0.55;
    this.shakeMag = Math.max(this.shakeMag, 4.8);
    this.addRipple(this.pX, 1.0);

    if (this.heroClass === 'bow') {
      this.audio.play('slash');
      // Fan Volley of 7 Piercing Spirit Arrows!
      for (let i = -3; i <= 3; i++) {
        this.arrows.push({
          x: this.pX + this.pFacing * 18,
          y: 136 + i * 5,
          vx: this.pFacing * (320 - Math.abs(i) * 14),
          vy: i * 18,
          color: '#34d399',
          heavy: true,
          life: 1.4,
        });
      }
      this.setCallout('✦ TUYỆT KỸ CUNG TU · THẤT TINH LIÊN TIỄN!', '#34d399', 1.6);
    } else if (this.heroClass === 'sword') {
      this.audio.play('roar');
      this.setCallout('✦ TUYỆT KỸ KIẾM TU · VẠN KIẾM QUY TÔNG (28 KIẾM 3D→2D)!', '#38bdf8', 1.8);
    } else {
      this.audio.play('beam');
      this.setCallout('✦ TUYỆT KỸ THƯƠNG TU · PHÁ QUÂN PHÁP TƯỚNG (3D→2D)!', '#fb923c', 1.8);
    }
  }

  triggerPerfectParry(): void {
    this.hitStop = 0.082;
    this.impactFlash = 1.0;
    this.shakeMag = 7.2;
    this.parryCount++;
    this.comboCount += 2;
    this.gPosture = Math.min(100, this.gPosture + 38);
    this.gHp = Math.max(10, this.gHp - 42);
    this.gFlash = 1.0;
    this.gHitSent = true;
    this.audio.play('parry');
    const midX = (this.pX + this.gX) * 0.5;
    this.addRipple(midX, 1.0);
    this.particles.burst(midX, 138, 44, ['#fde047', '#ffffff', '#38bdf8'], 55, 185, 2, 110);

    if (this.gPosture >= 100) {
      this.gState = 'stagger';
      this.gTimer = 2.4;
      this.setCallout('★ PHÁ THẾ THỦ VỆ! RA ĐÒN KẾT LIỄU!', '#fde047', 1.8);
    } else {
      this.gState = 'idle';
      this.gTimer = 0.85;
      this.setCallout(`❖ PHẢN ĐÒN TUYỆT ĐỈNH! (PARRY ×${this.parryCount})`, '#fde047', 1.3);
    }
  }

  step(rawDt: number): void {
    const dt = this.slowMo ? rawDt * 0.35 : rawDt;

    if (this.hitStop > 0) {
      this.hitStop = Math.max(0, this.hitStop - rawDt);
      this.impactFlash = Math.max(0, this.impactFlash - rawDt * 12);
      return;
    }

    this.totalTime += dt;
    this.shakeMag = Math.max(0, this.shakeMag - dt * 15);
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 3.0);
    this.impactFlash = Math.max(0, this.impactFlash - dt * 9.5);
    this.calloutTimer = Math.max(0, this.calloutTimer - dt);
    this.pFlash = Math.max(0, this.pFlash - dt * 4.5);
    this.gFlash = Math.max(0, this.gFlash - dt * 4.5);

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].age += dt;
      if (this.ripples[i].age > 1.45) this.ripples.splice(i, 1);
    }

    // Gentle ambient drifting spirit dust
    this.ambientAccum += dt;
    if (this.ambientAccum > 0.09) {
      this.ambientAccum = 0;
      const moteCol = this.heroClass === 'unarmed' ? '#94a3b8' : CLASS_META[this.heroClass].color;
      this.particles.spawn({
        x: Math.random() * this.W,
        y: 22 + Math.random() * 150,
        vx: (Math.random() - 0.5) * 9,
        vy: -5 - Math.random() * 9,
        life: 1.5,
        maxLife: 1.5,
        size: Math.random() > 0.72 ? 2 : 1,
        color: moteCol,
        gravity: 0,
      });
    }

    // Awakening ritual -> transition into Combat Trial!
    if (this.phase === 'awakening') {
      this.awakenTimer += dt;
      this.pTimer = this.awakenTimer;
      if (this.awakenTimer >= 0.85) {
        this.phase = 'combat';
        this.pAction = 'idle';
        this.pX = Math.min(this.pX, 195);
        this.gX = 368;
        this.gState = 'idle';
        this.gTimer = 0.85;
        this.addRipple(this.gX, 1.0);
        this.particles.burst(this.gX, 148, 30, ['#fb7185', '#ffffff', '#38bdf8'], 35, 125, 2);
        this.onStateChange?.();
      }
      this.particles.step(dt, this.HORIZON);
      return;
    }

    // 1. Player Movement & Action Update
    let moveDir = 0;
    if (this.keysDown.has('a') || this.keysDown.has('arrowleft')) moveDir -= 1;
    if (this.keysDown.has('d') || this.keysDown.has('arrowright')) moveDir += 1;

    if (this.pAction === 'dash') {
      this.pTimer += dt;
      this.pX = Math.max(42, Math.min(438, this.pX + this.pVx * dt));
      if (this.pTimer >= this.pDuration) {
        this.pAction = 'idle';
        this.pVx = 0;
      }
    } else if (this.pAction === 'attack') {
      this.pTimer += dt;
      const ph = Math.min(1, this.pTimer / this.pDuration);
      if (this.heroClass !== 'bow' && ph > 0.24 && ph < 0.60) {
        this.pX = Math.max(42, Math.min(438, this.pX + this.pFacing * (this.heroClass === 'spear' ? 110 : 88) * dt));
      }
      if (!this.pHitSent && ph >= 0.44) {
        this.pHitSent = true;
        if (this.heroClass === 'bow') {
          // Spawn real physical arrow flying across the arena!
          const heavy = this.pCombo === 2;
          this.arrows.push({
            x: this.pX + this.pFacing * 18,
            y: 136,
            vx: this.pFacing * (heavy ? 360 : 295),
            vy: 0,
            color: heavy ? '#fde047' : '#34d399',
            heavy,
            life: 1.4,
          });
          if (heavy) {
            // Subtle archer backstep recoil on heavy 3rd shot!
            this.pX = Math.max(42, Math.min(438, this.pX - this.pFacing * 10));
            this.addRipple(this.pX, 0.72);
          }
        } else if (this.phase === 'combat') {
          const reach = this.heroClass === 'spear' ? 116 : (this.heroClass === 'sword' ? 86 : 64);
          const dist = Math.abs(this.gX - this.pX);
          const facingEnemy = (this.gX - this.pX) * this.pFacing >= -10;
          if (dist <= reach && facingEnemy) {
            const baseDmg = this.heroClass === 'spear' ? 42 : (this.heroClass === 'sword' ? 36 : 20);
            this.damageGuardian(baseDmg, this.heroClass === 'spear' ? 15 : 11);
          }
        }
      }
      if (this.pTimer >= this.pDuration) this.pAction = 'idle';
    } else if (this.pAction === 'parry' || this.pAction === 'ult') {
      this.pTimer += dt;
      if (this.pTimer >= this.pDuration) this.pAction = 'idle';
    } else {
      this.pVx = moveDir * 150;
      this.pX = Math.max(42, Math.min(438, this.pX + this.pVx * dt));
      if (moveDir !== 0) {
        this.pFacing = moveDir > 0 ? 1 : -1;
        this.pStepAccum += dt;
        if (this.pStepAccum > 0.25) {
          this.pStepAccum = 0;
          this.addRipple(this.pX, 0.42);
        }
      } else if (this.phase === 'combat') {
        this.pFacing = this.gX >= this.pX ? 1 : -1;
      }
    }

    // Track nearest pedestal while choosing weapon!
    if (this.phase === 'choose_weapon') {
      let best: Exclude<MortalClassId, 'unarmed'> | null = null;
      let bestD = 54;
      for (const ped of PEDESTALS) {
        const d = Math.abs(this.pX - ped.x);
        if (d < bestD) {
          bestD = d;
          best = ped.kind;
        }
      }
      this.nearPedestal = best;
    }

    // 2. Update Flying Arrows (Bow Class!)
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const ar = this.arrows[i];
      ar.x += ar.vx * dt;
      ar.y += ar.vy * dt;
      ar.life -= dt;
      if (this.phase === 'combat' && Math.abs(ar.x - this.gX) < 18 && ar.y > 110 && ar.y < 180) {
        this.damageGuardian(ar.heavy ? 48 : 26, ar.heavy ? 14 : 7);
        this.arrows.splice(i, 1);
        continue;
      }
      if (ar.life <= 0 || ar.x < -10 || ar.x > this.W + 10) this.arrows.splice(i, 1);
    }

    // 3. Update 3D->2D Class Ultimate
    if (this.ultTimer >= 0) {
      this.ultTimer += dt;
      const dur = this.heroClass === 'sword' ? 2.1 : (this.heroClass === 'spear' ? 2.3 : 1.0);
      const up = this.ultTimer / dur;
      if (up >= 1) {
        this.ultTimer = -1;
      } else if (this.phase === 'combat' && this.heroClass !== 'bow' && up > 0.45 && up < 0.85 && Math.random() < 0.35) {
        this.damageGuardian(10, 4);
      }
    }

    // 4. Update Gate Guardian AI in Combat Phase
    if (this.phase === 'combat') {
      this.stepGuardianAI(dt);
    }

    this.particles.step(dt, this.HORIZON);
  }

  private damageGuardian(dmg: number, postureGain: number): void {
    const mult = this.gState === 'stagger' ? 2.0 : 1.0;
    this.gHp = Math.max(0, this.gHp - Math.round(dmg * mult));
    this.gPosture = Math.min(100, this.gPosture + (this.gState === 'stagger' ? 0 : postureGain));
    this.gFlash = 0.85;
    this.comboCount++;
    this.shakeMag = Math.max(this.shakeMag, this.gState === 'stagger' ? 5.2 : 2.8);
    this.hitStop = this.gState === 'stagger' ? 0.05 : 0.02;
    this.audio.play('clang');
    this.addRipple(this.gX, 0.72);
    const col = this.heroClass === 'unarmed' ? '#ffffff' : CLASS_META[this.heroClass].color;
    this.particles.burst(this.gX - this.pFacing * 8, 142, 16, [col, '#ffffff', '#fde047'], 40, 140, 2);

    if (this.gHp <= 0) {
      this.gHp = 600;
      this.gPosture = 0;
      this.gState = 'idle';
      this.gTimer = 1.2;
      this.setCallout('★ VƯỢT QUA THỬ THÁCH KHAI SƠN! THỦ VỆ TÁI CHIẾN!', '#fde047', 2.2);
    }
  }

  private stepGuardianAI(dt: number): void {
    this.gTimer -= dt;
    this.gFacing = this.pX < this.gX ? -1 : 1;

    if (this.gState === 'stagger') {
      if (this.gTimer <= 0) {
        this.gPosture = 0;
        this.gState = 'idle';
        this.gTimer = 0.8;
      }
    } else if (this.gState === 'idle' || this.gState === 'run') {
      const dist = Math.abs(this.gX - this.pX);
      if (dist > 82) {
        this.gX += this.gFacing * 78 * dt;
        this.gState = 'run';
      } else {
        this.gState = 'idle';
      }
      if (this.gTimer <= 0) {
        if (dist < 116) {
          this.gState = 'windup_yellow';
          this.gTimer = 0.58;
          this.gHitSent = false;
          this.audio.play('lightning');
        } else {
          this.gState = 'windup_red';
          this.gTimer = 0.50;
          this.gHitSent = false;
        }
      }
    } else if (this.gState === 'windup_yellow') {
      if (this.gTimer <= 0) {
        this.gState = 'strike';
        this.gTimer = 0.34;
        this.audio.play('slash');
      }
    } else if (this.gState === 'strike') {
      const ph = 0.32 + (1 - this.gTimer / 0.34) * 0.68;
      if (!this.gHitSent && ph > 0.42) {
        this.gHitSent = true;
        if (Math.abs(this.gX - this.pX) < 90) {
          if (this.pAction === 'parry') {
            this.triggerPerfectParry();
          } else if (this.pAction !== 'dash') {
            this.pHp = Math.max(15, this.pHp - 10);
            this.pFlash = 0.85;
            this.comboCount = 0;
            this.shakeMag = 4.2;
            this.audio.play('punch');
            this.particles.burst(this.pX, 146, 14, ['#fb7185', '#ffffff'], 35, 110, 2);
          }
        }
      }
      if (this.gTimer <= 0) {
        this.gState = 'idle';
        this.gTimer = 0.85;
      }
    } else if (this.gState === 'windup_red') {
      if (this.gTimer <= 0) {
        this.gState = 'dash_strike';
        this.gTimer = 0.35;
        this.audio.play('slash');
        this.addRipple(this.gX, 0.88);
      }
    } else if (this.gState === 'dash_strike') {
      this.gX = Math.max(54, Math.min(426, this.gX + this.gFacing * 250 * dt));
      if (!this.gHitSent && Math.abs(this.gX - this.pX) < 54) {
        this.gHitSent = true;
        if (this.pAction === 'parry') {
          this.triggerPerfectParry();
        } else if (this.pAction !== 'dash') {
          this.pHp = Math.max(15, this.pHp - 12);
          this.pFlash = 0.9;
          this.comboCount = 0;
          this.shakeMag = 4.8;
          this.audio.play('punch');
        }
      }
      if (this.gTimer <= 0) {
        this.gState = 'idle';
        this.gTimer = 0.9;
      }
    }
  }

  render(): void {
    const u = this.uCtx;
    const W = this.W;
    const HY = this.HORIZON;
    const t = this.totalTime;

    // === 1. ANCIENT MOUNTAIN GATE DAO ALTAR BACKDROP (480×180 PIXEL) ===
    const sky = u.createLinearGradient(0, 0, 0, HY);
    sky.addColorStop(0, '#04070f');
    sky.addColorStop(0.62, '#070f22');
    sky.addColorStop(1, '#0e1e3c');
    u.fillStyle = sky;
    u.fillRect(0, 0, W, HY);

    // Silver Crescent Moon
    u.fillStyle = 'rgba(224, 242, 254, 0.16)';
    u.beginPath(); u.arc(388, 42, 22, 0, Math.PI * 2); u.fill();
    u.fillStyle = '#050915';
    u.beginPath(); u.arc(395, 38, 19, 0, Math.PI * 2); u.fill();

    // Distant Mountain Peak Silhouettes & Ancient Torii / Sơn Môn Gate Archway!
    u.fillStyle = '#071124';
    u.beginPath();
    u.moveTo(0, HY); u.lineTo(75, 118); u.lineTo(165, 146); u.lineTo(240, 108); u.lineTo(335, 142); u.lineTo(425, 114); u.lineTo(W, HY);
    u.closePath();
    u.fill();

    // Twin Ancient Carved Stone Pillars framing the Altar
    u.fillStyle = '#0b162c';
    u.fillRect(36, 68, 16, HY - 68);
    u.fillRect(32, 64, 24, 5);
    u.fillRect(428, 68, 16, HY - 68);
    u.fillRect(424, 64, 24, 5);
    u.fillStyle = 'rgba(56, 189, 248, 0.22)';
    u.fillRect(42, 88, 4, 26);
    u.fillRect(434, 88, 4, 26);

    // Subtle Diagonal Light Shafts
    u.fillStyle = 'rgba(56, 189, 248, 0.030)';
    u.beginPath();
    u.moveTo(20, HY); u.lineTo(190, 0); u.lineTo(255, 0); u.lineTo(90, HY); u.closePath();
    u.fill();

    u.save();
    const sx = Math.round((Math.random() - 0.5) * 2 * this.shakeMag);
    const sy = Math.round((Math.random() - 0.5) * 2 * this.shakeMag);
    u.translate(sx, sy);

    // A. 3 Ancient Weapon Pedestals (ALWAYS visible during 'choose_weapon' & 'awakening'!)
    if (this.phase === 'choose_weapon' || this.phase === 'awakening') {
      for (const ped of PEDESTALS) {
        const claimed = this.phase === 'awakening' && this.pendingClass === ped.kind;
        drawWeaponPedestal(u, ped.x, HY, ped.kind, t, this.nearPedestal === ped.kind, claimed);
      }
    }

    // B. 3D->2D Ultimate Backdrop (Pháp Tướng for Spear Class!)
    if (this.ultTimer >= 0 && this.heroClass === 'spear') {
      const up = Math.min(1, this.ultTimer / 2.3);
      this.pixel3d.renderAvatarGiant3D(t, this.ultOriginX, this.ultFacing, up);
      u.drawImage(this.pixel3d.avatarCanvas, 0, 0);
    }

    // C. Awakening Pillar Beam
    if (this.phase === 'awakening') {
      const col = CLASS_META[this.pendingClass].color;
      const pulse = Math.sin((this.awakenTimer / 0.85) * Math.PI);
      u.save();
      u.globalCompositeOperation = 'lighter';
      u.globalAlpha = pulse * 0.55;
      u.fillStyle = col;
      u.fillRect(Math.round(this.pX - 18 * pulse), 0, Math.round(36 * pulse), HY);
      u.fillStyle = '#ffffff';
      u.fillRect(Math.round(this.pX - 6 * pulse), 0, Math.round(12 * pulse), HY);
      u.restore();
    }

    // D. Player: 70px Tall Heroic Mortal Cultivator (Barehanded -> Chosen Class!)
    const animSt: MortalAnimState =
      this.pAction === 'idle' ? (Math.abs(this.pVx) > 5 ? 'run' : 'idle') : this.pAction;
    drawMortalHero(
      u,
      {
        x: this.pX,
        y: HY,
        facing: this.pFacing,
        state: animSt,
        heroClass: this.heroClass,
        outfit: this.outfit,
        useHat: this.useHat,
        comboStep: this.pCombo,
        attackPhase: Math.min(1, this.pTimer / Math.max(0.01, this.pDuration)),
        vx: this.pVx,
        flash: this.pFlash,
        verletId: 'origin_player',
      },
      t,
    );

    // E. Gate Guardian AI in Combat Phase
    if (this.phase === 'combat') {
      drawGateGuardian(
        u,
        {
          x: this.gX,
          y: HY,
          facing: this.gFacing,
          state: this.gState,
          attackPhase: this.gState === 'windup_yellow' ? 0.14 : (this.gState === 'strike' ? 0.32 + (1 - this.gTimer / 0.34) * 0.68 : 0),
          flash: this.gFlash,
          telegraph: this.gState === 'windup_yellow' ? 'yellow' : (this.gState === 'windup_red' ? 'red' : 'none'),
          verletId: 'origin_guardian',
        },
        t,
      );
    }

    // F. 3D->2D Vạn Kiếm Quy Tông (Sword Class Ultimate!)
    if (this.ultTimer >= 0 && this.heroClass === 'sword') {
      const up = Math.min(1, this.ultTimer / 2.1);
      this.pixel3d.renderSwordSwarm3D(t, this.ultOriginX, this.ultFacing, up);
      u.drawImage(this.pixel3d.swordSwarmCanvas, 0, 0);
    }

    // G. Live Flying Spirit Arrows (Bow Class!)
    for (const ar of this.arrows) {
      const dirA = ar.vx >= 0 ? 1 : -1;
      u.save();
      u.globalCompositeOperation = 'lighter';
      u.fillStyle = ar.color;
      u.fillRect(Math.round(ar.x - dirA * 14), Math.round(ar.y - 1), 16, ar.heavy ? 3 : 2);
      u.fillStyle = '#ffffff';
      u.fillRect(Math.round(ar.x - dirA * 8), Math.round(ar.y), 12, 1);
      u.restore();
    }

    this.particles.draw(u);
    u.restore();

    // === 2. GATHER LIVE DYNAMIC LIGHTS FOR WEBGL2 LEVEL-2 SHADER! ===
    this.lights.length = 0;
    if (this.phase === 'choose_weapon') {
      for (const ped of PEDESTALS) {
        const m = CLASS_META[ped.kind];
        const near = this.nearPedestal === ped.kind;
        this.lights.push({
          x: ped.x,
          y: 142,
          radius: near ? 140 : 88,
          r: m.glowRgb[0],
          g: m.glowRgb[1],
          b: m.glowRgb[2],
          intensity: near ? 1.25 : 0.62,
        });
      }
      this.lights.push({ x: this.pX, y: 138, radius: 85, r: 0.85, g: 0.90, b: 1.0, intensity: 0.45 });
    } else {
      const m = this.heroClass === 'unarmed' ? { glowRgb: [0.8, 0.9, 1.0] as [number, number, number] } : CLASS_META[this.heroClass];
      this.lights.push({
        x: this.pX,
        y: 138,
        radius: this.pAction === 'attack' || this.pAction === 'parry' || this.phase === 'awakening' ? 155 : 95,
        r: m.glowRgb[0],
        g: m.glowRgb[1],
        b: m.glowRgb[2],
        intensity: this.phase === 'awakening' ? 1.55 : (this.pAction === 'attack' ? 1.15 : 0.68),
      });
      if (this.phase === 'combat') {
        const isY = this.gState === 'windup_yellow';
        const isR = this.gState === 'windup_red';
        this.lights.push({
          x: this.gX,
          y: 138,
          radius: isY || isR ? 145 : 95,
          r: isY ? 1.0 : (isR ? 1.0 : 0.92),
          g: isY ? 0.85 : (isR ? 0.25 : 0.35),
          b: isY ? 0.20 : (isR ? 0.38 : 0.55),
          intensity: isY || isR ? 1.35 : 0.65,
        });
      }
      if (this.ultTimer >= 0) {
        this.lights.push({
          x: this.ultOriginX + this.ultFacing * 60,
          y: 112,
          radius: 210,
          r: m.glowRgb[0],
          g: m.glowRgb[1],
          b: m.glowRgb[2],
          intensity: 1.35,
        });
      }
    }

    // === 3. RENDER VIA WEBGL2 LEVEL-2 SHADER (LIGHTING + MIRROR WATER RIPPLES + HDR BLOOM + PARRY IMPACT!) ===
    this.webglPost.render(
      this.upperCanvas,
      HY / this.H,
      t,
      this.showMirror,
      this.showBloom,
      this.shaderL2,
      this.impactFlash,
      this.flashAlpha,
      this.lights,
      this.ripples,
    );

    // === 4. CRISP 2D OVERLAY HUD (PEDESTAL LABELS / CLASS CHOICE PROMPT / COMBAT BARS!) ===
    this.drawOverlayHud();
  }

  private drawOverlayHud(): void {
    const o = this.hudCtx;
    const OW = this.hudCanvas.width;
    const OH = this.hudCanvas.height;
    o.clearRect(0, 0, OW, OH);
    const sx = OW / this.W;
    const sy = OH / this.H;

    // Pedestal floating labels in Choose Weapon phase!
    if (this.phase === 'choose_weapon') {
      o.textAlign = 'center';
      for (const ped of PEDESTALS) {
        const m = CLASS_META[ped.kind];
        const near = this.nearPedestal === ped.kind;
        const cx = ped.x * sx;
        const ty = 78 * sy;
        o.fillStyle = near ? 'rgba(6, 12, 24, 0.92)' : 'rgba(6, 12, 24, 0.72)';
        const bw = near ? 176 : 142;
        const bh = near ? 46 : 36;
        o.fillRect(cx - bw * 0.5, ty - 16, bw, bh);
        o.strokeStyle = near ? m.color : 'rgba(148, 163, 184, 0.35)';
        o.lineWidth = near ? 1.8 : 1;
        o.strokeRect(cx - bw * 0.5, ty - 16, bw, bh);

        o.fillStyle = m.color;
        o.font = '800 12px system-ui, sans-serif';
        o.fillText(`${ped.keyHint} ${m.name.toUpperCase()}`, cx, ty);
        o.fillStyle = '#e2e8f0';
        o.font = '600 10px system-ui, sans-serif';
        o.fillText(m.weaponName, cx, ty + 14);
        if (near) {
          o.fillStyle = '#fde047';
          o.font = '700 10.5px system-ui, sans-serif';
          o.fillText('▶ Bấm [E] hoặc Click để nhận!', cx, ty + 27);
        }
      }
    }

    // Combat HP / Posture Bars when Class is chosen!
    if (this.phase === 'combat') {
      const m = this.heroClass === 'unarmed' ? null : CLASS_META[this.heroClass];
      const px = 22;
      const py = 58;
      const pw = 232;
      o.fillStyle = 'rgba(6, 12, 24, 0.85)';
      o.fillRect(px - 6, py - 18, pw + 12, 42);
      o.strokeStyle = m ? m.color : '#94a3b8';
      o.lineWidth = 1;
      o.strokeRect(px - 6, py - 18, pw + 12, 42);

      o.textAlign = 'left';
      o.fillStyle = m ? m.color : '#e2e8f0';
      o.font = '700 11px system-ui, sans-serif';
      o.fillText(`PHÀM NHÂN · ${m ? `${m.name.toUpperCase()} (${m.weaponName})` : 'TAY KHÔNG'}`, px, py - 4);
      o.fillStyle = '#1e293b';
      o.fillRect(px, py + 3, pw, 9);
      o.fillStyle = m ? m.color : '#14b8a6';
      o.fillRect(px, py + 3, Math.round(pw * (this.pHp / 100)), 9);
      o.fillStyle = '#cbd5e1';
      o.font = '600 10px system-ui, sans-serif';
      o.fillText(`COMBO ×${this.comboCount}  ·  PARRY ×${this.parryCount}`, px, py + 22);

      // Guardian Boss HP & Posture
      const bw = 258;
      const bx = OW - bw - 22;
      o.fillStyle = 'rgba(6, 12, 24, 0.85)';
      o.fillRect(bx - 6, py - 18, bw + 12, 42);
      o.strokeStyle = this.gState === 'stagger' ? '#fde047' : 'rgba(251, 113, 133, 0.55)';
      o.strokeRect(bx - 6, py - 18, bw + 12, 42);

      o.textAlign = 'right';
      o.fillStyle = this.gState === 'stagger' ? '#fde047' : '#fda4af';
      o.font = '700 11px system-ui, sans-serif';
      o.fillText(this.gState === 'stagger' ? 'THỦ VỆ SƠN MÔN · [PHÁ THẾ!]' : 'THỬ THÁCH · THỦ VỆ SƠN MÔN', bx + bw, py - 4);
      o.fillStyle = '#1e293b';
      o.fillRect(bx, py + 3, bw, 9);
      const hpW = Math.round(bw * (this.gHp / 600));
      o.fillStyle = '#e11d48';
      o.fillRect(bx + (bw - hpW), py + 3, hpW, 9);
      o.fillStyle = '#1e293b';
      o.fillRect(bx, py + 15, bw, 5);
      const pW = Math.round(bw * (this.gPosture / 100));
      o.fillStyle = this.gState === 'stagger' ? '#ffffff' : '#facc15';
      o.fillRect(bx + (bw - pW), py + 15, pW, 5);
    }

    // Center Callout Banner
    if (this.calloutTimer > 0.02 && this.calloutText) {
      o.save();
      o.globalAlpha = Math.min(1, this.calloutTimer * 2);
      o.textAlign = 'center';
      o.font = '800 13.5px system-ui, sans-serif';
      const tw = o.measureText(this.calloutText).width + 26;
      const by = this.phase === 'choose_weapon' ? 46 : 96;
      o.fillStyle = 'rgba(4, 8, 18, 0.88)';
      o.fillRect(OW * 0.5 - tw * 0.5, by, tw, 26);
      o.strokeStyle = this.calloutColor;
      o.lineWidth = 1.4;
      o.strokeRect(OW * 0.5 - tw * 0.5, by, tw, 26);
      o.fillStyle = this.calloutColor;
      o.fillText(this.calloutText, OW * 0.5, by + 17);
      o.restore();
    }
    o.textAlign = 'left';
  }
}
