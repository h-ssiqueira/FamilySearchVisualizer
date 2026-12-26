import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Couple, Gender, Person, PersonId, PersonRef, PersonSource } from '@/domain';
import { useFamilyTree } from './useFamilyTree';

const ref = (id: string, gender: Gender): PersonRef => ({
  id,
  name: `${id} Example`,
  gender,
  living: false,
});

const person = (id: string, gender: Gender, parentSets: Couple[] = []): Person => ({
  id,
  name: `${id} Example`,
  gender,
  living: false,
  parentSets,
  unions: [],
});

const parentSet = (father: string, mother: string, preferred: boolean): Couple => ({
  partner1: ref(father, 'male'),
  partner2: ref(mother, 'female'),
  children: [ref('R', 'male')],
  preferred,
});

/** R has two parent families; the first one is preferred, so its parents load with the tree. */
const people = new Map<string, Person>([
  ['R', person('R', 'male', [parentSet('F1', 'M1', true), parentSet('F2', 'M2', false)])],
  ['F1', person('F1', 'male')],
  ['M1', person('M1', 'female')],
  ['F2', person('F2', 'male')],
  ['M2', person('M2', 'female')],
]);

function setup(
  fetchFor: (id: PersonId) => Promise<Person | null> = async (id) => people.get(id) ?? null,
) {
  const calls: PersonId[] = [];
  const source: PersonSource = {
    getPerson: async (id) => {
      calls.push(id);
      return fetchFor(id);
    },
  };
  const hook = renderHook(() =>
    useFamilyTree({ source, rootId: 'R', level: 'V1', onUnauthorized: vi.fn() }),
  );
  return { calls, ...hook };
}

/**
 * Waits until the tree is built and the preload has requested the other parent family. Waiting for
 * `parentBusy` alone is not enough: it is false before the preload starts.
 */
async function untilPreloaded(
  result: { current: ReturnType<typeof useFamilyTree> },
  calls: PersonId[],
): Promise<void> {
  await waitFor(() => expect(result.current.status).toBe('ready'));
  await waitFor(() => expect(calls).toContain('F2'));
  await waitFor(() => expect(result.current.parentBusy).toBe(false));
}

const hasParents = (
  family: ReturnType<typeof useFamilyTree>['family'],
  ids: string,
): boolean =>
  family?.couples.some(
    (couple) => couple.kind === 'parents' && couple.partnerIds.join('+') === ids,
  ) ?? false;

const hasCard = (family: ReturnType<typeof useFamilyTree>['family'], id: string): boolean =>
  family?.cards.some((card) => card.id === id) ?? false;

describe('parent families (FR-19, D2: loaded in advance, shown on choice)', () => {
  it('loads the other parent family in advance, but draws it only when chosen', async () => {
    const { calls, result } = setup();
    await untilPreloaded(result, calls);

    expect(calls.filter((id) => id === 'F2')).toHaveLength(1);
    expect(hasCard(result.current.family, 'F2')).toBe(false);
    expect(hasParents(result.current.family, 'F1+M1')).toBe(true);

    act(() => result.current.cycleParentFamilies('R', 2));
    expect(hasParents(result.current.family, 'F2+M2')).toBe(true);
    expect(calls.filter((id) => id === 'F2')).toHaveLength(1);
  });

  it('does not request the same parents again when cycling back and forth', async () => {
    const { calls, result } = setup();
    await untilPreloaded(result, calls);

    act(() => result.current.cycleParentFamilies('R', 2));
    act(() => result.current.cycleParentFamilies('R', 2));
    act(() => result.current.cycleParentFamilies('R', 2));
    await waitFor(() => expect(result.current.parentBusy).toBe(false));

    expect(calls.filter((id) => id === 'F2')).toHaveLength(1);
    expect(calls.filter((id) => id === 'M2')).toHaveLength(1);
    expect(hasParents(result.current.family, 'F2+M2')).toBe(true);
  });

  it('stops drawing the other family when the choice goes back (no leftover cards)', async () => {
    const { calls, result } = setup();
    await untilPreloaded(result, calls);

    act(() => result.current.cycleParentFamilies('R', 2));
    expect(hasCard(result.current.family, 'F2')).toBe(true);
    act(() => result.current.cycleParentFamilies('R', 2));
    expect(hasCard(result.current.family, 'F2')).toBe(false);
    expect(hasParents(result.current.family, 'F1+M1')).toBe(true);
  });

  it('keeps a parent that cannot be loaded as a light card (FR-33)', async () => {
    const { calls, result } = setup(async (id) => {
      if (id === 'F2') throw new Error('transient');
      return people.get(id) ?? null;
    });
    await untilPreloaded(result, calls);

    act(() => result.current.cycleParentFamilies('R', 2));
    expect(hasParents(result.current.family, 'F2+M2')).toBe(true);
    expect(result.current.status).toBe('ready');
    expect(hasCard(result.current.family, 'F2')).toBe(true);
  });
});
