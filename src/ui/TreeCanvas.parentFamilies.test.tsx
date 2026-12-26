import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { FamilyView, Gender, Person } from '@/domain';
import { layoutFamily } from '@/tree';
import { TreeCanvas } from './TreeCanvas';

const person = (id: string, gender: Gender): Person => ({
  id,
  name: `${id} Example`,
  gender,
  living: false,
  parentSets: [],
  unions: [],
});

/** R has two parent families; the button sits on the card (FR-19, plan in 8-parent-families-button.md). */
function viewWith(parentFamilies?: { total: number; shown: number; empty?: boolean }): FamilyView {
  return {
    view: 'V1',
    rootId: 'R',
    cards: [
      {
        id: 'R',
        person: person('R', 'male'),
        role: 'line',
        row: 0,
        slot: 0,
        parentFamilies,
      },
      { id: 'F1', person: person('F1', 'male'), role: 'line', row: 1, slot: 0 },
      { id: 'M1', person: person('M1', 'female'), role: 'line', row: 1, slot: 1 },
    ],
    couples: [{ id: 'p:F1+M1', kind: 'parents', partnerIds: ['F1', 'M1'], childIds: ['R'] }],
  };
}

describe('parents button on a card (FR-19)', () => {
  it('shows the parents button with its position on a card with several parent families', () => {
    render(
      <TreeCanvas
        layout={layoutFamily(viewWith({ total: 2, shown: 1 }))}
        onCycleParentFamilies={vi.fn()}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Show another parent family (1 of 2)' }),
    ).toBeInTheDocument();
  });

  it('calls the handler with the person and the number of parent families', () => {
    const onCycle = vi.fn();
    render(
      <TreeCanvas
        layout={layoutFamily(viewWith({ total: 2, shown: 1 }))}
        onCycleParentFamilies={onCycle}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show another parent family (1 of 2)' }));
    expect(onCycle).toHaveBeenCalledWith('R', 2);
  });

  it('shows no parents button on a card with a single parent family', () => {
    render(
      <TreeCanvas layout={layoutFamily(viewWith(undefined))} onCycleParentFamilies={vi.fn()} />,
    );
    expect(screen.queryByRole('button', { name: /parent family/ })).toBeNull();
  });

  it('waits, disabled, while the parents of the other families load', () => {
    render(
      <TreeCanvas
        layout={layoutFamily(viewWith({ total: 2, shown: 2 }))}
        onCycleParentFamilies={vi.fn()}
        parentBusy
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Show another parent family (2 of 2)' }),
    ).toBeDisabled();
  });

  it('says so when the parent family shown has no parents on record (TC-112)', () => {
    render(
      <TreeCanvas
        layout={layoutFamily(viewWith({ total: 2, shown: 2, empty: true }))}
        onCycleParentFamilies={vi.fn()}
      />,
    );
    expect(screen.getByText('No parents are recorded for this family.')).toBeInTheDocument();
  });

  it('says nothing when the parent family shown has parents', () => {
    render(
      <TreeCanvas
        layout={layoutFamily(viewWith({ total: 2, shown: 1 }))}
        onCycleParentFamilies={vi.fn()}
      />,
    );
    expect(screen.queryByText('No parents are recorded for this family.')).toBeNull();
  });
});
