# Plan: families button for parent families (FR-19)

Status: **Implemented** on branch `feature/remove-relay`. The decisions were approved by the author; D2 was changed by the author to preloading, and that change is built. The deviations and open items are in section 9.

## 1. Current state (read from the code, before the change)
- `buildFamilyView` (`src/tree/family.ts`) drew each person's parents from `preferredCouple(parentSets)` only. The other parent sets were never drawn.
- The spouse families had the whole mechanism: `FamilyChoices`, `spouseFamilies()`, and the owner card carries `families: { shown, total }`. `TreeCanvas` drew the crossed-arrows button from `card.families`.
- In V1 the ancestor builder (`buildAncestorTree`) loaded the parents of each person from the preferred couple only.
- In V2 and V3 the relatives got their details (`withDetails`, `extendToV3`), so their `parentSets` were known, but not the parents of the other sets.

## 2. Decisions
| ID | Question | Decision |
|----|----------|----------|
| D1 | In which views does the button appear? | **Every view** (V1, V2 and V3) when a person has two or more parent families. The author approved this. It was first planned for V2 and V3 only. |
| D2 | Are the alternate parents loaded in advance, or on the first press? | **In advance.** The author chose preloading. Once the tree is ready, the parents of every parent family of the people on the tree are loaded, one request each, from the cache when known. The family shown is drawn from what is loaded. |
| D3 | Where is the button, and what does it look like? | Top-left of the card; the crossed-arrows symbol with the count; label "Show another parent family (2 of 3)". Approved. |
| D4 | Which card gets the button, and what happens to a family with no parents? | A card whose person has two or more parent sets. A family with no parents on record counts as a family, and shows the message "No parents are recorded for this family." when it is the one shown. Approved and built. |
| D5 | Does the preferred parent set stay the default? | Yes (FR-19): the preferred set is shown first; the button cycles from there and wraps around. |

## 3. Design (as built)
- **Model:** `FamilyCard.parentFamilies?: { shown, total, empty? }`, separate from `families`. `empty` is set when the family shown has no partner on record.
- **Choices:** `ParentChoices` (person id to the index of the parent set) in `useFamilyTree`.
- **Builder:** `buildFamilyView(tree, level, choices, parentChoices)`; a person with several sets gets the count; without a choice the preferred set is drawn.
- **Preloading (D2):** once the ancestors are loaded, the parents of every parent family of the people on the tree are placed as light cards, then their details load, one request each. Parents already on the tree or already being loaded are skipped.
- **Visibility:** only the parents of the family shown for each person are drawn. The other families stay in the cache, so going back to a family removes the other one's cards.
- **Canvas:** the parents button, top-left, disabled while `parentBusy`; the message for an empty family, below the button.

## 4. Phases
1. Model and builder (`f4adac1`), tests in `family.parentFamilies.test.ts`.
2. Loading on press (`580900d`), then the fix that removes the other family's cards and the preload (`73861e8`, `ee71715`), tests in `useFamilyTree.parents.test.tsx`.
3. Canvas (`5596841`), labels (`22ad177`), the empty family's message (`b0f2bca`, `c4f7d9c`), tests in `TreeCanvas.parentFamilies.test.tsx`.
4. Documents: this file, `6-tests/7-parent-families.md`, FR-19, ADR-15, the UI spec, the data model, flow F3 and the checklist.

## 5. Acceptance criteria (status)
- A person with several parent sets shows the preferred one by default (FR-19): built.
- The button appears only on a card with two or more parent sets, in every view (D1): built.
- Each press shows the next set and its count; the cycle wraps around: built.
- The parents of every parent family are loaded in advance, one request per parent, and nothing else: built (D2).
- A family with no parents on record says so when it is the one shown (D4): built.
- The spouse families button keeps working as before: unchanged.
- Keyboard: the button is focusable with a text label: built; the visible focus and the long-name check are open (TC-110).
- No personal data is logged; a parent that fails stays a light card (FR-33): built.

## 6. Risks
| ID | Risk | Status |
|----|------|--------|
| P-1 | Cycling moves the parents above a child | Accepted; the label gives the position. |
| P-2 | Preloading adds requests on a large tree, for every person with two or more parent families | Accepted by the author (D2); one request per parent, cached. Measure on a real tree (TC-90 style). |
| P-3 | The button overlaps a long name | Open: check in the browser (TC-110). |
| P-4 | The same person in two parent sets (pedigree collapse) | The repeated marker (TC-22) still applies. |
| P-5 | V1 ancestors of an alternate set are not loaded | Resolved by the preload (D2). |

## 7. Not in scope
- Editing or reordering parent sets.
- Showing the parent sets on the graph page.
- Loading the alternate ancestry beyond the parents of the families of the people on the tree (no ancestors of the alternate parents).

## 8. Files
- `src/domain/family.ts`, `src/tree/family.ts`, `src/ui/useFamilyTree.ts`, `src/ui/TreeCanvas.tsx`, `src/ui/TreeScreen.tsx`, `src/i18n/locales/en.json`, `pt-BR.json`, and their tests.

## 9. Deviations and open items
- **D1 (resolved):** approved as implemented: every view.
- **D2 (changed by the author):** from "on press" to "in advance". Built.
- **D4 (resolved):** the message is built.
- **Fixed in this phase:** after going back to a family, the cards of the other family stayed on the canvas. They are removed now.
- **Open:** the visible focus and the long-name check of the button in the browser (TC-110); the check of the button in V2 and V3 in the browser (TC-111).
