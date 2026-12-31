import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { downloadBlob, downloadText } from './download';

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:synthetic');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('downloadBlob (FR-22)', () => {
  it('saves the blob through a temporary link and removes the link', () => {
    const clicked: Array<{ href: string; download: string; connected: boolean }> = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push({ href: this.href, download: this.download, connected: this.isConnected });
    });

    downloadBlob('family-graph.png', new Blob(['x'], { type: 'image/png' }));

    expect(clicked).toEqual([
      { href: 'blob:synthetic', download: 'family-graph.png', connected: true },
    ]);
    expect(document.querySelectorAll('a[download]')).toHaveLength(0);
  });

  it('frees the object URL after a second', () => {
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    downloadBlob('tree.svg', new Blob(['<svg/>'], { type: 'image/svg+xml' }));
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:synthetic');
  });
});

describe('downloadText (FR-22)', () => {
  it('saves the text with its MIME type', () => {
    const blobs: Blob[] = [];
    vi.mocked(URL.createObjectURL).mockImplementation((blob) => {
      blobs.push(blob as Blob);
      return 'blob:text';
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    downloadText('tree.csv', 'a,b', 'text/csv');

    expect(blobs).toHaveLength(1);
    expect(blobs[0]?.type).toBe('text/csv');
  });
});
