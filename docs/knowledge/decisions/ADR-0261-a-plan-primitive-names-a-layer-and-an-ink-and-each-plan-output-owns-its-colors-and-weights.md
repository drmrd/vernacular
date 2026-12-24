---
slug: decisions/ADR-0261-a-plan-primitive-names-a-layer-and-an-ink-and-each-plan-output-owns-its-colors-and-weights
title: 'ADR-0261: A plan primitive names a layer and an ink, and each plan output owns its colors and weights'
type: decision
tags: [element-kinds, plan-primitives, plan-view, svg-export, view-toggles, roofs, chimneys]
related:
  [
    decisions/ADR-0159-plan-ink-weight-hierarchy,
    decisions/ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses,
    decisions/ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views,
    decisions/ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference,
  ]
sourceFiles:
  [
    docs/specs/2026-12-07-element-descriptors-and-scene-view.md,
    docs/specs/2026-12-04-roofs-and-porches.md,
    docs/plans/2026-12-12-element-plan-primitives-and-inks.md,
    editor/design-system/tokens.css,
    core/elements/element-kind.ts,
    core/export/svg/svg-plan-exporter.ts,
    core/export/svg/svg-plan-primitives.ts,
    core/export/svg/svg-plan-palette.ts,
    editor/plan/draw-plan.ts,
    editor/plan/plan-palette.ts,
    editor/plan/plan-ink.ts,
    editor/viewport/view-overlay-context.ts,
  ]
status: current
updated: 2026-12-12
---

# ADR-0261: A plan primitive names a layer and an ink, and each plan output owns its colors and weights

## Status

Accepted. Proposed on 12 December 2026 with the plan
`docs/plans/2026-12-12-element-plan-primitives-and-inks.md`, and accepted by the owner the same
day (2026-12-12). All three pull requests have landed. The core vocabulary, the chimney and roof
kind functions, the collector, the inks in the SVG export, and the inks on the plan canvas are
built. Both plan outputs draw the primitives. It fills in the section "A kind draws in the plan as
data" of ADR-0257 and leaves that decision as it is. It also records a correction to section 9.2 of the element descriptor spec, made the same
day.

## Context

ADR-0257 says a kind describes its plan drawing as data. `planPrimitives` returns polygons and
polylines, each with a layer and a named ink, and the canvas drawer and the SVG writer draw them
without knowing the kind. Section 5.5 of the element descriptor spec gives the two shapes and
the style. It does not say what a drawer needs beyond them: where the colors and line weights
live, which nodes are asked, or what the "Roof lines" control acts on.

The code as it stands narrows the answers.

- The plan canvas takes its colors from design tokens through `PlanPalette`, and its line
  weights from the three roles of ADR-0159 in `editor/plan/plan-ink.ts`. The SVG export keeps
  its colors as constants in several files and has no palette.
- The SVG export draws the chimney with code of its own, `svg-chimneys.ts`, in a group named
  after the kind. The canvas draws neither a chimney nor a roof.
- Both outputs cut the scene graph down to the floors they draw before any pass runs. The spec
  wants a kind to be able to draw on a floor other than its node's, so that a roof over the
  floor below can show on the floor above.
- The header has two view toggles, the grid and the dimensions, held as session view state.
  The roof spec adds a third, "Roof lines".
- The two specs disagreed on the roof's creases. Section 10 of the roof spec says ridges, hips,
  and valleys are drawn dashed and lighter. Section 9.2 of the element spec drew them as
  outlines.
- The porch plan was written first. It adds a fifth ink, a light fill for the deck, and needs
  somewhere in each output to put that ink's color.

## Decision

### A primitive carries a layer and inks, and nothing an output can decide

A primitive has a shape, its points, one of four layers, and a style: a fill ink, a stroke ink,
and a dash, each optional. It has no color, no line width, and no kind id.

The layers are an ordered list in core: below the walls, at the walls, above the walls,
annotation. The inks are a list in core too: outline, cut fill, hidden line, light hidden
line, and surface fill (`--color-canvas-surface-fill` on the canvas, added by ADR-0260). Both are arrays that code can walk, and the types are derived from them.

### Each output owns a color for every ink and a weight for every layer

The canvas maps each ink to a field of `PlanPalette`, so the theme tokens color the primitives
in the light and the dark theme. The SVG export gets a palette file with a color for each ink.
Each output has a test that walks the ink list, so an ink that one output forgot fails there.

Line weight follows the layer. On the canvas a layer maps to one of the weight roles of
ADR-0159: the fixture weight below the walls, the cut weight at the walls, the annotation
weight above them. The SVG export has a width in millimeters for each layer. The dash of a
hidden line is a constant of each output as well.

A new ink then costs one member in core and one color in each output, and the drawers stay as
they are.

### A roof's ridges, hips, and valleys are dashed and lighter

The roof spec is right, and section 9.2 of the element spec is corrected to match it. The eave, rake,
and abutment edges take the hidden-line ink. The ridges, hips, and valleys take the light hidden-line ink. Both
are dashed and sit in the layer above the walls.

The two lines share a layer, so they share a weight. Only the color can make the creases
lighter, so they get an ink of their own. Each output draws it like a hidden line, with the same
dash and the layer's weight, in a lighter color of its choosing. The canvas reads a new palette
field, `lightLine`, from a token set in each theme. The SVG export uses a gray from its palette.

