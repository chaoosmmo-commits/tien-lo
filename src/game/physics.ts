import { WeaponClass } from './catalog';

export type ActionState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'doubleJump'
  | 'fall'
  | 'wallSlide'
  | 'roll'
  | 'attack1'
  | 'attack2'
  | 'attack3'
  | 'parry'
  | 'skill';

export interface Platform {
  x: number;
  y: number;
  w: number;
  h: number;
  oneWay?: boolean;
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface SlashTrail {
  x: number;
  y: number;
  facing: 1 | -1;
  kind: 'slash1' | 'slash2' | 'thrust3' | 'skill' | 'parry';
  age: number;
  maxAge: number;
  color: string;
  core: string;
}

export interface ArrowProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  core: string;
  dmg: number;
  isCrit: boolean;
  studioSpace?: boolean;
}

export interface FloatText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big?: boolean;
}

export interface Afterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  alpha: number;
  color: string;
}

export interface GolemDummy {
  x: number;
  y: number;
  vx: number;
  hp: number;
  maxHp: number;
  hitFlash: number;
  stagger: number;
  attackTimer: number;
  telegraph: number;
  facing: 1 | -1;
}

export interface CombatWorld {
  w: number;
  h: number;
  floorY: number;
  platforms: Platform[];
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  onWall: -1 | 0 | 1;
  jumpsLeft: number;
  action: ActionState;
  actionTime: number;
  actionDur: number;
  comboWindow: number;
  comboStep: number;
  hitStop: number;
  shake: number;
  flashLight: number;
  flashColor: string;
  flashX: number;
  flashY: number;
  invuln: number;
  time: number;
  autoShowcase: boolean;
  showcaseClock: number;
  showcaseStep: number;
  hitDealtInAction: boolean;
  arrowFiredInAction: boolean;
  golem: GolemDummy;
  sparks: Spark[];
  trails: SlashTrail[];
  arrows: ArrowProjectile[];
  texts: FloatText[];
  ghosts: Afterimage[];
}

export function createCombatWorld(): CombatWorld {
  const floorY = 398;
  return {
    w: 960,
    h: 480,
    floorY,
    platforms: [
      { x: 150, y: 300, w: 170, h: 16, oneWay: true },
      { x: 540, y: 278, w: 190, h: 16, oneWay: true },
      { x: 350, y: 210, w: 150, h: 16, oneWay: true },
    ],
    x: 340,
    y: floorY,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    onWall: 0,
    jumpsLeft: 2,
    action: 'idle',
    actionTime: 0,
    actionDur: 0.4,
    comboWindow: 0,
    comboStep: 0,
    hitStop: 0,
    shake: 0,
    flashLight: 0,
    flashColor: '#5eead4',
    flashX: 380,
    flashY: 360,
    invuln: 0,
    time: 0,
    autoShowcase: true,
    showcaseClock: 0,
    showcaseStep: 0,
    hitDealtInAction: false,
    arrowFiredInAction: false,
    golem: {
      x: 680,
      y: floorY,
      vx: 0,
      hp: 1000,
      maxHp: 1000,
      hitFlash: 0,
      stagger: 0,
      attackTimer: 2.8,
      telegraph: 0,
      facing: -1,
    },
    sparks: [],
    trails: [],
    arrows: [],
    texts: [],
    ghosts: [],
  };
}

export interface InputFlags {
  left: boolean;
  right: boolean;
  jumpPressed: boolean;
  attackPressed: boolean;
  rollPressed: boolean;
  parryPressed: boolean;
  skillPressed: boolean;
}

export function spawnSparks(
  world: CombatWorld,
  x: number,
  y: number,
  count: number,
  color: string,
  speed = 240,
  upBias = -90,
): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.35 + Math.random() * 0.85) * speed;
    world.sparks.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s + upBias,
      life: 0,
      maxLife: 0.24 + Math.random() * 0.28,
      size: 2 + Math.random() * 3,
      color,
    });
  }
}

