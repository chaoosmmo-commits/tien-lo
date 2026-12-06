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
  telegraph: number; // 0 = idle, 0..1 = warning swing!
  facing: 1 | -1;
}

export interface CombatWorld {
  w: number;
  h: number;
  floorY: number;
  platforms: Platform[];
  // Hero kinematic state (Dead Cells snappy feel!)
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
  golem: GolemDummy;
  sparks: Spark[];
  trails: SlashTrail[];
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
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s + upBias,
      life: 0,
      maxLife: 0.24 + Math.random() * 0.28,
      size: 2 + Math.random() * 3,
      color,
    });
  }
}

export function triggerAction(world: CombatWorld, next: ActionState, weaponGlow: string): void {
  world.action = next;
  world.actionTime = 0;
  world.hitDealtInAction = false;

  if (next === 'roll') {
    world.actionDur = 0.34;
    world.invuln = 0.32;
    world.vx = world.facing * 430;
    spawnSparks(world, world.x, world.y - 6, 8, '#cbd5e1', 120, -40);
  } else if (next === 'attack1') {
    world.actionDur = 0.24;
    world.comboStep = 1;
    world.comboWindow = 0.45;
    world.vx = world.facing * 145;
    world.trails.push({ x: world.x + world.facing * 26, y: world.y - 34, facing: world.facing, kind: 'slash1', age: 0, maxAge: 0.22, color: weaponGlow, core: '#ffffff' });
    world.flashLight = 0.9; world.flashColor = weaponGlow; world.flashX = world.x + world.facing * 36; world.flashY = world.y - 34;
  } else if (next === 'attack2') {
    world.actionDur = 0.24;
    world.comboStep = 2;
    world.comboWindow = 0.45;
    world.vx = world.facing * 175;
    world.trails.push({ x: world.x + world.facing * 30, y: world.y - 34, facing: world.facing, kind: 'slash2', age: 0, maxAge: 0.24, color: weaponGlow, core: '#fef08a' });
    world.flashLight = 1.05; world.flashColor = weaponGlow; world.flashX = world.x + world.facing * 40; world.flashY = world.y - 34;
  } else if (next === 'attack3') {
    world.actionDur = 0.34;
    world.comboStep = 0;
    world.comboWindow = 0;
    world.vx = world.facing * 280;
    world.trails.push({ x: world.x + world.facing * 44, y: world.y - 34, facing: world.facing, kind: 'thrust3', age: 0, maxAge: 0.30, color: weaponGlow, core: '#ffffff' });
    world.flashLight = 1.35; world.flashColor = weaponGlow; world.flashX = world.x + world.facing * 52; world.flashY = world.y - 34;
  } else if (next === 'parry') {
    world.actionDur = 0.28;
    world.vx *= 0.2;
    world.trails.push({ x: world.x + world.facing * 20, y: world.y - 34, facing: world.facing, kind: 'parry', age: 0, maxAge: 0.24, color: '#fde047', core: '#ffffff' });
  } else if (next === 'skill') {
    world.actionDur = 0.46;
    world.vx = world.facing * 320;
    world.shake = 7;
    world.trails.push({ x: world.x + world.facing * 48, y: world.y - 38, facing: world.facing, kind: 'skill', age: 0, maxAge: 0.42, color: weaponGlow, core: '#ffffff' });
    world.flashLight = 1.8; world.flashColor = weaponGlow; world.flashX = world.x + world.facing * 56; world.flashY = world.y - 38;
    spawnSparks(world, world.x + world.facing * 42, world.y - 34, 24, weaponGlow, 310, -110);
  }
}

function stepShowcaseAI(world: CombatWorld, dt: number, inp: InputFlags): void {
  world.showcaseClock += dt;
  const phase = world.showcaseClock % 7.2;
  // Keep hero fighting near Golem for crisp visual comparison
  const distToGolem = world.golem.x - world.x;
  if (phase < 1.3) {
    // Run toward Golem
    if (distToGolem > 95) inp.right = true;
    else if (distToGolem < 55) inp.left = true;
  } else if (phase < 2.2) {
    // 3-Hit Dead Cells Combo!
    world.facing = distToGolem >= 0 ? 1 : -1;
    if (world.showcaseStep === 0 && phase >= 1.32) { inp.attackPressed = true; world.showcaseStep = 1; }
    if (world.showcaseStep === 1 && phase >= 1.58) { inp.attackPressed = true; world.showcaseStep = 2; }
    if (world.showcaseStep === 2 && phase >= 1.84) { inp.attackPressed = true; world.showcaseStep = 3; }
  } else if (phase < 3.1) {
    // Dodge Roll back!
    if (world.showcaseStep === 3) {
      world.facing = -1;
      inp.rollPressed = true;
      world.showcaseStep = 4;
    }
  } else if (phase < 4.5) {
    // Double Jump arc + airborne strike!
    if (world.showcaseStep === 4) { world.facing = 1; inp.jumpPressed = true; world.showcaseStep = 5; }
    inp.right = world.x < 560;
    if (world.showcaseStep === 5 && phase >= 3.45) { inp.jumpPressed = true; world.showcaseStep = 6; }
  } else if (phase < 5.6) {
    // Weapon Skill Finisher!
    world.facing = distToGolem >= 0 ? 1 : -1;
    if (world.showcaseStep === 6 && world.grounded) { inp.skillPressed = true; world.showcaseStep = 7; }
  } else {
    // Reset cycle cleanly
    if (world.x > 460) inp.left = true;
    else if (world.x < 340) inp.right = true;
    if (phase > 7.0) world.showcaseStep = 0;
  }
}

