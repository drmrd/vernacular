---
slug: decisions/ADR-0263-an-element-kind-carries-its-remove-and-its-translate-and-two-commands-apply-them
title: 'ADR-0263: An element kind carries its remove and its translate, and two commands apply them'
type: decision
tags: [element-kinds, commands, undo, selection, delete, move, clipboard, plan-view]
related:
  [
    decisions/ADR-0005-command-pattern-framework-captured-inverse,
    decisions/ADR-0040-clipboard-and-transforms,
    decisions/ADR-0050-command-registry-keybindings-and-palette,
    decisions/ADR-0136-group-move-drag-single-anchor-snap,
    decisions/ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference,
    decisions/ADR-0262-an-element-kind-carries-its-hit-test-its-marquee-test-and-its-label,
  ]
sourceFiles:
  [
    docs/specs/2026-12-07-element-descriptors-and-scene-view.md,
    docs/plans/2026-12-13-remove-and-move-any-element.md,
    docs/plans/2026-12-13-element-selection-and-hit-test.md,
    core/elements/element-kind.ts,
    core/elements/element-ref.ts,
    core/elements/builtin-kinds.ts,
    core/elements/element-edit.ts,
    core/elements/project-slices.ts,
    core/commands/handlers/element-commands.ts,
    core/scene/floor-outline-edit.ts,
    core/scene/chimney-edit.ts,
    core/scene/dimension-edit.ts,
    core/scene/furniture-edit.ts,
    core/scene/opening-edit.ts,
    core/scene/porch-edit.ts,
    core/scene/roof-edit.ts,
    core/scene/stair-edit.ts,
    core/scene/underlay-edit.ts,
    core/scene/wall-edit.ts,
    core/commands/dispatcher.ts,
    core/commands/inverse-capture.ts,
    core/commands/handlers/transform-commands.ts,
    core/commands/handlers/register-all-project-commands.ts,
    core/clipboard/clipboard.ts,
    editor/commands/editor-commands.ts,
    editor/plan/use-selection-keyboard.ts,
    editor/plan/use-selection-move.ts,
    editor/plan/move-drag.ts,
    editor/plan/selection-entities.ts,
    bridge/selection/selection-store.ts,
  ]
status: current
updated: 2026-12-14
---

# ADR-0263: An element kind carries its remove and its translate, and two commands apply them

## Status

Accepted on 13 December 2026 as a project decision, together with the plan
`docs/plans/2026-12-13-remove-and-move-any-element.md`. The first pull request of that plan builds
the two functions on each kind and the two commands. The editor still dispatches the older floor
commands until the second pull request. This record fills in the `remove` and `translate` fields
that ADR-0257 and section 5.3 of the element descriptor spec give a core descriptor, and leaves
ADR-0257 as it is. Section 5.3 of the spec gains a sentence for each point decided here. The row
of slice 7 in the spec's slice table changes too: it gave `translate` to every kind that stores
something, and an opening gets none. This record is the reason for both changes. The behavior
changes for existing kinds are listed below for the owner's review.

Note of 13 December 2026: the owner added three pieces of work to the second pull request. It
closes issue #1355: the plan hover, the selection keys, and the selection drag get unit tests, and
their three entries leave the coverage exclusion list. A mesh that belongs to no element, such as
a junction fill, gets no entry in the list of 3D proxies. A 3D proxy takes its number from the
building graph, so a wall has the same number in the plan and in the 3D view. None of the three
changes a decision of this record. The plan holds the cycles.

Note, 2026-12-13: the editor part is built. Delete, cut, the arrow-key nudge, and the selection
drag dispatch `elements/remove` and `elements/translate`, and `floor/delete-entities` and
`floor/translate-entities` are gone. A selected stack, roof, or porch can now be deleted, nudged,
and dragged. The three additions of the owner above are built too.

## Context

