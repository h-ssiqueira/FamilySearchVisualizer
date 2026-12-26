# UI specification

Derived from the draw.io sketch in [`3-interfaces.md`](3-interfaces.md) (SVG 862×431 px with the diagram source embedded). The sketch shows one **family unit**: a couple, their child, the child's spouse, and one filled-in example card. Its sample data is synthetic ("John Example", id `XXXX-XXX`).

> Housekeeping: about 99 % of that file is base64 fallback images of the text labels. Consider keeping the diagram as a `.drawio` (or plain `.svg`) file in `8-attachments/` and linking it, so the Markdown stays readable.

## 1. Person card
Four lines, in this order:

| Line | Content | Example |
|------|---------|---------|
| 1 | Name | John Example |
| 2 | birth date (yyyy-MM-dd) – death date (yyyy-MM-dd) (age) | 1800-12-31 - 1900-01-01 (99) |
| 3 | birth place – death place | São Paulo, São Paulo, Brazil - São Paulo, São Paulo, Brazil |
| 4 | FamilySearch person id | XXXX-XXX |

Visual rules read from the sketch:
- Rectangle with square corners, height **90 px**. Width is **flexible between 250 px and 360 px**, estimated from the text so that the layout and the card agree (OQ-22, FR-24). The sketch's filled example is 330 px wide because of long place names, which is within that range.
- Text above 360 px is truncated with an ellipsis; the full text is in a tooltip (OQ-22).
- Gender by fill: **blue** gradient `#dae8fc → #7ea6e0`, stroke `#6c8ebf`; **pink/red** gradient `#f8cecc → #ea6b66`, stroke `#b85450`. Blue is used for men and pink for women (inferred from the layout; confirm).
- Unknown gender has no colour in the sketch; **decided: neutral grey** with the same stroke weight (OQ-16).
- Text colour and alignment are not specified; the labels in the sketch are centred.

Field rules (proposal):
| Field | Rule |
|-------|------|
| Name | As returned; long names truncated with an ellipsis, full text in a tooltip |
| Dates | Living person: only the birth date (no dash, no death part, no age). Display as `yyyy-MM-dd` when the date is complete. Dates come as GEDCOM X text and may be partial, approximate or a range: show the available part (`1800`, `1800-12`) or the raw text; never invent a day or month |
| Age | Shown only for deceased people: the API's `ageAtDeath` when present, otherwise computed when both dates are complete. **Living people: no age** (OQ-15) |
| Places | Full normalized text, truncated with an ellipsis when it does not fit the card width; the tooltip shows the full text (OQ-22). The sketch's example therefore shows truncated when the text is longer than 360 px |
| Id | Shown as text; links to the person page on familysearch.org (FR-18) |
| Missing data | The line stays (fixed height) with a dash or stays empty; never shows "undefined" |

### 1.1 Special states and buttons of a card (implemented)
| State or control | Shown as | Requirement |
|------------------|----------|-------------|
| Unexpected response | The dates line says "Unexpected response"; the person keeps its place | FR-36, TC-15 |
| Not available (restricted, not found) | An unavailable card in place of the person; its branch ends | FR-38, TC-43 |
| Repeated ancestor (pedigree collapse) | The 🔄 symbol on the card; the second occurrence is not drawn again (OQ-24, OQ-26) | FR-11 (removed; kept by TC-22), TC-22 |
| Other spouse families (person with several spouse families) | A button with two crossed arrows on the **top-right** and the number of families; each press shows the next family on the same card (OQ-23, OQ-25) | FR-19, TC-81 |
| Other parent families (person with several parent families) | A button with two crossed arrows on the **top-left**, with the position (for example "1 of 2"); each press shows the next parent family. The parents of every parent family are loaded in advance; only the family shown is drawn. The button is disabled while the parents load. Label: "Show another parent family (1 of 2)" (D1, D2, D3) | FR-19, TC-81, TC-107, TC-108, TC-111 |
| Parent family with no parents on record | The message "No parents are recorded for this family." under the parents button, while that family is shown (D4) | FR-19, TC-112 |
| Failed to load | Listed under "People not loaded" with its own "Try again" action (the name when known) | FR-20, FR-33, TC-46 |

The two family buttons never share a corner: the parents button is on the left, the spouses button on the right.

## 2. Family unit layout (as drawn)
```
 [ Father  (blue) ] ──── marriage date / place ──── [ Mother (pink) ]
          │                                                │
          └─────────────┬─────────────────────┘
                              │
                     [ Child (pink) ] ──── marriage date / place ──── [ Spouse (blue) ]
```
Geometry in the sketch (px, inside an 860×430 frame):

