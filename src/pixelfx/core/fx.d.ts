export interface PixelFrame {
  w: number;
  h: number;
  ox: number;
  oy: number;
  color: Uint32Array;
  light: Uint32Array;
}
export function createFrame(w: number, h: number, ox?: number, oy?: number): PixelFrame;
export function clearFrame(f: PixelFrame): void;
export function painterFor(f: PixelFrame): any;
export function composite(f: PixelFrame, out: Uint8ClampedArray, bg?: Uint32Array | null, lightK?: number): void;
