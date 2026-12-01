import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CurrentUser, Gender, Person, PersonRef } from '@/domain';
import { DEFAULT_LOCALE, setLocale } from '@/i18n';
import type { Services } from '@/services';
import { GraphScreen } from './GraphScreen';

/** The library needs a real WebGL canvas, which jsdom does not have: its chainable methods are stubbed. */
vi.mock('3d-force-graph', () => {
  class FakeForceGraph3D {
    width(): this {
      return this;
    }
    height(): this {
      return this;
    }
    backgroundColor(): this {
      return this;
    }
    nodeLabel(): this {
      return this;
    }
    nodeColor(): this {
      return this;
    }
    nodeThreeObjectExtend(): this {
      return this;
    }
    nodeThreeObject(): this {
      return this;
    }
    linkColor(): this {
      return this;
    }
    linkWidth(): this {
      return this;
    }
    linkLabel(): this {
      return this;
    }
    cooldownTime(): this {
      return this;
    }
    onNodeClick(): this {
      return this;
    }
    onEngineStop(): this {
      return this;
    }
    zoomToFit(): this {
      return this;
    }
    cameraPosition(): this {
      return this;
    }
    d3Force(): this {
      return this;
    }
    graphData(): this {
      return this;
    }
    _destructor(): void {}
  }
  return { default: FakeForceGraph3D };
});

/** The label sprite is a canvas texture in the browser; in the test it is a plain object. */
vi.mock('three-spritetext', () => {
  class FakeSpriteText {
    position = { x: 0, y: 0, z: 0 };
  }
  return { default: FakeSpriteText };
});

const ref = (id: string, gender: Gender = 'unknown'): PersonRef => ({
  id,
  name: `${id} Example`,
  gender,
  living: false,
});

function person(id: string, overrides: Partial<Person> = {}): Person {
  return {
    id,
    name: `${id} Example`,
    gender: 'unknown',
    living: false,
    parentSets: [],
    unions: [],
    ...overrides,
  };
}

const people = new Map<string, Person>([
  [
    'R',
    person('R', {
      gender: 'male',
      parentSets: [
        {
          partner1: ref('F', 'male'),
          partner2: ref('M', 'female'),
          children: [ref('R', 'male')],
          preferred: true,
        },
      ],
    }),
  ],
  ['F', person('F', { gender: 'male' })],
  ['M', person('M', { gender: 'female' })],
]);

const user = async (): Promise<CurrentUser> => ({
  personId: 'R',
  displayName: 'R Example',
  gender: 'male',
});

function fakeServices(): Services {
  return {
    client: {
      getCurrentUser: user,
      getPersonDetails: () => Promise.reject(new Error('not used')),
    },
    source: { getPerson: async (id) => people.get(id) ?? null },
  };
}

afterEach(() => {
  window.localStorage.clear();
  setLocale(DEFAULT_LOCALE, false);
});

describe('GraphScreen (FR-40, FR-44, FR-45)', () => {
  it('lists the same people as the tree, for keyboard and screen-reader use', async () => {
    render(<GraphScreen services={fakeServices()} onSignOut={vi.fn()} onExpired={vi.fn()} />);
    expect(await screen.findByRole('button', { name: 'R Example' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'F Example' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'M Example' })).toBeInTheDocument();
  });

  it('selects a person from the list and opens the details panel (FR-44)', async () => {
    render(<GraphScreen services={fakeServices()} onSignOut={vi.fn()} onExpired={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'F Example' }));
    expect(
      await screen.findByRole('complementary', { name: 'Details of F Example' }),
    ).toBeInTheDocument();
  });

  it('offers a button to focus the camera on the selected person, beside the panel (FR-44)', async () => {
    render(<GraphScreen services={fakeServices()} onSignOut={vi.fn()} onExpired={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'F Example' }));
    expect(await screen.findByRole('button', { name: 'Focus on F Example' })).toBeInTheDocument();
  });

  it('offers a button to go back to the main person, the root of the tree (FR-44)', async () => {
    render(<GraphScreen services={fakeServices()} onSignOut={vi.fn()} onExpired={vi.fn()} />);
    expect(await screen.findByRole('button', { name: 'Back to R Example' })).toBeInTheDocument();
  });

  it('links back to the tree page', async () => {
    render(<GraphScreen services={fakeServices()} onSignOut={vi.fn()} onExpired={vi.fn()} />);
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Tree view' })).toHaveAttribute('href', '#/'),
    );
  });

  it('offers the PNG export of the canvas (FR-22, OQ-30)', async () => {
    render(<GraphScreen services={fakeServices()} onSignOut={vi.fn()} onExpired={vi.fn()} />);
    expect(await screen.findByRole('button', { name: 'Export as PNG' })).toBeInTheDocument();
  });
});
