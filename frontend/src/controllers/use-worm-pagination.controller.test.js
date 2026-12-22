/**
 * @file src/controllers/use-worm-pagination.controller.test.js
 * @description Unit tests for worm pagination active-index math, fallback page calculation, and GPU transform interpolation.
 * @layer Test
 * @usedBy Vitest test runner.
 */

import {
  computeWormPaginationState,
  computeWormTransform,
} from './use-worm-pagination.controller.js';

describe('use-worm-pagination.controller', () => {
  it('computes dot counts from measured overflow scroll geometry and tracks activeIndex', () => {
    expect(
      computeWormPaginationState({
        scrollLeft: 0,
        scrollWidth: 1600,
        clientWidth: 400,
        itemCount: 12,
      })
    ).toEqual({
      totalDots: 4,
      activeIndex: 0,
      progress: 0,
    });

    expect(
      computeWormPaginationState({
        scrollLeft: 600,
        scrollWidth: 1600,
        clientWidth: 400,
        itemCount: 12,
      })
    ).toEqual({
      totalDots: 4,
      activeIndex: 2,
      progress: 1.5,
    });

    expect(
      computeWormPaginationState({
        scrollLeft: 1200,
        scrollWidth: 1600,
        clientWidth: 400,
        itemCount: 12,
      })
    ).toEqual({
      totalDots: 4,
      activeIndex: 3,
      progress: 3,
    });
  });

  it('caps totalDots by maxDots, handles non-overflowing shelves, and provides fallback page counts', () => {
    const capped = computeWormPaginationState({
      scrollLeft: 0,
      scrollWidth: 5000,
      clientWidth: 300,
      itemCount: 24,
      maxDots: 6,
    });
    expect(capped.totalDots).toBe(6);

    expect(
      computeWormPaginationState({
        scrollLeft: 0,
        scrollWidth: 800,
        clientWidth: 800,
        itemCount: 4,
      })
    ).toEqual({ totalDots: 1, activeIndex: 0, progress: 0 });

    expect(
      computeWormPaginationState({
        scrollLeft: 0,
        scrollWidth: 0,
        clientWidth: 0,
        itemCount: 7,
        fallbackPageSize: 3,
      })
    ).toEqual({ totalDots: 3, activeIndex: 0, progress: 0 });
  });

  it('interpolates stretching GPU worm translateX and scaleX across dot transitions', () => {
    const restingDot0 = computeWormTransform({
      progress: 0,
      totalDots: 4,
      dotSize: 8,
      dotGap: 10,
    });
    expect(restingDot0).toEqual({ translateX: -4, scaleX: 2 });

    const midpointStretch = computeWormTransform({
      progress: 0.5,
      totalDots: 4,
      dotSize: 8,
      dotGap: 10,
    });
    expect(midpointStretch).toEqual({ translateX: -4, scaleX: 4.25 });

    const catchUpDot1 = computeWormTransform({
      progress: 1,
      totalDots: 4,
      dotSize: 8,
      dotGap: 10,
    });
    expect(catchUpDot1).toEqual({ translateX: 14, scaleX: 2 });
  });
});
