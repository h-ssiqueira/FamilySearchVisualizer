/** A node the 2D collision force moves: a position and the size of its box. */
export interface CollideNode {
  x?: number;
  y?: number;
  width: number;
  height: number;
}

/**
 * Keeps the nodes of the 2D graph apart. Two boxes overlap when both their horizontal and vertical
 * extents overlap, counting `margin` px between them; the pair is pushed apart along the axis where
 * the overlap is smaller, by half the overlap each.
 *
 * The correction is applied directly to the positions, as d3's own collision force does. It runs
 * `passes` times per tick: one pass can move a node into a neighbour, so a dense cluster needs a
 * few passes to settle. The check is O(passes · n²).
 *
 * The shape follows the d3 force protocol: a function, with `initialize` to receive the nodes.
 */
export function boxCollisionForce(margin = 8, passes = 4) {
  let nodes: CollideNode[] = [];
  const pass = (): void => {
    for (let i = 0; i < nodes.length; i += 1) {
      const a = nodes[i];
      if (!a) continue;
      for (let j = i + 1; j < nodes.length; j += 1) {
        const b = nodes[j];
        if (!b) continue;
        const dx = (b.x ?? 0) - (a.x ?? 0);
        const dy = (b.y ?? 0) - (a.y ?? 0);
        const overlapX = (a.width + b.width) / 2 + margin - Math.abs(dx);
        const overlapY = (a.height + b.height) / 2 + margin - Math.abs(dy);
        if (overlapX <= 0 || overlapY <= 0) continue;
        if (overlapX < overlapY) {
          const push = (dx < 0 ? -1 : 1) * overlapX * 0.5;
          a.x = (a.x ?? 0) - push;
          b.x = (b.x ?? 0) + push;
        } else {
          const push = (dy < 0 ? -1 : 1) * overlapY * 0.5;
          a.y = (a.y ?? 0) - push;
          b.y = (b.y ?? 0) + push;
        }
      }
    }
  };
  const force = (): void => {
    for (let round = 0; round < passes; round += 1) pass();
  };
  force.initialize = (list: CollideNode[]): void => {
    nodes = list;
  };
  return force;
}

/** A node the 3D collision force moves: a position. */
export interface SphereNode {
  x?: number;
  y?: number;
  z?: number;
}

/**
 * Keeps the nodes of the 3D graph apart. Two nodes are kept at least `2 * radius + margin` apart; a
 * closer pair is pushed apart along the line that joins them, by half the overlap each. As in the 2D
 * version, the correction is applied to the positions, `passes` times per tick. The check is
 * O(passes · n²).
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
