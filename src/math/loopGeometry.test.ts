import { describe, expect, it } from 'vitest';
import {
  computePolygonMetrics,
  detectSelfLoop,
  generateHeartPolygon,
  pointInPolygon,
} from './loopGeometry';

describe('Red-Scarf Snake-Loop Geometry Engine', () => {
  it('detects self-intersecting square loop and traps interior monsters', () => {
    // 构造一条绕出 200x200 正方形并咬回早段轨迹的红毛线折线
    const trail = [
      { x: 100, y: 200 },
      { x: 150, y: 200 },
      { x: 200, y: 200 },
      { x: 300, y: 200 },
      { x: 300, y: 300 },
      { x: 300, y: 400 },
      { x: 160, y: 400 },
      { x: 160, y: 300 },
      { x: 160, y: 170 }, // 向上穿过 y=200 的早段水平红线！
    ];

    const closed = detectSelfLoop(trail, 120, 0);
    expect(closed).not.toBeNull();
    expect(closed!.area).toBeGreaterThan(20000);
    expect(pointInPolygon({ x: 230, y: 300 }, closed!.polygon)).toBe(true);
    expect(pointInPolygon({ x: 50, y: 50 }, closed!.polygon)).toBe(false);
  });

  it('ignores tiny jitter micro-loops below perimeter threshold', () => {
    const jitter = [
      { x: 0, y: 5 },
      { x: 5, y: 5 },
      { x: 10, y: 5 },
      { x: 12, y: 5 },
      { x: 12, y: 8 },
      { x: 8, y: 8 },
      { x: 8, y: 2 },
    ];
    expect(detectSelfLoop(jitter, 120, 0)).toBeNull();
  });

  it('generates screen-spanning <3 heart polygon centered on Her', () => {
    const heart = generateHeartPolygon(640, 355, 19);
    const metrics = computePolygonMetrics(heart);
    expect(heart.length).toBe(72);
    expect(metrics.area).toBeGreaterThan(150000);
    expect(pointInPolygon({ x: 640, y: 355 }, heart)).toBe(true);
  });
});
