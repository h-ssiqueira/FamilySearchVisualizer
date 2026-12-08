# Test cases: parent families (FR-19)

This file closes the parent part of TC-13 and TC-81 in `2-test-cases.md`. It records the parents button built in phases 1 to 3 (plan: `4-design/8-parent-families-button.md`). The spouse part of TC-81 is unchanged.

**Closes:**
- TC-13 (parent part): a person with two parent families keeps both in the model, and the view draws the chosen one.
- TC-81 (parent part): the parents button shows its position, calls the handler with the person and the count, and waits while the parents load.

**Deviations from the approved plan, to confirm:**
- D1: the parents button is shown in every view (V1, V2 and V3) when a person has two or more parent families. The plan said V1 only when the alternate parents were already loaded. The implementation loads them on the first press, so no request is made without the user's action.
- D4 (partly): a chosen parent family with no parents on record is drawn without a card and without a message. The message "no parents are recorded" is not built yet (TC-112, open).

```gherkin
Feature: Parent families of a person (FR-19)

  @TC-13 @TC-81 @FR-19 @unit
  Scenario: The preferred parent family is drawn by default, and the view says how many there are
    Given a person with two parent families, the first one preferred
    When the view is built
    Then the preferred parent family is drawn
    And the card shows that there are two parent families, the first one shown
    # covered by: src/tree/family.parentFamilies.test.ts

  @TC-107 @FR-19 @unit
  Scenario: The chosen parent family is drawn, and the choice wraps around after the last one
    Given a person with two parent families
    When the parents button chooses the second one, and then the choice wraps around
    Then the second family is drawn, then the first again
    # covered by: src/tree/family.parentFamilies.test.ts

  @TC-108 @FR-19 @NFR-02 @integration
  Scenario: Choosing a parent family loads its parents once, and never again when cycling
    Given the parents of the chosen family are not yet on the tree
    When the user presses the parents button, and cycles back and forth
    Then the parents are requested once each
    And the family is drawn with its parents
    # covered by: src/ui/useFamilyTree.parents.test.tsx

  @TC-109 @FR-19 @FR-33 @integration
  Scenario: A parent that cannot be loaded keeps its light card
    Given a parent of the chosen family fails to load with a transient error
    When the user presses the parents button
    Then the family is still drawn
    And the parent keeps a light card, and the session is not ended
    # covered by: src/ui/useFamilyTree.parents.test.tsx

  @TC-81 @FR-19 @component
  Scenario: The parents button shows its position and calls the handler with the person and the count
    Given a card of a person with two parent families, the first shown
    When the card is shown and the parents button is pressed
    Then the button is labelled with its position (1 of 2)
    And the handler receives the person and the count 2
    And a card with a single parent family has no parents button
    And the button is disabled while the parents load
    # covered by: src/ui/TreeCanvas.parentFamilies.test.tsx

  @TC-110 @FR-19 @NFR-06 @e2e @open
  Scenario: The parents button does not cover a long name, and works with the keyboard
    Given a card with a long name and two parent families
    When the card is shown in a browser, and the user reaches the button with the keyboard
    Then the button does not cover the name and is operated with Enter
    # open: check in the browser (plan risk P-3)

  @TC-111 @FR-19 @open
  Scenario: In V1 the parents button appears only when the alternate parents are already known
    Given a person with two parent families in the direct line
    When the tree is shown in V1 before any press
    Then the parents button is not shown
    # open: deviation D1 is recorded above; this scenario is the approved behaviour, not the implemented one

  @TC-112 @FR-19 @component @open
  Scenario: A chosen parent family with no parents on record says so
    Given a person whose second parent family has no parents on record
    When the user chooses that family with the parents button
    Then a message says that no parents are recorded for this family
    # open: deviation D4 is recorded above; not built yet
```
