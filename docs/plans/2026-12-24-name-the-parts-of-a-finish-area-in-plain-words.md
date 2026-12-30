# Name the Parts of a Finish Area in Plain Words Implementation Plan

**Goal:** A screen reader says what a part of a finish area is in the words of the shape menu and the user guide, not in the words of the file format ("Part 2, ceiling-band").

**Design:** `PartChoice` in `editor/plan/finish-area-parts.tsx` names a button `Part <number>, <stored kind>`. A complete map from kind to words takes the place of the stored kind. The number that the button shows, the group "Part", and the stored data stay. No decision record, no change to the user guide (it does not mention these buttons), and no schema change.

| Kind              | Words                  | Where the words come from                                                          |
| ----------------- | ---------------------- | ---------------------------------------------------------------------------------- |
| `band`            | a band on the walls    | Menu: "A band on all walls"; guide: "when a band should stop partway along a wall" |
| `outline`         | a shape on a wall      | Menu: "Custom shape"; the line "This shape crosses itself" under the buttons       |
| `ceiling-band`    | a strip on the ceiling | Menu: "a strip of the ceiling along it" (it is also made by "Border")              |
| `ceiling-side`    | a side of the ceiling  | Menu: "The ceiling on one side of a line"                                          |
| `ceiling-outline` | a panel on the ceiling | Menu: "Panel", the only shape that makes it; guide: "a panel on a ceiling"         |

**Defaults taken:** "band" and not "strip" on the walls, because the menu says "strip" there only for the accent panel. "panel" and not "shape" on the ceiling, because the menu and the guide say it. The words follow the kind alone: a band on one wall has the same words as one on all walls, and the number tells two bands apart.

**Constraints:** the lane rules (commit with `--no-verify` after eslint, prettier, typecheck, and commitlint; no trailers); scoped test runs through `heavy.sh`; no em-dashes; US spelling.

### Cycle 1: The name of a part button says what the part is

- **Test files:** `editor/plan/finish-area-parts.test.tsx`; the old names in the files under "Sweep".
- **Implementer may touch:** `editor/plan/finish-area-parts.tsx` only.
- **Public signature:** none changes. `renderAreas({ areas })` renders the section; the button of a part is in the group "Part" and is named `Part <number>, <words>`, with the words of the table.
- **RED case:** one area holds one part of each of the five kinds. The buttons of the group are named, in order, "Part 1, a band on the walls", "Part 2, a shape on a wall", "Part 3, a strip on the ceiling", "Part 4, a side of the ceiling", "Part 5, a panel on the ceiling", and show "1" to "5". Write the five parts as an object that `satisfies Record<FinishRegionPart['kind'], FinishRegionPart>`, so that a new kind without a case does not pass the type check either. Type out the expected names; do not import them.
- **Sweep, in the same `test:` commit** (`band` becomes `a band on the walls`, `outline` becomes `a shape on a wall`):
  - `editor/plan/finish-area-parts.test.tsx:59` and `editor/elements/wall/wall-inspector-area-parts.test.tsx:72` (the helper `partButton`)
  - `editor/elements/wall/wall-inspector-area-ceiling-only.test.tsx:120`
  - `editor/elements/wall/wall-inspector-area-wrap-ceiling.test.tsx:111`
  - `editor/plan/finish-areas-section.stories.tsx:191`
  - `e2e/` has no use of the old names (searched 2026-12-29).
- **GREEN:** a constant `PART_WORDS: Record<FinishRegionPart['kind'], string>` beside `LOST_WALL_LINES`, inside its block without the naming rule; reword the comment of that block so that it covers kinds of part too. `PartChoice` reads it for `aria-label`. No fallback for an unknown kind.
- **Checks:** the four test files above, `pnpm typecheck`, eslint and prettier on the changed files.
- **Commits:** `test: expect the parts of a finish area to be named in plain words`, then `fix: name the parts of a finish area in plain words for screen readers`.

## After the cycles

No picture changes, because the button shows only its number. No browser journey uses the names. The play function of the story `PartsOnALostWall` runs in the story checks of CI.
