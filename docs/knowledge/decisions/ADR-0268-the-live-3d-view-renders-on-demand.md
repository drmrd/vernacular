---
slug: decisions/ADR-0268-the-live-3d-view-renders-on-demand
title: 'ADR-0268: The live 3D view renders on demand'
type: decision
tags: [bridge, engine, live-view, frame-loop, performance, walk-mode, openings, e2e]
related:
  [
    decisions/ADR-0170-scene-session-state-in-a-bridge-provider,
    decisions/ADR-0128-opening-animation-motion-model,
    decisions/ADR-0149-harness-lighting-readiness,
    decisions/ADR-0151-ambient-occlusion-render-pipeline,
    decisions/ADR-0197-scene-renderer-lifecycle,
    decisions/ADR-0233-aim-guide-in-walk-mode,
  ]
sourceFiles:
  [
    bridge/react/use-request-frame.ts,
    bridge/react/live-scene-frame-signal.tsx,
    bridge/react/use-framed-scene.ts,
    bridge/react/frame-step.ts,
    bridge/react/live-scene-view.tsx,
    bridge/react/scene-canvas.tsx,
    bridge/react/scene-renderer-canvas.tsx,
    bridge/react/live-scene-root.tsx,
    bridge/react/scene-lighting.tsx,
    bridge/react/use-ambient-occlusion.ts,
    bridge/react/scene-selection.tsx,
    bridge/react/scene-camera-effects.tsx,
    bridge/react/near-wall-fade.tsx,
    bridge/react/orbit-camera-controls.tsx,
    bridge/react/walk-camera-controls.tsx,
    bridge/react/walk-session.ts,
    bridge/react/use-opening-motion.ts,
    bridge/react/perceived-color-sampler.tsx,
    bridge/react/renderer-memory-probe.tsx,
    engine/scene/orbit-controls.ts,
    tests/performance/timing/page/live-view.tsx,
    e2e/tests/scene-live-view-idle.spec.ts,
  ]
status: current
updated: 2026-12-15
---

# ADR-0268: The live 3D view renders on demand

## Status

Accepted, landed with issue #1579. It partly supersedes
[[ADR-0170-scene-session-state-in-a-bridge-provider]], whose rejected alternative says that "The
live canvas runs with an always-on frame loop unconditionally." That is no longer true. The rest of
ADR-0170 stands.

## Context

The live canvas ran with `frameloop="always"`, so an open 3D view drew every animation frame
even when nothing in it changed. A pane left open beside the plan kept the GPU busy and ran down a
laptop battery. Most of the time the view is still: the user is drawing in the plan, reading
the inspector, or thinking.

React Three Fiber's `frameloop="demand"` draws a frame only after `invalidate()` is called. The
catch is that every change made outside React's render, such as a camera move, a lighting update,
or a door pose, has to ask for that frame itself. If one source forgets, the view shows a stale
picture.

## Decision

The view has two modes. It draws on demand by default and draws continuously while any
animation source is active.

### On demand by default

`LiveSceneCanvas` passes `frameloop="demand"`, and `SceneRendererCanvas` now defaults to
`'demand'`. It still holds `'never'` until the renderer has initialized (ADR-0197). The scene
harness keeps `'never'` and advances frames by hand (ADR-0149). The performance bench page passes
`frameloop="always"` through a new optional prop on `SceneCanvas` and `LiveSceneView`, so its
timings still measure steady drawing.

`useRequestFrame()` in `bridge/react/use-request-frame.ts` is how our code asks for a frame. It
returns the canvas's `invalidate` and lives in `bridge/` only. Every change made outside React's
render calls it once: an in-place scene reconcile (keyed on `sceneVersion`), lighting apply and
update, tone mapping, the sky becoming ready, the ambient occlusion pipeline installing, failing
to build, and tearing down after an install, the ground texture leaving its loading state, the
lighting hold releasing, the selection outline, framing and preset camera poses, the near-wall
fade, an orbit change, walk key and pointer-look input, entering or leaving walk mode, the aim
guide toggle, door toggles, and perceived-color requests, including one already pending when the
sampler mounts. A resize or a device pixel ratio change needs no request: React Three Fiber
redraws by itself when its store changes.

Orbit changes come from the engine. `OrbitController.onChange` in `engine/scene/orbit-controls.ts`
reports each camera move, and the bridge requests a frame from it. Orbit damping stays off,
because a damped orbit keeps moving after the pointer stops and would need continuous frames to
settle.

### Continuous while an animation runs

An active animation source requests the next frame from its own `useFrame` callback on every
frame. Today the sources are walk movement, a pending look delta, a door still swinging, and a
color sample not yet taken. When no source asks, the view goes idle after the frame it is
drawing. Later animations, such as fire, weather, or a sun that moves when time runs faster, join
the same way and need no central registry.

Walk and opening ticks clamp their frame step to `MAX_FRAME_STEP_S = 0.1` seconds
(`bridge/react/frame-step.ts`), so the first frame after an idle period does not teleport the
walker or snap a door shut. ADR-0128 owns the opening motion itself.

A window blur clears the walk input. Without that, a key released while another window has focus
would leave the walker moving, and the view drawing, until the user pressed the key again.

### Idleness is measured

Under `?e2e` the renderer probe writes the number of frames drawn to `data-renderer-frames` on
the live canvas. `e2e/tests/scene-live-view-idle.spec.ts` checks that the count holds steady on
an idle daylight view, rises after a resize (the positive control), and settles again after a
scene change.

## Consequences

- An idle view costs no GPU time, and the frame counter shows it.
- Each new imperative change inside the canvas has to call `useRequestFrame()`, and each new
  animation has to request frames while it runs. A missed request shows a stale frame until
  something else redraws. That risk is accepted. The single hook, the unit tests that pin each
  source's request, and the idle end-to-end spec are what catch it.
- Code that used to rely on the next frame arriving anyway, such as the sky attach in ADR-0149
  or the continuous loop ADR-0151 describes, now gets its frame from an explicit request.
- Turning orbit damping on later means treating the orbit as an animation source until it
  settles.

## Alternatives considered

- **Keep `frameloop="always"`.** Rejected: it spends power on a still picture, which is the usual
  state of the pane.
- **Always on demand, with animations driving frames from timers outside the canvas.** Rejected:
  a source that requests from its own `useFrame` stops by itself when it settles, and a timer
  would need its own lifecycle and could drift from the render loop.
- **Pause only while the pane is hidden.** Rejected: the visible but idle pane is the common case.

## References

- [[ADR-0170-scene-session-state-in-a-bridge-provider]]: the always-on loop statement this record
  replaces.
- [[ADR-0128-opening-animation-motion-model]]: the opening motion whose tick now clamps its step
  and reports whether anything moved.
- [[ADR-0197-scene-renderer-lifecycle]]: the renderer init that keeps the loop at `'never'`.
- [[ADR-0149-harness-lighting-readiness]]: the harness's manual frames under `'never'`.
- [[ADR-0233-aim-guide-in-walk-mode]]: the aim guide toggle that now requests a frame.
- Issue #1579: keep the live 3D view idle when nothing changes.
