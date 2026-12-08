export interface BeanFxHit {
  frame: number;
  t?: number;
  freeze?: number;
  shake?: number;
  shake_time?: number;
  push?: number;
  react?: string;
  dir?: number;
  flash?: number;
  sound?: string;
  at?: number;
}

export interface BeanFxMeta {
  name: string;
  fps: number;
  loop: boolean;
  end?: string;
  frames: number;
  rows?: number;
  directions?: number;
  frameSize: [number, number];
  pivot: [number, number];
  light_gain?: number;
  states?: Record<string, [number, number]>;
  act?: {
    windup?: number;
    hits?: BeanFxHit[];
  };
}

export interface BeanFxFrame {
  x: number;
  y: number;
  w: number;
  h: number;
  page: number;
  ms?: number;
}

export interface BeanFxAsset {
  meta: BeanFxMeta;
  tags: Record<string, [number, number]>;
  frames: BeanFxFrame[];
  images: {
    color?: HTMLImageElement[];
    light?: HTMLImageElement[];
    sheet?: HTMLImageElement[];
  };
}

export interface BeanFxOptions {
  x?: number;
  y?: number;
  flip?: boolean;
  scale?: number;
  fps?: number;
  state?: string;
  loop?: boolean;
  end?: 'loop' | 'hold' | 'remove';
  lightGain?: number;
  speed?: number;
  onHit?: (hit: BeanFxHit, fx: BeanFxInstance) => void;
  onEnd?: (fx: BeanFxInstance) => void;
}

export interface BeanFxInstance {
  x: number;
  y: number;
  flip: boolean;
  scale: number;
  lightGain: number;
  speed: number;
  t: number;
  frame: number;
  done: boolean;
  frozen: number;
  shake: [number, number];
  flash: number;
  update(dt: number): BeanFxInstance;
  draw(ctx: CanvasRenderingContext2D): void;
}

export function loadFx(url: string, opts?: { light?: boolean }): Promise<BeanFxAsset>;
export function createFx(asset: BeanFxAsset, opts?: BeanFxOptions): BeanFxInstance;
