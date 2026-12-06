import { afterEach, describe, expect, it, vi } from 'vitest';
import { canvasToPdf, canvasToPng, rasterize } from './exportImage';

/** An image that loads at once, as a browser does for a valid SVG blob. */
class LoadingImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(value: string) {
    if (value) queueMicrotask(() => this.onload?.());
  }
}

/** An image that fails to load. */
class BrokenImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  set src(value: string) {
    if (value) queueMicrotask(() => this.onerror?.());
  }
}

function fakeContext() {
  return { setTransform: vi.fn(), drawImage: vi.fn() };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('rasterize (FR-22)', () => {
  it('draws the SVG at the scale asked for and frees its object URL', async () => {
    vi.stubGlobal('Image', LoadingImage);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:svg');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const context = fakeContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      context as unknown as CanvasRenderingContext2D,
    );

    const canvas = await rasterize('<svg/>', 100, 50, 2);

    expect(canvas.width).toBe(200);
    expect(canvas.height).toBe(100);
    expect(context.setTransform).toHaveBeenCalledWith(2, 0, 0, 2, 0, 0);
    expect(context.drawImage).toHaveBeenCalledWith(expect.any(LoadingImage), 0, 0, 100, 50);
    expect(revoke).toHaveBeenCalledWith('blob:svg');
  });

  it('rejects when the image cannot be drawn, and still frees its object URL', async () => {
    vi.stubGlobal('Image', BrokenImage);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:svg');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    await expect(rasterize('<svg/>', 10, 10, 1)).rejects.toThrow('The image could not be drawn');
    expect(revoke).toHaveBeenCalledWith('blob:svg');
  });
});

describe('canvasToPng (FR-22)', () => {
  it('resolves with the PNG blob of the canvas', async () => {
    const canvas = document.createElement('canvas');
    vi.spyOn(canvas, 'toBlob').mockImplementation((callback) => {
      callback?.(new Blob(['png'], { type: 'image/png' }));
    });
    const blob = await canvasToPng(canvas);
    expect(blob.type).toBe('image/png');
  });

  it('rejects when the browser cannot make the PNG', async () => {
    const canvas = document.createElement('canvas');
    vi.spyOn(canvas, 'toBlob').mockImplementation((callback) => {
      callback?.(null);
    });
    await expect(canvasToPng(canvas)).rejects.toThrow('The PNG could not be made');
  });
});

describe('canvasToPdf (FR-22)', () => {
  it('refuses to make a PDF without a 2D drawing context', async () => {
    const canvas = document.createElement('canvas');
    vi.spyOn(canvas, 'getContext').mockReturnValue(null as never);
    await expect(canvasToPdf(canvas)).rejects.toThrow('No 2D canvas context');
  });
});
