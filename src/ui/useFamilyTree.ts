import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UnauthorizedError } from '@/api';
import {
  preferredCouple,
  SessionExpiredError,
  type Couple,
  type FamilyView,
  type PersonId,
  type PersonRef,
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
import { PARENT_CHUNK_SIZE, chunked } from './chunks';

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
  /** The parents of the other parent families are still being fetched (FR-19). */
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
   * Shows the next parent family of a person (FR-19). The parents of every parent family are loaded
   * in advance, once the tree is ready (D2), in chunks of PARENT_CHUNK_SIZE; the family shown is drawn
   * at once from what is loaded.
   */
  cycleParentFamilies: (id: PersonId, total: number) => void;
}

/** A parent placed on the tree by a parent family: its light card, its slot and its generation. */
interface Placement {
  ref: PersonRef;
  slot: number;
  generation: number;
}

/** The index of the parent family shown when nothing was chosen: the preferred one (FR-19). */
function defaultParentIndex(sets: Couple[]): number {
  const preferred = preferredCouple(sets);
  return preferred ? sets.indexOf(preferred) : 0;
}

/** The parent family shown for a person: the chosen one, or the default one. */
function shownParentIndex(sets: Couple[], chosen: number | undefined): number {
  if (chosen !== undefined && sets.length > 0) return chosen % sets.length;
  return defaultParentIndex(sets);
}

/** The ids of the parents of the parent families shown, for every person with several (FR-19). */
function shownParentIds(tree: ViewTree, parentChoices: ParentChoices): Set<PersonId> {
  const ids = new Set<PersonId>();
  for (const node of tree.nodes) {
    if (!('parentSets' in node.person) || node.person.parentSets.length < 2) continue;
    const sets = node.person.parentSets;
    const set = sets[shownParentIndex(sets, parentChoices.get(node.id))];
    if (!set) continue;
    for (const partner of [set.partner1, set.partner2]) {
      if (partner) ids.add(partner.id);
    }
  }
  return ids;
}

/** The ids already on the tree, or already placed by a parent family. */
function knownIds(tree: ViewTree | undefined, extra: ReadonlyMap<PersonId, TreeNode>): Set<PersonId> {
  return new Set<PersonId>([
    ...(tree?.nodes ?? []).map((node) => node.id),
    ...extra.keys(),
  ]);
}

/** The tree with the alternate parents shown for the families chosen (FR-19). */
function withExtraNodes(tree: ViewTree, extra: ReadonlyMap<PersonId, TreeNode>): ViewTree {
  if (extra.size === 0) return tree;
  const present = new Set(tree.nodes.map((node) => node.id));
  const added = [...extra.values()].filter((node) => !present.has(node.id));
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

  /**
   * Puts parents on the tree as light cards (drawn at once from the parent family), then loads their
   * details in chunks of PARENT_CHUNK_SIZE: the next chunk starts when the previous one is done, so a
   * large tree does not overload FamilySearch (R-09). A parent that cannot be loaded keeps its light
   * card (FR-33); a session that ended is handled as everywhere (FR-04).
   */
  const placeParents = useCallback(
    (placements: readonly Placement[]) => {
      if (placements.length === 0) return;
      setExtraNodes((previous) => {
        const next = new Map(previous);
        for (const { ref, slot, generation } of placements) {
          next.set(ref.id, { id: ref.id, person: ref, generation, slot, role: 'ancestor' });
        }
        return next;
      });
      for (const { ref } of placements) pendingParents.current.add(ref.id);
      setParentBusy(true);

      const loadParent = (ref: PersonRef): Promise<void> =>
        Promise.resolve()
          .then(() => source.getPerson(ref.id))
          .then(
            (person) => {
              setExtraNodes((previous) => {
                const current = previous.get(ref.id);
                if (!current) return previous;
                const next = new Map(previous);
                next.set(ref.id, {
                  ...current,
                  person: person ?? { ...ref, unavailable: true },
                });
                return next;
              });
            },
            (caught: unknown) => {
              if (caught instanceof SessionExpiredError) setError(caught);
            },
          )
          .finally(() => {
            pendingParents.current.delete(ref.id);
            if (pendingParents.current.size === 0) setParentBusy(false);
          });

      void (async () => {
        for (const chunk of chunked(
          placements.map((placement) => placement.ref),
          PARENT_CHUNK_SIZE,
        )) {
          await Promise.all(chunk.map(loadParent));
        }
      })();
    },
    [source],
  );

  // Preloading (D2): once the tree is ready, the parents of every parent family of the people on the
  // tree are placed, so that choosing a family draws it at once. Parents already known are skipped.
  useEffect(() => {
    if (!tree || ancestorsBusy) return;
    const known = knownIds(tree, extraNodes);
    const placements: Placement[] = [];
    for (const node of tree.nodes) {
      if (!('parentSets' in node.person) || node.person.parentSets.length < 2) continue;
      for (const set of node.person.parentSets) {
        for (const { ref, slot } of assignParentSlots(set, node.slot)) {
          if (known.has(ref.id) || pendingParents.current.has(ref.id)) continue;
          known.add(ref.id);
          placements.push({ ref, slot, generation: node.generation + 1 });
        }
      }
    }
    placeParents(placements);
  }, [tree, ancestorsBusy, extraNodes, placeParents]);

  // Only the parents of the families shown are drawn (FR-19): the others wait in the cache.
  const visibleExtra = useMemo(() => {
    if (!tree) return new Map<PersonId, TreeNode>();
    const shown = shownParentIds(tree, parentChoices);
    return new Map([...extraNodes].filter(([id]) => shown.has(id)));
  }, [tree, parentChoices, extraNodes]);

  const combinedTree = useMemo(
    () => (tree ? withExtraNodes(tree, visibleExtra) : undefined),
    [tree, visibleExtra],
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
      const current = shownParentIndex(sets, parentChoices.get(id));
      const next = (current + 1) % sets.length;
      setParentChoices((previous) => new Map(previous).set(id, next));

      // Usually already loaded by the preload; any parent still missing is placed now.
      const chosen = sets[next];
      if (!chosen) return;
      const known = knownIds(tree, extraNodes);
      const placements: Placement[] = assignParentSlots(chosen, node.slot)
        .filter(({ ref }) => !known.has(ref.id) && !pendingParents.current.has(ref.id))
        .map(({ ref, slot }) => ({ ref, slot, generation: node.generation + 1 }));
      placeParents(placements);
    },
    [tree, parentChoices, extraNodes, placeParents],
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
