# Plan: families button for parent families (FR-19)

Status: **Implemented in phases 1 to 3** on branch `feature/remove-relay`, with two deviations and one open item, listed in section 9. The decisions D1 to D5 were approved by the author.

## 1. Current state (read from the code, before the change)
- `buildFamilyView` (`src/tree/family.ts`) drew each person's parents from `preferredCouple(parentSets)` only. The other parent sets were never drawn.
- The spouse families had the whole mechanism: `FamilyChoices`, `spouseFamilies()`, and the owner card carries `families: { shown, total }`. `TreeCanvas` drew the crossed-arrows button from `card.families`.
- In V1 the ancestor builder (`buildAncestorTree`) loaded the parents of each person from the preferred couple only.
- In V2 and V3 the relatives got their details (`withDetails`, `extendToV3`), so their `parentSets` were known, but not the parents of the other sets.

## 2. Decisions (approved)
| ID | Question | Decision |
|----|----------|----------|
| D1 | In which views does the button appear? | Planned: V2 and V3 first; in V1 only when the alternate parents are known. **Implemented differently, see section 9.** |
| D2 | Are the alternate parents loaded in advance, or on the first press? | On press. The parents of the chosen set are drawn at once as light cards, then their details load, one request each. |
| D3 | Where is the button, and what does it look like? | Top-left of the card; the crossed-arrows symbol with the count; label "Show another parent family (2 of 3)". |
| D4 | Which card gets the button? | A card whose person has two or more parent sets. A set with no parents on record still counts as a family. **Its message is not built yet, see section 9.** |
| D5 | Does the preferred parent set stay the default? | Yes (FR-19); the button cycles from there and wraps around. |

## 3. Design (as built)
- **Model:** `FamilyCard.parentFamilies?: { shown, total }`, separate from `families`.
- **Choices:** `ParentChoices` (person id to the index of the parent set) in `useFamilyTree`.
- **Builder:** `buildFamilyView(tree, level, choices, parentChoices)`; a person with several sets gets the count; without a choice the preferred set is drawn.
- **Loading on press:** `cycleParentFamilies` adds the parents of the chosen set as light cards, then loads each one's details, once, from the cache when known. A parent that fails keeps its light card (FR-33).
- **Canvas:** the parents button, top-left, disabled while `parentBusy`.

## 4. Phases
1. Model and builder (`f4adac1`), tests in `family.parentFamilies.test.ts`.
2. Loading on press (`580900d`), tests in `useFamilyTree.parents.test.tsx`.
3. Canvas (`5596841`) and labels (`22ad177`), tests in `TreeCanvas.parentFamilies.test.tsx`.
4. Documents: this file, `6-tests/7-parent-families.md`, FR-19, ADR-15, the UI spec, the data model, flow F3 and the checklist.

## 5. Acceptance criteria (status)
- A person with several parent sets shows the preferred one by default (FR-19): built.
- The button appears only on a card with two or more parent sets: built; in every view (see section 9).
- Each press shows the next set and its count; the cycle wraps around: built.
- A press loads at most one request per parent of that set, and nothing else: built.
- The spouse families button keeps working as before: unchanged.
- Keyboard: the button is focusable with a text label: built; the visible focus and the long-name check are open (TC-110).
- No personal data is logged; a parent that fails stays a light card (FR-33): built.

## 6. Risks
| ID | Risk | Status |
|----|------|--------|
| P-1 | Cycling moves the parents above a child | Accepted; the label gives the position. |
| P-2 | A press triggers requests on a large tree | Limited to the parents of the chosen set, once each. |
| P-3 | The button overlaps a long name | Open: check in the browser (TC-110). |
| P-4 | The same person in two parent sets (pedigree collapse) | The repeated marker (TC-22) still applies. |
| P-5 | V1 ancestors of an alternate set are not loaded | Now handled on press (see section 9). |

## 7. Not in scope
- Choosing a parent set in V1 by loading a whole alternate ancestry.
- Editing or reordering parent sets.
- Showing the parent sets on the graph page.

## 8. Files
- `src/domain/family.ts`, `src/tree/family.ts`, `src/ui/useFamilyTree.ts`, `src/ui/TreeCanvas.tsx`, `src/ui/TreeScreen.tsx`, `src/i18n/locales/en.json`, `pt-BR.json`, and their tests.

## 9. Deviations and open items
- **D1 (deviation):** the button is shown in every view when a person has two or more parent families, not only in V2 and V3, and not in V1 only when the alternate parents are known. Reason: the count needs only the person's own parent sets, which are known for every drawn person, and the request is made only on press. **To confirm:** keep this behaviour (recommended, no request without the user's action), or restore the plan. Test: TC-111 (open).
- **D4 (partly open):** a chosen parent family with no parents on record is drawn without a card and without a message. The message is not built. Test: TC-112 (open).
- **P-5:** the alternate parents of V1 are loaded on press, as in every view.
