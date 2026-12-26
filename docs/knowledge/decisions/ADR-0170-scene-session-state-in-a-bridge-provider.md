---
slug: decisions/ADR-0170-scene-session-state-in-a-bridge-provider
title: 'ADR-0170: Scene session state moves into a bridge-owned provider'
type: decision
tags: [architecture, bridge, editor, three-dimensional, session-state, camera]
related:
  [
    decisions/ADR-0330-how-the-3d-camera-zooms-near-its-pivot-which-key-press-a-walk-takes-and-what-a-file-or-folder-reports,
    decisions/ADR-0146-environment-panel-and-session-contract,
    decisions/ADR-0020-bridge-owned-selection-outside-undo,
    decisions/ADR-0075-three-dimensional-preview-camera-fit,
    decisions/ADR-0111-story-coverage-guardrail-and-backfill-policy,
    decisions/ADR-0135-walk-collision-swept-movement-and-thickness-standoff,
    decisions/ADR-0198-open-doors-follow-the-scene-session,
    decisions/ADR-0268-the-live-3d-view-renders-on-demand,
  ]
sourceFiles:
  [
    bridge/index.ts,
    bridge/scene-session/scene-session-store.ts,
    bridge/react/scene-session-context.ts,
    bridge/react/scene-session-provider.tsx,
    bridge/react/use-scene-navigation.ts,
    bridge/react/use-scene-navigation.test.tsx,
    bridge/react/use-scene-navigation-saved-camera.test.tsx,
    bridge/react/use-building-view-state.ts,
    bridge/react/use-framed-scene.ts,
    bridge/react/use-scene-environment.ts,
    bridge/react/scene-camera-seed.ts,
    bridge/react/scene-camera-seed.test.ts,
    bridge/react/orbit-camera-controls.tsx,
    bridge/react/orbit-camera-controls.test.tsx,
    bridge/react/walk-session.ts,
    bridge/react/walk-camera-controls.tsx,
    bridge/react/walk-interaction.ts,
    bridge/react/live-scene-view.tsx,
    bridge/react/use-live-view-readiness.ts,
    bridge/react/live-scene-frame-signal.tsx,
    bridge/react/use-ambient-occlusion.ts,
    bridge/react/ambient-occlusion-render-takeover.tsx,
    bridge/react/ambient-occlusion-render-takeover.test.tsx,
    editor/shell/editor-shell.tsx,
    editor/shell/shell-providers.tsx,
    engine/scene/orbit-controls.ts,
    engine/scene/orbit-controls.test.ts,
    e2e/tests/journeys/scene-view-switch-keeps-state.spec.ts,
    e2e/tests/scene-orbit-pivot-holds.spec.ts,
    e2e/tests/live-pane-camera-drags.ts,
  ]
status: current
updated: 2026-12-26
---

# ADR-0170: Scene session state moves into a bridge-owned provider

## Status

Accepted, landed with issue #603. This record covers the store, the context and provider that
expose it, and the seeding contract each preview hook follows: the navigation state, the
building scope and underground visibility, the edge overlay, the view color temperature, the
saved camera position, and the walk controller's pose and open doors all read and write the
same store, one hook per cycle of the same branch. It extends
[[ADR-0146-environment-panel-and-session-contract]], which put the sibling `EnvironmentState`
contract in the same shape and, at the time, kept view color temperature out of it on the
reasoning that the field "remains view-local." This record moves that field into session state
after all, for the reason explained below.

> Amended by [[ADR-0198-open-doors-follow-the-scene-session]] on 2026-11-16. The open-door ids no
> longer only seed the walk controller on mount. The live openings follow every change to the
> stored set in both camera modes, so a write from outside a walk, such as the toolbar's "Close
> doors and windows" control, reaches the scene. Each newly built scene root is posed from the
> stored set, in orbit mode as well as walk mode.

> Superseded in part by [[ADR-0268-the-live-3d-view-renders-on-demand]] on 2026-12-15. The live
> canvas no longer runs an always-on frame loop. It draws on demand and draws continuously only
> while an animation source is active, so the statement about the frame loop under "Alternatives
> considered" is history. The reasons that alternative was rejected still hold.

## Context

