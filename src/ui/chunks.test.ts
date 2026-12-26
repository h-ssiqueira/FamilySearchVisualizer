import { describe, expect, it } from 'vitest';
import { PARENT_CHUNK_SIZE, chunked } from './chunks';

describe('chunked (R-09: requests in chunks of 50)', () => {
  it('uses chunks of 50 for the parent requests', () => {
    expect(PARENT_CHUNK_SIZE).toBe(50);
  });

  it('splits a list into consecutive chunks of at most the size given', () => {
    const items = Array.from({ length: 120 }, (_, index) => index);
    const sizes = chunked(items, 50).map((chunk) => chunk.length);
    expect(sizes).toEqual([50, 50, 20]);
    expect(chunked(items, 50).flat()).toEqual(items);
  });

  it('keeps a list shorter than the chunk in one chunk', () => {
    expect(chunked(['a', 'b'], 50)).toEqual([['a', 'b']]);
  });

  it('gives no chunks for an empty list', () => {
    expect(chunked([], 50)).toEqual([]);
  });

  it('refuses a chunk size that is not a whole number of at least 1', () => {
    expect(() => chunked([1], 0)).toThrow(RangeError);
    expect(() => chunked([1], 1.5)).toThrow(RangeError);
  });
});
