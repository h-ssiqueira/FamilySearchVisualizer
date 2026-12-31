# Software Design Document – FamilySearch Visualizer

Read-only, client-side web app that shows a FamilySearch family tree in progressively richer views, starting from the signed-in user, and a second page that draws the same people as a 3D network.

## Index
| # | Section | Files |
|---|---------|-------|
| 1 | Overview | [context](1-overview/1-context.md), [objective](1-overview/2-objective.md) |
| 2 | Requirements | [functional](2-requirements/1-functional.md), [non-functional](2-requirements/2-non-functional.md) |
| 3 | Architecture | [vision](3-architecture/1-arch-vision.md), [diagrams](3-architecture/2-diagrams.md), [technologies](3-architecture/3-technologies.md) |
| 4 | Design | [data model](4-design/1-data-model.md), [modules](4-design/2-module-design.md), [interfaces](4-design/3-interfaces.md), [flows](4-design/4-flows.md), [UI spec](4-design/5-ui-spec.md), [API findings](4-design/6-api-findings.md), [force-graph view](4-design/7-force-graph-view.md) |
| 5 | Security | [auth](5-security/1-auth-authorization.md), [controls](5-security/2-security-controls.md) |
| 6 | Tests | [strategy](6-tests/1-strategy.md), [test cases](6-tests/2-test-cases.md), [loading states](6-tests/3-loading-states.md), [accessibility](6-tests/4-accessibility.md), [graph style](6-tests/5-graph-style.md), [login with the token only](6-tests/6-login-token-only.md) |
| 7 | Operations | [deploy](7-operations/1-deploy.md), [monitoring](7-operations/2-monitoring.md), [backup & recovery](7-operations/3-backup-recovery.md), [scaffold checklist](7-operations/4-scaffold-checklist.md), **[implementation checklist](7-operations/5-implementation-checklist.md)** (what is still missing to implement, with the IDs that own each item) |
| 8 | Attachments | [examples](8-attachments/examples.md), [glossary](8-attachments/glossary.md) |

## Conventions
- IDs: `FR-xx` functional, `NFR-xx` non-functional, `ADR-xx` decisions, `TC-xx` test cases, `OQ-xx` open questions, `R-xx` risks.
- Status tags: **Decided** (confirmed by the author), **Proposed** (drafted, needs confirmation), **Assumption** (inferred, verify), **Implemented** (code exists, not executed), **Removed** (requirement dropped by decision; its number is not reused).
- Test cases are written in Gherkin, with tags for the test ID, requirements and level. A `# covered by:` line names the test file.
- Work still to do is tracked in the [implementation checklist](7-operations/5-implementation-checklist.md); this README records decisions, not the to-do list.

