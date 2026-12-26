import { describe, expect, it } from 'vitest';
import type { Couple, Gender, Person, PersonRef, ViewTree } from '@/domain';
import { buildFamilyView } from './family';

/** Parent families of the root (FR-19, plan in 8-parent-families-button.md). */

const ref = (id: string, gender: Gender): PersonRef => ({
  id,
  name: `${id} Example`,
  gender,
  living: false,
});

const bare = (id: string, gender: Gender, parentSets: Couple[] = []): Person => ({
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

/** A parent family with no parents on record (TC-112). */
const emptySet = (): Couple => ({ children: [ref('R', 'male')], preferred: false });

function treeWith(sets: Couple[]): ViewTree {
  return {
    view: 'V1',
    root: 'R',
    nodes: [
      { id: 'R', person: bare('R', 'male', sets), generation: 0, slot: 0, role: 'root' },
      { id: 'F1', person: bare('F1', 'male'), generation: 1, slot: 0, role: 'ancestor' },
      { id: 'M1', person: bare('M1', 'female'), generation: 1, slot: 1, role: 'ancestor' },
      { id: 'F2', person: bare('F2', 'male'), generation: 1, slot: 2, role: 'ancestor' },
      { id: 'M2', person: bare('M2', 'female'), generation: 1, slot: 3, role: 'ancestor' },
    ],
    edges: [],
    pending: [],
    failed: [],
  };
}

const twoSets = [parentSet('F1', 'M1', true), parentSet('F2', 'M2', false)];

function parentsOfRoot(view: ReturnType<typeof buildFamilyView>): string[][] {
  return view.couples
    .filter((couple) => couple.kind === 'parents' && couple.childIds.includes('R'))
    .map((couple) => couple.partnerIds);
}

function rootCard(view: ReturnType<typeof buildFamilyView>) {
  return view.cards.find((card) => card.id === 'R');
}

describe('parent families of a person (FR-19)', () => {
  it('draws the preferred parent family by default, and says how many there are', () => {
    const view = buildFamilyView(treeWith(twoSets), 'V1');
    expect(parentsOfRoot(view)).toEqual([['F1', 'M1']]);
    expect(rootCard(view)?.parentFamilies).toEqual({ total: 2, shown: 1 });
  });

  it('draws the parent family chosen with the parents button', () => {
    const view = buildFamilyView(treeWith(twoSets), 'V1', undefined, new Map([['R', 1]]));
    expect(parentsOfRoot(view)).toEqual([['F2', 'M2']]);
    expect(rootCard(view)?.parentFamilies).toEqual({ total: 2, shown: 2 });
  });

  it('wraps around after the last parent family', () => {
    const view = buildFamilyView(treeWith(twoSets), 'V1', undefined, new Map([['R', 2]]));
    expect(parentsOfRoot(view)).toEqual([['F1', 'M1']]);
    expect(rootCard(view)?.parentFamilies).toEqual({ total: 2, shown: 1 });
  });

  it('gives no parents count to a person with a single parent family', () => {
    const view = buildFamilyView(treeWith([parentSet('F1', 'M1', true)]), 'V1');
    expect(rootCard(view)?.parentFamilies).toBeUndefined();
    expect(parentsOfRoot(view)).toEqual([['F1', 'M1']]);
  });

  it('shows no parents for a chosen family whose parents are not on the tree yet, and still counts it', () => {
    const full = treeWith(twoSets);
    const withoutSecond = {
      ...full,
      nodes: full.nodes.filter((node) => node.id !== 'F2' && node.id !== 'M2'),
    };
    const view = buildFamilyView(withoutSecond, 'V1', undefined, new Map([['R', 1]]));
    expect(parentsOfRoot(view)).toEqual([]);
    expect(rootCard(view)?.parentFamilies).toEqual({ total: 2, shown: 2 });
  });

  it('marks a chosen parent family with no parents on record as empty (TC-112)', () => {
    const sets = [parentSet('F1', 'M1', true), emptySet()];
    const view = buildFamilyView(treeWith(sets), 'V1', undefined, new Map([['R', 1]]));
    expect(parentsOfRoot(view)).toEqual([]);
    expect(rootCard(view)?.parentFamilies).toEqual({ total: 2, shown: 2, empty: true });
  });
});
