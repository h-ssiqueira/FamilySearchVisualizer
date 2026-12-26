# Module design

## 1. Source layout (as implemented)
```
src/
  config/        environment (API address, base path, limits)
  auth/          token store (memory only), URL scrubbing
  api/           familySearchClient, requestQueue, allow-list, mappers (zod schemas)
  domain/        types (Person, Couple, ...), rules (dates, card text, couples, sibling order)
  tree/          treeBuilder (V1/V2/V3), family views, layout, card width, export (SVG, PDF)
  graph/         data of the graph page (nodes, links, node text), collision force (2D box in this branch)
  state/         session cache, person source, view memory, sign-out and expiry
  ui/            screens (login, tree, graph), canvas, cards, toolbar, panels, theme, export
  i18n/          message catalogs (en, pt-BR), number formatting
  test/          fixtures (synthetic), MSW handlers
```
The relay (`relay/` and `src/relay/`) and the Google sign-in were removed with FR-34 and FR-01 (ADR-12).

## 2. Dependency rules
- `domain` imports nothing from the other modules.
- `api` depends on `domain` and `auth`; never on React.
- `tree` depends on `domain` and on the `FamilySearchClient` *interface*, not the implementation.
- `graph` depends on `domain` and `tree` only.
- `ui` depends on `tree`, `graph`, `state`, `auth`; it never calls `fetch` directly.
- Enforced with an ESLint import-boundary rule.

## 3. Modules
| Module | Responsibility | Main public API |
|--------|----------------|-----------------|
| `auth/tokenStore` | Holds the access token the user provides, in memory only; clears it on sign-out or 401 | `set(token)`, `get()`, `clear()` |
| `auth/scrubUrl` | Removes any token-like parameter from the address before the router starts (TC-08) | `scrubUrl()` |
| `api/familySearchClient` | The single door to FamilySearch | `getCurrentUser()`, `getPersonDetails(id, signal)` |
| `api/requestQueue` | Concurrency limit, `Retry-After`, back-off, pause observable (FR-09) | `enqueue(task)`, `waitingUntil`, `subscribe` |
| `api/mappers` | DTO → domain with validation and date fallback | `toPerson(dto)`, `toCurrentUser(dto)` |
| `tree/treeBuilder` | Decides which persons to fetch for a view and assembles the tree | `buildAncestorTree(root, source, options)` → async stream of `ViewTree` updates |
| `tree/familyLayout` | Positions the cards of a view (binary layout for ancestors, rows for children, spouses on the right) | `layoutFamily(view)` → positioned cards and links |
| `tree/cardWidth` | Width of a card from its text (250 to 360 px), shared by layout and card | `cardWidth(person)` |
| `tree/exportSvg`, `tree/pdf` | Writes the view as SVG, and as a one-page PDF without a library | `layoutToSvg(layout)`, `buildPdf(...)` |
| `graph/graphData` | Nodes and links of the graph page from a family view | `toGraphData(view)`, `nodeLines(card)` |
| `graph/collide` | Keeps the circles of the 2D graph apart (box force, in this branch). The 3D sphere force is in `feature/graph-3d` | `boxCollisionForce()` |
| `state/cache` | Person cache for the session; invalidation on logout | `get/put/clear` |
| `ui/TreeCanvas` | Cards as HTML over an SVG layer for the links; pan and zoom; keyboard navigation with the arrow keys (NFR-06) | props: `layout`, `selectedId`, `onSelect`, `onCycleFamilies` |
| `ui/PersonCard` | Card with name, life span, place, notes (unexpected, unavailable, repeated) | props: `person` |
| `ui/GraphScreen`, `ui/ForceGraphCanvas` | The graph page: the list of people, the library instance, the export control | props: `services`, `onSignOut`, `onExpired` |

## 3.1 Key interfaces (TypeScript sketch)
```ts
type PersonId = string;
type ViewLevel = "V1" | "V2" | "V3";

interface FamilySearchClient {
  getCurrentUser(signal?: AbortSignal): Promise<CurrentUser>;
  getPersonDetails(id: PersonId, signal?: AbortSignal): Promise<Person>;
  // ADR-10 (documented API), if adopted:
  getAncestry(id: PersonId, generations: number, signal?: AbortSignal): Promise<Person[]>;
  getDescendancy(id: PersonId, generations: 1 | 2, signal?: AbortSignal): Promise<Person[]>;
}

interface TreeBuilder {
  build(rootId: PersonId, view: ViewLevel, options: { generations: number | "all" }, signal?: AbortSignal): AsyncIterable<ViewTree>;
}
```

## 4. Tree building algorithm
The steps below are written for the prototype endpoint (one request per person). With ADR-10 the same builder calls `getAncestry` / `getDescendancy` through the `FamilySearchClient` interface, so one request returns many nodes; the stream of `ViewTree` updates and the cancellation rules stay the same.

**V1 (ancestors)** – breadth-first by generation:
1. Fetch root details (full).
2. For each person in generation *g*, read `parentSets[0]` → parents (light). Fetch the parents' details for generation *g+1* (full), within the concurrency limit.
3. Depth is unlimited: after the first batch (proposed: 4 generations) the builder waits for the user ("next generation" / "load all") and continues until no parents are known. A parent with no data becomes an unavailable card (FR-38); placeholders without a card were removed (FR-11). Every step is cancellable.
4. Emit a `ViewTree` after each generation; report progress (generation, loaded, pending).

**V2** – starting from V1 nodes, for every `Couple` shown (parent couples of each ancestor, plus the root's unions) add `Couple.children` as light nodes; no extra requests. Upgrade to full on card expansion.

**V3** – for every child added by V2, fetch details (full) once; add `unions[*]` partners (light) and `Couple.children` of those unions (light).

**Cross-cutting**: cache lookup before any request; nodes keyed by `PersonId`; a duplicated ancestor is drawn once and marked with the 🔄 symbol, with an edge from each child (TC-22).

## 5. Layout notes
- V1, V2 and V3 are vertical: ancestors above, descendants below, the root at the bottom (FR-28). Men on the left and women on the right in a parent couple.
- Children of a couple are laid out as a row under that couple; spouses are on the right at the same level (FR-29, FR-30).
- Unlimited depth means very large trees: cards are HTML positioned over an SVG layer, with pan, zoom and culling (only the cards near the viewport are rendered, TC-59).

## 6. Error handling
| Error | Behavior |
|-------|----------|
| 401 | Drop the token, ask for a new access token (FR-04, F6) |
| 403 / 404 on one person (e.g. restricted/living) | Render the node as "unavailable"; do not fail the tree (FR-38) |
| 429 / 503 | Wait `Retry-After`, retry, show waiting state (FR-09) |
| Network/timeout | Retry with back-off up to a limit, then show per-node retry (FR-33) |
| Schema validation failure | Show "unexpected response" for that node (FR-36); write the person's id, name and the error class to the console (FR-39, the only logging of ids and names) |
