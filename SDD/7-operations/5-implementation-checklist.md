# Implementation checklist

What is still missing to implement, summarized from the SDD. Each item points to the SDD ID that owns it. Tick an item when its code, its test and its SDD status are all done.

Last updated after the merges of `feature/remove-relay`, `feature/request-chunks` and `feature/graph-3d-on-master`, with the CI passing on each one.

## 1. Verification and setup
- [x] The pipelines pass (typecheck, lint, tests, build and end-to-end) on the merged branches.
- [x] `package-lock.json` regenerated for the 3D graph; the pinned versions (`3d-force-graph` 1.76.3, `three-spritetext` 1.10.0) install with `npm ci`.
- [ ] Spike (CORS): check that a page on `github.io` can call `www.familysearch.org` with the access token. Owner: SDD README, action A2; risk R-02 in the architecture document. Needs a real network check.
- [ ] Credentials and personal data in `SDD/8-attachments/examples.md`: remove from the repository and from the history. Owner: the author, action A3.
- [ ] `.github/workflows/deploy.yml`: remove `VITE_FS_LOGIN_URL` from the build (pending by request; see deploy, section 1).

## 2. Features
- [x] Families button for parent families (FR-19): built, with preloading in chunks of 50 (D2, R-09), the button in every view (D1), the position label (D3) and the message for a family with no parents (D4). Plan and tests: `4-design/8-parent-families-button.md`, `6-tests/7-parent-families.md`.
- [x] Arrow-key navigation on the graph page: the list of people moves with the up and down arrows, Home and End; Enter or Space selects; the mouse keeps working (OQ-35, option 1). Browser check still open (TC-89).
- [x] "Copy diagnostics" button (no personal data). Monitoring, section 2; ADR-18.
- [ ] Culling and a spatial index for the graph collision force (1,000 people). OQ-28; TC-90. Blocked by measurement: needs the graph running with 1,000 people.
- [x] Placeholders without a card for unknown parents: not built, by decision the unavailable card is used instead (ADR-16). TC-21 is still open as a test case of the unavailable card; FR-11 is removed.

## 3. Decisions
- [ ] OQ-27: tune the distances, the charge and the collision radius on a real tree of about 200 people.
- [x] OQ-32: marriage date and place on hover only, and listed in the person panel.
- [x] OQ-33: camera distance when a person is focused: 120 units.
- [ ] OQ-34: build size warning. Pending the author's choice between no warning and a limit of 1600 (the current configuration).
- [x] OQ-35: keyboard navigation on the graph: arrow keys on the list (option 1).
- [x] R-G10: the PNG export draws the scene right before it reads the canvas (`8f44d4d`). Browser check still open (TC-80).
- [x] D1 of the parent families plan: the parents button is shown in every view.
- [x] D4 of the parent families plan: the message for a parent family with no parents is built (TC-112).
- [ ] R-09: measure the extra requests of the parents preload on a real tree. The requests are already sent in chunks of 50; the measurement decides whether the chunk size stays.

## 4. Browser checks not done (tests exist as open cases)
- [ ] Tree: full keyboard walkthrough (TC-50); axe on V1, V2, V3 (TC-51); 360 px screens (TC-56); pan and zoom with 1,000 people (TC-59); contrast (TC-64).
- [ ] Parents button: placement with long names and keyboard use (TC-110); the button in V2 and V3 (TC-111).
- [ ] Token flow: session end and new token keeping the view (TC-07); cancel by the interface (TC-44); request count when switching views (TC-27); pause during "load all" (TC-58).
- [ ] Graph (3D): sphere and label drawing (TC-98, TC-99, TC-100); camera focus and back-to-main (TC-102, TC-103); marriage hover and line style (TC-104, TC-105); click on a canvas node (TC-88); the list with the arrow keys, Home, End, Enter and Space (TC-89); PNG export is not blank (R-G10, TC-80); performance with 300 and 1,000 people (TC-90); separate chunk (TC-91).
- [ ] Exports: PNG and PDF downloads in the browser (TC-80).
- [ ] Dark theme contrast (TC-77).
- [ ] Measurements never done: time to the first card (NFR-01), time of the first batch (NFR-02), browser compatibility (NFR-07).

## 5. Documentation still to finish
- [x] ADR statuses: ADR-04 to ADR-09 say "Implemented" where the code exists (architecture vision, section 4).
- [x] ADRs for the missing decisions: ADR-13 to ADR-19.
- [x] UI spec (section 1.1) and data model: the parents button, the family with no parents and the `parentFamilies` field are documented.
- [ ] Scaffold checklist (`7-operations/4-scaffold-checklist.md`): no item is ticked, including the ones already done. Not reviewed yet.
- [ ] `3-interfaces.md`: move the diagram out of the Markdown (action A6; about 314 kB of base64). Needs a manual step: the image has to be extracted from the file.
- [ ] Test strategy: the main table (`2-test-cases.md`) needs a review against the latest phases of the parent families and the 3D graph.

## 6. Code merged
- [x] The relay, the Google sign-in and the login address were removed (`feature/remove-relay`).
- [x] The 3D graph is on `master` (`feature/graph-3d-on-master`): `3d-force-graph` and `three-spritetext` in, `force-graph` out, the collision force in 3D, and the spacing and overlap values.
- [x] The 2D box collision force was removed with the 2D graph.
- [x] The request chunks (`feature/request-chunks`, #38) are on `master`.
- [x] The tests of `ConfigError`, `ErrorBoundary`, `download`, `usePanZoom`, `exportImage` and `ForceGraphCanvas` are on `master`.
- [ ] Overlap check in the browser: with the 3D graph on `master`, confirm that nodes do not stack (TC-98, TC-100).

## 7. CI and repository settings
- [ ] Pin third-party GitHub Actions by commit SHA; least-privilege `permissions:` per job (security controls, section 3).
- [ ] Protect `master` (required reviews and checks).
- [ ] Enable secret scanning and push protection.
- [ ] GitHub Pages source set to GitHub Actions; `github-pages` environment created.
- [ ] Repository variables `VITE_BASE_PATH` and `VITE_FS_API_BASE` set; remove the login variable.

## 8. Out of scope
- The favicon: the FamilySearch artwork cannot be used as a favicon under its brand rules; no favicon was added to the app.
- The login with a phone: the token form needs a computer to obtain the token. Whether to change the help text or to open OAuth is the author's decision.
