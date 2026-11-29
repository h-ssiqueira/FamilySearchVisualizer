import { describe, expect, it } from 'vitest';
import { boxCollisionForce, sphereCollisionForce, type CollideNode, type SphereNode } from './collide';

const box = (x: number, y: number): CollideNode => ({ x, y, width: 250, height: 90 });

describe('box collision force (design section 4)', () => {
  it('pushes two overlapping nodes apart along the axis with the smaller overlap', () => {
    const force = boxCollisionForce();
    const a = box(0, 0);
    const b = box(10, 0);
    force.initialize([a, b]);
    force();
    expect(a.y ?? 0).toBeLessThan(0);
    expect(b.y ?? 0).toBeGreaterThan(0);
  });

  it('leaves nodes that do not overlap where they are', () => {
    const force = boxCollisionForce();
    const a = box(0, 0);
    const b = box(1000, 0);
    force.initialize([a, b]);
    force();
    expect(a.x).toBe(0);
    expect(b.x).toBe(1000);
    expect(a.y).toBe(0);
  });

  it('keeps a margin between nodes', () => {
    const force = boxCollisionForce(8);
    const a = box(0, 0);
    const b = box(0, 95);
    force.initialize([a, b]);
    force();
    expect(a.y ?? 0).toBeLessThan(0);
  });

  it('separates the nodes at every call, not only at the first one', () => {
    const force = boxCollisionForce();
    const a = box(0, 0);
    const b = box(10, 0);
    force.initialize([a, b]);
    force();
    force();
    expect((b.y ?? 0) - (a.y ?? 0)).toBeGreaterThan(90);
  });
});

describe('sphere collision force, 3D (design section 4)', () => {
  const sphere = (x: number, y: number, z: number): SphereNode => ({ x, y, z });

  it('pushes two nodes closer than the minimum distance apart, along the line between them', () => {
    const force = sphereCollisionForce(12, 6);
    const a = sphere(0, 0, 0);
    const b = sphere(10, 0, 0);
    force.initialize([a, b]);
    force();
    expect((b.x ?? 0) - (a.x ?? 0)).toBeGreaterThanOrEqual(29.99);
    expect(a.y).toBe(0);
    expect(a.z).toBe(0);
  });

  it('leaves nodes that are far apart alone', () => {
    const force = sphereCollisionForce(12, 6);
    const a = sphere(0, 0, 0);
    const b = sphere(0, 0, 500);
    force.initialize([a, b]);
    force();
    expect(a.z).toBe(0);
    expect(b.z).toBe(500);
  });

  it('separates two nodes at the very same place', () => {
    const force = sphereCollisionForce(12, 6);
    const a = sphere(0, 0, 0);
    const b = sphere(0, 0, 0);
    force.initialize([a, b]);
    force();
    expect(b.x ?? 0).not.toBe(a.x ?? 0);
  });
});