Section 5.3 of the spec names two commands, `elements/remove` and `elements/translate`. Each
takes a list of element references. The handler groups the references by kind and calls the
kind's own function, which is pure and returns a project. The spec says that both functions are
optional, that the cascade from a wall to its openings stays inside the wall kind, and that a
room has neither function. It does not say what happens to an id that names nothing, how a
removed top-level key is written, whether a floor is named, or how an opening moves.

The code after the selection slice (ADR-0262) narrows the answers.

- The selection store holds element references and no floor.
- Delete dispatches `floor/delete-entities` for walls, openings, and dimensions of the active
  floor, and then one `floor/remove-furniture` for each selected piece. A delete of a wall and
  two chairs costs three undo steps.
- The arrow keys and the drag of a selection dispatch `floor/translate-entities`, which moves
  walls and dimensions. It ignores an opening in the list but still runs, so a nudge of a lone
  opening leaves an undo step that restores nothing.
- A roof, a chimney stack, and a porch can be selected in the plan. Delete, the arrow keys,
  and a drag do nothing for them. A stair and an underlay cannot be deleted with the Delete
  key either.
- Cut copies the walls, the openings on those walls, and the dimensions of the active floor,
  and then deletes every selected wall, opening, and dimension. An opening selected without
  its wall is deleted and not copied.
- Undo works by the captured inverse of ADR-0005. A handler assigns whole top-level slices of
  the project, and the dispatcher records the old value of each slice that was assigned or
  deleted. Every dispatch records an undo step, also when nothing changed.
- Every kind has its own remove command, and several have a move command. The inspector, the
  panels, and the drags of a single element call them with a floor id.

## Decision

### The two fields

```ts
export interface ElementEditFields {
  remove?(project: Project, ids: readonly string[]): Project
  translate?(project: Project, ids: readonly string[], delta: Point): Project
}
```

`ElementKind` extends this interface. Each kind writes its two functions in a `*-edit.ts` file
beside its kind file, as it does for its hit fields and its label. Three rules hold for every
kind.

1. The function is pure. It does not write to the project it receives.
2. An id that names nothing is skipped. A selection can hold a wall and an opening on that
   wall. The wall kind removes both, and the opening kind then finds nothing under its id. The
   result is the same in any order of the kinds.
3. A function that changes nothing returns the project it received, and it keeps the reference
   of every slice, floor, and element it does not change.

### What each kind does

| Kind      | `remove`               | `translate`                                             |
| --------- | ---------------------- | ------------------------------------------------------- |
| wall      | yes, with its openings | both ends, through the wall path                        |
| room      | no                     | no                                                      |
| opening   | yes                    | no                                                      |
| dimension | yes                    | its two points                                          |
| stair     | yes                    | its position                                            |
| furniture | yes                    | its position                                            |
| underlay  | yes                    | its placement offset                                    |
| chimney   | yes, with its paint    | its position, for the whole stack                       |
| roof      | yes, with its paint    | the start of every outline edge                         |
| porch     | yes, with its paint    | the start of every outline edge; the steps ride an edge |

A wall takes the openings it hosts. A dimension holds two free points and belongs to no wall, so
it stays when a wall goes unless it is selected too. A chimney stack, a roof, and a porch take
their paint entries, and the optional list key goes when the list empties, as their own remove
commands do today.

A wall that shares an end with a wall outside the selection moves alone. The other wall stays
where it is. `floor/translate-entities` behaved this way, and `elements/translate` keeps it.

An opening has no `translate`. Its position is a distance along its host wall, so it rides the
wall when the wall moves. A `translate` for openings would see only opening ids. It could not
know that the host wall is in the same command, and the opening would move twice.

### The two commands

`elements/remove` takes `{ elements }`. `elements/translate` takes `{ elements, delta }`. The
parameters carry no floor id. An element reference names an element in the building (ADR-0257),
a stair and a chimney stack are not stored on a floor, and the selection holds no floor. A kind
that is stored on a floor looks for its ids on every floor.

