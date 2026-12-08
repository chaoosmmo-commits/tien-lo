import type { PixelFxFrame, PixelFxInstance, PixelFxModule } from '../types';

export function createFrame(w: number, h: number, ox?: number, oy?: number): PixelFxFrame;
export function clearFrame(frame: PixelFxFrame): PixelFxFrame;
export function createFx(mod: PixelFxModule, opts?: Record<string, unknown>): PixelFxInstance;
export function composite(
  frame: PixelFxFrame,
  out: Uint8ClampedArray,
  bg?: number | Uint32Array | null,
  lightK?: number
): Uint8ClampedArray;
export function compositeSplit(
  frame: PixelFxFrame,
  colorOut: Uint8ClampedArray,
  lightOut: Uint8ClampedArray,
  lightK?: number
): boolean;
