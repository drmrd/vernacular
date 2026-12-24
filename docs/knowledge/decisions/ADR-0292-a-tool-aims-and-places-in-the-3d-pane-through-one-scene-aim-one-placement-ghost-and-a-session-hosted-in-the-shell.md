---
slug: decisions/ADR-0292-a-tool-aims-and-places-in-the-3d-pane-through-one-scene-aim-one-placement-ghost-and-a-session-hosted-in-the-shell
title: 'ADR-0292: A tool aims and places in the 3D pane through one scene aim, one placement ghost, and a session hosted in the shell'
type: decision
tags: [tools, editor, scene, engine, bridge, walk-mode, accessibility, keyboard]
related:
  [
    decisions/ADR-0293-add-steps-previews-its-flight-at-the-pointer-and-the-keyboard-places-it-too,
    decisions/ADR-0283-a-tool-is-a-state-machine-behind-one-host-and-one-keyboard-router-owns-every-key,
    decisions/ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys,
    decisions/ADR-0272-a-tool-is-one-entry-in-a-tool-registry-and-its-readers-name-no-tool,
    decisions/ADR-0155-keyboard-and-command-model,
    decisions/ADR-0170-scene-session-state-in-a-bridge-provider,
    decisions/ADR-0287-the-porch-tool-draws-a-rectangle-against-the-house-and-add-steps-arms-a-second-porch-tool,
  ]
sourceFiles:
  [
    docs/plans/2026-12-21-preview-porch-steps-at-the-pointer.md,
    core/scene/scene-aim.ts,
    core/scene/placement-ghost.ts,
    engine/scene/aim-scene.ts,
    engine/scene/pick-scene.ts,
    engine/scene/placement-ghost.ts,
    engine/scene-view/scene-view.ts,
    bridge/scene-placement/scene-placement-store.ts,
    bridge/react/scene-placement-context.ts,
    bridge/react/scene-placement.tsx,
    bridge/react/scene-placement-gate.ts,
    bridge/react/use-placement-ghost-group.ts,
    bridge/react/walk-camera-controls.tsx,
    bridge/react/use-pointer-locked-within.ts,
    bridge/react/camera-controls-hint.tsx,
    bridge/react/scene-pane-shell.tsx,
    bridge/react/live-scene-view.tsx,
    editor/tools/tool-entry.ts,
    editor/tools/armed-tool-session.tsx,
    editor/tools/tool-feedback-context.ts,
    editor/tools/tool-feedback-provider.tsx,
    editor/tools/tool-feedback-speech.ts,
    editor/plan/active-tool-pointer-host.tsx,
    editor/plan/tool-feedback-layer.tsx,
    editor/plan/ghost-color.ts,
    editor/plan/use-end-of-tool-sentence.ts,
    editor/shell/shell-providers.tsx,
    editor/shell/scene-placement-link.tsx,
    editor/shell/scene-tool-status.tsx,
  ]
status: current
updated: 2026-12-23
---

# ADR-0292: A tool aims and places in the 3D pane through one scene aim, one placement ghost, and a session hosted in the shell

## Status

Current. Built with the plan `docs/plans/2026-12-21-preview-porch-steps-at-the-pointer.md`, for
issue #1714. The owner ruled on the plan's questions on 2026-12-21. "Add steps" on a porch is the
first tool to use this path. What that tool does with it is
[[ADR-0293-add-steps-previews-its-flight-at-the-pointer-and-the-keyboard-places-it-too]]. Amended on
2026-12-22: walk mode places at the center of the view with the pointer captured (ADR-0293, ruling
8). Amended on 2026-12-23: the controls hint names what a held placement places (ADR-0293, ruling
12).

## Context

Until this change a tool lived in the plan. `ActiveToolPointerHost` in `editor/plan/` ran the hook
of the armed tool, so with the plan hidden no tool hook was mounted. The live region and the notice
of the tool feedback, the Escape rung that returns to Select, and every drawing of the feedback were
plan-only too. `HiddenPlanToolDisarmer` returned a tool that works on the selected element to Select
as soon as the plan was hidden.

The 3D pane had picking (`pickScene`, `pickSceneAt`), which returns the element and surface under
the pointer but no hit point. It had no placement and no hover. In walk mode a click on the canvas
captured the pointer for looking.

The owner asked for porch steps that can be placed from the 3D pane, with a see-through preview
that shows in both views (ADR-0293, rulings 2 and 4). Later rulings narrowed this. Aiming and
placing in the 3D pane work in walk mode only, because the owner found them awkward with the orbit
camera (ruling 7). In walk mode the pointer stays captured, the center of the view aims, and a click
places (ruling 8, which replaced the free pointer of ruling 6).

## Decision

### The scene aim

`SceneAim` (`core/scene/scene-aim.ts`) is plain data: the ray's origin and unit direction in world
millimeters, the deciding hit's point and distance when the ray hits something, and the pixel
spread. The pixel spread is how many millimeters one screen pixel covers at one millimeter from the
eye, `2 * tan(fov / 2)` over the viewport height. A caller multiplies it by a distance to get a snap
radius that feels the same on screen near and far.