export function spawnBowVolley(
  world: CombatWorld,
  originX: number,
  originY: number,
  weaponGlow: string,
  action: ActionState,
  studioSpace = false,
): void {
  const dir = world.facing;
  const speed = action === 'attack3' ? 860 : (action === 'skill' ? 780 : 720);
  const angles = action === 'skill' ? [-0.15, 0, 0.15] : [0];
  const dmg = action === 'attack3' ? 168 : (action === 'skill' ? 92 : (action === 'attack2' ? 108 : 82));
  for (const ang of angles) {
    world.arrows.push({
      x: originX,
      y: originY,
      vx: Math.cos(ang) * speed * dir,
      vy: Math.sin(ang) * speed - (action === 'attack3' ? 12 : 25),
      life: 0,
      maxLife: 1.1,
      color: weaponGlow,
      core: action === 'attack3' ? '#fef08a' : '#ffffff',
      dmg,
      isCrit: action === 'attack3' || action === 'skill',
      studioSpace,
    });
  }
  world.flashLight = action === 'attack3' || action === 'skill' ? 1.3 : 0.85;
  world.flashColor = weaponGlow;
  world.flashX = originX;
  world.flashY = originY;
  spawnSparks(world, originX, originY, action === 'skill' ? 14 : 7, weaponGlow, 180, -30);
}

export function triggerAction(
  world: CombatWorld,
  next: ActionState,
  weaponGlow: string,
  weaponClass: WeaponClass = 'sword',
): void {
  world.action = next;
  world.actionTime = 0;
  world.hitDealtInAction = false;
  world.arrowFiredInAction = false;

  if (next === 'roll') {
    world.actionDur = 0.34;
    world.invuln = 0.32;
    world.vx = world.facing * 430;
    spawnSparks(world, world.x, world.y - 6, 8, '#cbd5e1', 120, -40);
  } else if (next === 'attack1') {
    world.actionDur = weaponClass === 'bow' ? 0.30 : (weaponClass === 'spear' ? 0.26 : 0.24);
    world.comboStep = 1;
    world.comboWindow = 0.55;
    world.vx = weaponClass === 'bow' ? -world.facing * 20 : world.facing * 145;
    if (weaponClass !== 'bow') {
      world.trails.push({ x: world.x + world.facing * 30, y: world.y - 34, facing: world.facing, kind: weaponClass === 'spear' ? 'thrust3' : 'slash1', age: 0, maxAge: 0.22, color: weaponGlow, core: '#ffffff' });
    }
    world.flashLight = 0.85; world.flashColor = weaponGlow; world.flashX = world.x + world.facing * 36; world.flashY = world.y - 34;
  } else if (next === 'attack2') {
    world.actionDur = weaponClass === 'bow' ? 0.36 : (weaponClass === 'spear' ? 0.28 : 0.24);
    world.comboStep = 2;
    world.comboWindow = 0.55;
    world.vx = weaponClass === 'bow' ? -world.facing * 30 : world.facing * 175;
    if (weaponClass !== 'bow') {
      world.trails.push({ x: world.x + world.facing * 34, y: world.y - 34, facing: world.facing, kind: 'slash2', age: 0, maxAge: 0.24, color: weaponGlow, core: '#fef08a' });
    }
    world.flashLight = 1.0; world.flashColor = weaponGlow; world.flashX = world.x + world.facing * 40; world.flashY = world.y - 34;
  } else if (next === 'attack3') {
    world.actionDur = weaponClass === 'bow' ? 0.48 : (weaponClass === 'spear' ? 0.38 : 0.34);
    world.comboStep = 0;
    world.comboWindow = 0;
    world.vx = weaponClass === 'bow' ? 0 : world.facing * (weaponClass === 'spear' ? 320 : 280);
    if (weaponClass !== 'bow') {
      world.trails.push({ x: world.x + world.facing * 48, y: world.y - 34, facing: world.facing, kind: 'thrust3', age: 0, maxAge: 0.30, color: weaponGlow, core: '#ffffff' });
    }
    world.flashLight = 1.3; world.flashColor = weaponGlow; world.flashX = world.x + world.facing * 52; world.flashY = world.y - 34;
  } else if (next === 'parry') {
    world.actionDur = 0.28;
    world.vx *= 0.2;
    world.trails.push({ x: world.x + world.facing * 20, y: world.y - 34, facing: world.facing, kind: 'parry', age: 0, maxAge: 0.24, color: '#fde047', core: '#ffffff' });
  } else if (next === 'skill') {
    world.actionDur = weaponClass === 'bow' ? 0.50 : (weaponClass === 'spear' ? 0.50 : 0.46);
    world.vx = weaponClass === 'bow' ? -world.facing * 140 : world.facing * 320;
    world.shake = 6;
    if (weaponClass !== 'bow') {
      world.trails.push({ x: world.x + world.facing * 48, y: world.y - 38, facing: world.facing, kind: 'skill', age: 0, maxAge: 0.42, color: weaponGlow, core: '#ffffff' });
      spawnSparks(world, world.x + world.facing * 42, world.y - 34, 22, weaponGlow, 310, -110);
    }
    world.flashLight = 1.7; world.flashColor = weaponGlow; world.flashX = world.x + world.facing * 56; world.flashY = world.y - 38;
  }
}

