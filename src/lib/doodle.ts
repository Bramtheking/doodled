import type { Stroke } from '../types';

export const LOGICAL_SIZE = 320;
export const MAX_DOODLE_BYTES = 15360; // 15 KB

/**
 * Deterministic PRNG (Mulberry32) so spray strokes always render identically.
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Simplify a flat [x0, y0, x1, y1, ...] array by removing points closer than minDist.
 */
export function simplifyPoints(points: number[], minDist = 2): number[] {
  if (points.length <= 4) return points;
  const out: number[] = [points[0], points[1]];
  let lastX = points[0];
  let lastY = points[1];
  const minDistSq = minDist * minDist;

  for (let i = 2; i < points.length; i += 2) {
    const x = points[i];
    const y = points[i + 1];
    const dx = x - lastX;
    const dy = y - lastY;
    if (dx * dx + dy * dy >= minDistSq || i === points.length - 2) {
      out.push(Math.round(x), Math.round(y));
      lastX = x;
      lastY = y;
    }
  }
  return out;
}

export function getJsonByteSize(str: string): number {
  return new TextEncoder().encode(str).length;
}

export function serializeStrokes(strokes: Stroke[]): { json: string; bytes: number; withinLimit: boolean } {
  const simplified = strokes.map((s) => ({
    ...s,
    p: simplifyPoints(s.p, 2),
  }));
  const json = JSON.stringify(simplified);
  const bytes = getJsonByteSize(json);
  return {
    json,
    bytes,
    withinLimit: bytes <= MAX_DOODLE_BYTES,
  };
}

export function parseStrokes(json: string): Stroke[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function renderStrokesToCanvas(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  width: number,
  height: number
): void {
  const scaleX = width / LOGICAL_SIZE;
  const scaleY = height / LOGICAL_SIZE;

  ctx.clearRect(0, 0, width, height);

  for (const stroke of strokes) {
    const pts = stroke.p;
    if (!pts || pts.length < 2) continue;

    ctx.fillStyle = stroke.c;
    ctx.strokeStyle = stroke.c;

    if (stroke.b === 'marker') {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(1, stroke.s * scaleX);
      ctx.beginPath();
      ctx.moveTo(pts[0] * scaleX, pts[1] * scaleY);
      if (pts.length === 2) {
        ctx.lineTo(pts[0] * scaleX + 0.1, pts[1] * scaleY + 0.1);
      } else {
        for (let i = 2; i < pts.length; i += 2) {
          ctx.lineTo(pts[i] * scaleX, pts[i + 1] * scaleY);
        }
      }
      ctx.stroke();
    } else if (stroke.b === 'spray') {
      const rand = mulberry32(stroke.seed || 1);
      const radius = Math.max(4, stroke.s * 1.8) * scaleX;
      const density = Math.min(28, Math.max(10, Math.round(stroke.s * 1.4)));
      const dotSize = Math.max(1, 1.3 * scaleX);

      for (let i = 0; i < pts.length; i += 2) {
        const cx = pts[i] * scaleX;
        const cy = pts[i + 1] * scaleY;
        for (let d = 0; d < density; d++) {
          const angle = rand() * Math.PI * 2;
          const r = Math.sqrt(rand()) * radius;
          const dx = cx + Math.cos(angle) * r;
          const dy = cy + Math.sin(angle) * r;
          ctx.fillRect(dx, dy, dotSize, dotSize);
        }
      }
    }
  }
}
