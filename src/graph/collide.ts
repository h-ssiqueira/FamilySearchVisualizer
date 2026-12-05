/** A node the 3D collision force moves: a position. */
export interface SphereNode {
  x?: number;
  y?: number;
  z?: number;
}

/**
 * Keeps the nodes of the 3D graph apart. Two nodes are kept at least `2 * radius + margin` apart; a
 * closer pair is pushed apart along the line that joins them, by half the overlap each. The correction
 * is applied to the positions, `passes` times per tick, so that a dense cluster settles. The check is
 * O(passes · n²); culling (OQ-28) is the next step if it is too slow.
 */
export function sphereCollisionForce(radius = 12, margin = 6, passes = 4) {
  let nodes: SphereNode[] = [];
  const minimum = 2 * radius + margin;
  const pass = (): void => {
    for (let i = 0; i < nodes.length; i += 1) {
      const a = nodes[i];
      if (!a) continue;
      for (let j = i + 1; j < nodes.length; j += 1) {
        const b = nodes[j];
        if (!b) continue;
        const dx = (b.x ?? 0) - (a.x ?? 0);
        const dy = (b.y ?? 0) - (a.y ?? 0);
        const dz = (b.z ?? 0) - (a.z ?? 0);
        const distance = Math.hypot(dx, dy, dz);
        if (distance >= minimum) continue;
        // Two nodes at the very same place are separated along x.
        const ux = distance === 0 ? 1 : dx / distance;
        const uy = distance === 0 ? 0 : dy / distance;
        const uz = distance === 0 ? 0 : dz / distance;
        const push = (minimum - distance) / 2;
        a.x = (a.x ?? 0) - ux * push;
        a.y = (a.y ?? 0) - uy * push;
        a.z = (a.z ?? 0) - uz * push;
        b.x = (b.x ?? 0) + ux * push;
        b.y = (b.y ?? 0) + uy * push;
        b.z = (b.z ?? 0) + uz * push;
      }
    }
  };
  const force = (): void => {
    for (let round = 0; round < passes; round += 1) pass();
  };
  force.initialize = (list: SphereNode[]): void => {
    nodes = list;
  };
  return force;
}
