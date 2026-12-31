import { describe, expect, it } from 'vitest';
import { sphereCollisionForce, type SphereNode } from './collide';

const sphere = (x: number, y: number, z: number): SphereNode => ({ x, y, z });

describe('sphere collision force, 3D (design section 4, TC-101)', () => {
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