function stepShowcaseAI(world: CombatWorld, dt: number, inp: InputFlags, weaponClass: WeaponClass): void {
  world.showcaseClock += dt;
  const phase = world.showcaseClock % 7.4;
  const distToGolem = world.golem.x - world.x;
  const idealDist = weaponClass === 'bow' ? 280 : (weaponClass === 'spear' ? 120 : 88);

  if (phase < 1.2) {
    if (distToGolem > idealDist + 20) inp.right = true;
    else if (distToGolem < idealDist - 25) inp.left = true;
  } else if (phase < 2.6) {
    world.facing = distToGolem >= 0 ? 1 : -1;
    if (world.showcaseStep === 0 && phase >= 1.25) { inp.attackPressed = true; world.showcaseStep = 1; }
    if (world.showcaseStep === 1 && phase >= 1.65) { inp.attackPressed = true; world.showcaseStep = 2; }
    if (world.showcaseStep === 2 && phase >= 2.08) { inp.attackPressed = true; world.showcaseStep = 3; }
  } else if (phase < 3.4) {
    if (world.showcaseStep === 3) { world.facing = -1; inp.rollPressed = true; world.showcaseStep = 4; }
  } else if (phase < 4.7) {
    if (world.showcaseStep === 4) { world.facing = 1; inp.jumpPressed = true; world.showcaseStep = 5; }
    inp.right = world.x < (weaponClass === 'bow' ? 420 : 540);
    if (world.showcaseStep === 5 && phase >= 3.75) { inp.jumpPressed = true; world.showcaseStep = 6; }
  } else if (phase < 5.9) {
    world.facing = distToGolem >= 0 ? 1 : -1;
    if (world.showcaseStep === 6 && world.grounded) { inp.skillPressed = true; world.showcaseStep = 7; }
  } else {
    if (world.x > 440) inp.left = true;
    else if (world.x < 310) inp.right = true;
    if (phase > 7.2) world.showcaseStep = 0;
  }
}

