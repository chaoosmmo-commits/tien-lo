/**
 * True 2D Spine-Pro / Live2D Triangulated Textured Mesh Skinning Engine!
 * Deforms ANY illustrated PNG smoothly along a grid of triangles using exact 2D affine transforms,
 * with subtle 0.7px seam-overlap expansion so adjacent triangles fuse with ZERO hairline cracks!
 */

export interface Vec2 {
  x: number;
  y: number;
}

/**
 * Draws one affine-mapped textured triangle from (u0,v0)-(u1,v1)-(u2,v2) in image pixels
 * onto screen triangle (x0,y0)-(x1,y1)-(x2,y2).
 */
function drawTexturedTriangle(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | HTMLCanvasElement,
  x0: number, y0: number, x1: number, y1: number, x2: number, y2: number,
  u0: number, v0: number, u1: number, v1: number, u2: number, v2: number,
): void {
  const denom = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1);
  if (Math.abs(denom) < 1e-4) return;

  // Expand clip triangle slightly outward from centroid (0.7px) to eliminate anti-alias seam cracks!
  const cx = (x0 + x1 + x2) / 3;
  const cy = (y0 + y1 + y2) / 3;
  const expand = (x: number, y: number): [number, number] => {
    const dx = x - cx;
    const dy = y - cy;
    const len = Math.hypot(dx, dy) || 1;
    return [x + (dx / len) * 0.72, y + (dy / len) * 0.72];
  };
  const [ex0, ey0] = expand(x0, y0);
  const [ex1, ey1] = expand(x1, y1);
  const [ex2, ey2] = expand(x2, y2);

  const a = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / denom;
  const b = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / denom;
  const c = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / denom;
  const d = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / denom;
  const e = (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / denom;
  const f = (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / denom;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ex0, ey0);
  ctx.lineTo(ex1, ey1);
  ctx.lineTo(ex2, ey2);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

/**
 * Renders a subdivided (cols x rows) deforming 2D Spine Mesh!
 * - `evalPos(u, v)` maps normalized UV (u in 0..1, v in 0..1) -> deformed canvas coordinates!
 * - Optionally draws glowing cyan triangulated wireframe mesh overlay (`showMeshWire`) to prove true Spine mesh skinning!
 */
export function drawDeformedMesh2D(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cols: number,
  rows: number,
  evalPos: (u: number, v: number) => Vec2,
  showMeshWire = false,
): void {
  if (!img.complete || img.naturalWidth === 0) return;
  const iw = img.naturalWidth;
  const ih = img.naturalHeight;

  const verts: Vec2[][] = [];
  for (let r = 0; r <= rows; r++) {
    const v = r / rows;
    const rowPts: Vec2[] = [];
    for (let c = 0; c <= cols; c++) {
      rowPts.push(evalPos(c / cols, v));
    }
    verts.push(rowPts);
  }

  for (let r = 0; r < rows; r++) {
    const v0 = (r / rows) * ih;
    const v1 = ((r + 1) / rows) * ih;
    for (let c = 0; c < cols; c++) {
      const u0 = (c / cols) * iw;
      const u1 = ((c + 1) / cols) * iw;
      const p00 = verts[r][c];
      const p10 = verts[r][c + 1];
      const p01 = verts[r + 1][c];
      const p11 = verts[r + 1][c + 1];

      drawTexturedTriangle(ctx, img, p00.x, p00.y, p10.x, p10.y, p11.x, p11.y, u0, v0, u1, v0, u1, v1);
      drawTexturedTriangle(ctx, img, p00.x, p00.y, p11.x, p11.y, p01.x, p01.y, u0, v0, u1, v1, u0, v1);
    }
  }

  if (showMeshWire) {
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.58)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p00 = verts[r][c];
        const p10 = verts[r][c + 1];
        const p01 = verts[r + 1][c];
        const p11 = verts[r + 1][c + 1];
        ctx.moveTo(p00.x, p00.y); ctx.lineTo(p10.x, p10.y); ctx.lineTo(p11.x, p11.y); ctx.lineTo(p00.x, p00.y);
        ctx.moveTo(p00.x, p00.y); ctx.lineTo(p01.x, p01.y); ctx.lineTo(p11.x, p11.y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
}

/** Exact Analytic 2-Bone Inverse Kinematics Solver for 2D Spine Arms & Legs! */
export function solveIK2D(
  root: Vec2,
  target: Vec2,
  len1: number,
  len2: number,
  bendSign: 1 | -1,
): { mid: Vec2; end: Vec2; ang1: number; ang2: number } {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const rawDist = Math.hypot(dx, dy);
  const maxD = len1 + len2 - 0.5;
  const minD = Math.abs(len1 - len2) + 0.5;
  const d = Math.max(minD, Math.min(maxD, rawDist));

  const baseAng = Math.atan2(dy, dx);
  const cosA = Math.max(-1, Math.min(1, (len1 * len1 + d * d - len2 * len2) / (2 * len1 * d)));
  const ang1 = baseAng + bendSign * Math.acos(cosA);
  const mid = { x: root.x + Math.cos(ang1) * len1, y: root.y + Math.sin(ang1) * len1 };
  const ang2 = Math.atan2(target.y - mid.y, target.x - mid.x);
  const end = { x: mid.x + Math.cos(ang2) * len2, y: mid.y + Math.sin(ang2) * len2 };
  return { mid, end, ang1, ang2 };
}

/** Draws a sprite anchored at normalized (ax, ay) rotated around anchor! */
export function drawAnchoredSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  ax: number,
  ay: number,
  rot: number,
  flipX = false,
  alpha = 1,
): void {
  if (!img.complete || img.naturalWidth === 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(img, -w * ax, -h * ay, w, h);
  ctx.restore();
}
