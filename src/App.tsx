import { lazy, Suspense, useMemo } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useToken } from '@/auth';
import type { AppConfig, ConfigResult } from '@/config';
import { useT } from '@/i18n';
import { createServices, type Services } from '@/services';
import { expireSession, isSessionExpired, signOut } from '@/state';
import { ConfigError } from '@/ui/ConfigError';
import { LoginScreen } from '@/ui/LoginScreen';
import { TreeScreen } from '@/ui/TreeScreen';

/** The graph page is its own chunk: the library is downloaded only when the page opens (OQ-31). */
const GraphScreen = lazy(() =>
  import('@/ui/GraphScreen').then((module) => ({ default: module.GraphScreen })),
);

interface AppProps {
  configResult: ConfigResult;
  /** Replaceable in tests. */
  createServices?: (config: AppConfig) => Services;
}

interface AuthenticatedProps {
  config: AppConfig;
  factory: (config: AppConfig) => Services;
  page: 'tree' | 'graph';
}

/**
 * Both pages share one set of services, so the cache and the queue serve both (FR-41). The view
 * level is kept in the view store, so the two pages show the same level.
 */
function Authenticated({ config, factory, page }: AuthenticatedProps) {
  const t = useT();
  const services = useMemo(() => factory(config), [config, factory]);
  if (page === 'graph') {
    return (
      <Suspense
        fallback={
          <p role="status" className="notice">
            {t('graph.loading')}
          </p>
        }
      >
        <GraphScreen services={services} onSignOut={signOut} onExpired={expireSession} />
      </Suspense>
    );
  }
  return <TreeScreen services={services} onSignOut={signOut} onExpired={expireSession} />;
}

/** The app signs in with the access token the user provides (SDD FR-02). Without it, the login screen. */
export function App({ configResult, createServices: factory = createServices }: AppProps) {
  const t = useT();
  const token = useToken();

  if (!configResult.ok) return <ConfigError missing={configResult.missing} />;
  const { config } = configResult;

  const signedIn = token !== null;
  const expired = !signedIn && isSessionExpired();

  return (
    <Routes>
      <Route
        path="/"
        element={
          signedIn ? (
            <Authenticated config={config} factory={factory} page="tree" />
          ) : (
            <>
              {expired ? (
                <p role="alert" className="screen notice">
                  {t('login.expired')}
                </p>
              ) : null}
              <LoginScreen />
            </>
          )
        }
      />
      <Route
        path="/graph"
        element={
          signedIn ? (
            <Authenticated config={config} factory={factory} page="graph" />
          ) : (
            <Navigate to="/" replace />
          )
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
