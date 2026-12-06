/**
 * WebGL2 / WebGL1 Level-2 HD-2D GLSL Shader Post-Processor for Thượng Cổ Long Đài!
 * Combines:
 *  1. Razor-crisp Nearest-Neighbor 480×270 Pixel Art sampling
 *  2. GPU Dynamic Point Lighting + Screen-Space Pixel Normal Rim-Light (up to 8 live lights!)
 *  3. Real Mirror Water Reflection with Expanding Sinusoidal Water Ripples (up to 6 live ripples!)
 *  4. Dual-Scale Selective HDR Bloom on glowing eyes, sword-qi, dragons & beams
 *  5. Katana ZERO / Sekiro 3-Frame High-Contrast B&W Impact Freeze Flash on Perfect Parries!
 */

export interface DynamicLight2D {
  /** Pixel X in 0..480 */
  x: number;
  /** Pixel Y in 0..180 (upper world) */
  y: number;
  /** Radius in pixels */
  radius: number;
  /** RGB 0..1 */
  r: number;
  g: number;
  b: number;
  intensity: number;
}

export interface WaterRipple2D {
  /** Pixel X in 0..480 */
  x: number;
  /** Age in seconds (0..1.6) */
  age: number;
  /** Strength 0..1 */
  strength: number;
}

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `
precision highp float;

uniform sampler2D uUpperTex;
uniform vec2 uUpperSize;    // (480.0, 180.0)
uniform float uHorizonFrac; // 180.0 / 270.0 = 0.6667
uniform float uTime;
uniform float uMirrorOn;
uniform float uBloomOn;
uniform float uShaderL2On;
uniform float uImpactFlash; // 0..1 Katana ZERO B&W impact flash
uniform float uHitFlash;    // 0..1 white hit flash

uniform int uLightCount;
uniform vec4 uLightPosRad[8]; // (x, y, radius, intensity) in upper pixel coords
uniform vec3 uLightCol[8];

uniform int uRippleCount;
uniform vec3 uRipples[6];     // (x, age, strength)

varying vec2 vUv;

vec4 sampleUpper(vec2 uv) {
  vec2 clamped = clamp(uv, vec2(0.001), vec2(0.999));
  vec2 px = (floor(clamped * uUpperSize) + 0.5) / uUpperSize;
  return texture2D(uUpperTex, px);
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

// Computes GPU Level-2 Dynamic Rim & Pool Lighting over a pixel coordinate in upper world!
vec3 applyLevel2Lighting(vec3 baseCol, vec2 upperUv, vec2 pxPos) {
  if (uShaderL2On < 0.5) return baseCol;

  vec2 texel = 1.0 / uUpperSize;
  float lL = luma(sampleUpper(upperUv - vec2(texel.x, 0.0)).rgb);
  float lR = luma(sampleUpper(upperUv + vec2(texel.x, 0.0)).rgb);
  float lU = luma(sampleUpper(upperUv - vec2(0.0, texel.y)).rgb);
  float lD = luma(sampleUpper(upperUv + vec2(0.0, texel.y)).rgb);

  // Estimate crisp pixel bevel normal + foreground silhouette weight
  vec3 norm = normalize(vec3((lL - lR) * 2.6, (lU - lD) * 2.6, 0.55));
  float fgMask = smoothstep(0.04, 0.18, luma(baseCol));

  vec3 litAdd = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    if (i >= uLightCount) break;
    vec4 pr = uLightPosRad[i];
    vec3 lcol = uLightCol[i];
    vec2 toL = pr.xy - pxPos;
    float dist = length(toL);
    float atten = clamp(1.0 - dist / max(pr.z, 1.0), 0.0, 1.0);
    atten = atten * atten;
    vec3 lDir = normalize(vec3(toL, 38.0));
    float ndl = max(0.0, dot(norm, lDir));
    float rim = pow(clamp(1.0 - abs(norm.z), 0.0, 1.0), 1.4) * ndl;
    // Soft atmospheric pool + crisp directional rim bounce on characters/dragons!
    litAdd += lcol * atten * pr.w * (0.14 + fgMask * (0.48 * ndl + 0.65 * rim));
  }
  return baseCol + litAdd * (0.35 + baseCol * 0.95);
}

// Selective Dual-Ring GPU HDR Bloom around emissive pixels!
vec3 sampleBloom(vec2 upperUv) {
  if (uBloomOn < 0.5) return vec3(0.0);
  vec2 texel = 1.0 / uUpperSize;
  vec3 acc = vec3(0.0);
  float r1 = 2.6;
  float r2 = 6.5;

  for (int k = 0; k < 8; k++) {
    float a = float(k) * 0.785398;
    vec2 dir = vec2(cos(a), sin(a));
    vec3 c1 = texture2D(uUpperTex, clamp(upperUv + dir * texel * r1, 0.002, 0.998)).rgb;
    vec3 c2 = texture2D(uUpperTex, clamp(upperUv + dir * texel * r2, 0.002, 0.998)).rgb;
    float w1 = smoothstep(0.58, 0.98, luma(c1));
    float w2 = smoothstep(0.62, 0.98, luma(c2));
    acc += c1 * w1 * 0.065 + c2 * w2 * 0.048;
  }
  return acc;
}

void main() {
  // Convert WebGL bottom-left UV to top-left screen coordinates!
  float sy = 1.0 - vUv.y;
  float sx = vUv.x;

  vec3 col;

  if (sy < uHorizonFrac) {
    // === UPPER PIXEL WORLD (0..180) ===
    vec2 upperUv = vec2(sx, sy / uHorizonFrac);
    vec2 pxPos = upperUv * uUpperSize;
    vec3 baseCol = sampleUpper(upperUv).rgb;
    col = applyLevel2Lighting(baseCol, upperUv, pxPos);
    col += sampleBloom(upperUv) * 0.85;
  } else {
    // === REAL MIRROR WATER FLOOR (180..270) WITH EXPANDING RIPPLES ===
    float waterFrac = (sy - uHorizonFrac) / (1.0 - uHorizonFrac); // 0 at waterline -> 1 at bottom
    float pxX = sx * uUpperSize.x;

    // Abyssal mirror base gradient
    vec3 floorBase = mix(vec3(0.047, 0.106, 0.212), vec3(0.012, 0.024, 0.055), pow(waterFrac, 0.82));
    col = floorBase;

    if (uMirrorOn > 0.5) {
      // Base gentle horizontal pixel wave + expanding circular water ripples!
      float dispX = sin(waterFrac * 42.0 - uTime * 4.6) * (0.0014 + waterFrac * 0.0032);
      float dispY = 0.0;
      float rippleRingHighlight = 0.0;

      if (uShaderL2On > 0.5) {
        for (int i = 0; i < 6; i++) {
          if (i >= uRippleCount) break;
          vec3 rp = uRipples[i];
          float rad = 6.0 + rp.y * 92.0;
          // Elliptical perspective distance on water plane
          float dx = pxX - rp.x;
          float dy = (waterFrac * 90.0) * 3.1;
          float d = length(vec2(dx, dy));
          float band = exp(-pow((d - rad) / 7.5, 2.0));
          float fade = max(0.0, 1.0 - rp.y / 1.45) * rp.z;
          float wave = sin((d - rad) * 0.65) * band * fade;
          dispX += wave * 0.010;
          dispY += wave * 0.014;
          rippleRingHighlight += max(0.0, wave) * 0.55;
        }
      }

      // Reflected upper world UV (flipped vertically across horizon!)
      float reflY = 1.0 - clamp(waterFrac * 0.50 + dispY, 0.0, 0.99);
      vec2 reflUv = vec2(clamp(sx + dispX, 0.002, 0.998), reflY);
      vec2 reflPx = reflUv * uUpperSize;

      vec3 reflCol = sampleUpper(reflUv).rgb;
      reflCol = applyLevel2Lighting(reflCol, reflUv, reflPx);
      reflCol += sampleBloom(reflUv) * 0.65;

      float reflAlpha = 0.78 * pow(1.0 - waterFrac, 0.78);
      col = mix(floorBase, reflCol, reflAlpha);

      // Subtle glowing perspective grid & luminous ripple crest rings on mirror water
      float gridX = step(0.985, fract((pxX + 24.0) / 64.0));
      float gridY = step(0.975, fract(waterFrac * 3.0));
      col += vec3(0.42, 0.80, 0.98) * (gridX * 0.08 + gridY * 0.05) * (1.0 - waterFrac * 0.7);
      col += vec3(0.55, 0.92, 1.0) * rippleRingHighlight * (1.0 - waterFrac * 0.4);

      // Light pool reflection shimmer directly below active lights!
      if (uShaderL2On > 0.5) {
        for (int i = 0; i < 8; i++) {
          if (i >= uLightCount) break;
          vec4 pr = uLightPosRad[i];
          float dx = abs(pxX - pr.x) / max(pr.z * 0.75, 1.0);
          float streak = exp(-dx * dx * 2.2) * (1.0 - waterFrac * 0.75) * pr.w * 0.24;
          col += uLightCol[i] * streak;
        }
      }

      // Cool abyssal depth glaze
      col = mix(col, vec3(0.014, 0.028, 0.065), smoothstep(0.45, 1.0, waterFrac) * 0.72);
    }
  }

  // Razor-crisp Luminous Ice-Cyan Horizon Waterline!
  float distHoriz = abs(sy - uHorizonFrac) * 270.0;
  if (distHoriz < 1.35) {
    col = mix(col, vec3(0.88, 0.96, 1.0), smoothstep(1.35, 0.25, distHoriz));
  } else if (distHoriz < 3.2) {
    col += vec3(0.22, 0.74, 0.97) * (1.0 - distHoriz / 3.2) * 0.42;
  }

  // Standard Hit Flash
  col = mix(col, vec3(1.0), clamp(uHitFlash * 0.55, 0.0, 0.65));

  // === KATANA ZERO / SEKIRO 3-FRAME HIGH-CONTRAST B&W IMPACT FREEZE ON PERFECT PARRY! ===
  if (uImpactFlash > 0.02) {
    float g = luma(col);
    float bw = step(0.22, g);
    vec3 stark = mix(vec3(0.03, 0.04, 0.08), vec3(0.92, 0.99, 1.0), bw);
    col = mix(col, stark, clamp(uImpactFlash, 0.0, 1.0));
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

export class LongDaiWebGLPost {
  readonly gl: WebGLRenderingContext | null;
  private program: WebGLProgram | null = null;
  private tex: WebGLTexture | null = null;

  private uUpperTex: WebGLUniformLocation | null = null;
  private uUpperSize: WebGLUniformLocation | null = null;
  private uHorizonFrac: WebGLUniformLocation | null = null;
  private uTime: WebGLUniformLocation | null = null;
  private uMirrorOn: WebGLUniformLocation | null = null;
  private uBloomOn: WebGLUniformLocation | null = null;
  private uShaderL2On: WebGLUniformLocation | null = null;
  private uImpactFlash: WebGLUniformLocation | null = null;
  private uHitFlash: WebGLUniformLocation | null = null;
  private uLightCount: WebGLUniformLocation | null = null;
  private uLightPosRad: WebGLUniformLocation | null = null;
  private uLightCol: WebGLUniformLocation | null = null;
  private uRippleCount: WebGLUniformLocation | null = null;
  private uRipples: WebGLUniformLocation | null = null;

  private lightPosBuf = new Float32Array(8 * 4);
  private lightColBuf = new Float32Array(8 * 3);
  private rippleBuf = new Float32Array(6 * 3);

  constructor(canvas: HTMLCanvasElement) {
    const gl =
      (canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true }) as WebGLRenderingContext | null) ||
      (canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true }) as WebGLRenderingContext | null);
    this.gl = gl;
    if (!gl) return;

    const compile = (type: number, src: string): WebGLShader | null => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.error('LongDaiWebGLPost shader compile error:', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.error('LongDaiWebGLPost link error:', gl.getProgramInfoLog(prog));
      return;
    }
    this.program = prog;
    gl.useProgram(prog);

    // Fullscreen quad
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    // Upper 480x180 pixel texture (NEAREST!)
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.tex = tex;

    this.uUpperTex = gl.getUniformLocation(prog, 'uUpperTex');
    this.uUpperSize = gl.getUniformLocation(prog, 'uUpperSize');
    this.uHorizonFrac = gl.getUniformLocation(prog, 'uHorizonFrac');
    this.uTime = gl.getUniformLocation(prog, 'uTime');
    this.uMirrorOn = gl.getUniformLocation(prog, 'uMirrorOn');
    this.uBloomOn = gl.getUniformLocation(prog, 'uBloomOn');
    this.uShaderL2On = gl.getUniformLocation(prog, 'uShaderL2On');
    this.uImpactFlash = gl.getUniformLocation(prog, 'uImpactFlash');
    this.uHitFlash = gl.getUniformLocation(prog, 'uHitFlash');
    this.uLightCount = gl.getUniformLocation(prog, 'uLightCount');
    this.uLightPosRad = gl.getUniformLocation(prog, 'uLightPosRad');
    this.uLightCol = gl.getUniformLocation(prog, 'uLightCol');
    this.uRippleCount = gl.getUniformLocation(prog, 'uRippleCount');
    this.uRipples = gl.getUniformLocation(prog, 'uRipples');
  }

  get available(): boolean {
    return Boolean(this.gl && this.program && this.tex);
  }

  render(
    upperCanvas: HTMLCanvasElement,
    horizonFrac: number,
    time: number,
    showMirror: boolean,
    showBloom: boolean,
    shaderL2On: boolean,
    impactFlash: number,
    hitFlash: number,
    lights: DynamicLight2D[],
    ripples: WaterRipple2D[],
  ): void {
    const gl = this.gl;
    if (!gl || !this.program || !this.tex) return;

    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.useProgram(this.program);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, upperCanvas);

    gl.uniform1i(this.uUpperTex, 0);
    gl.uniform2f(this.uUpperSize, upperCanvas.width, upperCanvas.height);
    gl.uniform1f(this.uHorizonFrac, horizonFrac);
    gl.uniform1f(this.uTime, time);
    gl.uniform1f(this.uMirrorOn, showMirror ? 1 : 0);
    gl.uniform1f(this.uBloomOn, showBloom ? 1 : 0);
    gl.uniform1f(this.uShaderL2On, shaderL2On ? 1 : 0);
    gl.uniform1f(this.uImpactFlash, impactFlash);
    gl.uniform1f(this.uHitFlash, hitFlash);

    const lc = Math.min(8, lights.length);
    for (let i = 0; i < lc; i++) {
      const l = lights[i];
      this.lightPosBuf[i * 4 + 0] = l.x;
      this.lightPosBuf[i * 4 + 1] = l.y;
      this.lightPosBuf[i * 4 + 2] = l.radius;
      this.lightPosBuf[i * 4 + 3] = l.intensity;
      this.lightColBuf[i * 3 + 0] = l.r;
      this.lightColBuf[i * 3 + 1] = l.g;
      this.lightColBuf[i * 3 + 2] = l.b;
    }
    gl.uniform1i(this.uLightCount, lc);
    gl.uniform4fv(this.uLightPosRad, this.lightPosBuf);
    gl.uniform3fv(this.uLightCol, this.lightColBuf);

    const rc = Math.min(6, ripples.length);
    for (let i = 0; i < rc; i++) {
      const rp = ripples[i];
      this.rippleBuf[i * 3 + 0] = rp.x;
      this.rippleBuf[i * 3 + 1] = rp.age;
      this.rippleBuf[i * 3 + 2] = rp.strength;
    }
    gl.uniform1i(this.uRippleCount, rc);
    gl.uniform3fv(this.uRipples, this.rippleBuf);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
}