export function stepArrows(world: CombatWorld, dt: number, checkGolem: boolean): void {
  const g = world.golem;
  for (let i = world.arrows.length - 1; i >= 0; i--) {
    const a = world.arrows[i];
    a.life += dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    if (!a.studioSpace) a.vy += 120 * dt;

    if (checkGolem && !a.studioSpace) {
      if (Math.abs(a.x - g.x) < 32 && a.y >= g.y - 112 && a.y <= g.y) {
        g.hp = g.hp - a.dmg <= 0 ? g.maxHp : g.hp - a.dmg;
        g.hitFlash = 1.0;
        g.vx = Math.sign(a.vx) * (a.isCrit ? 150 : 65);
        world.shake = Math.max(world.shake, a.isCrit ? 6 : 2.8);
        spawnSparks(world, a.x, a.y, a.isCrit ? 16 : 9, a.color, 250, -80);
        world.texts.push({
          x: g.x + (Math.random() - 0.5) * 20,
          y: g.y - 84,
          vy: -65,
          text: a.isCrit ? `BẠO ${a.dmg}!` : `${a.dmg}`,
          color: a.isCrit ? '#fde047' : '#f8fafc',
          life: 0,
          maxLife: 0.72,
          big: a.isCrit,
        });
        world.arrows.splice(i, 1);
        continue;
      }
    }

    if (a.life >= a.maxLife || a.x < -60 || a.x > world.w + 60 || a.y > world.floorY + 20) {
      world.arrows.splice(i, 1);
    }
  }
}

