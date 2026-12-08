import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UnauthorizedError } from '@/api';
import {
  preferredCouple,
  SessionExpiredError,
  type Couple,
  type FamilyView,
  type PersonId,
  type PersonSource,
  type TreeNode,
  type ViewLevel,
  type ViewTree,
} from '@/domain';
import {
  assignParentSlots,
  buildAncestorTree,
  buildFamilyView,
  extendToV3,
  hasMoreAncestors,
  withDetails,
  type FamilyChoices,
  type ParentChoices,
} from '@/tree';

/** Generations loaded automatically; the user asks for more (SDD FR-12, OQ-02). */
export const INITIAL_GENERATIONS = 4;

export interface FamilyTreeOptions {
  source: PersonSource;
  rootId: PersonId;
  level: ViewLevel;
  onUnauthorized: () => void;
}

export interface FamilyTreeState {
  status: 'loading' | 'ready' | 'error';
  family: FamilyView | undefined;
  /** Deepest ancestor generation loaded so far. */
  generations: number;
  /** People on the tree so far, including the root (FR-12 progress). */
  people: number;
  /** Ancestors are still being fetched. */
  busy: boolean;
  /** Relatives' details are still being fetched (V2, V3). */
  detailsBusy: boolean;
  /** The parents of a chosen parent family are still being fetched (FR-19). */
  parentBusy: boolean;
  canLoadMore: boolean;
  /** People whose details could not be loaded yet (FR-33). */
  failedIds: PersonId[];
  /** Names of the people in `failedIds`, when known (FR-20). */
  failedNames: Readonly<Record<PersonId, string>>;
  loadNext: () => void;
  loadAll: () => void;
  /** Pauses the loading (FR-12): what is loaded stays; "load next" resumes it. */
  stop: () => void;
  /** Loads again the people that failed (FR-20); people already loaded come from the cache. */
  retry: () => void;
  /** Shows the next family of a person on its card (OQ-25); `total` is the number of families. */
  cycleFamilies: (id: PersonId, total: number) => void;
  /**
   * Shows the next parent family of a person (FR-19). The parents of that family are added to the
   * tree at once as light cards, then their details are loaded, one request each, from the cache
   * when known. A parent that cannot be loaded keeps its light card (FR-33).
   */
  cycleParentFamilies: (id: PersonId, total: number) => void;
}

/** The index of the parent family shown when nothing was chosen: the preferred one (FR-19). */
function defaultParentIndex(sets: Couple[]): number {
  const preferred = preferredCouple(sets);
  return preferred ? sets.indexOf(preferred) : 0;
}

/** The tree with the alternate parents loaded on press: nodes the builder did not reach (FR-19). */
function withExtraNodes(tree: ViewTree, extra: ReadonlyMap<PersonId, TreeNode>): ViewTree {
  if (extra.size === 0) return tree;
  const known = new Set(tree.nodes.map((node) => node.id));
  const added = [...extra.values()].filter((node) => !known.has(node.id));
  return added.length === 0 ? tree : { ...tree, nodes: [...tree.nodes, ...added] };
}

/**
 * Loads the ancestors generation by generation (cancellable, unlimited), and derives the
 * requested view from them. V2 and V3 then load the details of the relatives they show (OQ-05).
 * Switching view never refetches what is already cached.
 */