## Decisions confirmed so far
- Pure client-side SPA hosted on GitHub Pages (no backend).
- **Login (FR-02, decided with the removal of the relay):** the user signs in with a FamilySearch access token that they provide. The token is kept in memory only and sent as `Authorization: Bearer` to the two FamilySearch endpoints. The app has no Google client, no sign-in button and no OAuth client id, redirect URI or PKCE.
- **Relay removed (FR-34 removed):** the relay (a FamilySearch tab marked with a bookmarklet) was removed by decision, together with the sign-in with Google (FR-01 removed). Its open question (TC-52b, the session cookie) no longer applies.
- **Auto-load (OQ-02 decided):** the first 4 generations load by themselves; the rest on request ("next" or "all").
- **Progress and pause (FR-12):** while loading, the toolbar shows the generations and the people loaded so far. Pausing keeps what is loaded; "load next generation" resumes.
- V1 ancestor depth is **unlimited**: loaded incrementally, generation by generation, always cancellable (ADR-09).
- Views confirmed (OQ-03 resolved): V1 direct line; V2 = V1 + all children of every couple shown; V3 = V2 + the spouses of those children and their children, one level only (see [objective](1-overview/2-objective.md)).
- **Relatives show their details (OQ-05 decided):** every card drawn shows the four lines, dates and places included. Relatives in V2 and V3 are loaded with one request each, served from the cache when already known; a relative that cannot be loaded keeps a light card (FR-33).
- **Preferred family (OQ-04 decided):** parent families always show the preferred one (the first when none is flagged). Spouse families: when one is flagged as preferred, only the flagged ones are shown; when none is flagged, every spouse is shown (FR-30).
- **Other families (OQ-23, OQ-25 decided):** a button with two crossed arrows on the card of a person who has other families. Each press shows the next family of that person on the same card, cycling; the number of families is shown next to the button.
- **Pedigree collapse (OQ-24, OQ-26 decided):** an icon marks the second occurrence of an ancestor: the 🔄 symbol. The alternative (two arrows in the same direction, crossing) is kept as the fallback if 🔄 does not read well at card size. The requirement that owned the marker (FR-11) was removed; the marker is still required on the graph page (FR-43).
- **Placeholders for unknown parents (FR-11) removed:** a missing parent is shown by the unavailable card (FR-38), not by an empty slot.
- **Empty state and retry (FR-20):** a person with no parents on record sees a message saying so. A person that could not be loaded has its own "try again" action, which shows the name when it is known.
- **Keyboard navigation (NFR-06):** on the tree, the arrow keys move the focus to the nearest card in that direction and keep it in view. The graph has a keyboard-operable list of the same people; arrow navigation on the graph is not built yet.
- **Large sibling groups (OQ-20 decided):** one long row, with pan and zoom. No wrapping into several rows.
- **Card width (OQ-19 superseded by OQ-22):** flexible, 250 px minimum and 360 px maximum; text above the maximum is truncated with a tooltip.
- **Unavailable people (TC-43 decided):** a restricted or missing parent or spouse shows an "unavailable" card in its place (FR-38).
- **Telemetry (OQ-11 decided): zero.** No analytics, no error reporting service, no third-party scripts (NFR-05). The only exception is the browser console, which lists each person that cannot be loaded (FR-39).
- **Dates (NFR-08 vs FR-25 resolved):** complete dates stay `yyyy-MM-dd` in every locale (FR-25). Prose dates come localized from FamilySearch. Numbers and counts follow the locale (NFR-08).
- **Unexpected data (TC-15 decided):** a person whose data comes back in an unexpected shape keeps its place on the tree, marked "Unexpected response", and the rest of the tree goes on.
- **Parents of the same sex or unknown gender (OQ-10 decided):** the first parent entry (`parent1`) is drawn on the left.
- **Endpoints (OQ-06 resolved):** the app uses the endpoints exactly as in `8-attachments/examples.md` (the website's `platform/users/current` and `service/tree/tree-data/v8/person/{id}/details`); ADR-10 (documented API) is **not adopted** and stays as a fallback. What the samples show is in [API findings](4-design/6-api-findings.md).
- **Languages (OQ-08 resolved):** English and Brazilian Portuguese (pt-BR), designed to be extended with more locales (ADR-11).
- **URL (OQ-12 decided, confirmed by the author):** `https://h-ssiqueira.github.io/FamilySearchVisualizer/` (the repository name is the path). Vite `base` = `/FamilySearchVisualizer/`.
- **Second page (implemented, see [force-graph view](4-design/7-force-graph-view.md)):** a 3D network at `#/graph`, drawn in WebGL with the `3d-force-graph` library over the same data and the same connection rules (FR-40 to FR-45). Each person is a sphere coloured by gender, with the name beside it; the cards stay on the tree page (FR-43). Parent-child lines are thin; marriage lines are thicker, in the accent colour, and show the date and place on hover. The panel of the selected person has a button that focuses the camera on that person, and a button on the graph goes back to the main person, the root of the tree (FR-44). The layout is free (OQ-29 decided); the library is a separate chunk (OQ-31 decided); PNG export of the graph page (OQ-30 decided).
- Developer key, app registration and FamilySearch's compatibility review are **out of scope** of this SDD (author's decision). No OAuth client id or redirect URI is used.
- `4-design/3-interfaces.md` is a draw.io card/layout sketch with synthetic data; the [UI spec](4-design/5-ui-spec.md) is derived from it. `8-attachments/examples.md` holds real personal data and live credentials (action A3, urgent).

## Action items
| ID | Action | Why |
|----|--------|-----|
| A1 | ~~Create developer account / register app~~ **Dropped** (out of scope) | – |
| A2 | Run the spike in [arch vision](3-architecture/1-arch-vision.md): CORS for the two endpoints of `examples.md`, response shape and size, throttling. The question about the login redirect (OQ-21) is closed by the removal of the relay and of the Google sign-in. | Confirms ADR-01 is viable |
| A3 | **URGENT, owner: the author** (will remove the file and clean the history). `8-attachments/examples.md` contains a live Bearer token / session cookie, e-mail, phone, helper PIN, IP address, ids and real people (one living). Sign out of FamilySearch everywhere, remove the file from the repository **and from Git history** (git filter-repo or BFG, force-push, and ask GitHub to purge cached views if the repository is or was public), then keep a redacted copy for the SDD. See [API findings](4-design/6-api-findings.md) section 6 | Account takeover risk and privacy of living people |
| A6 | Move the diagram from `3-interfaces.md` to a `.drawio` / `.svg` file in `8-attachments/` and link it (the Markdown is 99 % base64) | Readability, repository size |
| A7 | Execute the [scaffold checklist](7-operations/4-scaffold-checklist.md) (first settle its section 0 decisions) and the [implementation checklist](7-operations/5-implementation-checklist.md) | Working, tested, deployable base for feature work |
| A4 | ~~Ask FamilySearch developer support~~ **Dropped** (out of scope) | – |
| A5 | ~~Decide OQ-06~~ **Done**: endpoints as in `examples.md` | – |

