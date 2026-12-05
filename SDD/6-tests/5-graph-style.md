# Test cases: graph style and interaction (3D graph)

This file complements `2-test-cases.md` for the graph page. It replaces the graph node checks and adds the cases of the 3D view.

**Supersedes TC-87:** a node keeps the person's card in its data, but the graph does not draw the card (FR-43).

**Supersedes the marriage line of TC-86:** a marriage is a **solid** line, 2.5 units wide, in the accent colour, not a dashed line. Parent-child lines are solid, 1 unit wide, in the line colour. The rest of TC-86 (one node per card, the same endpoints as the tree, links to people off the view left out) still holds.

**Supersedes TC-92:** the 2D box collision force was removed with the 2D graph (dead code). Its check is now TC-101, which covers the 3D sphere collision force.

**Supersedes TC-98 to TC-100 of the first version:** the nodes are spheres, not 2D circles, and the label is not cut in 3D (see TC-100).

```gherkin
Feature: Graph nodes and interaction in 3D

  @TC-87 @FR-43 @unit
  Scenario: The graph data keeps each person's state for the labels
    Given a card with unexpected, unavailable or repeated data
    When the graph data is built
    Then the node keeps the state, so that the label can name it
    And the label carries the same text as the tree card's name and notes
    # covered by: src/graph/graphData.test.ts (nodeLines)
    # the drawing of the sphere and its label is open: needs a browser

  @TC-98 @FR-43 @component @open
  Scenario: A person is drawn as a sphere coloured by gender, with the name written beside it
    Given a family graph with a man, a woman and a person of unknown gender
    When the graph is drawn
    Then each person is a sphere of the gender colour
    And the gender symbol and the name are written under the sphere, offset from its centre
    # open: check in the browser (the label offset is LABEL_OFFSET in ForceGraphCanvas.tsx)

  @TC-99 @FR-43 @NFR-06 @component @open
  Scenario: A person with unexpected or unavailable data is a white sphere, with the note
    Given a person whose data is unexpected, and a person with no data
    When the graph is drawn
    Then each is a white sphere
    And the note is written after the name
    # open: check in the browser

  @TC-100 @FR-43 @open
  Scenario: A long name is shown in full beside the sphere, and its hover text is the same name
    Given a person with a long name
    When the graph is drawn and the user hovers the sphere
    Then the label shows the name without cutting it
    And the hover text shows the full name
    # open: check in the browser that long labels do not cover the neighbours (they are not cut in 3D)

  @TC-101 @FR-42 @unit
  Scenario: The sphere collision keeps two people apart in 3D
    Given two people closer than the minimum distance of their spheres
    When the sphere collision force runs
    Then they are pushed apart along the line that joins them
    And a pair at the very same place is separated
    And people that are far apart are not moved
    # covered by: src/graph/collide.test.ts (sphere collision force)

  @TC-102 @FR-44 @component @open
  Scenario: The focus button moves the camera to the selected person
    Given a person is selected and the details panel is open
    When the user presses "Focus on <name>"
    Then the camera moves to stand in front of that person and looks at them
    # covered by: src/ui/GraphScreen.test.tsx (the button is shown)
    # the camera movement is open: needs a browser, or a test of the camera call in ForceGraphCanvas

  @TC-103 @FR-44 @component @open
  Scenario: The back button moves the camera to the main person
    Given the user has moved the camera away from the main person
    When the user presses "Back to <name>"
    Then the camera moves to the main person, the root of the tree
    # covered by: src/ui/GraphScreen.test.tsx (the button is shown)
    # the camera movement is open: needs a browser

  @TC-104 @FR-42 @component @open
  Scenario: Hovering a marriage line shows its date and place
    Given a marriage with a date and a place
    When the user hovers the marriage line
    Then a text shows the date and the place
    # open: check in the browser (OQ-32 decides whether the text is always visible)

  @TC-105 @FR-42 @component @open
  Scenario: A marriage line is thicker and in the accent colour, a parent-child line is not
    Given a couple with a marriage and a parent-child link
    When the graph is drawn
    Then the marriage line is 2.5 units wide in the accent colour
    And the parent-child line is 1 unit wide in the line colour
    # open: check in the browser; the width and colour are set in ForceGraphCanvas.tsx
```
