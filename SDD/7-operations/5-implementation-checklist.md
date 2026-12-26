# Implementation checklist

What is still missing to implement, summarized from the SDD. Each item points to the SDD ID that owns it. It is a working list: tick an item when its code, its test and its SDD status are all done. Reviewed on branch `feature/remove-relay`; the graph items refer to `feature/graph-3d`, which is not merged yet.

## 1. Before any merge (verification)
- [ ] Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` and `npm run test:e2e`, and fix the errors. Nothing has been run end to end yet (all branches). Watch for the type points of the parent families code: `preferredCouple` and its parameter types in `src/tree/family.ts` and `src/ui/useFamilyTree.ts`, and the new `empty` field of `FamilyChoice`.
- [ ] Regenerate `package-lock.json` in `feature/graph-3d` (`3d-force-graph` and `three-spritetext` added, `force-graph` removed). Procedure: design 7, section 7; workflow `sync-lockfile.yml` is not committed yet (blocked: the GitHub connector could not write it).
- [ ] Confirm the exact pins on npm: `3d-force-graph` 1.76.3, `three-spritetext` 1.10.0 (graph-3d), `force-graph` 1.51.4 (master). Command: `npm view <package> version`. Needs npm access, which the review environment does not have.
- [ ] Spike (CORS): check that a page on `github.io` can call `www.familysearch.org` with the access token. Owner: SDD README, action A2; risk R-02 in the architecture document. Needs a real network check.
- [ ] Credentials and personal data in `SDD/8-attachments/examples.md`: remove from the repository and from the history. Owner: the author, action A3.
- [ ] `.github/workflows/deploy.yml`: remove `VITE_FS_LOGIN_URL` from the build (pending by request; see deploy, section 1).

## 2. Features not implemented
- [x] Families button for parent families (FR-19): built in phases 1 to 5 (`f4adac1`, `580900d`, `5596841`, `22ad177`, `73861e8`, `b0f2bca`, `c4f7d9c`), with tests, plan, ADR-15 and flows F3. Decisions D1 to D5 are resolved: the button is shown in every view (D1), the parents are preloaded (D2), the position label is in place (D3), and a family with no parents shows a message (D4).
- [ ] Arrow-key navigation between people on the graph page. FR-45, NFR-06; TC-89 (keyboard part). **Blocked by a decision:** option 1 (arrow keys on the list) or option 2 (a transparent overlay on the canvas).
- [x] "Copy diagnostics" button (no personal data). Monitoring, section 2; ADR-18. Built in this branch, with tests (`ErrorBoundary.test.tsx`, `diagnostics.test.ts`).
- [ ] Culling and a spatial index for the graph collision force (1,000 people). OQ-28; TC-90. **Blocked by measurement:** needs the graph running with 1,000 people.
- [x] Placeholders without a card for unknown parents: not built, by decision the unavailable card is used instead (ADR-16). TC-21 is still open as a test case of the unavailable card; FR-11 is removed.

## 3. Decisions still open (the author decides)
- [ ] OQ-27: tune the distances, the charge and the collision radius on a real tree of about 200 people.
- [ ] OQ-32: marriage date and place on hover only, or always visible in 3D.
- [ ] OQ-33: camera distance when a person is focused (120 units, proposed).
- [ ] OQ-34: raise the chunk-size warning limit, or split `three.js` into its own chunk.
- [ ] R-G10: check that the PNG export of the WebGL canvas is not blank; if it is, fix or remove the button. Needs a browser.
- [x] D1 of the parent families plan: the parents button is shown in every view (approved).
- [x] D4 of the parent families plan: the message for a parent family with no parents on record is built (TC-112).
- [ ] R-09: measure the extra requests of the parents preload on a real tree; limit the preload if the measurement requires it.

## 4. Browser checks not done (tests exist as open cases)
- [ ] Tree: full keyboard walkthrough (TC-50); axe on V1, V2, V3 (TC-51); 360 px screens (TC-56); pan and zoom with 1,000 people (TC-59); contrast (TC-64).
- [ ] Parents button: placement with long names and keyboard use (TC-110); the button in V2 and V3 (TC-111).
- [ ] Token flow: session end and new token keeping the view (TC-07); cancel by the interface (TC-44); request count when switching views (TC-27); pause during "load all" (TC-58).
- [ ] Graph (3D): sphere and label drawing (TC-98, TC-99, TC-100); camera focus and back-to-main (TC-102, TC-103); marriage hover and line style (TC-104, TC-105); click on the canvas (TC-88); list with the keyboard (TC-89); performance with 300 and 1,000 people (TC-90); separate chunk (TC-91).
- [ ] Graph (2D, `master`): view level kept between the two pages (TC-84); no new requests when switching (TC-85).
- [ ] Exports: PNG and PDF downloads in the browser (TC-80).
- [ ] Dark theme contrast (TC-77).
- [ ] Measurements never done: time to the first card (NFR-01), time of the first batch (NFR-02), browser compatibility (NFR-07).

## 5. Documentation still to finish
- [x] ADR statuses: ADR-04 to ADR-09 now say "Implemented" where the code exists (architecture vision, section 4).
- [x] ADRs for the missing decisions: the graph page (ADR-13), the flexible card width (ADR-14), the families buttons (ADR-15), the removal of placeholders (ADR-16), the PNG and PDF without a library (ADR-17), the diagnostics (ADR-18) and telemetry (ADR-19).
- [ ] Scaffold checklist (`7-operations/4-scaffold-checklist.md`): no item is ticked, including the ones already done. Not reviewed in this pass.
- [ ] `3-interfaces.md`: move the diagram out of the Markdown (action A6; about 314 kB of base64). Needs a manual step: the image has to be extracted from the file.
- [x] UI spec (section 1.1) and data model: the parents button, the family with no parents and the `parentFamilies` field are documented.
- [ ] Test strategy: the graph and login cases are described in the complementary files; the main table (`2-test-cases.md`) is updated on this branch.

## 6. Code and tests to bring together after the merges
- [ ] **Overlap fix (2D graph).** The correction that keeps the circles apart (4 collision passes per tick, direct position correction, a 120 px label box, cooldown up to 60 s) exists only in `feature/graph-3d` (and in `feature/graph-spacing`, whose merge state on `master` is not confirmed). This branch and `master` still have the older box force, whose correction fades as the simulation cools, so overlaps can remain. Merge `feature/graph-3d`, or port the fix, before relying on the 2D graph.
- [ ] **Tests written in `feature/graph-3d` (commit `a1d6679`), not in this branch:** `ConfigError`, `download`, `usePanZoom`, `exportImage` and `ForceGraphCanvas`. `ErrorBoundary` tests were rewritten here (they now cover the copy button), so the `feature/graph-3d` version of that file will conflict when merged: keep this one. Run all of them once merged.
- [ ] `boxCollisionForce` (2D collision) is removed only in `feature/graph-3d`. It stays in `master` until the 3D graph is merged; then the module design (section 3) must stop listing it.
- [ ] `force-graph` (2D) is removed when the 3D graph is merged.
- [ ] The relay (`relay/`, `src/relay/`) and the Google sign-in are removed only in `feature/remove-relay`; `feature/graph-3d` still has them until the branches are integrated.

## 7. Merge order and conflicts
- [ ] Merge `feature/remove-relay` into `master` first (it removes the relay, the Google sign-in and the login address).
- [ ] Then rebase or merge `feature/graph-3d` on the updated `master`. Expected conflicts: FR, README, `CLAUDE.md`, the test case table, the glossary, the `LoginScreen` and its tests, `App.tsx`, `services.ts`, the configuration, the translation catalogs and `ErrorBoundary.test.tsx`.
- [ ] After the merge, regenerate the lock file and run every check in section 1.

## 8. CI and repository settings
- [ ] Pin third-party GitHub Actions by commit SHA; least-privilege `permissions:` per job (security controls, section 3).
- [ ] Protect `master` (required reviews and checks).
- [ ] Enable secret scanning and push protection.
- [ ] GitHub Pages source set to GitHub Actions; `github-pages` environment created.
- [ ] Repository variables `VITE_BASE_PATH` and `VITE_FS_API_BASE` set; remove the login variable.
