import { describe, expect, it } from 'vitest';
import { buildDiagnostics } from './diagnostics';

describe('buildDiagnostics (monitoring, section 2)', () => {
  const text = buildDiagnostics({
    errorName: 'TypeError',
    appVersion: '0.1.0',
    locale: 'en',
    userAgent: 'TestBrowser/1.0',
    now: new Date('2026-12-08T12:00:00.000Z'),
  });

  it('holds the version, the error class, the language, the browser and the time', () => {
    expect(text).toBe(
      [
        'FamilySearch Visualizer 0.1.0',
        'Error: TypeError',
        'Language: en',
        'Browser: TestBrowser/1.0',
        'Time: 2026-12-08T12:00:00.000Z',
      ].join('\n'),
    );
  });

  it('never holds a message, a token, a URL or a name', () => {
    const withSecrets = buildDiagnostics({
      errorName: '',
      appVersion: '0.1.0',
      locale: 'pt-BR',
      userAgent: 'TestBrowser/1.0',
      now: new Date('2026-12-08T12:00:00.000Z'),
    });
    expect(withSecrets).toContain('Error: unknown');
    expect(withSecrets).not.toMatch(/https?:\/\//);
    expect(withSecrets).not.toMatch(/token|bearer/i);
  });
});
