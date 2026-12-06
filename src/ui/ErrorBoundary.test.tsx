import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_LOCALE, setLocale } from '@/i18n';
import { ErrorBoundary } from './ErrorBoundary';

function Broken(): never {
  throw new TypeError('synthetic failure');
}

afterEach(() => {
  vi.restoreAllMocks();
  setLocale(DEFAULT_LOCALE, false);
});

describe('ErrorBoundary (last line of defence)', () => {
  it('renders the children when nothing fails', () => {
    render(
      <ErrorBoundary>
        <p>all good</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('all good')).toBeInTheDocument();
  });

  it('shows a friendly message and logs only the error class, never the message', () => {
    setLocale(DEFAULT_LOCALE, false);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Something went wrong. Please reload the page.',
    );
    expect(error).toHaveBeenCalledWith('Unhandled UI error:', 'TypeError');
  });
});
