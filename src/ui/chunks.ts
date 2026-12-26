/**
 * How many parent requests go out together when the parents of the parent families are preloaded.
 * The next chunk starts only when the previous one is done, so a large tree does not overload
 * FamilySearch (SDD R-09, FR-23).
 */
export const PARENT_CHUNK_SIZE = 50;

/** Splits a list into consecutive chunks of at most `size` items. An empty list gives no chunks. */
export function chunked<T>(items: readonly T[], size: number): T[][] {
  if (!Number.isInteger(size) || size < 1) {
    throw new RangeError('the chunk size must be a whole number of at least 1');
  }
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }
  return chunks;
}