export function stepCombatWorld(
  world: CombatWorld,
  rawDt: number,
  input: InputFlags,
  weaponGlow: string,
  allowShowcase: boolean,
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
    stepShowcaseAI(world, dt, inp);
  }

  world.comboWindow = Math.max(0, world.comboWindow - dt);
  if (world.comboWindow === 0) world.comboStep = 0;

  const isLocked =
    world.action === 'roll' ||
    world.action === 'attack1' ||
    world.action === 'attack2' ||
    world.action === 'attack3' ||
    world.action === 'parry' ||
    world.action === 'skill';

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

    // Check melee hit against Spirit Stone Golem!
    const isAtk = world.action === 'attack1' || world.action === 'attack2' || world.action === 'attack3' || world.action === 'skill';
    if (isAtk && !world.hitDealtInAction && world.actionTime >= 0.06) {
      const reach = world.action === 'skill' ? 138 : (world.action === 'attack3' ? 112 : 94);
      const dx = (world.golem.x - world.x) * world.facing;
      const dy = Math.abs(world.golem.y - world.y);
      if (dx > -20 && dx < reach && dy < 72) {
        world.hitDealtInAction = true;
        const dmg = world.action === 'skill' ? 248 : (world.action === 'attack3' ? 142 : (world.action === 'attack2' ? 96 : 78));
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

    // Cancel into Dodge Roll or Next Combo Hit (Dead Cells responsiveness!)
    if (inp.rollPressed && world.action !== 'roll') {
      triggerAction(world, 'roll', weaponGlow);
    } else if (inp.attackPressed && world.actionTime > world.actionDur * 0.62 && (world.action === 'attack1' || world.action === 'attack2')) {
      triggerAction(world, world.action === 'attack1' ? 'attack2' : 'attack3', weaponGlow);
    } else if (world.actionTime >= world.actionDur) {
      world.action = world.grounded ? 'idle' : 'fall';
      world.actionTime = 0;
    }
  } else {
    // Free movement (Run, Jump, Double-Jump, Wall-Jump!)
    const move = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (move !== 0) {
      world.facing = move > 0 ? 1 : -1;
      world.vx += (move * 275 - world.vx) * Math.min(1, dt * 18);
    } else {
      world.vx *= Math.pow(0.001, dt * 3);
      if (Math.abs(world.vx) < 4) world.vx = 0;
    }

    if (inp.rollPressed) {
      triggerAction(world, 'roll', weaponGlow);
    } else if (inp.skillPressed) {
      triggerAction(world, 'skill', weaponGlow);
    } else if (inp.parryPressed) {
      triggerAction(world, 'parry', weaponGlow);
    } else if (inp.attackPressed) {
      const nextAtk: ActionState = world.comboStep === 1 ? 'attack2' : (world.comboStep === 2 ? 'attack3' : 'attack1');
      triggerAction(world, nextAtk, weaponGlow);
    } else if (inp.jumpPressed) {
      if (world.onWall !== 0 && !world.grounded) {
        // Wall Jump!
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

  // Gravity & Kinematics
  const grav = world.onWall !== 0 && world.vy > 0 ? 320 : 1280;
  world.vy = Math.min(world.onWall !== 0 && world.vy > 0 ? 110 : 720, world.vy + grav * dt);
  const prevY = world.y;
  world.x += world.vx * dt;
  world.y += world.vy * dt;

  // Arena walls (Wall-Slide edges!)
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

  // Ground & One-Way Platforms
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

  // Update locomotion state
  if (
    world.action !== 'roll' &&
    world.action !== 'attack1' &&
    world.action !== 'attack2' &&
    world.action !== 'attack3' &&
    world.action !== 'parry' &&
    world.action !== 'skill'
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
      // Golem swing lands — check Parry!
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

  // Step particles, trails, floating combat text, ghosts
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
