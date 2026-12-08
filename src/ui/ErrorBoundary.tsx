import { Component, type ReactNode } from 'react';
import { getLocale, translate } from '@/i18n';
import { APP_VERSION, buildDiagnostics } from './diagnostics';

interface State {
  failed: boolean;
  errorName: string;
  copyStatus: 'idle' | 'copied' | 'failed';
}

/**
 * Last line of defence: shows a friendly message, logs only the error class (no personal data), and
 * offers a copy of the diagnostics the user can paste into an issue (SDD monitoring, section 2).
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  override state: State = { failed: false, errorName: '', copyStatus: 'idle' };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { failed: true, errorName: error.name };
  }

  override componentDidCatch(error: Error): void {
    console.error('Unhandled UI error:', error.name);
  }

  copyDiagnostics = async (): Promise<void> => {
    const text = buildDiagnostics({
      errorName: this.state.errorName,
      appVersion: APP_VERSION,
      locale: getLocale(),
      userAgent: navigator.userAgent,
      now: new Date(),
    });
    try {
      await navigator.clipboard.writeText(text);
      this.setState({ copyStatus: 'copied' });
    } catch {
      this.setState({ copyStatus: 'failed' });
    }
  };

  override render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    const locale = getLocale();
    return (
      <main className="screen">
        <p role="alert">{translate(locale, 'error.generic')}</p>
        <button type="button" className="button" onClick={this.copyDiagnostics}>
          {translate(locale, 'error.copy')}
        </button>
        {this.state.copyStatus === 'copied' ? (
          <p role="status">{translate(locale, 'error.copied')}</p>
        ) : null}
        {this.state.copyStatus === 'failed' ? (
          <p role="alert">{translate(locale, 'error.copyFailed')}</p>
        ) : null}
      </main>
    );
  }
}
