# Software Design Document: force-graph view (second page, 3D)

Status: **Implemented.** The graph is a 3D network drawn with WebGL (`3d-force-graph`). The CI pipeline passes (typecheck, lint, tests, build and end-to-end), so the lock file and the pinned versions install. Decisions: the layout, bundle and export are **Decided** (OQ-29, OQ-30, OQ-31); the marriage text is on hover and in the person panel (OQ-32); the focus distance is 120 units (OQ-33); the list of people moves with the arrow keys (OQ-35). The people are spheres, not cards (FR-43). The spacing is set for a tree of about 200 people (OQ-27, first values). The browser checks in section 13 are still open.

## 1. Purpose
A second page shows the people and relations of the tree as a 3D force-directed network, drawn in WebGL with the library [`3d-force-graph`](https://github.com/vasturiano/3d-force-graph) (MIT licence, built on `three.js` and `d3-force-3d`). The graph is for seeing how relatives connect in space; the tree page remains the reference for reading the pedigree with full cards.

## 2. Scope
- In: a route `#/graph` (FR-41); the same views V1, V2 and V3 and the same data as the tree page; a sphere per person with its name beside it (FR-43); the same connection rules as the tree (FR-42); selection, camera focus on a person, a button back to the main person, orbit, zoom and pan (FR-44); an accessible list alternative with arrow-key navigation (FR-45, NFR-06); a separate bundle chunk (OQ-31); a PNG export of the canvas (OQ-30).
- Out (v1): the cards on the graph page (they stay on the tree page); editing; any new FamilySearch request beyond what the tree page already loads (FR-41); saving the layout or the camera position.

## 3. Data and connection rules
The graph is built from the same `FamilyView` the tree page uses (`src/tree`). No new data is loaded. The connection rules are the same as on the tree page (FR-42).

| Graph element | Source | Drawn as |
|---------------|--------|----------|
| Node | each `FamilyCard` (the person and their state) | sphere, coloured by gender, with the name written beside it (section 5) |
| Parent-child link | each `FamilyCouple` of kind `parents` to each child in `childIds` | line, 1 unit wide, in the line colour, from parent to child |
| Marriage link | each `FamilyCouple` of kind `union` between its two partners | line, 2.5 units wide, in the accent colour; the marriage date and place are shown when the user hovers it |
| Generation | `FamilyCard.row` (root 0, ancestors positive, descendants negative) | not a position: used only for the card data; the layout is free (OQ-29) |

The data mapping is in `src/graph/graphData.ts` (`toGraphData`, `nodeLines`). The node keeps the card, so the same notes and the same name are used as on the tree page.

## 4. Layout and spacing (free, OQ-29 decided; spacing OQ-27)
A free force simulation (the library's default, `d3-force-3d`) with four forces, in 3D:
1. **Link force:** each parent-child link has a target distance of **200 units**; the marriage link is shorter, **120 units**, so the partners sit close together.
2. **Couple force:** the two partners of a couple are pulled together by the marriage link.
3. **Charge:** people repel each other with a strength of **-300** (the library default is -30), so that unrelated people do not crowd each other.
4. **Collision:** a sphere collision force (`sphereCollisionForce` in `src/graph/collide.ts`) keeps two people at least `2 x 14 + 6` units apart. A closer pair is pushed apart along the line that joins them, by half the overlap each. The correction runs **4 passes per tick** and is applied to the positions, so it does not fade as the simulation cools. The check is O(passes · n²); culling (OQ-28) is the next step if it is too slow.

The simulation is allowed to cool for **at most 60 s** (`COOLDOWN_MS`). When it stops, the camera is moved to show the whole network (`zoomToFit`, 400 ms). Units are world units of the library, not pixels; the values are constants in `src/ui/ForceGraphCanvas.tsx`, so they can be tuned on a real tree.

There is no force towards a generation row. Ancestors may end up beside their descendants; the connection rules, not the position, carry the relations. The tree page keeps the ordered view.

## 5. Rendering
- Each person is a sphere in the library's default shape, coloured by gender: blue, pink or grey. The gender is also shown by the symbol in the label (NFR-06).
- The label is a text sprite written under the sphere: the gender symbol, the name and, for a repeated ancestor, the repeat symbol. A text sprite always faces the camera. A person with unexpected or unavailable data is drawn as a white sphere, and the note is written after the name. The state is shown by text and by the colour white, not by colour alone (NFR-06).
- Labels are not cut in 3D: a long name is written in full, and the hover text is the same name (TC-100).
- Links: a parent-child link is 1 unit wide in the line colour; a marriage link is 2.5 units wide in the accent colour. Both are straight lines, so the marriage is told apart by its width and colour.
- The background is transparent, so the page background shows through. Text, line and accent colours follow the theme (`--text`, `--line`, `--accent`), read again whenever the theme changes (FR-35).
- The scene is redrawn by the library; React does not re-render on each frame. The graph is a child component that owns the library instance and updates it only when the data changes.

## 6. Interaction
- **Camera:** the mouse orbits the network, the wheel zooms, and the library's pan controls move it. The camera is brought to show the whole network when the layout settles, and then left to the user.
- **Click on a person:** selects them and opens the details panel of the tree page (FR-16). The same selection is kept when the user switches to the tree page.
- **Focus on a person (FR-44):** a button at the top of the panel, on the right, moves the camera to stand **120 units** in front of the person (along the z axis, OQ-33) and looks at them, in 800 ms. The button is shown only while a person is selected.
- **Back to the main person (FR-44):** a button at the top left of the graph goes back to the root of the tree, the person who started the links. It uses the same focus, so it can be pressed again after the camera has moved away.
- **Hover:** a person shows the full name (the library's node label); a marriage line shows the date and place (the library's link label). In 3D the marriage date and place are on hover only (OQ-32). The person panel also lists each marriage with its spouse, date and place (`PersonPanel.tsx`, existing).
- **Keyboard and screen readers:** a WebGL canvas cannot be read by assistive technology. Every person is therefore also listed in an accessible list (FR-45). In the list, the **up and down arrow keys** move the focus to the previous or next person, **Home** and **End** go to the first and the last, and **Enter** or **Space** selects the focused person. The mouse selects as before (OQ-35, option 1: arrow keys on the list). Arrow-key moves on the canvas itself are not built.
- **Export:** a PNG of the canvas, saved as `family-graph.png` (OQ-30). It contains only the canvas, not the list or the panel. The scene is drawn again right before the canvas is read, in the same task: a WebGL canvas is cleared once a frame is shown, so reading it later gives a blank image (R-G10). The order is covered by a unit test (`ForceGraphCanvas.test.tsx`); the file itself is checked in the browser (section 13).

## 7. Module placement, bundle and dependency
| Layer | Change | Dependency rule |
|-------|--------|-----------------|
| `src/graph/` | pure functions: `FamilyView` to nodes and links; node text; the 3D collision force | imports `domain` and `tree` only |
| `src/ui/GraphScreen.tsx`, `ForceGraphCanvas.tsx` | the page and the library instance; the focus requests; the accessible list with arrow keys; the constants; the PNG export | `ui` may import `graph` and `tree` |
| `src/App.tsx` | route `#/graph`, loaded with `lazy()` | unchanged rules |
| `src/ui/TreeScreen.tsx` | link to the graph page | unchanged |

**Bundle (OQ-31 decided): separate chunk.** The graph page is loaded with a dynamic `import()` when the route is opened, so the tree page does not download the library or `three.js`. TC-91 checks the separation.

**Build size (pending decision).** The graph chunk is about 1.5 MB (about 400 kB gzipped), because of `three.js`, and the build warns that some chunks are larger than 500 kB. Two options are open, and neither is applied yet: raise the warning limit (`build.chunkSizeWarningLimit`), or split `three.js` into its own chunk (`manualChunks`). Either one is a decision for the author; until then, the build keeps the warning. The CI pipeline passes with the warning.

**Dependencies:**
- `3d-force-graph`, pinned to **1.76.3**. It brings `three.js` (any version from 0.118 to below 1.0) and `d3-force-3d` as its own dependencies. The pin is installed by the CI (`npm ci`), which only succeeds when the version exists.
- `three-spritetext`, pinned to **1.10.0** (MIT). It draws the labels as text sprites. Installed by the CI in the same way.
- `force-graph` (the 2D library) is **removed**: the graph is 3D.

**Lock file.** `package-lock.json` matches `package.json` on this branch: the CI installs it with `npm ci`, and the pipeline passes. Any later change to the dependencies needs the lock file regenerated in the same commit, either by `npm install` locally or by the `sync-lockfile.yml` workflow when it is committed.

## 8. Security and privacy
- The libraries are bundled, not loaded from a CDN, so the existing CSP (`script-src 'self'`) holds (`5-security/2-security-controls.md`). WebGL needs no network access.
- The graph makes no network request. It only uses the data already loaded (NFR-05).
- The libraries are third-party dependencies: they are covered by Dependabot and `npm audit` in CI, and their versions are pinned. Before adoption, check that the versions are maintained and that their licences (MIT) are accepted.

## 9. Accessibility (NFR-06)
A WebGL canvas is not readable by assistive technology, so the accessible list (FR-45) is the alternative. The list is in document order and can be operated with the keyboard: the arrow keys, Home and End move between people, and Enter or Space selects one. It selects the same person as a click on the canvas. The gender and the state of each person are in the label text, not only in the colour; the marriage date and place are in the hover text and in the person panel. The focus and back-to-main buttons are ordinary buttons with text labels.

## 10. Performance
- The graph must stay responsive with the first batch (proposed: 4 generations, up to 31 people in V1) and with V3. Measure with 300 and 1,000 people (TC-90).
- WebGL is heavier than a 2D canvas on weak devices; the simulation cools within 60 s at most, and the scene is redrawn only by the library.
- The collision force is O(passes · n²). If it is too slow at 1,000 people, add a spatial index for the collision (OQ-28).

## 11. Risks
| ID | Risk | Mitigation |
|----|------|------------|
| R-G1 | A free layout may place ancestors beside their descendants, and in 3D they may hide each other | The connection rules are the same; the tree page keeps the ordered view; the accessible list keeps the order; the camera can orbit and focus |
| R-G2 | A WebGL canvas is not accessible | Accessible list (FR-45) with arrow-key navigation (OQ-35) |
| R-G3 | A third-party library is abandoned or changes its API | Pinned versions; the library is used through one interface (`GraphHandle`) in `ForceGraphCanvas.tsx` |
| R-G4 | Text sprites are blurry on high-density screens | Labels are drawn at a fixed height; check on a high-density screen (TC-98) |
| R-G5 | A version pin does not exist on npm, or the lock file is out of sync | Resolved for this branch: the CI installs with `npm ci` and passes. Repeat the check after any dependency change |
| R-G6 | Long names overlap on dense graphs | Labels are sprites at fixed size and not cut (TC-100); the collision keeps the spheres apart in 3D; hover shows the full name |
| R-G7 | A larger spacing makes the graph too wide to see at once | Zoom to fit when the layout settles; orbit, zoom and the focus button; the tree page remains for the detailed reading |
| R-G8 | Parent-child and marriage lines look alike at a small size | Different width (1 and 2.5 units) and colour (line and accent); the marriage carries the date and place on hover and in the panel |
| R-G9 | WebGL is not available in the browser | The page shows the list of people (FR-45) and a message; the tree page is unaffected |
| R-G10 | The PNG export of a WebGL canvas comes out blank | Fixed in code: the scene is drawn right before the canvas is read (`8f44d4d`, unit test `9aaa88d`). Still to check in the browser (section 13) |
| R-G11 | The focus button moves the camera to a point where a person is hidden behind another | The camera stands 120 units in front and a little above; the user can orbit from there; the focus can be pressed again |
| R-G12 | The chunk of the graph is large, and the build warns about it | Section 7: a decision is pending (warning limit, or a separate chunk for `three.js`); the pipeline passes with the warning |

## 12. Open questions
| ID | Question | Status |
|----|----------|--------|
| OQ-27 | Distances of the link and couple forces, the charge strength, the collision radius and the cooldown, in 3D units. | **Decided for the first version:** 200 units parent-child, 120 units marriage, charge -300, collision radius 14 (minimum 34 units between centres), cooldown up to 60 s. Tune on a real tree of about 200 people |
| OQ-28 | Culling and a spatial index for the collision force: needed at 1,000 people, or not? | Open, decide after measuring (TC-90) |
| OQ-29 | Layout: generations forced into rows, or free? | **Decided: free force layout**, with the same connection rules |
| OQ-30 | Export from the graph page (PNG of the canvas). | **Decided: after the first implementation**; PNG implemented (section 6), with the blank-image fix (R-G10); the browser check is open |
| OQ-31 | Bundle: main, or separate chunk? | **Decided: separate chunk** (section 7) |
| OQ-32 | Marriage date and place in 3D: on hover only, or always written along the line? | **Decided: on hover only**, and also listed in the person panel with the spouse, date and place |
| OQ-33 | Distance of the camera when a person is focused. | **Decided: 120 units**; tune only after a look in the browser |
| OQ-34 | Build size: raise the chunk-size warning limit, or split `three.js` into its own chunk? (R-G12) | **Pending decision by the author**; the build keeps the warning until then. Proposed: raise the limit to 1600, because the chunk only loads on the graph page |
| OQ-35 | Keyboard navigation on the graph: arrow keys on the accessible list (option 1), or a transparent overlay on the canvas (option 2)? | **Decided: option 1**, arrow keys, Home and End on the list; the mouse keeps selecting as before |

## 13. Checks still open (browser)
- Spheres, labels and the gender symbol (TC-98); white spheres for unexpected and unavailable data (TC-99); long labels (TC-100).
- Camera focus and back to the main person (TC-102, TC-103).
- Marriage hover and line widths (TC-104, TC-105); the marriage in the person panel.
- Click on a canvas node (TC-88); the list with the arrow keys, Home, End, Enter and Space (TC-89).
- PNG export is not blank (R-G10, TC-80).
- Performance with 300 and 1,000 people (TC-90) and the separate chunk (TC-91).
