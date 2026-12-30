---
slug: decisions/ADR-0264-an-element-kind-has-an-editor-entry-and-the-inspector-looks-it-up
title: 'ADR-0264: An element kind has an editor entry, and the inspector looks it up'
type: decision
tags: [element-kinds, editor, inspector, registry, selection, plan-view, architecture-tests]
related:
  [
    decisions/ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference,
    decisions/ADR-0258-one-scene-view-object-builds-the-3d-scene-for-the-live-view-and-the-harness,
    decisions/ADR-0262-an-element-kind-carries-its-hit-test-its-marquee-test-and-its-label,
    decisions/ADR-0263-an-element-kind-carries-its-remove-and-its-translate-and-two-commands-apply-them,
  ]
sourceFiles:
  [
    docs/specs/2026-12-07-element-descriptors-and-scene-view.md,
    docs/plans/2026-12-14-editor-registry-and-inspector-entries.md,
    docs/plans/2026-12-13-remove-and-move-any-element.md,
    editor/elements/element-editor.ts,
    editor/elements/builtin-editors.ts,
    editor/elements/element-editors-context.ts,
    editor/elements/selected-element.ts,
    editor/elements/use-selected-element.ts,
    editor/elements/use-element-labels.ts,
    editor/elements/wall/wall-inspector.tsx,
    editor/elements/room/room-inspector.tsx,
    editor/elements/opening/opening-inspector.tsx,
    editor/elements/dimension/dimension-inspector.tsx,
    editor/elements/furniture/furniture-inspector.tsx,
    editor/elements/stair/stair-inspector.tsx,
    editor/shell/inspector.tsx,
    editor/plan/use-overlay-entities.ts,
    editor/plan/overlay-entities.ts,
    editor/plan/move-ghost.ts,
    editor/plan/use-selection-move.ts,
    editor/elements/wall/wall-editor.ts,
    editor/elements/room/room-editor.ts,
    editor/elements/opening/opening-editor.ts,
    editor/elements/dimension/dimension-editor.ts,
    editor/plan/opening-inspector-context.ts,
    bridge/react/selection-context.ts,
    tests/architecture/element-registrations.test.ts,
    tests/architecture/selection-knows-no-kind.test.ts,
  ]
status: current
updated: 2026-12-25
---

# ADR-0264: An element kind has an editor entry, and the inspector looks it up

## Status

Accepted on 14 December 2026 as a project decision, together with the plan
`docs/plans/2026-12-14-editor-registry-and-inspector-entries.md`. This is slice 8 of the element
work (section 14.2 of the element descriptor spec). Its first pull request is built: the entry
type, the registry, the entries of six kinds, the title, and the registration test. The second
is built too: the measure clause, the anchor, and the move ghost are now fields of the entries
(see "The plan fields as built" below). The third gives the roof and the chimney stack their
inspector sections. Section
5.7 of the spec is amended under this record, and section 5.6 names the two declared lists.

The plan was written for a default on each of nine open questions ("Decisions for the owner" in
the plan). The owner has not ruled on them yet. This record follows the defaults, and the owner
may revisit any of them:

1. Slice 8 creates the entry type, ahead of slice 9.
2. An inspector entry receives the element, its nodes, the project, the graph, the active floor,
   and `dispatch`.
3. The inspector title is the element's label.
4. Measure, anchor, and move ghost become optional fields of the entry.
5. A selected dimension that the view toggle hides draws no ghost line during a drag.
6. `selection-key-actions.ts` and `selection-move-rules.ts` wait for slices 13 and 9.
7. A broken rule throws a `RuleError`, and the length field shows its sentence.
8. The refit notice of the roof and the kind of the selected edge are deferred with issues.
9. The plan has 27 cycles, not the 5 the outline guessed.

Items 7 and 8 belong to the third pull request, and item 9 is about the size of the plan. This
record covers items 1 to 6.

Note (2026-12-15): the roof and chimney inspector entries exist, so the waiting list holds one
kind, `porch`. The text below keeps the decision as it was made.

## Context

