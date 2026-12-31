import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MAX_SCALE, MIN_SCALE, usePanZoom } from './usePanZoom';

describe('usePanZoom (FR-21)', () => {
  it('starts at the origin, at scale 1', () => {
    const { result } = renderHook(() => usePanZoom());
    expect(result.current.transform).toEqual({ x: 0, y: 0, scale: 1 });
  });

  it('pans by the offset given, accumulating the moves', () => {
    const { result } = renderHook(() => usePanZoom());
    act(() => result.current.panBy(10, 5));
    act(() => result.current.panBy(-3, 20));
    expect(result.current.transform).toEqual({ x: 7, y: 25, scale: 1 });
  });

  it('zooms around the point under the pointer, which stays put', () => {
    const { result } = renderHook(() => usePanZoom());
    act(() => result.current.zoomBy(2, { x: 100, y: 100 }));
    expect(result.current.transform).toEqual({ x: -100, y: -100, scale: 2 });
  });

  it('keeps the scale between the minimum and the maximum', () => {
    const { result } = renderHook(() => usePanZoom());
    act(() => result.current.zoomBy(100));
    expect(result.current.transform.scale).toBe(MAX_SCALE);
    act(() => result.current.zoomBy(0.0001));
    expect(result.current.transform.scale).toBe(MIN_SCALE);
  });

  it('fits the content into the viewport, scaling down but never up', () => {
    const { result } = renderHook(() => usePanZoom());
    act(() => result.current.fit({ width: 1000, height: 500 }, { width: 500, height: 500 }));
    expect(result.current.transform).toEqual({ x: 0, y: 125, scale: 0.5 });

    act(() => result.current.fit({ width: 100, height: 100 }, { width: 1000, height: 1000 }));
    expect(result.current.transform).toEqual({ x: 450, y: 450, scale: 1 });
  });

  it('ignores a fit when a size is not positive', () => {
    const { result } = renderHook(() => usePanZoom());
    act(() => result.current.panBy(5, 5));
    act(() => result.current.fit({ width: 0, height: 10 }, { width: 100, height: 100 }));
    expect(result.current.transform).toEqual({ x: 5, y: 5, scale: 1 });
  });
});