export function stepCombatWorld(
  world: CombatWorld,
  rawDt: number,
  input: InputFlags,
  weaponGlow: string,
  allowShowcase: boolean,
  weaponClass: WeaponClass = 'sword',
): void {
  world.time += rawDt;
  world.shake = Math.max(0, world.shake - rawDt * 24);
  world.flashLight = Math.max(0, world.flashLight - rawDt * 3.8);
  world.invuln = Math.max(0, world.invuln - rawDt);

  if (world.hitStop > 0) {
    world.hitStop = Math.max(0, world.hitStop - rawDt);
    return;
  }

  const dt = Math.min(0.033, rawDt);
  const inp: InputFlags = { ...input };
  if (allowShowcase && world.autoShowcase) {
    stepShowcaseAI(world, dt, inp, weaponClass);
  }

  world.comboWindow = Math.max(0, world.comboWindow - dt);
  if (world.comboWindow === 0) world.comboStep = 0;

  const isLocked =
    world.action === 'roll' || world.action === 'attack1' || world.action === 'attack2' ||
    world.action === 'attack3' || world.action === 'parry' || world.action === 'skill';

  if (isLocked) {
    world.actionTime += dt;
    if (world.action === 'roll') {
      if (Math.floor(world.actionTime * 35) !== Math.floor((world.actionTime - dt) * 35)) {
        world.ghosts.push({ x: world.x, y: world.y, facing: world.facing, alpha: 0.55, color: weaponGlow });
      }
      world.vx *= Math.pow(0.25, dt * 3);
    } else {
      world.vx *= Math.pow(0.02, dt * 3);
    }

    const isAtk = world.action === 'attack1' || world.action === 'attack2' || world.action === 'attack3' || world.action === 'skill';
    if (isAtk && weaponClass === 'bow') {
      // Release real glowing spirit arrows right when the IK bowstring snaps forward!
      const fireFrac = world.action === 'skill' ? 0.44 : (world.action === 'attack3' ? 0.56 : 0.52);
      if (!world.arrowFiredInAction && world.actionTime >= world.actionDur * fireFrac) {
        world.arrowFiredInAction = true;
        const yOff = world.action === 'attack3' ? -52 : -82;
        spawnBowVolley(world, world.x + world.facing * 36, world.y + yOff, weaponGlow, world.action, false);
      }
    } else if (isAtk && !world.hitDealtInAction && world.actionTime >= 0.06) {
      const spearBonus = weaponClass === 'spear' ? 38 : 0;
      const reach = (world.action === 'skill' ? 142 : (world.action === 'attack3' ? 116 : 96)) + spearBonus;
      const dx = (world.golem.x - world.x) * world.facing;
      const dy = Math.abs(world.golem.y - world.y);
      if (dx > -20 && dx < reach && dy < 72) {
        world.hitDealtInAction = true;
        const dmg = world.action === 'skill' ? 248 : (world.action === 'attack3' ? 148 : (world.action === 'attack2' ? 98 : 80));
        world.golem.hp = world.golem.hp - dmg <= 0 ? world.golem.maxHp : world.golem.hp - dmg;
        world.golem.hitFlash = 1.0;
        world.golem.vx = world.facing * (world.action === 'attack3' || world.action === 'skill' ? 210 : 95);
        world.hitStop = world.action === 'skill' ? 0.065 : (world.action === 'attack3' ? 0.05 : 0.032);
        world.shake = world.action === 'skill' ? 9 : (world.action === 'attack3' ? 6 : 3.5);
        spawnSparks(world, world.golem.x - world.facing * 12, world.golem.y - 36, world.action === 'skill' ? 22 : 13, weaponGlow, 280, -100);
        world.texts.push({
          x: world.golem.x + (Math.random() - 0.5) * 18,
          y: world.golem.y - 78,
          vy: -65,
          text: world.action === 'attack3' || world.action === 'skill' ? `BẠO ${dmg}!` : `${dmg}`,
          color: world.action === 'skill' ? '#fde047' : (world.action === 'attack3' ? '#fb7185' : '#f8fafc'),
          life: 0,
          maxLife: 0.72,
          big: world.action === 'attack3' || world.action === 'skill',
        });
      }
    }

    if (inp.rollPressed && world.action !== 'roll') {
      triggerAction(world, 'roll', weaponGlow, weaponClass);
    } else if (inp.attackPressed && world.actionTime > world.actionDur * 0.65 && (world.action === 'attack1' || world.action === 'attack2')) {
      triggerAction(world, world.action === 'attack1' ? 'attack2' : 'attack3', weaponGlow, weaponClass);
    } else if (world.actionTime >= world.actionDur) {
      world.action = world.grounded ? 'idle' : 'fall';
      world.actionTime = 0;
    }
  } else {
    const move = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (move !== 0) {
      world.facing = move > 0 ? 1 : -1;
      world.vx += (move * 275 - world.vx) * Math.min(1, dt * 18);
    } else {
      world.vx *= Math.pow(0.001, dt * 3);
      if (Math.abs(world.vx) < 4) world.vx = 0;
    }

    if (inp.rollPressed) {
      triggerAction(world, 'roll', weaponGlow, weaponClass);
    } else if (inp.skillPressed) {
      triggerAction(world, 'skill', weaponGlow, weaponClass);
    } else if (inp.parryPressed) {
      triggerAction(world, 'parry', weaponGlow, weaponClass);
    } else if (inp.attackPressed) {
      const nextAtk: ActionState = world.comboStep === 1 ? 'attack2' : (world.comboStep === 2 ? 'attack3' : 'attack1');
      triggerAction(world, nextAtk, weaponGlow, weaponClass);
    } else if (inp.jumpPressed) {
      if (world.onWall !== 0 && !world.grounded) {
        world.vy = -495;
        world.vx = -world.onWall * 290;
        world.facing = (-world.onWall) as 1 | -1;
        world.jumpsLeft = 1;
        world.action = 'jump';
        world.actionTime = 0;
        spawnSparks(world, world.x + world.onWall * 14, world.y - 24, 10, '#99f6e4', 150, -50);
      } else if (world.jumpsLeft > 0) {
        const isSecond = !world.grounded;
        world.vy = isSecond ? -470 : -515;
        world.grounded = false;
        world.jumpsLeft--;
        world.action = isSecond ? 'doubleJump' : 'jump';
        world.actionTime = 0;
        spawnSparks(world, world.x, world.y - 4, isSecond ? 12 : 6, isSecond ? weaponGlow : '#cbd5e1', 150, -30);
      }
    }
  }

  const grav = world.onWall !== 0 && world.vy > 0 ? 320 : 1280;
  world.vy = Math.min(world.onWall !== 0 && world.vy > 0 ? 110 : 720, world.vy + grav * dt);
  const prevY = world.y;
  world.x += world.vx * dt;
  world.y += world.vy * dt;

  const leftWall = 56;
  const rightWall = world.w - 56;
  world.onWall = 0;
  if (world.x <= leftWall) {
    world.x = leftWall;
    if (!world.grounded && inp.left) world.onWall = -1;
  } else if (world.x >= rightWall) {
    world.x = rightWall;
    if (!world.grounded && inp.right) world.onWall = 1;
  }

  world.grounded = false;
  if (world.y >= world.floorY) {
    world.y = world.floorY;
    world.vy = 0;
    world.grounded = true;
    world.jumpsLeft = 2;
  } else if (world.vy >= 0) {
    for (const pl of world.platforms) {
      if (world.x >= pl.x - 10 && world.x <= pl.x + pl.w + 10 && prevY <= pl.y + 4 && world.y >= pl.y) {
        world.y = pl.y;
        world.vy = 0;
        world.grounded = true;
        world.jumpsLeft = 2;
        break;
      }
    }
  }

  if (
    world.action !== 'roll' && world.action !== 'attack1' && world.action !== 'attack2' &&
    world.action !== 'attack3' && world.action !== 'parry' && world.action !== 'skill'
  ) {
    if (!world.grounded) {
      if (world.onWall !== 0 && world.vy > 0) world.action = 'wallSlide';
      else if (world.vy < 0) world.action = world.action === 'doubleJump' ? 'doubleJump' : 'jump';
      else world.action = 'fall';
    } else {
      world.action = Math.abs(world.vx) > 22 ? 'run' : 'idle';
    }
    world.actionTime += dt;
  }

  // Update Spirit Stone Golem Dummy
  const g = world.golem;
  g.hitFlash = Math.max(0, g.hitFlash - dt * 6);
  g.stagger = Math.max(0, g.stagger - dt);
  g.x += g.vx * dt;
  g.vx *= Math.pow(0.01, dt * 3);
  g.x = Math.max(520, Math.min(820, g.x));
  g.x += (685 - g.x) * Math.min(1, dt * 1.4);
  g.facing = world.x < g.x ? -1 : 1;
  g.attackTimer -= dt;
  if (g.attackTimer <= 0 && g.stagger <= 0) {
    g.telegraph += dt * 1.4;
    if (g.telegraph >= 1.0) {
      if (world.action === 'parry' && Math.abs(world.x - g.x) < 130) {
        g.stagger = 2.0;
        world.hitStop = 0.08;
        world.shake = 10;
        world.flashLight = 1.6; world.flashColor = '#fde047'; world.flashX = world.x + world.facing * 24; world.flashY = world.y - 36;
        spawnSparks(world, world.x + world.facing * 24, world.y - 36, 26, '#fde047', 340, -90);
        world.texts.push({ x: world.x, y: world.y - 82, vy: -70, text: 'PHẢN ĐÒN HOÀN HẢO!', color: '#fde047', life: 0, maxLife: 0.9, big: true });
      }
      g.telegraph = 0;
      g.attackTimer = 3.2;
    }
  }

  // Step arrows, sparks, trails, texts, ghosts
  stepArrows(world, dt, true);
  for (let i = world.sparks.length - 1; i >= 0; i--) {
    const s = world.sparks[i];
    s.life += dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.vy += 520 * dt;
    if (s.life >= s.maxLife) world.sparks.splice(i, 1);
  }
  for (let i = world.trails.length - 1; i >= 0; i--) {
    world.trails[i].age += dt;
    if (world.trails[i].age >= world.trails[i].maxAge) world.trails.splice(i, 1);
  }
  for (let i = world.texts.length - 1; i >= 0; i--) {
    const t = world.texts[i];
    t.life += dt;
    t.y += t.vy * dt;
    if (t.life >= t.maxLife) world.texts.splice(i, 1);
  }
  for (let i = world.ghosts.length - 1; i >= 0; i--) {
    world.ghosts[i].alpha -= dt * 2.4;
    if (world.ghosts[i].alpha <= 0) world.ghosts.splice(i, 1);
  }
}
