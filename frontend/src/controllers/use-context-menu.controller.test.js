/**
 * @file src/controllers/use-context-menu.controller.test.js
 * @description Unit tests for ProductCard context menu viewport clamping and pointer transform-origin calculation.
 * @layer Test
 * @usedBy Vitest test runner.
 */

import { computeContextMenuPosition } from './use-context-menu.controller.js';

describe('use-context-menu.controller', () => {
  it('places the menu directly at the pointer coordinates with top-left origin when room is available', () => {
    const pos = computeContextMenuPosition({
      pointerX: 160,
      pointerY: 200,
      menuWidth: 200,
      menuHeight: 180,
      viewportWidth: 1280,
      viewportHeight: 800,
      margin: 12,
    });

    expect(pos).toEqual({
      left: 160,
      top: 200,
      originX: 0,
      originY: 0,
    });
  });

  it('flips horizontally and vertically near right and bottom viewport edges with pointer-aligned origin', () => {
    const pos = computeContextMenuPosition({
      pointerX: 1000,
      pointerY: 740,
      menuWidth: 200,
      menuHeight: 180,
      viewportWidth: 1024,
      viewportHeight: 768,
      margin: 12,
    });

    expect(pos).toEqual({
      left: 800,
      top: 560,
      originX: 200,
      originY: 180,
    });
  });

  it('clamps strictly within viewport margins on narrow mobile screens and top-left edges', () => {
    const nearEdge = computeContextMenuPosition({
      pointerX: 2,
      pointerY: 4,
      menuWidth: 200,
      menuHeight: 180,
      viewportWidth: 360,
      viewportHeight: 640,
      margin: 12,
    });

    expect(nearEdge.left).toBe(12);
    expect(nearEdge.top).toBe(12);
    expect(nearEdge.originX).toBeGreaterThanOrEqual(0);
    expect(nearEdge.originY).toBeGreaterThanOrEqual(0);

    const overflowFlip = computeContextMenuPosition({
      pointerX: 185,
      pointerY: 590,
      menuWidth: 200,
      menuHeight: 180,
      viewportWidth: 360,
      viewportHeight: 640,
      margin: 12,
    });

    expect(overflowFlip.left).toBeGreaterThanOrEqual(12);
    expect(overflowFlip.left).toBeLessThanOrEqual(360 - 200 - 12);
    expect(overflowFlip.top).toBeGreaterThanOrEqual(12);
    expect(overflowFlip.top).toBeLessThanOrEqual(640 - 180 - 12);
  });
});