## Open questions
| ID | Question | Affects |
|----|----------|---------|
| OQ-01 | ~~Google login mechanism~~ **Removed with the Google sign-in** (see decisions). | 5-security |
| OQ-02 | ~~Maximum generations~~ **Resolved: unlimited.** ~~How many to auto-load~~ **Decided: 4**, then on request. | FR-12, ADR-09 |
| OQ-03 | ~~V2/V3 interpretation~~ **Resolved: confirmed.** | FR-13, FR-14 |
| OQ-04 | ~~Several parent sets or spouses~~ **Decided:** show the preferred family (see decisions). | FR-19, data model |
| OQ-05 | ~~Do all cards need dates/places?~~ **Decided: yes.** Relatives in V2 and V3 are loaded with their details, one request each (see decisions). | FR-17, NFR-02, flows |
| OQ-06 | ~~Documented API or internal endpoint?~~ **Resolved:** use the endpoints as in `examples.md`. ADR-10 not adopted (kept as fallback). Accepted risk: the endpoints may change without notice (R-01). | R-01, data model |
| OQ-07 | ~~Developer key status~~ **Dropped** (out of scope, author's decision). | – |
| OQ-08 | ~~UI languages~~ **Resolved:** English and pt-BR, extensible to other locales (ADR-11). | NFR-08 |
| OQ-09 | ~~Real people in the samples~~ **Confirmed:** `examples.md` has real data and live credentials (action A3); `3-interfaces.md` is synthetic. | NFR-05, R-05, R-07 |
| OQ-10 | ~~Placement of parents~~ **Decided:** the first parent entry (`parent1`) on the left when gender does not decide (same sex or unknown); man left, woman right otherwise. | data model, FR-28 |
| OQ-11 | ~~Telemetry~~ **Decided: zero telemetry** (see decisions; NFR-05). | 7-operations, NFR-05 |
| OQ-12 | ~~Final URL~~ **Decided:** `https://h-ssiqueira.github.io/FamilySearchVisualizer/`, confirmed by the author. | 7-operations |
| OQ-13 | ~~Production review~~ **Dropped** (out of scope, author's decision). | – |
| OQ-14 | ~~Public client type / client secret~~ **Dropped**: no OAuth client is used. | – |
| OQ-15 | ~~Age for living people~~ **Decided:** no age. | 4-design/5-ui-spec |
| OQ-16 | ~~Unknown gender colour~~ **Decided:** neutral grey. | 4-design/5-ui-spec |
| OQ-17 | ~~Several children / spouses~~ **Decided:** children side by side with room for spouses if they exist; several spouses at the same level; no spouse means no card. | 4-design/5-ui-spec |
| OQ-18 | ~~Orientation~~ **Decided:** vertical, root at the bottom. | 4-design/5-ui-spec |
| OQ-19 | ~~Card width~~ **Superseded by OQ-22:** flexible width, 250 to 360 px. | 4-design/5-ui-spec |
| OQ-20 | ~~Very many children in one row~~ **Decided:** one long row, with pan and zoom; no wrapping. | 4-design/5-ui-spec |
| OQ-21 | ~~How does the SPA get a token?~~ **Resolved:** the user provides the access token (FR-02). The relay (FR-34) and the Google redirect were removed, so the redirect is no longer a path to verify. | ADR-01, ADR-02, auth, R-02 |
| OQ-22 | ~~Flexible card width limits~~ **Decided:** 250 px minimum, 360 px maximum; text above the maximum is truncated with a tooltip. | FR-24, TC-61, TC-63, layout |
| OQ-23 | ~~Form of the other-families indicator~~ **Decided:** a button with two crossed arrows ("change" symbol) on the card. | FR-19, FR-18, UI spec |
| OQ-24 | ~~Form of the pedigree-collapse marker~~ **Decided:** an icon (see OQ-26). | TC-22, UI spec |
| OQ-25 | ~~What the crossed-arrows button does~~ **Decided:** each press shows the next family of that person on the same card (cycling); the number of families is shown next to the button. | FR-19, layout, TC-78 |
| OQ-26 | ~~Which icon marks the pedigree collapse~~ **Decided:** the 🔄 symbol. Fallback if it does not read well at card size: two arrows in the same direction, crossing each other. | TC-22, UI spec |
| OQ-27 | Distances, charge, collision radius and cooldown of the graph. First values: 200 units parent-child, 120 units marriage, charge -300, collision radius 14, cooldown up to 60 s. Tune on a real tree of about 200 people. | FR-42, graph design |
| OQ-28 | Viewport culling in the graph, and a spatial index for the collision force: needed at 1,000 people, or not? Decide after measuring (TC-90). | graph design, NFR-02 |
| OQ-29 | ~~Layout of the graph page~~ **Decided: free force layout**, with the same connection rules as the tree (FR-42). | FR-42, graph design |
| OQ-30 | ~~Export from the graph page~~ **Decided:** PNG, implemented after the first version of the page; to be checked in the browser (R-G10). | FR-22, graph design |
| OQ-31 | ~~Bundle of the graph page~~ **Decided: separate chunk**, loaded when the page opens. | graph design, bundle |
| OQ-32 | Marriage date and place in 3D: on hover only (proposed), or always written along the line? | FR-42, graph design |
| OQ-33 | Distance of the camera when a person is focused (proposed: 120 units). | FR-44, graph design |