export function useFamilyTree(options: FamilyTreeOptions): FamilyTreeState {
  const { source, rootId, level, onUnauthorized } = options;
  const [target, setTarget] = useState<number | 'all'>(INITIAL_GENERATIONS);
  const [run, setRun] = useState(0);
  const [tree, setTree] = useState<ViewTree | undefined>(undefined);
  const [ancestorsBusy, setAncestorsBusy] = useState(true);
  const [choices, setChoices] = useState<FamilyChoices>(() => new Map<PersonId, number>());
  const [parentChoices, setParentChoices] = useState<ParentChoices>(
    () => new Map<PersonId, number>(),
  );
  const [extraNodes, setExtraNodes] = useState<ReadonlyMap<PersonId, TreeNode>>(
    () => new Map<PersonId, TreeNode>(),
  );
  const [parentBusy, setParentBusy] = useState(false);
  const pendingParents = useRef(new Set<PersonId>());
  const [detailed, setDetailed] = useState<{ level: ViewLevel; view: FamilyView } | undefined>(
    undefined,
  );
  const [detailsBusy, setDetailsBusy] = useState(false);
  const [error, setError] = useState<unknown>(undefined);
  const controllerRef = useRef<AbortController | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    setAncestorsBusy(true);
    setError(undefined);
    void (async () => {
      try {
        for await (const next of buildAncestorTree(
          rootId,
          source,
          { generations: target },
          controller.signal,
        )) {
          if (controller.signal.aborted) return;
          setTree(next);
        }
        if (!controller.signal.aborted) setAncestorsBusy(false);
      } catch (caught) {
        if (controller.signal.aborted) return;
        setError(caught);
        setAncestorsBusy(false);
      }
    })();
    return () => controller.abort();
  }, [rootId, source, target, run]);

  const combinedTree = useMemo(
    () => (tree ? withExtraNodes(tree, extraNodes) : undefined),
    [tree, extraNodes],
  );

  const baseFamily = useMemo(
    () =>
      combinedTree
        ? buildFamilyView(combinedTree, level === 'V1' ? 'V1' : 'V2', choices, parentChoices)
        : undefined,
    [combinedTree, level, choices, parentChoices],
  );

  useEffect(() => {
    if (level === 'V1' || !baseFamily || ancestorsBusy) {
      setDetailed(undefined);
      setDetailsBusy(false);
      return;
    }
    const controller = new AbortController();
    setDetailsBusy(true);
    // V2 shows the relatives with their details (OQ-05); V3 adds one more level on top of them.
    const withRelatives = withDetails(baseFamily, source, controller.signal);
    const work =
      level === 'V3'
        ? withRelatives.then((view) => extendToV3(view, source, controller.signal, choices))
        : withRelatives;
    work
      .then((view) => {
        if (controller.signal.aborted) return;
        setDetailed({ level, view });
        setDetailsBusy(false);
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setError(caught);
        setDetailsBusy(false);
      });
    return () => controller.abort();
  }, [level, baseFamily, ancestorsBusy, source, choices]);

  useEffect(() => {
    if (error instanceof UnauthorizedError) onUnauthorized();
  }, [error, onUnauthorized]);

  const generations = tree
    ? tree.nodes.reduce((max, node) => Math.max(max, node.generation), 0)
    : 0;
  const canLoadMore = tree !== undefined && !ancestorsBusy && hasMoreAncestors(tree);

  const loadNext = useCallback(() => {
    setTarget(Math.max(typeof target === 'number' ? target : 0, generations) + 1);
  }, [target, generations]);
  const loadAll = useCallback(() => setTarget('all'), []);
  const stop = useCallback(() => {
    controllerRef.current?.abort();
    setAncestorsBusy(false);
  }, []);
  const retry = useCallback(() => setRun((value) => value + 1), []);
  const cycleFamilies = useCallback((id: PersonId, total: number) => {
    setChoices((previous) => {
      const next = new Map(previous);
      next.set(id, ((previous.get(id) ?? -1) + 1) % total);
      return next;
    });
  }, []);

  const cycleParentFamilies = useCallback(
    (id: PersonId, total: number) => {
      const node = tree?.nodes.find((candidate) => candidate.id === id);
      if (!node || !('parentSets' in node.person) || total < 2) return;
      const sets = node.person.parentSets;
      const current = parentChoices.get(id) ?? defaultParentIndex(sets);
      const next = (current + 1) % sets.length;
      setParentChoices((previous) => new Map(previous).set(id, next));

      const chosen = sets[next];
      if (!chosen) return;
      const knownIds = new Set<PersonId>([
        ...(tree?.nodes ?? []).map((candidate) => candidate.id),
        ...extraNodes.keys(),
      ]);
      const placements = assignParentSlots(chosen, node.slot).filter(
        ({ ref }) => !knownIds.has(ref.id) && !pendingParents.current.has(ref.id),
      );
      if (placements.length === 0) return;

      // The parents are drawn at once, as light cards from the parent family (no request needed).
      setExtraNodes((previous) => {
        const nextNodes = new Map(previous);
        for (const { ref, slot } of placements) {
          nextNodes.set(ref.id, {
            id: ref.id,
            person: ref,
            generation: node.generation + 1,
            slot,
            role: 'ancestor',
          });
        }
        return nextNodes;
      });

      // Then their details come in, one request each, from the cache when known.
      for (const { ref } of placements) pendingParents.current.add(ref.id);
      setParentBusy(true);
      for (const { ref } of placements) {
        source
          .getPerson(ref.id)
          .then((person) => {
            setExtraNodes((previous) => {
              const current = previous.get(ref.id);
              if (!current) return previous;
              const nextNodes = new Map(previous);
              nextNodes.set(ref.id, {
                ...current,
                person: person ?? { ...ref, unavailable: true },
              });
              return nextNodes;
            });
          })
          .catch((caught: unknown) => {
            // A session that ended is handled like the rest of the app (FR-04); any other failure
            // keeps the light card, so the person is still drawn (FR-33).
            if (caught instanceof SessionExpiredError) setError(caught);
          })
          .finally(() => {
            pendingParents.current.delete(ref.id);
            if (pendingParents.current.size === 0) setParentBusy(false);
          });
      }
    },
    [tree, parentChoices, extraNodes, source],
  );

  const family =
    level === 'V1' ? baseFamily : detailed?.level === level ? detailed.view : baseFamily;

  return {
    status: error !== undefined ? 'error' : tree ? 'ready' : 'loading',
    family,
    generations,
    people: tree ? tree.nodes.length : 0,
    busy: ancestorsBusy,
    detailsBusy,
    parentBusy,
    canLoadMore,
    failedIds: tree ? tree.failed : [],
    failedNames: tree?.failedNames ?? {},
    loadNext,
    loadAll,
    stop,
    retry,
    cycleFamilies,
    cycleParentFamilies,
  };
}