Switching the editor's view mode unmounts the 3D preview subtree: `ViewModeViewport` renders the
preview only while the mode is `preview` or `split`, and renders nothing for it while the mode is
`plan`. Every piece of state that lived inside that subtree as component-local `useState` or a
ref was discarded on unmount and re-created from scratch on the next mount. Reported as issue
#603, this showed up as the camera mode, the selection and reveal-interior toggles, the pose an
applied camera preset landed on, the view's color temperature, the building scope and underground
visibility, the edge overlay, and any doors opened during a walkthrough all resetting to their
defaults every time a viewer glanced at the plan and came back. The live camera itself reframed to
the whole model on return, because `userControlled` (the flag that stops `FrameCamera` from
refitting) also lived in that same discarded state and always came back `false`.

None of this state belongs in the building model or the undo history. It answers "where is the
camera and what is the viewer currently looking at," the same category ADR-0020 already drew a
line around for 2D selection, and ADR-0146 drew again for the Environment panel's session
contract. What #603 exposed is narrower: the existing bridge-owned stores for selection and
environment both happen to be mounted above the preview subtree already, so they already survive
a view-mode switch. The state named above had never been given a home above that subtree, so it
never survived the switch.

## Decision

The state listed above moves out of the preview subtree's local `useState` and refs into a new
bridge-owned store, `createSceneSessionStore()` in `bridge/scene-session/scene-session-store.ts`.
The store follows the same shape as `createEnvironmentSessionStore()`: a factory closing over a
mutable snapshot and a listener set, exposing `getSceneSession()`, `updateSceneSession(patch)` as
a partial-patch merge rather than a whole-value replace, and `subscribe(listener)`, with no
dependency on React, the dispatcher, or the undo history. `bridge/react/scene-session-context.ts`
and `bridge/react/scene-session-provider.tsx` expose it to components: `SceneSessionProvider`
wraps a store in context, `useSceneSession()` reads a live snapshot through
`useSyncExternalStore` and returns it alongside the patch function, and both are re-exported
additively from `bridge/index.ts` beside the equivalent environment and selection exports.

`editor/shell/shell-providers.tsx`, the module that owns the editor shell's provider pyramid,
mounts one `SceneSessionProvider`, created once per shell instance, inside
`SessionStateProviders` beside `EnvironmentSessionProvider`; `editor-shell.tsx` renders that
pyramid around the frame. That places the provider
above `ViewModeViewport`, so the store outlives every mount and unmount of the preview subtree
that a view-mode switch triggers. `ViewModeViewport` itself is unchanged: it keeps rendering the
preview subtree only for `preview` and `split`, so the subtree still fully unmounts in plan mode.
The change moves the state's home; the subtree still comes and goes as before.

Each hook that used to own a slice of this state locally now seeds its starting value from the
store on mount and writes every change back to it, instead of defaulting fresh each time.
`useSceneNavigation` moves first: camera mode, the selection and reveal-interior toggles, and the
applied preset pose all come from the session snapshot, and `userControlled` seeds `true`
whenever the store already holds a saved camera position, so a remount does not trigger a
reframe. The building-scope and underground-visibility hook, the edge-overlay hook, the view's
color-temperature hook, and the walk controller's saved pose and open-door ids follow the same
pattern in their own cycles. Because these hooks also render outside `EditorShell`, in stories
and in isolated component tests, the context layer falls back to a private, per-mount store when
no provider is present (`useSceneSessionStoreOrLocal()`), so nothing outside the shell has to
construct a provider just to render.

Camera pose restoration takes two different shapes because the two camera modes differ in what
the bridge layer can actually observe. Orbit mode restores position only: `OrbitCameraControls`
wraps `engine/scene/orbit-controls.ts`'s `OrbitController`, whose surface is write-only
(`setTarget`, no getter), so the pivot target left by a manual pan cannot be read back without an
engine change, and this decision does not make one. Walk mode restores everything (position, yaw,
pitch, and the set of open door ids) because `WalkState` and `OpeningInteractionState` are already
plain values passing through refs in `bridge/react/walk-camera-controls.tsx`. The same store
write also keeps the walk pose across an orbit round trip within a single mount, not only across
a remount: entering walk mode used to reseed from the live camera every time, even when the
controller itself never unmounted.

