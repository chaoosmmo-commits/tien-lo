import * as THREE from 'three';

/**
 * 2nd-Order Spring-Damper dynamics for buttery secondary motion (hair, sleeves, robe hem, gourd, head follow-through).
 * Produces genuine inertia, slight elastic overshoot, and silky settling when a strike stops!
 */
export class Spring1D {
  val: number;
  vel = 0;

  constructor(initial = 0) {
    this.val = initial;
  }

  step(target: number, dt: number, stiffness = 140, damping = 14): number {
    const clampedDt = Math.min(0.033, Math.max(0.001, dt));
    const acc = (target - this.val) * stiffness - this.vel * damping;
    this.vel += acc * clampedDt;
    this.val += this.vel * clampedDt;
    return this.val;
  }

  reset(v: number): void {
    this.val = v;
    this.vel = 0;
  }
}

/** Smooth Catmull-Rom / Hermite keyframe evaluator for non-robotic martial arts curves! */
export interface Keyframe1D {
  t: number; // 0..1
  v: number;
}

export function evalSpline(keys: Keyframe1D[], t: number): number {
  const ct = Math.max(0, Math.min(1, t));
  if (ct <= keys[0].t) return keys[0].v;
  const last = keys.length - 1;
  if (ct >= keys[last].t) return keys[last].v;

  let i = 0;
  while (i < last - 1 && ct > keys[i + 1].t) i++;
  const k0 = keys[Math.max(0, i - 1)];
  const k1 = keys[i];
  const k2 = keys[i + 1];
  const k3 = keys[Math.min(last, i + 2)];

  const span = Math.max(0.0001, k2.t - k1.t);
  const u = (ct - k1.t) / span;
  const u2 = u * u;
  const u3 = u2 * u;

  // Catmull-Rom smooth tangent interpolation (zero sharp velocity snaps!)
  const m1 = 0.5 * (k2.v - k0.v);
  const m2 = 0.5 * (k3.v - k1.v);
  return (
    (2 * u3 - 3 * u2 + 1) * k1.v +
    (u3 - 2 * u2 + u) * m1 +
    (-2 * u3 + 3 * u2) * k2.v +
    (u3 - u2) * m2
  );
}

/**
 * Dynamic 3D Weapon Smear Ribbon tracing REAL world blade base & tip positions across N history frames!
 * Replaces static torus rings with genuine Dead Cells / Hades curved weapon-trail ribbons.
 */
export class BladeRibbonTrail {
  private readonly maxSegs: number;
  private tips: THREE.Vector3[] = [];
  private bases: THREE.Vector3[] = [];
  private activeCount = 0;
  private innerTmp = new THREE.Vector3();
  private geo: THREE.BufferGeometry;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;

  constructor(maxSegs = 14, color = '#2dd4bf') {
    this.maxSegs = maxSegs;
    for (let i = 0; i < maxSegs; i++) {
      this.tips.push(new THREE.Vector3());
      this.bases.push(new THREE.Vector3());
    }
    this.geo = new THREE.BufferGeometry();
    const pos = new Float32Array(maxSegs * 2 * 3);
    const col = new Float32Array(maxSegs * 2 * 3);
    const idx: number[] = [];
    for (let i = 0; i < maxSegs - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.geo.setIndex(idx);

    this.mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color),
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  reset(): void {
    this.activeCount = 0;
    this.mesh.visible = false;
  }

  push(base: THREE.Vector3, tip: THREE.Vector3, active: boolean, glowHex: string): void {
    this.mat.color.set(glowHex);
    if (!active) {
      this.activeCount = 0;
      this.mesh.visible = false;
      return;
    }

    // Span only the sleek outer 46% of the blade for authentic Hades / Dead Cells crescent arcs!
    this.innerTmp.lerpVectors(base, tip, 0.54);

    // Snap-seed entire ring on start or teleport/pose discontinuity -> ZERO giant spikes to (0,0,0)!
    if (this.activeCount === 0 || tip.distanceTo(this.tips[0]) > 0.72) {
      for (let i = 0; i < this.maxSegs; i++) {
        this.bases[i].copy(this.innerTmp);
        this.tips[i].copy(tip);
      }
      this.activeCount = 1;
      this.mesh.visible = false;
      return;
    }

    for (let i = this.maxSegs - 1; i > 0; i--) {
      this.bases[i].copy(this.bases[i - 1]);
      this.tips[i].copy(this.tips[i - 1]);
    }
    this.bases[0].copy(this.innerTmp);
    this.tips[0].copy(tip);
    this.activeCount = Math.min(this.maxSegs, this.activeCount + 1);
    this.mesh.visible = this.activeCount >= 2;

    const pAttr = this.geo.getAttribute('position') as THREE.BufferAttribute;
    const cAttr = this.geo.getAttribute('color') as THREE.BufferAttribute;
    const denom = Math.max(1, this.activeCount - 1);
    for (let i = 0; i < this.maxSegs; i++) {
      const clampedIdx = Math.min(i, this.activeCount - 1);
      const u = clampedIdx / denom;
      const fade = i < this.activeCount ? Math.pow(1 - u, 1.9) : 0;
      const b = this.bases[clampedIdx];
      const t = this.tips[clampedIdx];
      // Taper tail smoothly toward the outer cutting edge
      const mx = b.x + (t.x - b.x) * (1 - fade * 0.92);
      const my = b.y + (t.y - b.y) * (1 - fade * 0.92);
      const mz = b.z + (t.z - b.z) * (1 - fade * 0.92);
      pAttr.setXYZ(i * 2, t.x, t.y, t.z);
      pAttr.setXYZ(i * 2 + 1, mx, my, mz);
      cAttr.setXYZ(i * 2, fade, fade, fade);
      cAttr.setXYZ(i * 2 + 1, fade * 0.28, fade * 0.28, fade * 0.28);
    }
    pAttr.needsUpdate = true;
    cAttr.needsUpdate = true;
  }
}
