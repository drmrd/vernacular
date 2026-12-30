# Keep the Focus When a Porch Part Gives Its Finish Up Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. In this repository the cycle runs as red-green-blue: `/test-first` (test-author), `/implement` (implementer), `/clean-code-review`, then `/refactor`. The coordinator runs the green proof.

**Goal:** A person who takes the finish off a porch part with the keyboard keeps working from the same place. After "Same as the steps", "Same as the roof", "Same as the liner", or "Same as the trim" the focus is on the pressed button that names the surface, and not on the page body.

**Architecture:** `useTakeOff` in `editor/plan/use-take-off.ts` runs the clear and then focuses the pressed option of a named group. It takes the label of that group, with "Applies to" as the default. The room and roof sections call it as they do now. The porch section passes the label of its second list when it shows one.

**Tech Stack:** TypeScript, React, Vitest with Testing Library.

**Design:** `docs/knowledge/decisions/ADR-0301-a-porch-takes-a-finish-for-each-part-and-its-roof-is-one-of-them.md`, the last paragraph of "Amendment 2026-12-27". No new record, no schema change, no change of text or layout.

## Global Constraints

- Extend `useTakeOff`. Do not write a second hook, and do not change what the room and roof sections do.
- `editor/` imports no Three.js. ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers.
- No em-dashes in new text, US spelling, invented test buildings only. Conventional Commits, subject at most 100 characters, no trailers.
- Lane rules: commit with `git commit --no-verify` after eslint, `prettier --check`, `pnpm typecheck`, and commitlint by hand; never `git stash`; node v22 first on PATH; test runs scoped and through `heavy.sh`.
- The `fix:` commit changes only lines that the RED tests run. The replacement of the repeated text "Applies to" is in the `refactor:` commit.

## Facts checked at 6628ae3dc

A trial of the cycle below was run and taken out again. It is not committed.

- Before the change all four RED cases fail at `toHaveFocus()` and at nothing before it. The buttons do go away and the finish is taken off.
- With the GREEN approach below, the 30 test files of the porch, roof, and room Finish sections pass (332 tests), and typecheck, eslint, and prettier are clean on the changed files. `PorchFinishSection` stays under 40 lines.
- The option is still pressed after the clear, so the hook finds it. A flight stays the target when its finish goes, and `listsFlights` in `porch-finish-options.ts` keeps the "Flight" list for a target flight, also on a porch with one flight.
- `finishChoices` returns undefined for a porch that draws nothing, and the hook must run before that early return. Two tests render that case: `porch-finish-section.test.tsx` and `porch-finish-section-missing-part.test.tsx`.
- `session.getProject().paint` is `undefined`, not `{}`, after the last finish is taken off.

---

### Cycle 1: The focus stays in the porch Finish section when a part gives its finish up

- **Behavior:** pressing a "Same as ..." button of the porch Finish section with the keyboard takes the finish off, and the focus moves to the pressed option of the list that names the surface: "Flight" for a flight, "Roof plane" for a roof plane, "Applies to" for the gutter lining and the base.
- **Test file:** new `editor/elements/porch/porch-finish-take-off-focus.test.tsx`.
- **Public signatures:**
  - `useTakeOff(groupLabel?: string): { sectionRef: RefObject<HTMLElement | null>; takeOff: (clearFinish: () => void) => void }`. Without a label it works on the group "Applies to". The test does not call it; it presses the buttons of the inspector.
  - Existing test support, unchanged: `renderPorch(porch): { session }` from `porch-inspector-test-support` (a real session, so the finish really goes); `partButton(name)`, `flightButton(name)`, `planeButton(name)`, `swatch({ name })`, `clearButton()` from `porch-finish-section-test-support`; `distinctSwatches()` from `../chimney/chimney-inspector-test-support`; `samplePorch()`, `porchWithFlightsOnTwoSides()` from `core/porch/porch-samples-test-support`; `withPorchGutters(porch, { south: PORCH_GUTTER })` from `core/porch/porch-gutter-samples-test-support`.
- **RED cases:** one `it.each` with four rows. Each row chooses the part, then the piece where there is one, presses a color swatch, puts the focus on the button with `.focus()`, and presses `{Enter}`.

  | Button            | Porch                                    | Part          | Piece      | Focus after the press           |
  | ----------------- | ---------------------------------------- | ------------- | ---------- | ------------------------------- |
  | Same as the steps | `porchWithFlightsOnTwoSides()`           | Steps         | East steps | "East steps" in "Flight"        |
  | Same as the roof  | `samplePorch()`                          | Roof          | East plane | "East plane" in "Roof plane"    |
  | Same as the liner | `samplePorch()` with a gutter on `south` | Gutter lining | none       | "Gutter lining" in "Applies to" |
  | Same as the trim  | `samplePorch()` (a wood deck)            | Base          | none       | "Base" in "Applies to"          |

  Each row expects, in this order: `clearButton()` is not in the document; the project stores no paint (`toBeUndefined()`); the option has `aria-pressed="true"`; the option has the focus.