Before this slice, `editor/shell/inspector.tsx` held one branch for each of six kinds: wall,
room, opening, dimension, furniture, and stair. Each branch had its own finder for the selected
node, and the file needed three lint exceptions to pass (#688). A roof, a chimney stack, a porch,
or an underlay could be selected (ADR-0262) and deleted or moved (ADR-0263), but the inspector
showed nothing for them, not even a title. The title came from the prefix of the selection key
alone, so a key whose element was gone still read "Wall".

Section 5.7 of the spec named an `ElementEditor` with `kind`, `Inspector`, and `tool?`, and said
the branches of the inspector become entries. It did not give the props of an inspector, the
registry, which node a section edits when an element has nodes on two floors, or what the title
is. Slice 9, which owns `tool?`, has no plan. The porch lane needs `ElementEditor.Inspector` for
its own inspector.

Two plans sent work to this slice. Decision 14 of the slice 7 plan sent the file that builds the
move ghost, because it names the two kinds drawn as segments. Decision 20 of the same plan sent
`editor/plan/selection-key-actions.ts` and `editor/plan/selection-move-rules.ts`. The selection
plan (ADR-0262) left the measure clause and the anchor of the plan proxies in editor code for
four kinds "until the editor registry".

## Decision

### The entry and its registry

```ts
// editor/elements/element-editor.ts
export interface ElementInspectorProps {
  readonly element: ElementRef
  /** Every node of the element in the building graph. */
  readonly nodes: readonly ElementSceneNode[]
  readonly project: Readonly<Project>
  readonly graph: SceneGraph
  readonly activeFloorId: string | null
  readonly dispatch: (command: Command) => void
}

export interface ElementEditor {
  readonly kind: string
  readonly Inspector: ComponentType<ElementInspectorProps>
}

export interface ElementEditorRegistry {
  readonly editors: readonly ElementEditor[]
  editor(kindId: string): ElementEditor | undefined
}

export function createElementEditorRegistry(
  editors: readonly ElementEditor[],
): ElementEditorRegistry
```

The registry mirrors the core kind registry. It keeps the order it is given and throws
`Element editor "<kind>" is registered twice` for a repeated kind. The built-in entries are
listed once, in `editor/elements/builtin-editors.ts`. A React context in
`editor/elements/element-editors-context.ts` gives the registry to the inspector, with the
built-in list as its default, so a test can pass a registry with one entry.

Each kind keeps its entry in its own folder, `editor/elements/<kind>/<kind>-editor.ts`, with its
section in `<kind>-inspector.tsx`. The field components stay in `editor/plan/`. Only a kind
folder and the built-in list import the entry of one kind.

`tool?` is not declared yet. Slice 9 adds it when it gives `ElementToolEntry` a shape. An
optional field of a type that does not exist would be a guess.

Note, 2026-12-17: `tool?` is declared now, and its type is `ToolEntry`, not `ElementToolEntry`.
It holds the label, the cursor, the chip placement, the rail options, and the pointer-handler
hook ([[ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool]]).

### The props of a section

A section receives everything it reads as props. It is a plain function of them, so its test and
its story need no editor shell. `nodes` holds every node of the element in the building graph:
one for most elements, one per floor for a chimney stack, and two for an opening id that repeats
on two floors.

### The node a section edits

A section edits the node on the active floor, or the first node when the active floor has none.
One helper, `nodeForFloor` in `editor/elements/selected-element.ts`, gives that node. For the
opening this is the rule of before. For the other kinds it differs only when two floors hold one
id, where the first floor in order used to win. A stair is stored on the project, not on a floor,
so its section reads `project.stairs` and needs no node. A stack will read its stored record and
use its nodes only for the notice of a stack with no roof over it.

### The lookup

`singleSelectedElement` resolves the selection to one element, its core kind, and its nodes, or
to null for no selection, two or more selected elements, an unknown kind, or an element with no
node. It names no kind. `useSelectedElements()` in `bridge/react/selection-context.ts` reads the
selected references, and `useSelectedElement(graph)` in `editor/elements/use-selected-element.ts`
joins the two.

The shell asks the registry for the entry of the selected kind and renders its `Inspector`, keyed
by the element key, so a new element of the same kind mounts a new section. The key stays when
only the id of the selected room changes (`editor/elements/use-inspector-key.ts`). With no entry it
renders no section, and with nothing selected it shows the empty-state hint. Since 24 December 2026
the heights of the active floor stand above that hint
([[ADR-0295-the-floor-structure-of-a-story-reaches-down-to-the-wall-tops-of-the-story-below]]).
Since 25 December 2026 the building period stands under those heights and above the hint
([[ADR-0304-no-chosen-period-is-stored-as-unknown-and-the-inspector-sets-the-period-of-the-project-and-of-a-floor]]).
`editor/shell/inspector.tsx` names no kind. It went from 493 lines to 141, and its three lint
exceptions are gone.

### The title is the element's label

The inspector title is the label the plan list and the 3D list read: "Wall 3", "Chimney 1", or
the name of a room or of a piece of furniture. One hook, `useElementLabels` in
`editor/elements/use-element-labels.ts`, gives the labels to the inspector and to the plan
proxies. All three lists call the same `elementLabels` function in `core/`. The 3D proxies in
`bridge/react/use-scene-proxies.ts` do not use the hook, since `bridge/` cannot import
`editor/`. They call `elementLabels` themselves with the same inputs, so the three lists
agree, but the hook does not enforce it for that one. The title shows for any one selected element that has
a label, also for a kind with no entry, so a selected roof or underlay now has a title. A
selected key whose element is gone has no title.

A named piece of furniture no longer shows the kind word in the title. A named room still does,
because the room label gives "Room Kitchen" (`core/scene/room-label.ts`). A fixed
`title` word on each entry ("Wall", "Roof") is the way back if the kind word is wanted later. It
would be one optional field and would undo nothing built here.

### The third registration list

Section 5.6 of the spec asks for a test over three lists. `tests/architecture/element-registrations.test.ts`
compares the editor entries with the core kinds through two declared lists:

- `HAS_NO_INSPECTOR`: kinds with no inspector section by design. It holds `underlay`, which is
  edited in its own panel.
- `WAITS_FOR_ITS_INSPECTOR`: kinds whose section a later cycle builds. It holds `chimney`, `roof`,
  and `porch`. A kind leaves it in the `test:` commit of the cycle that builds its entry.

The test fails for an entry with no core kind, for a core kind with neither an entry nor a place
on a list, and for a kind on a list once the editor list holds its entry.
`tests/architecture/selection-knows-no-kind.test.ts` adds the shell and the shared files of the
registry to the files that may name no kind.

### Three optional fields for the plan

The second pull request adds three optional fields to the entry:

- `measure`: the clause that the plan proxy of an element reads to a screen reader, such as the
  length of a wall. The wall, room, opening, and dimension entries carry it.
- `anchor`: the point where the plan proxy of an element sits. The same four kinds carry it.
- `moveGhost`: the segments drawn for an element during a drag. The wall and the dimension carry
  it. Every other kind keeps the box from its bounds (ADR-0263).

Each field has at least two kinds, so the two-kinds rule of section 3 of the spec holds. A
measure clause is formatted text for a screen reader, and a ghost is a drawing for a drag. Both
are editor work, which is why they are fields of the editor entry and not of the core kind. The
switches in `overlay-label.ts`, `overlay-anchor.ts`, and the list `DRAWN_AS_SEGMENTS` go once the
entries carry the fields. When the live drag feedback of #686 replaces the ghost, `moveGhost`
goes with it.

The ghost reads only nodes that are drawn. A selected dimension that the view toggle hides then
draws no ghost line during a drag, as a hidden box kind already does. The move still moves it.

### Where the two files of slice 7 go

Decision 20 of the slice 7 plan sent `editor/plan/selection-key-actions.ts` and
`editor/plan/selection-move-rules.ts` to this slice. Neither fits the editor entry as it stands.

- `selection-key-actions.ts` names the wall, the opening, and the dimension as the kinds the
  clipboard copies. Copy, paste, and mirror (slice 13) make that a field of the kind. The file
  goes to slice 13.
- `selection-move-rules.ts` names the underlay for the press that grabs it. That is pointer
  behavior, which belongs to the tool entries. The file goes to slice 9.

Both files stay off the list of files that may name no kind until those slices land, and each
has an issue: #1371 for `selection-key-actions.ts` and #1372 for `selection-move-rules.ts`.

## Alternatives considered

**Wait for slice 9 to create the entry type.** Slice 9 has no plan, and the porch lane needs the
inspector field now. The only field slice 9 adds is `tool?`, which joins without a change to
anything built here.

**Pass only the element reference, and let each section read the rest from hooks.** A section
would then need the full shell to run in a test or a story.

**Edit the first node in the building graph.** It is simpler, but the opening already edits the
node on the active floor, and two rules for one question would be worse than one.

**A fixed `title` word on each entry.** It keeps the kind word, but it gives a fourth name for the
same element where the label already gives one, and the chimney plan asks for the label.

**Measure and anchor as fields of the core kind.** That would put a formatted screen-reader clause
into `core/`.

**Leave the measure and anchor switches in `overlay-label.ts` and `overlay-anchor.ts`.** Each new
kind would then edit editor files by hand, which is what the registry exists to stop.

**Leave `DRAWN_AS_SEGMENTS` until #686 replaces the ghost.** It keeps a list of kinds in shared
code for an unknown time. The field is small, and it goes with the ghost.

**Add `clipboard` and `grab` fields to the entry now.** Each would be designed here and again in
the slice that owns it.

## Consequences

- A new kind gets an inspector section by adding an entry to its folder and to the built-in
  list. No shell file changes.
- The inspector shell and the shared registry files name no kind, and an architecture test holds
  them to that.
- The title is the same text in the inspector, the plan list, and the 3D list. A selected roof,
  stack, porch, or underlay has a title before it has a section.
- A named piece of furniture shows its name and no kind word. A named room shows "Room" and its
  name, such as "Room Kitchen". Two journey files read the furniture heading by its label.
- For an element id on two floors, every kind now edits the node on the active floor.
- The field components still live in `editor/plan/`, so a kind's editor code sits in two folders
  for now. Issue #1370 tracks the move.
- `editor/shell/inspector.tsx` no longer needs lint exceptions, which closes the inspector part
  of #688.

## The plan fields as built

Note, 2026-12-14. The second pull request built the three fields. It follows the record above,
with these differences.

- The entry type takes the node of its kind. `ElementEditor<Node extends ElementSceneNode =
ElementSceneNode>` declares `measure`, `anchor`, and `moveGhost` in method syntax with `Node`
  as the parameter, as the core `ElementKind<Node>` declares `bounds`. The record wrote them as
  properties that take an `ElementSceneNode`, which made each function cast its node first.
  Method parameters are bivariant, so an `ElementEditor<WallSceneNode>` still fits the registry's
  `readonly ElementEditor[]` and the registry did not change. The wall, room, opening, and
  dimension entries name their node type and read its fields with no cast.
- `editor/plan/overlay-anchor.ts` is gone, not shortened. Once the four anchors left, its only
  code was the center of `kind.bounds(node)`, so that fallback is a private `boundsCenter` in
  `editor/plan/overlay-entities.ts`. `midpoint` is now exported from the `core` barrel, and the
  overlay and the entries take it from there. `overlay-label.ts` and its test file are gone too.
- `overlayEntities` looks up the entry once for each kind, before the loop over its nodes, and
  `useOverlayEntities` reads the registry with `useElementEditors()`.
- `MoveGhostScene` is `PlanSelectables` plus `editors`, so the ghost reads only `elements` of
  the graph and not the whole scene graph. `SelectionGrabScene` is the same type, and
  `useSelectionMove` reads `useElementEditors()` into its handle and passes it to
  `selectionGrabGhost`. `moveGhostSegments` walks the kinds in registry order and takes the
  entry's `moveGhost` for each drawn, selected node. A kind that can move and has no entry ghost
  gets the box of its bounds, and a kind with no `translate` gets nothing. `DRAWN_AS_SEGMENTS`,
  `selectionGhostSegments`, and `wallSegment` are deleted.
- A hidden selected dimension draws no ghost segment, as the record said. A test names the case.
  The move still moves it.
- `editor/plan/move-ghost.ts` joined the shared files of
  `tests/architecture/selection-knows-no-kind.test.ts`. The test also refuses a name that
  matches `*_KIND_ID` in those files, so a kind constant cannot slip in under a variable name.
  The file `move-ghost.ts` held two such names before this change.
- One test file and one test case are new beyond the plan: `editor/plan/use-overlay-entities.test.tsx`
  shows the hook reads the registry the provider gives it, and a case in
  `editor/plan/use-selection-move-drag.test.ts` shows a drag draws the ghost of a custom entry.
  Each pins the line that reads the registry, which no other test covers.

## Known limits and follow-ups

- The field components of each kind move from `editor/plan/` into `editor/elements/<kind>/` in a
  later change. Issue #1370 tracks it.
- `editor/plan/selection-key-actions.ts` and `editor/plan/selection-move-rules.ts` still name
  kinds, until slices 13 and 9. Issue #1371 tracks the first and #1372 the second.
- The roof and the chimney stack have no section until the third pull request, and the porch
  until the porch lane builds its entry.

## References

- `docs/plans/2026-12-14-editor-registry-and-inspector-entries.md`
- `docs/plans/2026-12-13-remove-and-move-any-element.md`, decisions 14 and 20
- `docs/plans/2026-12-13-element-selection-and-hit-test.md`
- `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, sections 3, 5.6, 5.7, and 14.2
- [[ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference]]
- [[ADR-0258-one-scene-view-object-builds-the-3d-scene-for-the-live-view-and-the-harness]]
- [[ADR-0262-an-element-kind-carries-its-hit-test-its-marquee-test-and-its-label]]
- [[ADR-0263-an-element-kind-carries-its-remove-and-its-translate-and-two-commands-apply-them]]