| Element | x | y | Size |
|---------|---|---|------|
| Father card | 10 | 10 | 250×90 |
| Mother card | 450 | 10 | 250×90 |
| Child card | 190 | 160 | 250×90 |
| Child's spouse card | 600 | 165 | 250×90 |
| Example filled card | 340 | 310 | 330×90 |

Rules read from the sketch:
1. **Couple link**: a horizontal line between the partners, without arrowheads, carrying a two-line label: *Marriage date (yyyy-MM-dd)* and *Marriage location*. The gap between partners is about 190 px, which is the room for that label.
2. **Parent–child link**: orthogonal lines from the bottom centre of each parent down to the top centre of the child; both lines meet at the child (about 60 px of vertical space).
3. **Ancestors above, descendants below**: the root of V1 sits at the bottom, parents above it.
4. **Partner order**: man on the left, woman on the right in the parents' row (this answers OQ-10 as drawn).
5. **Spouse of the child**: placed to the right of the child, joined by the same kind of marriage link, regardless of gender (the pink child has a blue spouse on the right).
6. The child is roughly centred under the couple.

### Several children and several spouses (decided, OQ-17)
7. **Several children** are drawn **side by side** in one row below their parents' couple, left to right. Each child has a *slot*; the slot is as wide as the child's card plus, **only if spouses exist**, room for each spouse.
8. **Spouses** are drawn to the right of the person, at the **same level** (same row), each joined by its own marriage link and label. **Several spouses** follow the same rule: one after another to the right, same row.
9. **No spouse, no card**: when a person has no known spouse, no spouse card and no empty placeholder is drawn and the slot is not widened.
10. Slot width = card width + n × (160 + card width) px for a person with *n* spouses (160 px being the room for the marriage label in the sketch). The row grows to the right; very wide families are handled by pan/zoom (OQ-20, decided: one row).

Orientation (vertical, root at the bottom) is **final** (OQ-18).

## 3. How the sketch maps to the views
| View | What is drawn |
|------|---------------|
| V1 | The root at the bottom, each ancestor couple above with its marriage link, up to the generations loaded |
| V2 | Same, plus every child of each couple, side by side in a row below that couple (siblings of the ancestor on the line) |
| V3 | Same, plus each child's spouse(s) on the right at the same level with marriage links (only if they exist), and each union's children below |

The parents buttons (section 1.1) appear in all three views.

## 4. Keyboard navigation and accessibility (NFR-06)
- On the tree, the arrow keys move the focus to the nearest card in that direction, and the canvas pans so that the card is in view (implemented; TC-50 for the component level).
- The focus style is visible on the card buttons and on the controls.
- Gender and the special states are conveyed by a symbol or text, not by colour alone.
- The graph page has its own accessible list of people (FR-45); its canvas is not navigable with the arrow keys (open, see the checklist).

## 5. Graph page
The graph page draws the same people as spheres with their names, not as cards. Its layout, spacing and interaction are in [force-graph view](4-design/7-force-graph-view.md) and the requirements FR-40 to FR-45.

## 6. Requirements and tests derived
New or changed items are in [functional requirements](../2-requirements/1-functional.md) (FR-17, FR-19, FR-24 to FR-30, FR-36, FR-38, FR-20) and [test cases](../6-tests/2-test-cases.md) (TC-61 to TC-71, TC-15, TC-22, TC-43, TC-81); the parent families cases are in [parent families](../6-tests/7-parent-families.md) (TC-107 to TC-113).

## 7. Decisions and open questions
| ID | Topic | Status |
|----|-------|--------|
| OQ-15 | Age for living people | **Decided:** no age (and no death part) |
| OQ-16 | Unknown gender colour | **Decided:** neutral grey |
| OQ-17 | Several children / spouses / no spouse | **Decided:** children side by side with room for spouses if they exist; several spouses at the same level; no spouse means no card |
| OQ-18 | Orientation | **Decided:** vertical, root at the bottom |
| OQ-19 | Card width | **Superseded by OQ-22:** flexible width, 250 to 360 px |
| OQ-20 | Families with very many children in one row | **Decided:** one long row, with pan and zoom; no wrapping |
| OQ-22 | Card width limits | **Decided:** 250 px minimum, 360 px maximum; truncation with tooltip above the maximum |
| OQ-23 to OQ-26 | Other families and pedigree-collapse markers | **Decided** (see section 1.1) |
| FR-19 plan, D1 to D4 | Parent families button: every view; preloading; position label; message for an empty family | **Decided and built** (see section 1.1 and `4-design/8-parent-families-button.md`) |