The engine's `aimSceneAt` (`engine/scene/aim-scene.ts`) casts the ray and decides the hit with
`decidingSceneHit`, the function picking now shares. A wall the near-wall fade has hidden and a
drawing-aid line are passed through, and the ground loses a near tie, exactly as for a click that
selects. `SceneView.aim` sits beside `SceneView.pick` and casts at the view's latest root. No
Three.js type leaves the engine.

The aim takes a perspective camera only, because the pixel spread and the eye at the ray origin
hold for no other projection. The live pane's camera is perspective in both camera modes. The
bridge casts the camera of `@react-three/fiber` to that type, since the library's camera type
cannot say so.

### The placement ghost

`PlacementGhost` (`core/scene/placement-ghost.ts`) is what a tool shows in the 3D pane: upright
prisms (`GhostPrism`, a convex counterclockwise footprint in plan millimeters, with a bottom and a
top in world heights), an opaque CSS color, and whether the ghost is snapped. The engine's
`reconcilePlacementGhost` draws it into a group of its own:

- Unlit (`MeshBasicMaterial`) in the color the editor passes in, so the ghost keeps the editor's
  one look for "where this will land" whatever the light in the scene. The edges are drawn at full
  strength, so steps read as steps.
- See-through at 0.45 opacity when snapped and 0.2 when floating, so the moment a snap takes is
  seen.
- Depth-tested, with depth writes off. The house hides the part of the ghost that stands behind it,
  so the user can judge where it stands, and the ghost never hides itself. It is not drawn over
  everything, as the selection outline is.
- No shadow cast or received, and not enrolled in the near-wall fade.
- An equal ghost builds nothing new. A new ghost or `null` frees the old geometries first.

The group lives on the persistent scene beside the root, never under it, like the aim outline and
the selection outline. So `pick` and `aim` never hit it, the scene bounds and the camera framing do
not see it, and the reconciler of the built scene neither builds nor disposes it. A change to it
requests a frame, because the frame loop runs on demand.

