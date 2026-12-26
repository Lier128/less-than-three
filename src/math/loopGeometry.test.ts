import { describe, expect, it } from 'vitest';
import {
  computePolygonMetrics,
  detectSelfLoop,
  detectSlideLoopClosure,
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

  it('detects Weave-Slide closure when slide segment crosses or snaps to early trail, and returns null otherwise', () => {
    const cTrail = [
      { x: 200, y: 200 },
      { x: 260, y: 200 },
      { x: 320, y: 200 },
      { x: 380, y: 200 },
      { x: 380, y: 260 },
      { x: 380, y: 320 },
      { x: 380, y: 380 },
      { x: 320, y: 380 },
      { x: 260, y: 380 },
      { x: 220, y: 340 },
    ];
    const start = { x: 220, y: 340 };

    // 1. 滑步线段穿过 y=200 早段红线 -> 判定闭环！
    const crossEnd = { x: 240, y: 160 };
    const crossed = detectSlideLoopClosure(cTrail, start, crossEnd, 115, 42);
    expect(crossed).not.toBeNull();
    expect(pointInPolygon({ x: 310, y: 290 }, crossed!.polygon)).toBe(true);

    // 2. 终点落在早段线尾 (200, 200) 的 42px 吸附半径内 -> 亦判定闭环！
    const snapEnd = { x: 215, y: 228 };
    const snapped = detectSlideLoopClosure(cTrail, start, snapEnd, 115, 42);
    expect(snapped).not.toBeNull();

    // 3. 朝外侧滑步远离红线 -> 不构成闭环，返回 null
    const awayEnd = { x: 100, y: 440 };
    expect(detectSlideLoopClosure(cTrail, start, awayEnd, 115, 42)).toBeNull();
  });

  it('generates screen-spanning <3 heart polygon centered on Her', () => {
    const heart = generateHeartPolygon(640, 355, 19);
    const metrics = computePolygonMetrics(heart);
    expect(heart.length).toBe(72);
    expect(metrics.area).toBeGreaterThan(150000);
    expect(pointInPolygon({ x: 640, y: 355 }, heart)).toBe(true);
  });
});
