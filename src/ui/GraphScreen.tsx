import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { UnauthorizedError } from '@/api';
import { cardLines, type PersonId, type ViewLevel } from '@/domain';
import { toGraphData } from '@/graph';
import { applyPreferredLocale, useT } from '@/i18n';
import type { Services } from '@/services';
import { viewStore } from '@/state/viewStore';
import { ForceGraphCanvas } from './ForceGraphCanvas';
import { LanguageSwitcher } from './LanguageSwitcher';
import { PersonPanel } from './PersonPanel';
import { TreeToolbar } from './TreeToolbar';
import { useCurrentUser } from './useCurrentUser';
import { useFamilyTree } from './useFamilyTree';
import { useQueueWait } from './useQueueWait';

/**
 * The row the keyboard moves to from `index`: the arrow keys go one row up or down, and Home and End
 * go to the first and the last row (NFR-06). Any other key stays where it is.
 */
function rowAfterKey(key: string, index: number, last: number): number | undefined {
  switch (key) {
    case 'ArrowDown':
      return Math.min(index + 1, last);
    case 'ArrowUp':
      return Math.max(index - 1, 0);
    case 'Home':
      return 0;
    case 'End':
      return last;
    default:
      return undefined;
  }
}

interface GraphViewProps {
  services: Services;
  rootId: PersonId;
  onSignOut: () => void;
  onExpired: () => void;
}

/** The graph of the same view as the tree page: same data, same loading, same panel (FR-40 to FR-45). */
function GraphView({ services, rootId, onSignOut, onExpired }: GraphViewProps) {
  const t = useT();
  const [level, setLevelState] = useState<ViewLevel>(() => viewStore.get());
  const setLevel = (next: ViewLevel): void => {
    viewStore.set(next);
    setLevelState(next);
  };
  const [selectedId, setSelectedId] = useState<PersonId | undefined>(undefined);
  // A request to move the camera. A new nonce asks for the same person again.
  const [focus, setFocus] = useState<{ id: PersonId; nonce: number } | undefined>(undefined);
  const rowButtons = useRef(new Map<PersonId, HTMLButtonElement>());
  const requestFocus = (id: PersonId): void =>
    setFocus((previous) => ({ id, nonce: (previous?.nonce ?? 0) + 1 }));
  const tree = useFamilyTree({
    source: services.source,
    rootId,
    level,
    onUnauthorized: onExpired,
  });
  const waitSeconds = useQueueWait(services.queue);
  const data = useMemo(() => (tree.family ? toGraphData(tree.family) : undefined), [tree.family]);
  const selected = data?.nodes.find((node) => node.id === selectedId)?.card;
  const rootCard = data?.nodes.find((node) => node.id === rootId)?.card;
  const rootName = rootCard ? cardLines(rootCard.person).name : '';
  const rowIds = data ? data.nodes.map((node) => node.id) : [];
  const onSelect = (id: PersonId): void =>
    setSelectedId((current) => (current === id ? undefined : id));

  /** The arrow keys move the focus between the people of the list; Enter or Space selects (NFR-06). */
  const onRowKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    const target = rowAfterKey(event.key, index, rowIds.length - 1);
    if (target === undefined) return;
    event.preventDefault();
    const id = rowIds[target];
    if (id !== undefined) rowButtons.current.get(id)?.focus();
  };

  return (
    <>
      <TreeToolbar
        level={level}
        onLevel={setLevel}
        generations={tree.generations}
        people={tree.people}
        busy={tree.busy}
        detailsBusy={tree.detailsBusy}
        canLoadMore={tree.canLoadMore}
        failedCount={tree.failedIds.length}
        onRetry={tree.retry}
        waitSeconds={waitSeconds}
        onNext={tree.loadNext}
        onAll={tree.loadAll}
        onStop={tree.stop}
        onSignOut={onSignOut}
      />
      {tree.status === 'error' ? (
        <div role="alert" className="notice">
          <p>{t('tree.error')}</p>
          <button type="button" className="button" onClick={tree.retry}>
            {t('tree.retry')}
          </button>
        </div>
      ) : null}
      {data ? (
        <div style={{ display: 'flex', flex: 1, minHeight: 0, gap: '0.5rem' }}>
          <div style={{ flex: 1, minWidth: 0, minHeight: 0, position: 'relative' }}>
            <ForceGraphCanvas
              data={data}
              selectedId={selectedId}
              onSelect={onSelect}
              focus={focus}
              label={t('graph.canvas')}
              exportLabel={t('graph.exportPng')}
              noteText={(note) => t(`card.${note}`)}
            />
            {rootName !== '' ? (
              <button
                type="button"
                className="button"
                onClick={() => requestFocus(rootId)}
                style={{ position: 'absolute', top: 4, left: 4, zIndex: 2 }}
              >
                {t('graph.toRoot', { name: rootName })}
              </button>
            ) : null}
          </div>
          <section aria-label={t('graph.listHeading')} style={{ width: '14rem', overflow: 'auto' }}>
            <h2 style={{ fontSize: '1rem' }}>{t('graph.listHeading')}</h2>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {data.nodes.map((node, index) => {
                const lines = cardLines(node.card.person);
                return (
                  <li key={node.id} style={{ margin: '0.25rem 0' }}>
                    <button
                      ref={(element) => {
                        if (element) rowButtons.current.set(node.id, element);
                        else rowButtons.current.delete(node.id);
                      }}
                      type="button"
                      className="button button--toggle"
                      aria-pressed={selectedId === node.id}
                      onClick={() => onSelect(node.id)}
                      onKeyDown={(event) => onRowKeyDown(event, index)}
                    >
                      {lines.name}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          {selected ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <button
                type="button"
                className="button"
                onClick={() => requestFocus(selected.id)}
              >
                {t('graph.focus', { name: cardLines(selected.person).name })}
              </button>
              <PersonPanel
                key={selected.id}
                person={selected.person}
                source={services.source}
                onClose={() => setSelectedId(undefined)}
              />
            </div>
          ) : null}
        </div>
      ) : (
        <p role="status" className="notice">
          {t('graph.loading')}
        </p>
      )}
    </>
  );
}

/**
 * The graph page (SDD FR-40). It shows the same people and relations as the tree page, drawn with
 * the force-graph library, and a list of the same people for keyboard and screen-reader use (FR-45).
 */
export function GraphScreen({
  services,
  onSignOut,
  onExpired = onSignOut,
}: {
  services: Services;
  onSignOut: () => void;
  onExpired?: () => void;
}) {
  const t = useT();
  const user = useCurrentUser(services.client);

  useEffect(() => {
    if (user.status === 'ready') applyPreferredLocale(user.user.preferredLanguage);
  }, [user]);

  useEffect(() => {
    if (user.status === 'error' && user.error instanceof UnauthorizedError) onExpired();
  }, [user, onExpired]);

  return (
    <main className="tree-screen">
      <header className="tree-header">
        <h1>{t('graph.heading')}</h1>
        <a href="#/">{t('graph.toTree')}</a>
        <LanguageSwitcher />
      </header>
      {user.status === 'ready' ? (
        <GraphView
          services={services}
          rootId={user.user.personId}
          onSignOut={onSignOut}
          onExpired={onExpired}
        />
      ) : (
        <>
          <p role={user.status === 'error' ? 'alert' : 'status'} className="notice">
            {user.status === 'error' ? t('tree.error') : t('tree.loading')}
          </p>
          <button type="button" className="button" onClick={onSignOut}>
            {t('tree.logout')}
          </button>
        </>
      )}
    </main>
  );
}
