export interface AppConfig {
  basePath: string;
  apiBase: string;
}

export type ConfigResult = { ok: true; config: AppConfig } | { ok: false; missing: string[] };

function httpsUrl(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Validates the public build-time settings. Names of the invalid ones are reported. The sign-in
 * uses the access token the user provides (FR-02), so no login address is needed.
 */
export function readConfig(env: Record<string, unknown>): ConfigResult {
  const missing: string[] = [];

  const apiBase = httpsUrl(env.VITE_FS_API_BASE);
  if (!apiBase) missing.push('VITE_FS_API_BASE');

  if (!apiBase || missing.length > 0) return { ok: false, missing };

  const basePath =
    typeof env.VITE_BASE_PATH === 'string' && env.VITE_BASE_PATH !== '' ? env.VITE_BASE_PATH : '/';
  return { ok: true, config: { basePath, apiBase } };
}

export function loadConfig(): ConfigResult {
  return readConfig(import.meta.env as Record<string, unknown>);
}
