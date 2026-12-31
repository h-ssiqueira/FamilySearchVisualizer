import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as graphLibrary from '3d-force-graph';
import type { FamilyCard, PersonId } from '@/domain';
import type { GraphData } from '@/graph';
import { ForceGraphCanvas } from './ForceGraphCanvas';

/** The library needs a real WebGL canvas: this fake records what the page asks of it. */
vi.mock('3d-force-graph', () => {
  const instances: unknown[] = [];
  /** What the export does, in order: `render` then `toBlob` (R-G10). */
  const exportLog: string[] = [];
  class FakeForceGraph3D {
    cameraCalls: unknown[][] = [];
    destroyed = false;
    clickHandler: ((node: object) => void) | undefined = undefined;
    private stored: { nodes: object[]; links: object[] } = { nodes: [], links: [] };

    constructor() {
      instances.push(this);
    }

    graphData(data?: { nodes: object[]; links: object[] }): unknown {
      if (data === undefined) {
        // The library lays the nodes out; the fake places every node at the same point.
        return {
          nodes: this.stored.nodes.map((node) => ({ ...node, x: 10, y: 20, z: 30 })),
          links: this.stored.links,
        };
      }
      this.stored = data;
      return this;
    }

    cameraPosition(...args: unknown[]): this {
      this.cameraCalls.push(args);
      return this;
    }

    onNodeClick(handler: (node: object) => void): this {
      this.clickHandler = handler;
      return this;
    }

    renderer() {
      return {
        domElement: {
          toBlob: (callback: (blob: Blob | null) => void) => {
            exportLog.push('toBlob');
            callback(null);
          },
        },
        render: () => {
          exportLog.push('render');
        },
      };
    }

    scene(): object {
      return {};
    }

    camera(): object {
      return {};
    }

    _destructor(): void {
      this.destroyed = true;
    }

    width(): this {
      return this;
    }
    height(): this {
      return this;
    }
    backgroundColor(): this {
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
    nodeLabel(): this {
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
    onEngineStop(): this {
      return this;
    }
    zoomToFit(): this {
      return this;
    }
    d3Force(): this {
      return this;
    }
  }
  return { default: FakeForceGraph3D, instances, exportLog };
});

/** The label sprite is a canvas texture in the browser; in the test it is a plain object. */
vi.mock('three-spritetext', () => {
  class FakeSpriteText {
    position = { x: 0, y: 0, z: 0 };
  }
  return { default: FakeSpriteText };
});

interface FakeGraph {
  cameraCalls: unknown[][];
  destroyed: boolean;
  clickHandler: ((node: object) => void) | undefined;
  graphData(): { nodes: Array<{ id: string }> };
}

function libraryInstances(): FakeGraph[] {
  return (graphLibrary as unknown as { instances: FakeGraph[] }).instances;
}

function exportLog(): string[] {
  return (graphLibrary as unknown as { exportLog: string[] }).exportLog;
}

const card = (id: string): FamilyCard => ({
  id,
  person: { id, name: `${id} Example`, gender: 'male', living: false, parentSets: [], unions: [] },
  role: 'line',
  row: 0,
});

const data: GraphData = {
  nodes: [{ id: 'R', card: card('R'), width: 250, height: 90 }],
  links: [],
};

function view(focus?: { id: PersonId; nonce: number }, onSelect = vi.fn()) {
  return (
    <ForceGraphCanvas
      data={data}
      selectedId={undefined}
      onSelect={onSelect}
      focus={focus}
      label="Family graph"
      exportLabel="Export as PNG"
      noteText={(note) => note}
    />
  );
}

beforeEach(() => {
  libraryInstances().length = 0;
  exportLog().length = 0;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ForceGraphCanvas (FR-40, FR-44)', () => {
  it('creates one library instance and gives it the people', () => {
    render(view());
    expect(libraryInstances()).toHaveLength(1);
    expect(libraryInstances()[0]?.graphData().nodes.map((node) => node.id)).toEqual(['R']);
  });

  it('keeps the same library when the data changes', () => {
    const { rerender } = render(view());
    rerender(view());
    expect(libraryInstances()).toHaveLength(1);
  });

  it('moves the camera to the person asked for, from the front and a little above (TC-102)', () => {
    const { rerender } = render(view());
    rerender(view({ id: 'R', nonce: 1 }));
    expect(libraryInstances()[0]?.cameraCalls).toEqual([
      [{ x: 10, y: 20, z: 150 }, { x: 10, y: 20, z: 30 }, 800],
    ]);
  });

  it('moves the camera again when the same person is asked again (new nonce)', () => {
    const { rerender } = render(view());
    rerender(view({ id: 'R', nonce: 1 }));
    rerender(view({ id: 'R', nonce: 2 }));
    expect(libraryInstances()[0]?.cameraCalls).toHaveLength(2);
  });

  it('passes a click on a node to onSelect with that person', () => {
    const onSelect = vi.fn();
    render(view(undefined, onSelect));
    libraryInstances()[0]?.clickHandler?.({ id: 'R' });
    expect(onSelect).toHaveBeenCalledWith('R');
  });

  it('releases the library when it leaves the screen', () => {
    const { unmount } = render(view());
    unmount();
    expect(libraryInstances()[0]?.destroyed).toBe(true);
  });

  it('draws the scene right before the PNG is read, so the file is not blank (R-G10)', () => {
    render(view());
    fireEvent.click(screen.getByRole('button', { name: 'Export as PNG' }));
    expect(exportLog()).toEqual(['render', 'toBlob']);
  });
});