### One function collects, and it asks the nodes of every floor

`elementPlanPrimitives(graph, kinds, context)` lives in `core/scene/`, because `core/elements/`
may not import the scene graph. It takes the whole graph and the floor being drawn, and it
calls `planPrimitives` for every node of every registered kind. The kind decides which floors
it answers for: the chimney answers for its node's floor, and the roof for its host floor.
Each result carries the id of its node.

`planPrimitives` is a required field of a kind. A kind with nothing to draw returns an empty
list.

### The drawers place the layers between the hand-written passes

The walls, rooms, openings, stairs, and furniture keep their own passes until the plan drawing
model (#690) moves them to primitives. Until then each drawer draws one layer at a time between
those passes: below the walls after the room fills, at the walls after the walls and before the
openings, above the walls after the furniture on the canvas and after the openings in the SVG,
annotation after the dimensions. The two outputs keep the same order.

The SVG writer groups its shapes by layer (`data-layer="elements-at-walls"` and so on). The
group named `chimneys` goes away, and each shape keeps `data-node-id`.

### The SVG exporter may default to the built-in registry

The exporter takes the kind registry in its constructor and defaults to the built-in one. The
element plan allowed that default on the two scene graph entry points only. The exporter is a
third, because its callers in `app/` and in the project preview build it with no argument and
should not have to name a registry.

### "Roof lines" filters the layer above the walls

The control is session view state beside the grid and dimension flags. It is on at the start
and is not stored. While it is off, the canvas drops every primitive in the layer above the
walls. The SVG exporter has an option that does the same. The project card preview sets it, and
the export commands do not.

Note, 2026-12-24: the control now filters the primitives marked `hidesWithRoofLines`, whatever their
layer, and a layer below the rooms comes first
([[ADR-0303-the-gable-button-leaves-an-end-that-runs-into-another-roof-hipped-and-a-lower-roof-is-drawn-under-the-floor-above]]).

## Alternatives considered

- A primitive could carry a color or a width, so a kind could tint a roof or thicken a line
  itself. Core would then hold theme colors, and the dark theme and the export would each need
  their own. The spec also says a primitive carries no color.
- The weight could sit on the ink. But the outline ink draws a cut stack at the walls, and the
  hidden-line inks draw above them, so the weight would still have to follow where a line sits.
- The creases could stay solid outlines, as section 9.2 first said. A crease is above the cut
  like the eave, and drafting draws what is above the cut dashed. The roof spec also says so.
- The creases could be lighter by weight alone. They share a layer with the eave, so a lighter
  weight would need a weight on the primitive or a layer of their own.
- The hidden line could have a color of its own. It takes the wall color in both outputs, and
  its dash and weight set it apart. A token in each theme block can follow if the story
  baselines show the need.
- The collection could read the graph of the drawn floor, as both outputs do for walls and
  rooms. A kind could then never draw on another floor, and the roof of the floor below would
  need new plumbing later.
- The SVG groups could be named by kind. The writer would have to know the kind to do it, and
  `data-node-id` already identifies each shape.
- `planPrimitives` could be optional. The spec lists the field as required, and its first risk
  is a descriptor where every field is optional.
- A tag could mark roof primitives, so that the control hides roofs only. A primitive has no
  kind and no tag today, and the layer is all a drawer can filter on. This one can be taken up
  again if a second kind draws above the walls and users want it to stay visible.

## Consequences

- A new kind shows in the plan canvas and in the SVG, PNG, and PDF exports once it has
  `planPrimitives`. Nobody edits a drawer for it.
- The text of an exported SVG changes for a project with a stack (the group name) and for a
  project with a roof (a new group and a wider frame).
- "Roof lines" hides everything above the walls, a porch eave included, and whatever a later
  kind draws there.
- Every kind file and every fake kind in a test has to supply `planPrimitives`.
- The exporter is one more place that names the built-in registry.
- A stack and a roof take no tint from their finish in the plan.

## Known limits and follow-ups

- The creases take a new token in each theme block. If either canvas shows them too faint, the
  token values change and nothing else does.
- The roof of the floor below, drawn solid in the plan of the floor above, comes with a later
  roof slice (#1034). The collection already asks every node. The context still needs the
  floor below.
- Finish tints in the plan wait for #1272 and #690.
- Selection emphasis, the hit test, and bounds come with the next slice of the element work.
- The SVG dash length is in plan millimeters and does not follow a print scale. Sheets and
  scales belong to #690.
- The export commands draw every floor in one picture, so the roof lines of all floors overlap
  there. An export of one floor at a time is a separate issue.

## References

- `docs/plans/2026-12-12-element-plan-primitives-and-inks.md`
- `docs/specs/2026-12-07-element-descriptors-and-scene-view.md`, sections 5.4, 5.5, 9.1, and 9.2
  (corrected by this record)
- `docs/specs/2026-12-04-roofs-and-porches.md`, section 10
- The porch views plan, `docs/plans/2026-12-11-porch-views.md` on the porch branch, cycles 15, 16,
  and 28
- [[ADR-0257-element-kinds-are-described-once-per-layer-and-named-by-one-element-reference]]
- [[ADR-0159-plan-ink-weight-hierarchy]]
- [[ADR-0255-the-roof-core-lands-as-pure-functions-ahead-of-the-views]]
- [[ADR-0254-a-chimney-stack-is-derived-as-one-segment-for-each-floor-it-crosses]]
