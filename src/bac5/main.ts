import '../bac5.css';
import { Bac5Action, Bac5Weapon, TIENLO_CHARS } from './characters';
import { Bac5ActorCell } from './engine';
import { ResMode } from './math';

const grid = document.getElementById('grid')!;
let ACT: Bac5Action = 'combo';
let SPD = 1;
let BONES = false;
let FOCUS: 'all' | Bac5Weapon = 'all';
let RES: ResMode = '192';

function applyFocus(mode: 'all' | Bac5Weapon): void {
  FOCUS = mode;
  grid.classList.toggle('single', mode !== 'all');
  cells.forEach((cell) => {
    cell.el.style.display = mode === 'all' || cell.c.id === mode ? '' : 'none';
  });
  document.querySelectorAll<HTMLButtonElement>('#gChar button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.v === mode));
  });
}

function applyRes(mode: ResMode): void {
  RES = mode;
  cells.forEach((cell) => cell.setRes(mode));
  document.querySelectorAll<HTMLButtonElement>('#gRes button').forEach((b) => {
    b.setAttribute('aria-pressed', String(b.dataset.v === mode));
  });
}

const cells = TIENLO_CHARS.map((c) => new Bac5ActorCell(c, grid, RES, () => applyFocus(FOCUS === c.id ? 'all' : c.id)));

function wireGroup(id: string, fn: (v: string) => void): void {
  const btns = [...document.querySelectorAll<HTMLButtonElement>(`#${id} button`)];
  btns.forEach((btn) => {
    btn.addEventListener('click', () => {
      btns.forEach((o) => o.setAttribute('aria-pressed', String(o === btn)));
      fn(btn.dataset.v || '');
    });
  });
}

wireGroup('gAct', (v) => {
  ACT = v as Bac5Action;
  if (ACT === 'combo') cells.forEach((c) => c.resetCombo());
});
wireGroup('gSpd', (v) => {
  SPD = Number(v);
});
wireGroup('gBone', (v) => {
  BONES = v === '1';
});
wireGroup('gChar', (v) => {
  applyFocus((v || 'all') as 'all' | Bac5Weapon);
});
wireGroup('gRes', (v) => {
  applyRes((v || '192') as ResMode);
});

let last = performance.now();
let manualPaused = false;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function frame(now: number): void {
  const rdt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  if (!manualPaused) {
    const dt = rdt * (reduce ? 0.3 : SPD);
    for (const cell of cells) {
      if (cell.el.style.display !== 'none') cell.update(dt, ACT, BONES);
    }
  }
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

(window as unknown as Record<string, unknown>).__bac5 = {
  cells,
  setPaused(v: boolean): void {
    manualPaused = v;
  },
  setAct(a: Bac5Action): void {
    ACT = a;
    document.querySelectorAll<HTMLButtonElement>('#gAct button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.v === a));
    });
    if (a === 'combo') cells.forEach((c) => c.resetCombo());
  },
  setBones(v: boolean): void {
    BONES = v;
    document.querySelectorAll<HTMLButtonElement>('#gBone button').forEach((b) => {
      b.setAttribute('aria-pressed', String((b.dataset.v === '1') === v));
    });
  },
  setFocus(m: 'all' | Bac5Weapon): void {
    applyFocus(m);
  },
  setRes(r: ResMode): void {
    applyRes(r);
  },
  stepFrames(count: number, dt = 1 / 60): void {
    for (let i = 0; i < count; i++) {
      for (const cell of cells) {
        if (cell.el.style.display !== 'none') cell.update(dt, ACT, BONES);
      }
    }
  },
};
