# Test cases: parent families (FR-19)

This file records the parents button (plan: `4-design/8-parent-families-button.md`). It closes the parent part of TC-13 and TC-81 in `2-test-cases.md`. The spouse part of TC-81 is unchanged.

**Closes:**
- TC-13 (parent part): a person with two parent families keeps both in the model, and the view draws the chosen one.
- TC-81 (parent part): the parents button shows its position, calls the handler with the person and the count, and waits while the parents load.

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
  Scenario: The parents of every parent family are loaded in advance, once each
    Given a tree with a person who has two parent families, the second one not yet loaded
    When the tree is ready
    Then the parents of the second family are requested once each, in advance
    And cycling between the families does not request them again
    # covered by: src/ui/useFamilyTree.parents.test.tsx

  @TC-113 @FR-19 @unit
  Scenario: Only the family chosen is drawn, and going back removes the other family's cards
    Given the parents of the second family are loaded in advance
    When the family is not chosen, then it is chosen, then the choice goes back to the first
    Then the second family's cards are not drawn until it is chosen
    And they are removed again when the choice goes back
    # covered by: src/ui/useFamilyTree.parents.test.tsx

  @TC-109 @FR-19 @FR-33 @integration
  Scenario: A parent that cannot be loaded keeps its light card
    Given a parent of the second family fails to load with a transient error
    When the family is chosen
    Then the family is still drawn, and the session is not ended
    And the parent keeps a light card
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

  @TC-112 @FR-19 @component @unit
  Scenario: A parent family with no parents on record says so
    Given a person whose second parent family has no parents on record
    When the user chooses that family with the parents button
    Then a message says that no parents are recorded for this family
    And the family is marked as empty in the view
    # covered by: src/tree/family.parentFamilies.test.ts, src/ui/TreeCanvas.parentFamilies.test.tsx

  @TC-111 @FR-19 @unit @open
  Scenario: The parents button is shown in every view when a person has two or more parent families
    Given a person with two parent families in the direct line
    When the tree is shown in V1, V2 and V3
    Then the parents button is shown on that person's card in each view
    # V1 is covered by src/tree/family.parentFamilies.test.ts; V2 and V3 are open: check in the browser (decision D1, approved)

  @TC-110 @FR-19 @NFR-06 @e2e @open
  Scenario: The parents button does not cover a long name, and works with the keyboard
    Given a card with a long name and two parent families
    When the card is shown in a browser, and the user reaches the button with the keyboard
    Then the button does not cover the name and is operated with Enter
    # open: check in the browser (plan risk P-3)
```
