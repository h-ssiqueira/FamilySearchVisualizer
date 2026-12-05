import { describe, expect, it } from 'vitest';
import { readConfig } from './index';

const valid = {
  VITE_BASE_PATH: '/FamilySearchVisualizer/',
  VITE_FS_API_BASE: 'https://www.familysearch.org',
};

describe('readConfig', () => {
  it('accepts the documented settings', () => {
    const result = readConfig(valid);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.config.basePath).toBe('/FamilySearchVisualizer/');
      expect(new URL(result.config.apiBase).origin).toBe('https://www.familysearch.org');
    }
  });

  it('names the missing or invalid settings and never a value', () => {
    expect(readConfig({})).toEqual({
      ok: false,
      missing: ['VITE_FS_API_BASE'],
    });
    expect(readConfig({ ...valid, VITE_FS_API_BASE: 'http://www.familysearch.org' })).toEqual({
      ok: false,
      missing: ['VITE_FS_API_BASE'],
    });
  });

  it('does not require a login address (the access token is the sign-in, FR-02)', () => {
    expect(readConfig(valid).ok).toBe(true);
  });

  it('defaults the base path to the root', () => {
    const result = readConfig({ ...valid, VITE_BASE_PATH: undefined });
    expect(result.ok && result.config.basePath).toBe('/');
  });
});
