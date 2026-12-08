# Plan: families button for parent families (FR-19)

Status: **Proposed.** No code yet. The decisions in section 2 are the author's; the defaults are the recommended ones. This plan covers the part of FR-19 that is still missing: the spouse families are implemented (OQ-23, OQ-25); the other parent sets of a person are not selectable.

## 1. Current state (read from the code)
- `buildFamilyView` (`src/tree/family.ts`) draws each person's parents from `preferredCouple(parentSets)` only. The other parent sets are never drawn.
- The spouse families have the whole mechanism: `FamilyChoices` (a map from person id to an index), `spouseFamilies()` (shows the chosen union), and the owner card carries `families: { shown, total }`. `TreeCanvas` draws the crossed-arrows button from `card.families`.
- In V1 the ancestor builder (`buildAncestorTree`) loads the parents of each person from the preferred couple only. The parents of the other parent sets are not loaded.
- In V2 and V3 the relatives get their details (`withDetails`, `extendToV3`), so their `parentSets` are known: the other parent sets of a relative are available without a new request, but not the parents of those sets.

## 2. Decisions needed (author)
| ID | Question | Recommended default |
|----|----------|---------------------|
| D1 | In which views does the button appear? | **V2 and V3 first**; in V1 only when the alternate parents are already loaded. Keeps V1 request count unchanged. |
| D2 | Are the alternate parents loaded in advance, or on the first press? | **On press.** The press loads the parents of the chosen set (one request per parent), then redraws. No requests unless the user asks. |
| D3 | Where is the button, and what does it look like? | **Top-left** of the card (the spouse button stays top-right), the same crossed-arrows symbol with the count, and its own label: "Show another parent family (2 of 3)". |
| D4 | Which card gets the button? | Only a card whose person has **two or more parent sets**. A set with no parents on record still counts as a family, and shows the "no parents recorded" message when chosen. |
| D5 | Does the preferred parent set stay the default? | Yes (FR-19): the preferred set is shown first; the button cycles from there, wrapping around. |

## 3. Design
**Data model.** `FamilyCard` gets a second, separate field `parentFamilies?: { shown: number; total: number }`. The spouse `families` field is not reused, because a card can have both kinds of family at once.

**Choices.** A new `ParentChoices = ReadonlyMap<PersonId, number>` (person id to the index of the parent set), kept next to `FamilyChoices` in `useFamilyTree`. Cycling it resets nothing else.

**Builder.** `buildFamilyView(tree, level, choices, parentChoices, knownPersons?)`:
- the parent set of each node is `parentSets[parentChoices.get(id) ?? preferredIndex]`;
- `knownPersons` is an optional map of persons loaded on press, merged with the tree's nodes, so the alternate parents can be drawn without changing `buildAncestorTree`;
- when a person has two or more sets, the owner card gets `parentFamilies`.

**Loading on press (D2).** `useFamilyTree.cycleParentFamilies(id, total)` advances the choice. If the chosen set's parents are not known, it loads them through the cached `PersonSource` (one request per parent, errors handled as FR-33), stores them in `knownPersons`, and only then redraws. While they load, the button shows a busy state.

**Canvas.** `TreeCanvas` draws a second button, top-left, from `card.parentFamilies`, with `onCycleParentFamilies`. The two buttons never share a corner.

## 4. Phases (each one with its tests, in its own commit)
1. **Model and builder.** Add `parentFamilies` and `ParentChoices`; make `buildFamilyView` honour the choice; keep the default (preferred) unchanged. Tests: a person with two parent sets shows the preferred set by default, the chosen set after a choice, and wraps around; a single set shows no button.
2. **Loading on press.** `knownPersons` and `cycleParentFamilies` in `useFamilyTree`; errors per parent (FR-33); a parent set with no parents shows the empty message. Tests: one request per parent, cache reuse, a failed parent keeps its card.
3. **Canvas.** The top-left button, its label and its busy state; the spouse button is untouched. Tests: the button appears only with two or more sets; the label gives the position; the handler is called.
4. **Documents.** FR-19 (parent families built), TC-13 and TC-81 (parent part closed), ADR-15 (status), UI spec section 1.1 (the new state), data model (`parentFamilies`), flows F3 (the choice of a parent set), checklist section 2.

## 5. Acceptance criteria
- A person with several parent sets shows the preferred one by default (FR-19).
- The button appears only on a card with two or more parent sets, in V2 and V3 (and in V1 when the alternate parents are already known).
- Each press shows the next parent set and its count; the cycle wraps around.
- A press loads at most one request per parent of that set, and nothing else.
- The spouse families button keeps working as before (TC-81 spouse part).
- Keyboard: the button is focusable, has a text label, and its focus is visible (NFR-06).
- No personal data is logged; a parent that fails stays a light card (FR-33).

## 6. Risks
| ID | Risk | Mitigation |
|----|------|------------|
| P-1 | Cycling moves the parents above a child, which can confuse the user | The label shows the position (2 of 3); the layout keeps the same rules (FR-28) |
| P-2 | A press triggers requests on a large tree | One request per parent of the chosen set; cache reuse; no pre-loading (D2) |
| P-3 | The button overlaps a long name at the top-left | Names are truncated at 360 px (OQ-22); check in the browser (open) |
| P-4 | The same person is in two parent sets (pedigree collapse) | The repeated marker (TC-22) still applies; the second occurrence is drawn once |
| P-5 | V1 ancestors of an alternate set are not loaded | D1: V1 shows the button only when they are known; the builder is not changed |

## 7. Not in scope
- Choosing a parent set in V1 by loading a whole alternate ancestry (would change the builder and the request budget of TC-53).
- Editing or reordering parent sets.
- Showing the parent sets on the graph page (the graph follows the same view; no button there).

## 8. Files that change (expected)
- `src/domain/types.ts`: `FamilyCard.parentFamilies`.
- `src/tree/family.ts`: `ParentChoices`, the honour of the choice, `knownPersons`.
- `src/ui/useFamilyTree.ts`: parent choices, `cycleParentFamilies`, the loading on press.
- `src/ui/TreeCanvas.tsx`, `src/ui/TreeScreen.tsx`: the button and its wiring.
- `src/i18n/locales/en.json` and `pt-BR.json`: the label of the button.
- New tests next to each file; e2e only if the browser check needs it.
