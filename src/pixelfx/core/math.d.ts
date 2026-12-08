export class Rng {
  constructor(seed?: number);
  next(): number;
}
export function clamp(v: number, lo: number, hi: number): number;
