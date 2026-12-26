import { Vec2 } from '../types';

export interface ClosedLoopResult {
  polygon: Vec2[];
  intersection: Vec2;
  cutIndex: number;
  area: number;
  perimeter: number;
  centroid: Vec2;
}

export function dist(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * O(1) 角度差规整至 (-PI, PI]，对 NaN / Infinity 绝对免疫（杜绝 while 死循环卡死标签页）
 */
export function normalizeAngleDiff(target: number, current: number): number {
  if (!Number.isFinite(target) || !Number.isFinite(current)) return 0;
  const d = (target - current) % (Math.PI * 2);
  if (d > Math.PI) return d - Math.PI * 2;
  if (d < -Math.PI) return d + Math.PI * 2;
  return d;
}

/**
 * 精确计算两线段 a1-a2 与 b1-b2 的交点（排除端点共点）
 */
export function segmentsIntersect(
  a1: Vec2,
  a2: Vec2,
  b1: Vec2,
  b2: Vec2
): Vec2 | null {
  const dax = a2.x - a1.x;
  const day = a2.y - a1.y;
  const dbx = b2.x - b1.x;
  const dby = b2.y - b1.y;

  const denom = dax * dby - day * dbx;
  if (Math.abs(denom) < 1e-6) return null;

  const s = ((a1.x - b1.x) * dby - (a1.y - b1.y) * dbx) / denom;
  const t = ((a1.x - b1.x) * day - (a1.y - b1.y) * dax) / denom;

  // 开区间避免相邻共享顶点误判
  if (s > 0.001 && s < 0.999 && t > 0.001 && t < 0.999) {
    return {
      x: a1.x + t * dax,
      y: a1.y + t * day,
    };
  }
  return null;
}

/**
 * 修复后的标准参数法求交点
 */
export function segmentIntersectionExact(
  p1: Vec2,
  p2: Vec2,
  p3: Vec2,
  p4: Vec2
): Vec2 | null {
  const rX = p2.x - p1.x;
  const rY = p2.y - p1.y;
  const sX = p4.x - p3.x;
  const sY = p4.y - p3.y;
  const rxs = rX * sY - rY * sX;
  if (Math.abs(rxs) < 1e-6) return null;

  const qpX = p3.x - p1.x;
  const qpY = p3.y - p1.y;
  const t = (qpX * sY - qpY * sX) / rxs;
  const u = (qpX * rY - qpY * rX) / rxs;

  if (t >= 0.001 && t <= 0.999 && u >= 0.001 && u <= 0.999) {
    return { x: p1.x + t * rX, y: p1.y + t * rY };
  }
  return null;
}

export function computePolygonMetrics(poly: Vec2[]): {
  area: number;
  perimeter: number;
  centroid: Vec2;
} {
  let signedArea = 0;
  let perimeter = 0;
  let cx = 0;
  let cy = 0;
  const n = poly.length;
  if (n < 3) return { area: 0, perimeter: 0, centroid: poly[0] ?? { x: 640, y: 360 } };

  for (let i = 0; i < n; i++) {
    const cur = poly[i];
    const nxt = poly[(i + 1) % n];
    const cross = cur.x * nxt.y - nxt.x * cur.y;
    signedArea += cross;
    cx += (cur.x + nxt.x) * cross;
    cy += (cur.y + nxt.y) * cross;
    perimeter += dist(cur, nxt);
  }
  const area = Math.abs(signedArea) * 0.5;
  if (!Number.isFinite(signedArea) || Math.abs(signedArea) < 1e-3) {
    const avgX = poly.reduce((s, p) => s + p.x, 0) / n;
    const avgY = poly.reduce((s, p) => s + p.y, 0) / n;
    return {
      area: Number.isFinite(area) ? area : 0,
      perimeter: Number.isFinite(perimeter) ? perimeter : 0,
      centroid: {
        x: Number.isFinite(avgX) ? avgX : 640,
        y: Number.isFinite(avgY) ? avgY : 360,
      },
    };
  }
  const cX = cx / (3 * signedArea);
  const cY = cy / (3 * signedArea);
  return {
    area,
    perimeter,
    centroid: {
      x: Number.isFinite(cX) ? cX : 640,
      y: Number.isFinite(cY) ? cY : 360,
    },
  };
}

/**
 * 检测贪吃蛇红毛线轨迹的最新头部线段是否咬中历史轨迹（或触发水晶镜磁吸封口）
 */
export function detectSelfLoop(
  trail: Vec2[],
  minPerimeter = 135,
  magnetSnapRadius = 0
): ClosedLoopResult | null {
  const n = trail.length;
  if (n < 8) return null;

  const headPrev = trail[n - 2];
  const headCurr = trail[n - 1];

  // 从老到新扫描，优先闭合外层最大环
  for (let i = 0; i <= n - 7; i++) {
    const hit = segmentIntersectionExact(trail[i], trail[i + 1], headPrev, headCurr);
    if (hit) {
      const poly: Vec2[] = [hit, ...trail.slice(i + 1, n - 1), hit];
      const metrics = computePolygonMetrics(poly);
      if (metrics.perimeter >= minPerimeter && metrics.area >= 750) {
        return {
          polygon: poly,
          intersection: hit,
          cutIndex: i,
          ...metrics,
        };
      }
    }
  }

  // [4] 占星水晶镜在身时的柔和磁吸封口（靠近早段线尾自动吸附成环）
  if (magnetSnapRadius > 0 && n >= 14) {
    for (let i = 0; i <= Math.min(8, n - 12); i++) {
      if (dist(headCurr, trail[i]) <= magnetSnapRadius) {
        const poly: Vec2[] = [trail[i], ...trail.slice(i + 1, n)];
        const metrics = computePolygonMetrics(poly);
        if (metrics.perimeter >= minPerimeter * 1.15 && metrics.area >= 1200) {
          return {
            polygon: poly,
            intersection: trail[i],
            cutIndex: i,
            ...metrics,
          };
        }
      }
    }
  }

  return null;
}

/**
 * 织环【织步滑闪】闭环判定（Spec 007）：
 * 判定从当前出线口 start 滑步至终点 end 的线段是否与既有红毛线相交，
 * 或终点 end 落入早段红毛线 snapRadius 吸附半径内，形成有效闭合多边形。
 */
export function detectSlideLoopClosure(
  trail: Vec2[],
  start: Vec2,
  end: Vec2,
  minPerimeter = 115,
  snapRadius = 42
): ClosedLoopResult | null {
  const n = trail.length;
  if (n < 6) return null;

  const appendStart = dist(trail[n - 1], start) > 2;

  // 1. 优先扫描滑步线段 start -> end 与历史轨迹旧段的精确交点（从老到新，优先围出最大有效环）
  for (let i = 0; i <= n - 6; i++) {
    const hit = segmentIntersectionExact(trail[i], trail[i + 1], start, end);
    if (!hit) continue;
    const poly: Vec2[] = [hit, ...trail.slice(i + 1)];
    if (appendStart) poly.push(start);
    poly.push(hit);
    const metrics = computePolygonMetrics(poly);
    if (metrics.perimeter >= minPerimeter && metrics.area >= 720) {
      return {
        polygon: poly,
        intersection: hit,
        cutIndex: i,
        ...metrics,
      };
    }
  }

  // 2. 若未交叉，检测终点 end 是否吸附到早段红毛线（留出至少 7 段避免原地自吸）
  if (snapRadius > 0 && n >= 9) {
    for (let i = 0; i <= n - 8; i++) {
      if (dist(end, trail[i]) <= snapRadius) {
        const poly: Vec2[] = [trail[i], ...trail.slice(i + 1)];
        if (appendStart) poly.push(start);
        poly.push(end, trail[i]);
        const metrics = computePolygonMetrics(poly);
        if (metrics.perimeter >= minPerimeter && metrics.area >= 850) {
          return {
            polygon: poly,
            intersection: trail[i],
            cutIndex: i,
            ...metrics,
          };
        }
      }
    }
  }

  return null;
}

/**
 * 奇偶射线法：判定点是否在闭合红毛线环内
 */
export function pointInPolygon(pt: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * 点到线段最短距离（用于杂兵擦线火星 & 剪刀冰蟹剪断红线检测）
 */
export function distToSegment(p: Vec2, v: Vec2, w: Vec2): number {
  const l2 = (w.x - v.x) ** 2 + (w.y - v.y) ** 2;
  if (l2 < 1e-6) return dist(p, v);
  let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (v.x + t * (w.x - v.x)), p.y - (v.y + t * (w.y - v.y)));
}

/**
 * 终局第3阶段：生成横跨 1280×720 全屏的巨型像素爱心 <3 闭合多边形
 */
export function generateHeartPolygon(cx: number, cy: number, scale = 19): Vec2[] {
  const pts: Vec2[] = [];
  const steps = 72;
  for (let i = 0; i < steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t)
    );
    pts.push({ x: cx + x * scale, y: cy + y * scale });
  }
  return pts;
}