> Updated on 2026-11-19 (issue #608). A resumed walk pose keeps its plan position, yaw, and
> pitch, but its eye is seated at the active floor's elevation plus the eye height, so a pose
> left on another floor comes back on the active one. See the amendment of 2026-11-19 in
> [[ADR-0064-three-dimensional-camera-navigation]].

Proxy positions, the on-screen accessibility targets that track each entity, are named in the
issue but excluded here on purpose. They are a per-frame projection recomputed continuously from
the live camera and scene root, so restoring a stale array on remount would show proxy targets at
coordinates from before the remount, worse than the frame or two they already take to repopulate
on their own.

## Consequences

`SceneSessionProvider` becomes a new permanent surface off `bridge/index.ts`, alongside
`EnvironmentSessionProvider` and the selection store. Any test or story that renders a piece of
the preview subtree standalone, outside `EditorShell`, needs to construct it going forward, the
same retrofit shape the environment-session store already established.

This record amends ADR-0146's stance on view color temperature. That record kept the field out of
`EnvironmentState` because it is the schematic rig's tint rather than part of the persisted
environment model, and called it "view-local" on that basis. It still is not part of
`EnvironmentState`, and the rest of that contract (mode, observed time, cloud cover, the color
check) is untouched; but "view-local" no longer means "discarded on remount." The field now lives
in the scene session store alongside the rest of the preview's session state.

A few things still reset on a view-mode switch, and this decision does not change that. The R3F
canvas and its Three.js camera object are torn down and rebuilt on every mount; that state was
never serializable and is not preserved here. The orbit pivot target is not restored, only
position, so the first drag after returning to 3D pivots on the model's framed centroid rather
than the exact point the viewer last panned to. Proxy positions repopulate over the first frame or
two after a remount rather than restoring instantly, by design, as explained above.

The change also fixes a second, related bug for free: a walk-orbit-walk round trip within one
mount used to reseed the walk pose from the live camera every time the mode toggled back to walk;
it now reads the last saved walk pose instead, so the walk position holds steady across an orbit
detour.

The 2026-08-31 rendering-realism campaign extended the store with two readiness facts,
`sessionRestored` and `frameDrawnSincePipelineSettled`, and the provider now derives a
`data-live-view-ready` attribute from them on a layout-neutral host element around its children.
The `useLiveViewReadiness` hook turns producer events into those facts: the live canvas notes the
session as applied on mount, the ambient-occlusion takeover notes each pipeline build's start and
settlement, and a per-frame signal notes the first frame drawn after settlement, re-arming on
every build rather than latching once. The attribute exists for the WebGPU visual-regression
gate, which must not capture a frame that predates session restore or a pipeline rebuild. A
build stopped when realistic lighting turns off or the view unmounts now settles these facts too;
see "Amendment 2026-11-17: a cancelled build settles readiness" at the end of this record (#630).

A true fix for the orbit pivot target needs a read-back method added to
`engine/scene/orbit-controls.ts`'s `OrbitController`, which is an engine-layer change outside this
decision's scope; track it as a follow-up rather than folding an engine edit into a bridge-layer
lane.

## Alternatives considered

Keep the preview subtree mounted at all times and hide it with styling instead of unmounting it,
so nothing needs saving or restoring in the first place. Rejected: nothing in the codebase pauses
a hidden view today. The live canvas runs with an always-on frame loop unconditionally, and the
walk controller's keyboard and pointer listeners are gated only on an `enabled` prop, not on
visibility, so a hidden mount would keep driving the walk camera in the background while the
viewer works in the plan. A hidden parent also collapses the canvas's measured size to nothing,
which would need an explicit resize on reveal to recover correctly. Building all of that is new
surface area with no existing pattern to extend, and it breaks an existing end-to-end assertion
that checks for the 3D region's absence from the DOM in plan mode, not merely its visibility.

Restore state on remount without a shared store, by threading saved values down as props from
whatever level already survives the switch. Rejected: nothing in the current component tree
survives a view-mode switch except `EditorShell` and the providers it already mounts. Reaching
that state down through props to each consuming hook would mean building separate, one-off
plumbing per field, duplicating what the environment-session store already established as the
shape for this exact problem.

Hold the state on a field in the persisted building model instead of a bridge-owned store.
Rejected on the same grounds ADR-0020 gives for 2D selection: this is state about where the
viewer is looking, not content of the building, and letting a camera nudge, a preset pick, or a
door opened for a walkthrough appear as an undoable edit would be wrong, and not
only inconvenient. Session state stays outside `core/` and outside undo.

## Amendment 2026-11-17: a cancelled build settles readiness

Issue #630 reported a gap in the readiness facts. If realistic lighting turned off while an
ambient-occlusion build was still running, that build never reported settlement:

1. Turning realistic lighting on started a build. `notePipelineBuildStarted` set the in-flight ref
   to true and wrote `frameDrawnSincePipelineSettled: false`.
2. Turning it off ran the teardown in `useAmbientOcclusion`. The teardown marked the build as
   cancelled and sent no note.
3. Each drawn frame reached `noteFrameDrawn`, which returned early because the ref was still true.
4. The build resolved late. Its pipeline was disposed as stale, and the cancelled flag swallowed
   its settle callback.

The ref stayed true, so the drawn-frame fact stayed false and `data-live-view-ready` read `"false"`
on a stable schematic view. Only the next build or a remount of the view cleared it.

`AmbientOcclusionRenderTakeover` now sends `onPipelineSettled` when an active period ends, either
because realistic lighting turns off or because the takeover unmounts. A second effect in the
takeover, keyed on the active gate and the settle callback, sends it from its cleanup. If a build
was in flight at that moment, the view does not count as ready at once. It counts as ready after
the next drawn frame, because the frame on screen at the toggle can still show the realistic
lighting, and a capture must not take it. A build that rejects settles as well: the hook catches
the error, warns on the first failure, and still calls its settle callback, so the view becomes
ready and draws through the plain renderer fallback.

Those two moments cover every cancel path. While the takeover stays active, a teardown of the
build hook comes from a change to one of its effect inputs, and the hook's setup then starts a new
build in the same effect flush. So only lighting off and unmount stop a build with no build after
it. The replacements differ in which effects run:

- A new renderer, scene, or camera re-runs only the hook's build effect. The takeover's effect
  does not run and sends no settle note, and the start note of the new build keeps the view
  waiting.
- A new identity of the settle callback re-runs both effects in one update. The settle note of
  the old period must then land before the start note of the new build, or a frame of the new
  build would count as ready. It does land first, because both effects are passive and the
  cleanups of a flush run before its setups. That order comes from how the UI library runs
  effects, and its commit code (version 19.2.6) was read to confirm it. The application does not
  make this update today, since `useLiveViewReadiness` memoizes its notes on the store, so the
  rule guards a later change.

The application renders under strict mode (`src/main.tsx`), which in development runs each effect
a second time on mount. That second run also does every cleanup before every setup, so the view
keeps waiting for the second build.

The build hook keeps its own rule that a cancelled build never reports settlement. The scene
harness calls `useAmbientOcclusion` directly and waits on its settle callback before it draws the
ready frame, so it must not see a cancelled build as settled
([[ADR-0151-ambient-occlusion-render-pipeline]]).

The alternative was a third callback on the hook, fired from the teardown only for a build still
in flight. It is more exact, and it keeps the build lifecycle in one place. But the hook is at its
parameter limit, so it would need an options object and a change at the harness call site. Both
designs give the same results today. The cost of this one: the takeover derives the active gate
beside the hook. If a later change adds a cancel inside the hook that starts no new build while
the gate stays active, that path will need its own note.

`bridge/react/ambient-occlusion-render-takeover.test.tsx` renders the takeover with a fake pipeline
builder, so each test decides when a build resolves. Its six cases:

- Lighting off during a build: the view is ready after the next frame, the takeover sends one
  settle note, and the late completion sends none.
- A camera change replaces a build in flight: the view keeps waiting for the replacement.
- Lighting off and on with no frame between: the view keeps waiting for the new build.
- Unmount during a build: one settle note, and none from the late completion.
- A render under strict mode: two builds start, the view keeps waiting for the second, and the
  late first build changes nothing.
- A new identity of the settle callback during a build: a second build starts, the view keeps
  waiting, and the late first build changes nothing.

Run with the readiness hook and provider tests, the three files pass 8 of 8 tests.

Two runs with a temporary change showed that the cases can fail. The file was restored after each
run.

- When the file had its first four cases, the guard that keeps a stopped build quiet was removed,
  so a stopped build reported late. All four cases failed. The
  lighting-off case and the unmount case failed on the count of settle notes (2 where 1 is
  expected), and the other two on the readiness fact.
- With all six cases, the hook's build effect was changed from a passive effect to a layout
  effect. In an ordinary update that puts the start note of a replacement before the settle note.
  The settle-callback case failed, because the view read ready during the new build, and the
  other five passed. That case is the one that pins the order. The strict mode case passed under
  this change, because the strict second run does all cleanups before all setups across both
  kinds of effect. It guards strict mode, not the kind of the effects.

No live run on a real GPU view was made. Turning lighting off before a real build resolves is a
race that cannot be reproduced on demand, so the unit tests are the only proof.

Two limits found on the way are older than this change. Both are left for #829:

- Nothing resets `sessionRestored` or `frameDrawnSincePipelineSettled` when the 3D view unmounts,
  and the store lives above the view. So after a remount in schematic lighting the attribute can
  read `"true"` before the new canvas draws. This was read from the code, not run. (Partly
  addressed on 2026-11-24, and #829 stays open. `useLiveViewReadiness` now clears
  `frameDrawnSincePipelineSettled` at mount when the mount starts with the ground texture loading,
  and whenever a pipeline build starts. Nothing clears `sessionRestored`. The ground hook of the
  view starts at loading on its own mount, so a fresh open of the pane clears the fact. A
  mount that starts with the ground already settled and no build, as in schematic lighting, still
  carries a stale `"true"` from an earlier open. This too was read from the code.)
- When lighting turns off after a build has settled, the drawn-frame fact stays true through the
  toggle. A frame drawn before the effects of the change run still goes through the old pipeline,
  so the attribute can read `"true"` over a frame of the old lighting. The visual-regression gate
  and the two journeys that read the attribute wait for a stable frame after it. The startup spec
  reads it too, and after it waits only for the canvas to reach its settled size.

## Amendment 2026-11-18: a journey drives the store in a real browser

Issue #621 asked for an end-to-end proof, because the editor shell test renders in jsdom, where the
3D pane shows its unsupported message and has no toolbar. The journey
`e2e/tests/journeys/scene-view-switch-keeps-state.spec.ts` runs the real pane and reads frames of
the canvas, since nothing in the page exposes the camera or the walk pose as a value. It has three
tests. The first flips the "Surface edges" toggle and drags the orbit camera, switches to the plan
view and back, and expects the toggle still pressed (read through `aria-pressed`) and the settled
frame equal to the one kept before the switch. The second walks forward, takes a detour to orbit
mode with a dragged orbit camera, returns to walk mode within one mount, and expects the kept walk
frame. The third walks forward, switches to the plan view and back, and expects walk mode and the
same walk frame. Two temporary product changes, both undone, showed that the tests can fail. A fresh
session store for the unmounting preview made the first and third tests fail, with messages that
name the lost state. Ignoring the saved walk pose made the second test fail.

The file name starts with `scene-`, so the journey runs in the `scene-webgl` project. With a WebGPU
adapter the pane draws through WebGPU, and without one through the WebGL 2 fallback of three. On
2026-11-18 the journey passed on both paths on the development Mac. In CI only the Linux job
`scene-visual` runs it, through that fallback. The macOS job runs named specs only, and this journey
is not one of them. In run 44275652421, its first run on the Linux runner, the journey passed on the
first try: of 59 tests, 58 passed and 1 skipped, with none flaky.

The journey covers the edge overlay, the camera mode, the saved orbit camera position, and the walk
pose. It does not touch the Select and reveal-interior toggles, the applied preset, the view color
temperature, the building scope, the underground visibility, or the open doors. Unit tests keep
those: `bridge/react/use-scene-navigation.test.tsx` for the toggles, the preset, and the open
doors, `bridge/react/use-scene-environment.test.tsx` for the color temperature, and
`bridge/react/use-building-view-state.test.ts` for the scope and the underground setting.

## Amendment 2026-11-19: the orbit pivot comes back too

Issue #619 reported that a panned orbit camera came back turned after a view switch. Only the
camera position was saved, and the new controller aimed the camera at the framed centre again. This
is the gap that the Decision, the Consequences, and the follow-up note above describe. The orbit
controller in `engine/scene/orbit-controls.ts` now has the read-back method: `getTarget()` returns
a copy of its pivot as a plain core `Vector3`. When the 3D view unmounts, the orbit wrapper reports
the camera position and the pivot together. The store keeps them as one `savedCamera` value of the
type `SavedCamera`, with the fields `position` and `orbitTarget`. That field replaces
`savedCameraPosition`, so where this record speaks of the saved camera position, the store now holds
the position and the pivot. The next mount builds the controller on the saved pivot, passed as the
wrapper's `initialTarget`, before anything else can move it. The camera comes back where it was and
looks where it looked, and the first drag turns around the point the user panned to. `initialTarget`
places only the first controller of a mount: when the camera or the canvas changes inside one
mount, the wrapper builds a new controller and starts it on the pivot the earlier one held.

Two older faults sat on the same path and would have undone the restore. Any rebuild of the scene,
such as an edit, the edge overlay toggle, or a furniture model that finishes loading, sent the
framed centre to the controller again unless a camera preset had been applied. When that centre
differed from the pivot, because the user had panned or an edit had moved the centre, the pivot
jumped to it and the camera turned toward it. A camera on an applied preset kept the preset's target
as its pivot and did not turn. A remount loads the furniture models again, so a restored pivot
would not have lasted. Reset view had the other fault: it put the camera back on the framed view
but left the pivot where a pan had moved it. The pivot now follows one rule, written as
`orbitPivot` in `bridge/react/scene-camera-seed.ts`. While the framing is active, the pivot follows
the framed centre. Once the user steers, an applied preset sets it, Reset view sets it back to the
framed centre, and nothing in the pane moves it otherwise. With no preset applied, the pane passes
`null` and the controller keeps its own pivot. The navigation specification already promised this:
once the user steers, the camera is theirs until they reset.

The saved camera is now kept only for a pane the user steered. Steering is a press on the 3D view
(a drag or a click), a wheel turn on it, entering walk mode or pressing one of its keys, or applying
a camera preset. A pane the user never touched, or one put back with Reset view, leaves no camera
behind. Before, the camera was saved at every unmount, and the next mount read any saved camera as
a steered one. So after the first view switch the 3D view stopped framing the model. A room drawn
next was cut off at the edge of the pane, and the fit no longer followed a change of pane size,
which the camera fit specification promises. The size case was read from the code, not run. Now
`noteCameraLeft` stores the camera when `userControlled` is true at the call and stores `null`
otherwise. A pane that was not steered mounts like a fresh one and frames the model again. The
Decision's rule that `userControlled` seeds `true` whenever the store holds a saved camera still
stands. What changed is when a camera is saved, so a saved camera now always means a steered pane.

A wheel turn did not count as steering before: the orbit wrapper listened only for `pointerdown`. A
zoom made with the wheel alone left the framing active, so the next edit that changed the bounds
framed the model again. Because every unmount saved the camera, that zoom still came back after a
view switch, but under the steered-pane rule it would have been dropped. The wrapper now also
listens for a passive `wheel` event on the canvas, so the wheel marks the camera as user-controlled
like a press does. This widens the navigation specification's definition of steering, which section
3.1 of that specification now spells out.

A saved camera is restored even if the scene changed while the 3D view was away, as the position
was before. Reset view brings the framing back. The journey
`e2e/tests/journeys/scene-view-switch-keeps-state.spec.ts` gained a case for a panned camera: after
the plan view and back, the first drag turns around the panned point. The new spec
`e2e/tests/scene-orbit-pivot-holds.spec.ts` covers a rebuild through the edge overlay toggle, Reset
view after a pan, and a second room drawn after a view switch in a pane the user never steered.
Both live specs take their drag, pan, and view-switch helpers from
`e2e/tests/live-pane-camera-drags.ts`. `bridge/react/orbit-camera-controls.test.tsx` tests the
wrapper with a fake controller, including the wheel and a controller built again inside one mount,
`bridge/react/scene-camera-seed.test.ts` tests the pivot rule, and
`bridge/react/use-scene-navigation-saved-camera.test.tsx` tests when a camera is kept. Neither live
spec applies a camera preset and then orbits. Issue #594 asks for a journey that does this with
the Doorway preset.

## Note 2026-12-05: the view color temperature is gone

The view color temperature this record moves into the scene session is removed along with the
toolbar slider and `core/color/color-temperature.ts`.
[[ADR-0247-drafting-is-a-style-of-the-daylight-provider]] records why. The scene session keeps
the other fields named here. The view style lives in `EnvironmentState.style`.

## Note 2026-12-23: the macOS job runs the view-switch journey

The 2026-11-18 amendment says that only the Linux job runs
`e2e/tests/journeys/scene-view-switch-keeps-state.spec.ts` in CI. The macOS live-view job runs it
too, with `E2E_REQUIRE_WEBGPU=1`, so the journey also covers the WebGPU path there (ADR-0171,
ADR-0217).

## Update (2026-12-26): the pivot after a walk

A canvas that closes during a walk reports a pivot on the line of sight, 1 mm ahead of the camera,
and not the pivot of the orbit before the walk. The change from walk to orbit uses the same pivot. See
[[ADR-0330-how-the-3d-camera-zooms-near-its-pivot-which-key-press-a-walk-takes-and-what-a-file-or-folder-reports]], rule 6.
