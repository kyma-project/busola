import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearVisibleInterval,
  setVisibleInterval,
} from 'shared/utils/visibleInterval';
import { mockPageVisibility } from 'testing/pageVisibility';

let setVisibility: ReturnType<typeof mockPageVisibility>;

describe('setVisibleInterval', () => {
  const handles: ReturnType<typeof setVisibleInterval>[] = [];
  const start = (callback: () => void, ms: number) => {
    const handle = setVisibleInterval(callback, ms);
    handles.push(handle);
    return handle;
  };

  beforeEach(() => {
    vi.useFakeTimers();
    setVisibility = mockPageVisibility();
  });

  afterEach(() => {
    handles.splice(0).forEach(clearVisibleInterval);
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('runs the callback every interval while the page is visible', () => {
    const callback = vi.fn();
    start(callback, 1000);

    vi.advanceTimersByTime(999);
    expect(callback).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(callback).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2000);
    expect(callback).toHaveBeenCalledTimes(3);
  });

  it('does not run while the page is hidden', () => {
    const callback = vi.fn();
    start(callback, 1000);

    setVisibility('hidden');
    vi.advanceTimersByTime(60_000);

    expect(callback).not.toHaveBeenCalled();
  });

  it('runs right away when the page is shown again after a full interval, then keeps the interval', () => {
    const callback = vi.fn();
    start(callback, 1000);
    setVisibility('hidden');
    vi.advanceTimersByTime(5000);

    setVisibility('visible');
    vi.advanceTimersByTime(0);
    expect(callback).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(999);
    expect(callback).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(callback).toHaveBeenCalledTimes(2);
  });

  it('only waits for the rest of the interval when the page was hidden briefly', () => {
    const callback = vi.fn();
    start(callback, 1000);
    vi.advanceTimersByTime(300);
    setVisibility('hidden');
    vi.advanceTimersByTime(200);

    setVisibility('visible');
    vi.advanceTimersByTime(499);
    expect(callback).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(callback).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1000);
    expect(callback).toHaveBeenCalledTimes(2);
  });

  it('starts paused when created on a hidden page', () => {
    setVisibility('hidden');
    const callback = vi.fn();
    start(callback, 1000);
    vi.advanceTimersByTime(5000);
    expect(callback).not.toHaveBeenCalled();

    setVisibility('visible');
    vi.advanceTimersByTime(0);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('stops for good once cleared, also when the page is shown again', () => {
    const callback = vi.fn();
    const handle = start(callback, 1000);

    clearVisibleInterval(handle);
    vi.advanceTimersByTime(5000);
    setVisibility('hidden');
    setVisibility('visible');
    vi.advanceTimersByTime(5000);

    expect(callback).not.toHaveBeenCalled();
  });

  it('keeps the interval running when a callback throws', () => {
    const callback = vi.fn(() => {
      throw new Error('poll failed');
    });
    start(callback, 1000);

    expect(() => vi.advanceTimersByTime(1000)).toThrow('poll failed');
    expect(() => vi.advanceTimersByTime(1000)).toThrow('poll failed');
    expect(callback).toHaveBeenCalledTimes(2);
  });
});
