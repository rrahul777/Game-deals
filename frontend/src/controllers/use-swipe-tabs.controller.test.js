/**
 * @file src/controllers/use-swipe-tabs.controller.test.js
 * @description Unit tests for swipe-tab direction computation, horizontal touch swipe detection, and keyboard arrow navigation.
 * @layer Test
 * @usedBy Vitest test runner.
 */

import { act, renderHook } from '@testing-library/react';
import {
  getTabDirection,
  resolveSwipeTabChange,
  useSwipeTabs,
} from './use-swipe-tabs.controller.js';

const SAMPLE_TABS = [
  { id: 'keyboard' },
  { id: 'mouse' },
  { id: 'controller' },
  { id: 'audio' },
];

describe('use-swipe-tabs.controller', () => {
  it('computes directional transition orientation between ordered tabs', () => {
    expect(getTabDirection({ tabs: SAMPLE_TABS, fromId: 'keyboard', toId: 'controller' })).toBe(
      'next'
    );
    expect(getTabDirection({ tabs: SAMPLE_TABS, fromId: 'audio', toId: 'mouse' })).toBe('prev');
    expect(getTabDirection({ tabs: SAMPLE_TABS, fromId: 'mouse', toId: 'mouse' })).toBe('next');
    expect(getTabDirection({ tabs: SAMPLE_TABS, fromId: 'missing', toId: 'mouse' })).toBe('next');
  });

  it('resolves left swipe to next tab and right swipe to previous tab within bounds', () => {
    expect(
      resolveSwipeTabChange({
        tabs: SAMPLE_TABS,
        activeId: 'mouse',
        deltaX: -72,
        deltaY: 10,
      })
    ).toEqual({ nextTabId: 'controller', direction: 'next' });

    expect(
      resolveSwipeTabChange({
        tabs: SAMPLE_TABS,
        activeId: 'mouse',
        deltaX: 68,
        deltaY: -12,
      })
    ).toEqual({ nextTabId: 'keyboard', direction: 'prev' });

    expect(
      resolveSwipeTabChange({
        tabs: SAMPLE_TABS,
        activeId: 'keyboard',
        deltaX: 80,
        deltaY: 0,
      })
    ).toBeNull();

    expect(
      resolveSwipeTabChange({
        tabs: SAMPLE_TABS,
        activeId: 'audio',
        deltaX: -80,
        deltaY: 0,
      })
    ).toBeNull();
  });

  it('ignores vertical scroll drags and slow tiny drifts while accepting fast flicks', () => {
    // Diagonal/vertical scroll gesture should not change tabs
    expect(
      resolveSwipeTabChange({
        tabs: SAMPLE_TABS,
        activeId: 'mouse',
        deltaX: -60,
        deltaY: 55,
      })
    ).toBeNull();

    // Slow short drift (<48px and low velocity) is ignored
    expect(
      resolveSwipeTabChange({
        tabs: SAMPLE_TABS,
        activeId: 'mouse',
        deltaX: -30,
        deltaY: 0,
        elapsedMs: 300,
      })
    ).toBeNull();

    // Brisk flick >=24px with high velocity switches tabs
    expect(
      resolveSwipeTabChange({
        tabs: SAMPLE_TABS,
        activeId: 'mouse',
        deltaX: -30,
        deltaY: 2,
        elapsedMs: 50,
      })
    ).toEqual({ nextTabId: 'controller', direction: 'next' });
  });

  it('supports keyboard ArrowRight, ArrowLeft, Home, and End navigation in useSwipeTabs', () => {
    const onChangeTab = vi.fn();
    const { result } = renderHook(() =>
      useSwipeTabs({
        tabs: SAMPLE_TABS,
        activeTab: 'mouse',
        onChangeTab,
        orientation: 'horizontal',
      })
    );

    const preventDefault = vi.fn();
    act(() => {
      result.current.handleTabKeyDown({ key: 'ArrowRight', preventDefault }, 1);
    });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(onChangeTab).toHaveBeenLastCalledWith('controller');

    act(() => {
      result.current.handleTabKeyDown({ key: 'ArrowLeft', preventDefault }, 1);
    });
    expect(onChangeTab).toHaveBeenLastCalledWith('keyboard');

    act(() => {
      result.current.handleTabKeyDown({ key: 'End', preventDefault }, 1);
    });
    expect(onChangeTab).toHaveBeenLastCalledWith('audio');

    act(() => {
      result.current.handleTabKeyDown({ key: 'Home', preventDefault }, 3);
    });
    expect(onChangeTab).toHaveBeenLastCalledWith('keyboard');
  });
});
