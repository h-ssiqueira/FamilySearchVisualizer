import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, setLocale } from '@/i18n';
import { ConfigError } from './ConfigError';

describe('ConfigError (configuration problem)', () => {
  it('names each missing or invalid setting and gives the hint', () => {
    setLocale(DEFAULT_LOCALE, false);
    render(<ConfigError missing={['VITE_FS_API_BASE', 'VITE_BASE_PATH']} />);
    expect(screen.getByRole('heading', { name: 'Configuration problem' })).toBeInTheDocument();
    expect(screen.getByText('VITE_FS_API_BASE')).toBeInTheDocument();
    expect(screen.getByText('VITE_BASE_PATH')).toBeInTheDocument();
    expect(
      screen.getByText('Copy .env.example to .env, fill in the values and build again.'),
    ).toBeInTheDocument();
  });

  it('lists nothing when no setting is missing', () => {
    setLocale(DEFAULT_LOCALE, false);
    render(<ConfigError missing={[]} />);
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });
});
