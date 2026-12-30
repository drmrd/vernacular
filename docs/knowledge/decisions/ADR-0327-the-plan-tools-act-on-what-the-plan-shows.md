---
slug: decisions/ADR-0327-the-plan-tools-act-on-what-the-plan-shows
title: 'ADR-0327: The plan tools act on what the plan shows'
type: decision
tags: [bridge, editor, plan, selection, undo-redo, clipboard, underlay, calibration, porch, units]
related:
  [
    decisions/ADR-0020-bridge-owned-selection-outside-undo,
    decisions/ADR-0037-image-underlay-and-calibration,
    decisions/ADR-0040-clipboard-and-transforms,
    decisions/ADR-0042-underlay-asset-persistence,
    decisions/ADR-0263-an-element-kind-carries-its-remove-and-its-translate-and-two-commands-apply-them,
    decisions/ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys,
    decisions/ADR-0282-undo-steps-record-replaced-slices-and-transactions-replace-coalescing,
  ]
sourceFiles:
  [
    app/app.tsx,
    bridge/clipboard/clipboard-store.ts,
    bridge/react/selection-provider.tsx,
    bridge/selection/room-selection-follower.ts,
    editor/elements/porch/use-arm-porch-tool.ts,
    editor/elements/porch/use-steps-placement.ts,
    editor/plan/calibration-tool.ts,
    editor/plan/selection-key-actions.ts,
    editor/plan/use-calibration-arming.ts,
    editor/plan/use-calibration-interaction.ts,
    editor/plan/use-element-handles.ts,
    editor/plan/use-underlay.ts,
  ]
status: current
updated: 2026-12-28
---

# ADR-0327: The plan tools act on what the plan shows

## Status

Current. It amends three records: ADR-0020 (what the selection holds after an undo), ADR-0037 (what
the calibration tool stores and when it ends), and ADR-0040 (how long the in-app clipboard lasts).
The schema does not change. The owner has not ruled on the choices marked as defaults, and they are
open to change.

## Context

Several plan tools kept state that the plan had moved away from.

- The calibration tool stored its first click as a point of the plan. An undo between the two clicks
  changed the scale or the place of the image, and the second click then measured from a point that was
  no longer on the image. The stored scale was wrong, and nothing said so. After a finished calibration
  the tool stayed active with no image to calibrate, so two more clicks did nothing.
- The in-app clipboard lived in the plan view. A change to the 3D-only view removed the plan view and
  the copy with it. A browser that lets a page read the system clipboard hid this. One that refuses
  the read lost the copy, and the paste said nothing.
- An undo that removed an element left it in the selection. The next Shift-click then made a selection
  of two, of which the user saw one, and the inspector offered nothing for it.
- A porch selected in the 3D view keeps its selection while the plan shows another floor. The plan
  painted its handles there, and a drag moved a porch that the plan did not show. "Add steps" and
  "Add arm" of the same porch started a tool that ended at once, because the tool looks for the porch
  on the active floor.

## Decision

1. **A calibration point belongs to the image.** The tool stores the first click in image pixels. The
   line on the plan starts where that pixel is now, and the second click is read with the placement of
   that moment. An undo, a redo, or a move between the clicks therefore gives the right scale. If the
   image is gone, the next click says so and the tool ends.
2. **A calibration ends its tool.** After a scale is stored the active tool is Select. The entered
   distance stays for the next calibration. A refused measurement keeps the tool active, so the user
   can correct the distance and measure again. (Default. Staying active for another measurement was the
   other choice. Calibration is done once for most images, and the next click is usually a selection.)
3. **The in-app clipboard belongs to the browser tab.** The application provides it above the
   workspace, so a copy lasts through each change of view, a visit to the Projects page, and the
   opening of another project. A paste into another project goes through the same checks as a paste from
   the system clipboard, which already carried copies between projects. A paste that finds nothing says
   so on the plan. (Default for the reach across projects.)
4. **The selection holds only elements that exist.** When a change of the project is complete, the
   selection drops each reference whose element is gone, whatever removed it: a command, an undo, a
   redo, or a discarded drag. While a drag or a live edit is open nothing is dropped, because an
   element or a room can go and come back within it. A room that took another id is followed first,
   as before. A redo that brings an element back does not select it again.
5. **Handles belong to an element that the plan draws.** The plan paints and offers the handles of the
   selected element only when it draws that element and the user can select it there: on the active
   floor, not hidden, and in a layer that the current edit layer leaves open. Delete, the arrow keys,
   and R still act on an element of another floor that was selected in the 3D view, as ADR-0263 says.
6. **A button that adds to a porch shows the floor of the porch first.** "Add steps" and "Add arm"
   change the active floor to the floor of the porch, keep the porch selected, and start the tool.
   (Default. A button that is unavailable with a reason was the other choice. The user has asked for
   steps on this porch, so there is only one floor the button can mean.)

## Consequences

- The bridge drops the references in one place, beside the follower that keeps a room selected when its
  id changes, and after it. A tool need not check for a removed element itself. The checks that exist
  do no harm, and they stay where a tool can run without the selection provider.
- ADR-0273 describes an undo that leaves the reference of a placed porch in the store. The reference
  now goes too. The rule there, which compares the elements that the plan shows, still holds.
- The clipboard is not stored. A reload of the page empties it, and the system clipboard remains the
  way between tabs.
- Rotation of an image is still fixed at 0 (ADR-0037). The two conversions between plan points and
  pixels are now exported side by side, so a later rotation changes one module.