The handler receives the kind registry as a value and names no kind. It groups the references by
kind, walks the registry in order, and passes the project through each kind's function. It then
assigns every top-level slice whose value changed and deletes every key that the result no longer
has. One dispatch is one undo step, so a mixed delete or a mixed move is undone at once.

Both handlers check every kind against the registry before they change anything. A move by a zero
delta changes nothing, but it still throws for a kind that is not registered, so a caller's
mistake does not depend on the size of the move.

A reference whose kind has no such function is skipped. A selection of a wall, its room, and its
opening is common, and a caller should not have to filter before it dispatches. A reference
whose kind is not in the registry is an error: the handler throws and the dispatcher rolls back.
`elements/translate` also throws for a delta that is not finite.

`registerAllProjectCommands` takes the registry as a second argument with no default. The
session passes the built-in registry.

### The editor

Delete dispatches one `elements/remove` with the selected references whose kind has `remove`. It
dispatches nothing when none has it, so a selection of rooms only keeps its selection and the
Delete command is shown as disabled.

The arrow keys and the release of a selection drag dispatch one `elements/translate` with the
selected references whose kind has `translate`. Each key press stays one undo step.

Cut removes exactly what it copied.

During a drag, walls and dimensions keep their segment ghost. Every other moving element shows
the four sides of its bounds. The snap anchor of ADR-0136 is still the start of the first ghost
segment.

A lone furniture piece, a lone stair, and an underlay keep their own drag and their own move
command.

### The older commands

`floor/delete-entities` and `floor/translate-entities` were removed once the editor no longer
dispatched them. `floor/rotate-entities` and `floor/paste-entities` stay until the copy, paste,
and mirror work. The per-kind remove and move commands stay for the inspector, the panels, and
the single-element drags. A parity test states that `elements/remove` of one element leaves the
same document as the per-kind command.

### The stored format

Nothing changes in the stored format. There is no new field, no schema revision, and no
migration. The command history is not stored, so no file names a removed command.

### Behavior that changes for kinds that exist today

1. A delete of several furniture pieces, or of furniture together with walls, is one undo step.
   It was one step for each piece.
2. Delete works on a stair and an underlay, and the arrow keys move furniture, stairs, and
   underlays. Before, only their own panel or their own drag did this.
3. An element that was selected in the 3D view on a floor other than the active one is deleted
   or moved where it is stored. Before, the command ran on the active floor, found nothing, and
   left an empty undo step. A real change of the active floor clears the selection, so such an
   element is selected only by a click in the 3D view made while its floor is not active.
4. A nudge of a lone opening no longer leaves an empty undo step.
5. Cut on an opening selected without its wall removes nothing. Before, it deleted the opening
   without copying it.
6. A selection of rooms only has no Delete.

## Alternatives considered

**A floor id in the command parameters.** The two older commands have one. It would keep a
delete on the active floor, but a stair and a chimney stack have no floor, and the handler would
need a second way to find them. The editor can still filter the references by floor before it
dispatches, if a limit to the active floor is wanted later.

**A filter of the selected references by the active floor.** It was considered and not taken.
It would undo the cross-floor case in the 3D view, and it would leave a selection that Delete
ignores while the inspector still edits it. A change of the active floor clears the selection
instead (`FloorSwitchSelectionClearer` in `editor/shell/shell-providers.tsx`).

**An opening that slides along its wall.** The opening kind would project the delta on its host.
It moves twice when the host is in the same command, and the fix needs the wall ids inside the
opening function. The opening drag and the inspector field already move an opening along its
wall.

**Stretching the walls joined to a moved wall.** It keeps corners closed, but it needs its own
rules for a T junction and for a wall joined at both ends. It belongs with the wall tools.

**Throwing for a kind without the function.** It would show a caller's mistake early, but a mixed
selection would fail as a whole whenever it holds a room.

**One group of per-kind commands in a transaction.** The dispatcher has no transaction. One
command with one captured inverse gives the same single undo step with no new machinery
(spec, section 12.1).