The color comes from the design system. `resolveGhostColor` (`editor/plan/ghost-color.ts`) reads
`--color-canvas-ghost`, the token of the plan's move ghost, and drops its alpha, since the material
carries its own opacity. The engine takes a color value, never a custom property name.
`ScenePlacementLink` reads the token from the `[data-theme]` wrapper at mount and again when the
theme changes. `DEFAULT_GHOST_COLOR` (`#8b692a`, the light theme's token made opaque) is the
fallback for a token that reads empty, and the scene harness draws its baselines in it.

### The channel to the 3D pane

`ScenePlacementStore` (`bridge/scene-placement/scene-placement-store.ts`) holds what the editor
wants from the 3D pane while a tool is armed: the ghost, and the handlers `onAim` and `onPlace`,
each given a `SceneAim`. It also holds the plan direction the camera looks along while a placement
is held, for keys that follow the camera (ADR-0293). The shell makes one store and gives it through
`ScenePlacementProvider`, beside the other bridge stores (ADR-0170).

`ScenePlacement` (`bridge/react/scene-placement.tsx`) runs inside the canvas. It draws the held
ghost in every camera mode, so the ghost that the plan pointer or the keyboard moves shows in the 3D
pane with the orbit camera too. Only while the gate below is open does it aim and listen for a
placing click on the canvas:

- when the gate opens, and on each frame after the eye walked or turned, it aims through the center
  of the view;
- a primary press aims through the center again, and its release calls `onPlace` with the last aim
  the pane reported. A secondary button places nothing.

The press aims first because an undo or an arrow key can move the ghost away from the center while
the eye stands still, and the release must add the flight that shows. The viewport height is read at
the aim, so a resize of the pane does not aim by itself. The placement listens to no pointer move,
and no press or release listener is attached while the gate is closed.

### Walk mode only

`placementTakesPointer({ held, mode, locked })` (`bridge/react/scene-placement-gate.ts`) is the one
place that reads the camera mode for a placement. It is true only while a placement is held, the
camera mode is walk, and the canvas holds the pointer (`usePointerLockedWithin`). The editor's
session and the store's contract know no camera mode and no pointer capture.

In walk mode, while a placement is held:

- A click on the canvas with the pointer free captures it, as with no placement, and places nothing.
  Every capture request stays inside that click, so it always has a user gesture.
- With the pointer captured the mouse turns the head, the aim follows the center of the view, and a
  click places. A placement that starts while the pointer is captured keeps it, and the pointer stays
  captured after a click that places.
- Escape frees the pointer and the placement stays armed, with the ghost where it stood. The browser
  takes that key press, and the page cannot tell it from a window that lost focus, so a lost capture
  never ends the tool. The next Escape reaches the shell and returns to Select.
- W, A, S, and D walk, and the ghost follows the eye.
- The pane shows the aim dot while it aims, with the aim guide on or off. The first line of the walk
  controls hint reads "Click to place" while the pointer is captured and "Click to aim" while it is
  free. A session can give its scene handlers a `placedName`, and the line then ends with that name,
  as in "Click to place steps".

With the orbit camera the pane takes no aim and no placing click. Every gesture works as it did: a
drag orbits, and a click selects when the selection toggle allows it. `selectionAllowed` did not
change. A click that selects something else ends a tool that needs its selection, as it did before.
While a placement with a `placedName` is held, the orbit hint reads "Walk to place steps" where it
otherwise reads "Click to select" (ADR-0293).

### A session for the armed tool, hosted in the shell

A tool's state must not depend on which panes are mounted. `ToolEntry` gains `useSession`, a hook
that returns a `ToolSession`: plan pointer handlers, scene handlers, or both.
`ArmedToolSessionHost` (`editor/tools/armed-tool-session.tsx`) runs it once in the shell, above both
panes, keyed by tool id, from the arming of the tool to its end, in every view mode. The session
keeps its identity across renders, so a pointer move that redraws the ghost hands the panes no new
session. A tool with `usePointerHandlers` is still hosted by the plan. `ActiveToolPointerHost` takes
the plan handlers from the session when the tool has one.

`ScenePlacementLink` (`editor/shell/scene-placement-link.tsx`) is a render-nothing layer inside the
host. It sets the store to the session's scene handlers and the prisms of the feedback ghost, and
back to null on Select, for a tool with no scene handlers, and on unmount. The store's provider
wraps the host, so the session can read the store too.

`ToolEntry` also gains `placesInScene`. `HiddenPlanToolDisarmer` leaves such a tool armed when the
plan is hidden. Every other tool that keeps the selection still returns to Select.

### The ghost goes through the feedback context

The feedback context stays the one channel a tool draws through (ADR-0273). `ToolFeedback` gains
`ghost`, a `ToolGhost` that carries plan shapes (polygons and polylines in plan millimeters), 3D
prisms, and `snapped` in one value. The context gains `moveGhost`, which changes the ghost and the
candidate in silence and raises no `attempt`, as `moveOutline` does. An `ArmTool` context arms a
tool and shows its first feedback in one update, so the change of tool keeps it.

`ToolFeedbackLayer` draws the ghost's shapes in `--color-canvas-ghost`, filled at 35 percent when
snapped and 12 percent when floating.

### The tool's sentences in the 3D pane

`SceneToolStatus` (`editor/shell/scene-tool-status.tsx`) gives the scene pane the armed tool's
visible notice and a polite live region, only while the plan is hidden. In the split view only the
plan speaks, so nothing is said twice. The notice is `aria-hidden`, since the live region speaks it.
The speech rule moved out of the plan overlay to `editor/tools/tool-feedback-speech.ts`, so the plan
and the scene pane say the same thing.

`useEndOfToolSentence` used to empty a sentence that stands under Select as soon as the plan was
hidden, which emptied "Steps added" at once in the 3D-only view. It now empties it on a change of
view mode and lets it stand while the view stays.

### Escape runs in the shell

`useEscapeToSelect` moved from the plan view to an `EscapeToSelect` layer in `shell-providers.tsx`,
so Escape ends an armed tool in every view, the 3D-only view included. The order of the Escape
ladder (ADR-0155) is the same in the plan and split views.

## Consequences

- A tool can show where its placement goes in both panes and take a placing click in the 3D pane
  without naming the engine, the camera mode, or Three.js. The layers keep their rules: `engine/`,
  `bridge/`, `editor/plan/`, `editor/tools/`, and `editor/shell/` name no porch in this code, apart
  from the harness fixtures.
- The scene harness has two scenes for a ghost of porch steps, `porch-steps-ghost` and
  `porch-steps-ghost-floating`, drawn through the same ghost-group hook as the live pane.
- `ArmedToolSessionHost` is a step toward the one tool host of ADR-0283. That host absorbs it, and
  the scene aim becomes one more input of its vocabulary, beside the plan millimeters it names.
- Two hosts run tools until then: the shell's session host and the plan's pointer host. Only the
  steps tool has a session today.

## Known limits and follow-ups

- The aim holds for a perspective camera only. An orthographic camera would need a choice of what
  the pane does before the cast in the bridge can go.
- The 3D pane draws no marks of where a placement may go. The plan does, and the 3D pane has only
  the snap.
- On each ghost move the link sets the store to null and then to the new value, so subscribers see a
  passing null. The pane reads the held state through React, where the null never shows, and its aim
  at the opening of the gate depends on that state alone.
- Other placing tools (Porch, Bay window, Chimney) can take the same scene aim once they have a
  session.
- Placing in walk mode needs a pointer the browser can capture. A touch screen places from the plan
  or with the keyboard.

## References

- Plan: `docs/plans/2026-12-21-preview-porch-steps-at-the-pointer.md`, "How the 3D path works" and
  "Decisions this plan makes".
- [[ADR-0293-add-steps-previews-its-flight-at-the-pointer-and-the-keyboard-places-it-too]]: the
  first tool on this path.
- [[ADR-0283-a-tool-is-a-state-machine-behind-one-host-and-one-keyboard-router-owns-every-key]]: the
  host that absorbs the session.
- [[ADR-0273-a-registered-tool-shows-its-feedback-through-one-context-and-owns-its-keys]]: the
  feedback context.
- [[ADR-0155-keyboard-and-command-model]]: the Escape ladder.
