import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_LOCALE, setLocale } from '@/i18n';
import { ErrorBoundary } from './ErrorBoundary';

function Broken(): never {
  throw new TypeError('synthetic failure');
}

function setClipboard(writeText: ReturnType<typeof vi.fn>): void {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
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

  it('copies diagnostics that hold the error class and not the message (monitoring, section 2)', async () => {
    setLocale(DEFAULT_LOCALE, false);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const writeText = vi.fn().mockResolvedValue(undefined);
    setClipboard(writeText);
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy diagnostics' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const copied = String(writeText.mock.calls[0]?.[0]);
    expect(copied).toContain('FamilySearch Visualizer');
    expect(copied).toContain('Error: TypeError');
    expect(copied).not.toContain('synthetic failure');
    expect(await screen.findByRole('status')).toHaveTextContent('Diagnostics copied');
  });

  it('says so when the browser refuses the copy', async () => {
    setLocale(DEFAULT_LOCALE, false);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    setClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    render(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy diagnostics' }));
    expect(await screen.findByText('Could not copy the diagnostics in this browser.')).toBeInTheDocument();
  });
});