**Rewriting each per-kind handler to call the kind's function.** It leaves one writer for each
removal. It also passes the registry into every handler file, which is part of the command layer
work in #686. Until then the parity test keeps the two writers equal.

**Keeping the two older floor commands registered.** A command with no caller in the editor is a
second writer that nothing exercises.

**A descriptor field for the drag ghost.** It would give a roof its outline during a drag. The
live drag feedback is the job of #686, and a box from `bounds` needs no new field.

## Consequences

- A new kind gets Delete, the nudge, and the drag by writing two functions. No editor file
  changes for it.
- The shared handler and the Delete command name no kind. An architecture test holds them to
  that.
- The copy, paste, and mirror work can build on the same two fields and the same handler shape.
- For a while there are two writers of each removal: the per-kind handler and the kind function.
- An arrow key now moves a selected underlay, roof, or stack by 100 mm. One undo returns it.
- The session and the test code that builds a dispatcher call `registerAllProjectCommands` with
  the registry.
- ADR-0040, ADR-0050, and ADR-0136 name the two removed commands, and
  `docs/specs/2026-06-08-clipboard-and-transforms.md` lists their constants. Each of the four
  has a dated note that points here, added in the pull request that removed the commands.

## Known limits and follow-ups

- A selection made in the 3D view on another floor still survives hiding the 3D pane or
  changing the 3D scope. Only a real change of the active floor clears it. Issue #1366 tracks it.
- A removed wall leaves its paint entries and the overrides of the rooms it bounded. `floor/delete-entities`
  did the same, and `elements/remove` does not change it. An issue tracks it.
- A roof or a porch moved by the shared move is not checked against the walls under it. A porch
  that leaves its wall keeps its attached edge.
- The reverse also holds. A roof and a porch refer to no wall by id, so a wall moved by the
  shared move leaves the roof over it and a porch attached to it where they were, unless they
  are selected too. `floor/translate-entities` did the same, and `elements/translate` keeps it.
- Wall, opening, furniture, and stair ids are unique because they are random. Only roofs,
  porches, and chimney stacks are checked across floors. A file edited by hand with one wall id
  on two floors would lose both walls to one delete.
- A reference that names nothing still costs an undo step when it is the only one in a command.
  The editor avoids this by not dispatching, but another caller can still do it.
- A run of nudges is one undo step for each key press.
- The ghost of a roof or a porch during a drag is a box.
- The file that builds the ghost names the two kinds drawn as segments. It goes with the editor
  registry.
  Note, 2026-12-14: the inspector part of the editor registry is built (ADR-0264). The ghost
  becomes the optional `moveGhost` field of the wall and dimension entries in the next pull
  request of that plan. The selection keys and the selection drag rules go to the copy, paste,
  and mirror slice and to the tool entries instead (ADR-0264).
  Note, 2026-12-14: the ghost names no kind now. The wall and dimension entries carry the
  `moveGhost` field, `moveGhostSegments` walks the kinds in registry order, and a kind that can
  move without an entry ghost gets the box of its bounds. `DRAWN_AS_SEGMENTS` is deleted.
  One behavior changed: a selected dimension that the view toggle hides draws no ghost segment,
  and the move still moves it (ADR-0264).

## References

- `docs/plans/2026-12-13-remove-and-move-any-element.md`
- `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, sections 5.3, 5.4, 8, 12.1,
  and 14.2
- `docs/plans/2026-12-13-element-selection-and-hit-test.md`, cycle 26 and Risk 2
- [[ADR-0005-command-pattern-framework-captured-inverse]]
- [[ADR-0040-clipboard-and-transforms]]
- [[ADR-0050-command-registry-keybindings-and-palette]]
- [[ADR-0136-group-move-drag-single-anchor-snap]]
- [[ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference]]
- [[ADR-0262-an-element-kind-carries-its-hit-test-its-marquee-test-and-its-label]]