- **Sweeps and fixtures (same RED step):** none. No command, registry, or shared type changes. The default of the hook is held by `roof-finish-section-gable-keys.test.tsx` ("give the focus to the ... option once ... is gone") and `editor/elements/room/room-inspector-walls-finish.test.tsx`; leave both as they are.
- **Implementer may touch:** `editor/plan/use-take-off.ts`, `editor/elements/porch/porch-finish-section.tsx`.
- **GREEN approach:**
  1. `useTakeOff(groupLabel: string = SCOPE_LABEL)` builds the selector `[aria-label="<label>"] [aria-pressed="true"]` from the label inside `takeOff`. The constant `CHOSEN_SCOPE_SELECTOR` goes. The comment says "the chosen option of the group with the label".
  2. In `PorchFinishSection`, `const { sectionRef, takeOff } = useTakeOff(choices?.piece?.label)` stands between the call of `finishChoices` and the early return. The `<section>` gets `ref={sectionRef}`.
  3. `ChosenFinish` gets the prop `takeOff`, and its button runs `takeOff(() => dispatch(clearSurfacePaint(surface)))`.
- **Refactor commit:** in `editor/elements/porch/porch-finish-options.ts:167` replace the text `'Applies to'` with `SCOPE_LABEL`, imported from `../../plan/use-take-off`. Then the label of the list and the selector of the hook cannot drift apart. This is a planned finding, so the refactor commit is not empty.
- **Scoped tests:** `editor/elements/porch/porch-finish*`, `editor/elements/porch/porch-inspector-finish*`, `editor/elements/roof/roof-finish*`, `editor/plan/room-finish*`, `editor/elements/room/room-inspector-walls-finish*`.
- **Commits:** `test: the focus stays in the porch finish section when a part gives its finish up` / `fix: keep the keyboard focus in the porch finish section when a finish is taken off`; the refactor is `refactor: name the first list of the porch finish section with the shared label`.
- [ ] RED, GREEN, BLUE

---

## Wording notes of earlier reviews

Follow-up 7 of the final review names seven notes. State at 6628ae3dc:

| Note                                                                                   | State                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ADR-0333, the date of the record                                                       | Correct already (2026-12-29).                                                                                                                                                                                                 |
| ADR-0333, decision 8                                                                   | What it says is correct. It did not say how long the sentence stays; the docs commit beside this plan adds that.                                                                                                              |
| ADR-0307, decision 9 (when the Gutters group shows)                                    | Correct already ("a roof with an open eave").                                                                                                                                                                                 |
| ADR-0307, Status                                                                       | Was "Proposed" for a gutter that is built, against `status: current` in its head. Corrected in the docs commit beside this plan.                                                                                              |
| `interface Porch` in the roofs spec without `deckMaterial`                             | Correct already; the field is in the interface.                                                                                                                                                                               |
| The refusal for the side of a box bay                                                  | Corrected already: when one side falls short the message names it, "The right side of the bay must be at least 150 mm deep", as ADR-0300 decision 6 says. When both fall short it stays "A bay must be at least 150 mm deep". |
| "Cheek walls" names the group and its checkbox                                         | Open. A screen reader says the name twice. This is interface text, so it is not changed here.                                                                                                                                 |
| "Moved to the nearest place clear of ..." stays after a later press that moves nothing | Open as behavior, and now stated in ADR-0333. Not changed here.                                                                                                                                                               |

The lane result names the last two as open.

## Choices taken without a ruling

1. The focus goes to the pressed option of the second list where there is one, because the button changed that surface. The alternative is "Applies to" for all four buttons.
2. The roof deck of a porch is in the "Roof plane" list, so it follows the same rule with no code of its own and no test row of its own.
3. The room and roof sections keep "Applies to". A house roof gable also has a second list, "Gable side", and `roof-finish-section-gable-keys.test.tsx` holds its present focus.
4. `editor/plan/inside-finish-controls.tsx:28` and `editor/plan/outside-finish-controls.tsx:65` write "Applies to" as text of their own too. They belong to the wall inspector and stay as they are.

## After the cycles (coordinator)

1. **Journey (optional).** In `handTheFlightAndThePlaneBack` of `e2e/tests/journeys/finish-a-porch.spec.ts`, after the Enter press on "Same as the steps", expect the focus on "East steps" in "Flight".
2. **Pictures.** None should move: no element, class, or text changes.
3. **Lane result.** Name the two open wording notes above.
