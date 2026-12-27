/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { FramePerfGovernor } from './perfGuard';

const renderSources = import.meta.glob('./*.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '');
}

describe('Render & HUD Performance Guardrails (Spec 022 — Permanent Anti-Lag Regression Gate)', () => {
  it('switches FramePerfGovernor to liteVfx after sustained slow frames and recovers when fast', () => {
    const gov = new FramePerfGovernor();
    expect(gov.liteVfx).toBe(false);

    for (let i = 0; i < 40; i++) gov.recordFrame(22);
    expect(gov.liteVfx).toBe(true);

    for (let i = 0; i < 90; i++) gov.recordFrame(4);
    expect(gov.liteVfx).toBe(false);
  });

  it('forbids ctx.filter, ctx.shadowBlur, and stray willReadFrequently across all src/render files', () => {
    const entries = Object.entries(renderSources).filter(([p]) => !p.endsWith('.test.ts'));
    expect(entries.length).toBeGreaterThanOrEqual(8);

    for (const [file, raw] of entries) {
      const code = stripComments(raw);
      expect(code, `${file} must not use ctx.filter`).not.toMatch(/\.filter\s*=/);
      expect(code, `${file} must not use ctx.shadowBlur`).not.toMatch(/\.shadowBlur\s*=/);
      if (!file.endsWith('spriteCache.ts')) {
        expect(code, `${file} must not create willReadFrequently CPU canvases`).not.toContain(
          'willReadFrequently'
        );
      }
    }
  });

  it('forbids dynamic numeric interpolation in drawWoodPillTag and drawGlowStamp color keys', () => {
    const entries = Object.entries(renderSources).filter(([p]) => !p.endsWith('.test.ts'));
    for (const [file, raw] of entries) {
      const code = stripComments(raw);
      const pillCalls = code.match(/drawWoodPillTag\s*\([\s\S]*?\);/g) ?? [];
      for (const call of pillCalls) {
        expect(call, `${file} has dynamic toFixed/round inside drawWoodPillTag`).not.toMatch(
          /toFixed\(|Math\.round\(|Math\.ceil\(/
        );
      }
      const glowCalls = code.match(/drawGlowStamp\s*\([\s\S]*?\);/g) ?? [];
      for (const call of glowCalls) {
        expect(call, `${file} has dynamic alpha string inside drawGlowStamp`).not.toMatch(
          /rgba\([^)]*\$\{[^}]*toFixed\(/
        );
      }
    }
  });

  it('ensures GPU source-atop tinting for flash/frozen/ash and offscreen bubble caching', () => {
    const renderEntries = Object.entries(renderSources);
    const spriteCacheCode = renderEntries.find(([p]) => p.endsWith('spriteCache.ts'))?.[1] ?? '';
    expect(spriteCacheCode.length).toBeGreaterThan(100);
    expect(spriteCacheCode).toContain("globalCompositeOperation = 'source-atop'");
    const flashIdx = spriteCacheCode.indexOf("mode === 'flash'");
    const getImgDataIdx = spriteCacheCode.indexOf('sctx.getImageData');
    expect(flashIdx).toBeGreaterThan(-1);
    expect(getImgDataIdx).toBeGreaterThan(flashIdx);

    const npcRenderCode = renderEntries.find(([p]) => p.endsWith('npcAndLoveRenderer.ts'))?.[1] ?? '';
    expect(npcRenderCode.length).toBeGreaterThan(100);
    expect(npcRenderCode).toContain('speechBubbleCache');
    const drawBubbleBody = npcRenderCode.slice(
      npcRenderCode.indexOf('export function drawWorldSpeechBubbles')
    );
    expect(drawBubbleBody).not.toContain('measureText');
    expect(drawBubbleBody).not.toContain('fillText');
  });

  it('forbids backdrop-filter across styles and drop-shadow / animated box-shadow in combat HUD stardew.css', async () => {
    const fsMod = (await import(/* @vite-ignore */ ['node', 'fs'].join(':'))) as {
      readdirSync: (dir: string) => string[];
      readFileSync: (p: string, enc: string) => string;
    };
    const stylesDir = new URL('../styles/', import.meta.url);
    const cssFiles = fsMod.readdirSync(stylesDir as unknown as string).filter((f) => f.endsWith('.css'));
    expect(cssFiles.length).toBeGreaterThanOrEqual(3);

    let stardewCss = '';
    for (const file of cssFiles) {
      const raw = fsMod.readFileSync(new URL(file, stylesDir) as unknown as string, 'utf8');
      const css = stripComments(raw);
      expect(css, `${file} must not use backdrop-filter`).not.toContain('backdrop-filter');
      if (file === 'stardew.css') stardewCss = css;
    }

    expect(stardewCss.length).toBeGreaterThan(100);
    expect(stardewCss, 'combat HUD must not use filter: drop-shadow over 60fps canvas').not.toMatch(
      /filter\s*:\s*drop-shadow/
    );
    const keyframes = stardewCss.match(/@keyframes[\s\S]*?\}\s*\}/g) ?? [];
    for (const kf of keyframes) {
      expect(kf, 'combat HUD @keyframes must not animate box-shadow').not.toContain('box-shadow');
    }
  });

  it('enforces GPU offscreen canvas recycling on LRU eviction and forbids per-frame inline setLineDash allocations (Spec 024)', () => {
    const entries = Object.entries(renderSources).filter(([p]) => !p.endsWith('.test.ts'));
    for (const [file, raw] of entries) {
      const code = stripComments(raw);
      expect(
        code,
        `${file} must use module-level constants instead of per-frame inline setLineDash([...])`
      ).not.toMatch(/\.setLineDash\s*\(\s*\[/);
    }

    const recycledCaches: Array<[string, string]> = [
      ['vfxRenderer.ts', 'popupBitmapCache'],
      ['topDownSprites.ts', 'woodPillCache'],
      ['npcAndLoveRenderer.ts', 'speechBubbleCache'],
      ['spriteCache.ts', 'glowStampCache'],
    ];
    for (const [suffix, cacheName] of recycledCaches) {
      const src = entries.find(([p]) => p.endsWith(suffix))?.[1] ?? '';
      expect(src, `${suffix} must exist`).toContain(cacheName);
      expect(
        src,
        `${suffix} (${cacheName}) must recycle evicted GPU <canvas> instead of leaking backing surfaces`
      ).toContain('recycledCanvas');
    }
  });
});
