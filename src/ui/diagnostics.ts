/** Version of the app shown in the diagnostics. Keep it in step with `package.json`. */
export const APP_VERSION = '0.1.0';

export interface DiagnosticsInput {
  errorName: string;
  appVersion: string;
  locale: string;
  userAgent: string;
  now: Date;
}

/**
 * The text a user can paste into an issue (SDD monitoring, section 2). It holds the app version, the
 * error class, the language, the browser and the time. It never holds a message, a token, a name, an
 * id, a URL or a response payload.
 */
export function buildDiagnostics(input: DiagnosticsInput): string {
  return [
    `FamilySearch Visualizer ${input.appVersion}`,
    `Error: ${input.errorName || 'unknown'}`,
    `Language: ${input.locale}`,
    `Browser: ${input.userAgent}`,
    `Time: ${input.now.toISOString()}`,
  ].join('\n');
}
