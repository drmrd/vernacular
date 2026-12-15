---
slug: decisions/ADR-0247-drafting-is-a-style-of-the-daylight-provider
title: 'ADR-0247: Drafting is a view style of the one daylight provider, held by a legibility gate'
type: decision
tags: [rendering, lighting, drafting, daylight, view-style, legibility, keyboard, 3d-preview]
related:
  [
    decisions/ADR-0065-three-dimensional-lighting-and-color-temperature,
    decisions/ADR-0079-three-dimensional-lighting-legibility,
    decisions/ADR-0132-surface-edge-overlay-opt-in-view-toggle,
    decisions/ADR-0144-solar-lighting-provider-and-sky,
    decisions/ADR-0147-per-mode-tone-mapping,
    decisions/ADR-0153-daylight-through-glass-role-stamp,
    decisions/ADR-0154-arris-visual-design-language,
    decisions/ADR-0174-live-pane-webgl-fallback,
    decisions/ADR-0227-an-unavailable-toolbar-control-stays-focusable-and-gives-its-reason,
  ]
sourceFiles:
  [
    docs/specs/2026-11-15-daylight-and-shadow.md,
    docs/specs/2026-07-01-realistic-environmental-lighting.md,
    docs/plans/2026-12-04-daylight-default-view.md,
    core/environment/environment-state.ts,
    core/environment/drafting-lighting.ts,
    engine/lighting/solar-lighting-provider.ts,
    bridge/react/environment-session-context.ts,
    bridge/react/scene-lighting.tsx,
    bridge/react/use-framed-scene.ts,
    bridge/react/scene-display-options.tsx,
    editor/plan/drafting-backdrop.ts,
    editor/design-system/tokens.css,
    app/harness-paint.ts,
    e2e/tests/scene-drafting-legibility.spec.ts,
  ]
status: current
updated: 2026-12-14
---

# ADR-0247: Drafting is a view style of the one daylight provider, held by a legibility gate

## Status

Current. Issue #788. This record lands with the drafting-provider pull request of the plan
`docs/plans/2026-12-04-daylight-default-view.md`. The owner decided the `T` key and its scope on
4 December 2026. One part is decided and not built yet: the default view style switches from
drafting to daylight in a later pull request. The owner ruled on 4 December 2026 that the timing
run does not gate the switch. It is marked pending below, and this record is amended when it
lands.

Update, 2026-12-11: the style control's pull request delivered the color check's unavailable
state, the `T` binding, and the device setting that opens the 3D view in drafting (issues #1313
and #1315). Only the default switch to daylight remains.

Update, 2026-12-14: the default switch to daylight has landed (issue #1312). Nothing in this
record is pending now.

It supersedes [[ADR-0079-three-dimensional-lighting-legibility]] (the schematic rig) and locked
decision 2 of `docs/specs/2026-07-01-realistic-environmental-lighting.md` (two coexisting
providers). It closes the open question of [[ADR-0153-daylight-through-glass-role-stamp]] on
schematic shadows. It amends [[ADR-0132-surface-edge-overlay-opt-in-view-toggle]],
[[ADR-0147-per-mode-tone-mapping]], and [[ADR-0174-live-pane-webgl-fallback]], and it notes
against [[ADR-0065-three-dimensional-lighting-and-color-temperature]] that the color-temperature
slider is out of the interface. It changes the threshold rule of section 6.9 and the key light
line of section 6.6 of `docs/specs/2026-11-15-daylight-and-shadow.md`, which `CLAUDE.md` allows
only with this record.

## Context

The 3D view had two lighting providers behind one seam. The schematic one was a fixed sun, a
hemisphere fill, and constants tuned by eye ([[ADR-0079-three-dimensional-lighting-legibility]]).
The realistic one was the solar provider of [[ADR-0144-solar-lighting-provider-and-sky]]. A new
project opened in the schematic look, and the realistic one was an opt-in mode of the
Environment panel. Issue #788 asks for the 3D view to open in daylight.

Daylight cannot be the only look. People who edit in 3D all day, and anyone checking paint at its
swatch color, need an even view with no shadows and no sky, in which two faces of a corner still
read apart. That view is drafting. Two questions followed. Should drafting stay a second provider
with its own constants, or become a configuration of the first? And what keeps it legible once
nobody tunes it by eye against a hand-picked baseline?

## Decision

### The view style and its default

The 3D view has a style, `ViewStyle = 'daylight' | 'drafting'`, held in `EnvironmentState.style`.
It replaces the old lighting mode field and its type in one rename. The style is per-view
session state and stays out of undo, as the lighting mode was.

The default is daylight (see the amendment of 2026-12-14). The device setting that opens the 3D
view in drafting is delivered: the `openInDrafting` key in
`editor/environment/open-in-drafting-setting.ts`, set from the Settings dialog
(`editor/shell/settings-dialog.tsx`).

### Drafting is a configuration of the one provider

There is one provider class, `SolarLightingProvider`. Drafting is the same class with
`sky: false` and `castShadow: false`, fed an `EnvironmentLighting` record from one core function,
`draftingLighting(front)`:

- the sun color and the sky color are the neutral reference white, and the sky ambient is the
  neutral dome;
- the key light plays the sun. It comes from the building's front direction, raised 45 degrees,
  at `DRAFTING_KEY_LIGHT_LEVEL`;
- there is no sky mesh, no cast shadow, and no site, date, or cloud dependence.

The provider never loads the sky module when `sky` is false, and it is ready once the
environment map is attached. The schematic provider, its fixed sun direction, and its hemisphere
fill are removed, and so are the helpers that only they used.

Tone mapping stays Neutral in drafting. The color check keeps its stored value while drafting
and has no effect there. Switching back to daylight restores the stored check.

In drafting the toggle shows as unavailable with the reason, as
[[ADR-0227-an-unavailable-toolbar-control-stays-focusable-and-gives-its-reason]] describes
(`editor/environment/color-check-toggle.tsx`). The color check still shares only the white
dome with drafting. Its own sun is pinned at 1.6 with shadows.

Drafting has no shadows, and that settles the open question of
[[ADR-0153-daylight-through-glass-role-stamp]] on whether schematic shadows return: they do not.
The shadow pipeline is the daylight provider's, and drafting does not use it.

### The legibility gate and the key light level

A gate replaces tuning by eye. Two harness states with no realistic environment render the
drafting look with the edge overlay drawn: the shell painted the matte daylight white, and the
shell painted Charcoal, the darkest paint in any built-in palette. Both thresholds are absolute:

- At the square corner, the lit south face reads at least 0.01 OKLab L above the unlit east face.
  That is half the just-noticeable difference of 0.02, because the two faces share an edge and
  the eye compares them side by side. The gate reads Charcoal, including the strip beside the
  corner, where the face darkens first when the light runs short, and it reads the white shell.
- Neither white face reads below L 0.908, one just-noticeable difference under the east face,
  which the key light does not reach (0.9280). White paint must not read grey.

The gate reads every pixel of each region, never a patch mean, because a mean can hide one
darker triple at the corner. A code triple counts once it holds 1 percent of its region.

The thresholds are absolute. The other pixel gates of the specification sit at the midpoint
between the shipped render and a probe with the feature removed. Here the east face, which the key
light does not reach, is the probe and is in the same frame, so a midpoint would follow whatever
level ships and never fail.

The level is the weakest step of 0.05 at which Charcoal and Oxblood, the two darkest shipped
paints, keep the corner step of 0.01 with one display code to spare. The spare code is for a
platform that reads one code low: the rule takes one code off every channel of the darkest lit
triple before it measures the step. The sweep
was run on 5 December 2026 on the development Mac (macOS, Apple Metal), in the harness on WebGL 2
and in the live view on WebGPU. Steps are OKLab L. The raw step is the one measured directly, and the step column is the
same reading with the spare code taken off.

| Level | Lane             | Paint    | Darkest lit triple | Unlit triple | Raw step | Step    | Result |
| ----- | ---------------- | -------- | ------------------ | ------------ | -------- | ------- | ------ |
| 0.50  | live, WebGPU     | Charcoal | (29,25,18)         | (27,23,16)   | 0.00874  | 0.00438 | fail   |
| 0.50  | live, WebGPU     | Oxblood  | (108,15,15)        | (103,14,14)  | 0.01117  | 0.00827 | fail   |
| 0.70  | harness, WebGL 2 | Charcoal | (31,26,19)         | (27,23,16)   | 0.01432  | 0.00999 | fail   |
| 0.70  | live, WebGPU     | Charcoal | (30,26,19)         | (27,23,16)   | 0.01308  | 0.00874 | fail   |
| 0.70  | live, WebGPU     | Oxblood  | (111,16,16)        | (103,14,14)  | 0.01817  | 0.01528 | pass   |
| 0.75  | harness, WebGL 2 | Charcoal | (31,27,20)         | (27,23,16)   | 0.01739  | 0.01308 | pass   |
| 0.75  | live, WebGPU     | Charcoal | (31,27,20)         | (27,23,16)   | 0.01739  | 0.01308 | pass   |
| 0.75  | live, WebGPU     | Oxblood  | (111,16,16)        | (103,14,14)  | 0.01817  | 0.01528 | pass   |
| 0.80  | harness, WebGL 2 | Charcoal | (31,27,20)         | (27,23,16)   | 0.01739  | 0.01308 | pass   |
| 0.80  | live, WebGPU     | Charcoal | (31,27,20)         | (27,23,16)   | 0.01739  | 0.01308 | pass   |
| 0.80  | live, WebGPU     | Oxblood  | (112,17,17)        | (103,14,14)  | 0.02108  | 0.01817 | pass   |

The level is 0.75. The white state at 0.75 reads south (239,239,239), L 0.9521, and east
(231,231,231), L 0.9280, a step of 0.0242, so white clears both thresholds with room. The two
lanes never differ by more than one code on a channel. At 0.70 and below the Charcoal face
splits into several triples that darken toward the corner, and at 0.75 it is one triple on both
lanes. The matte light model predicted 0.75 as borderline and 0.80 as likely. The pixels pass at
both, because the model reads about one code low on the dark channels of dark paints.

Not covered: the Linux lane (software rendering) was not read, the harness has no Oxblood paint
key so Oxblood was read only in the live view, and the gate itself runs on the harness on WebGL 2
and commits no screenshot. The constant carries a comment that points at the gate and at this
record.

### The scene harness draws what the live view draws

A harness state with no realistic environment is drafting, and it draws the edge overlay and the
paper background, as the live view does. A state with a realistic environment keeps the overlay
off and its own background. This refines [[ADR-0132-surface-edge-overlay-opt-in-view-toggle]],
whose harness default was off. The environment-less baselines now show the drafting look, so they
do not move when the application default flips.

### The paper background in both themes

Drafting shows the paper color of the design language
([[ADR-0154-arris-visual-design-language]]) in both the light and the dark theme. The token
`--color-canvas-drafting-backdrop` is `--vellum-50` (`#fbf7ef`) in both themes, and `--rag-vellum` (`#f7f6f2`) in both themes under the Arris design language. The Arris preview
resolves that different paper, and the scene harness always uses the default `#fbf7ef`
(`DEFAULT_DRAFTING_BACKDROP`). The editor resolves the token and hands the engine a value, never
a style name. One legibility reading and one baseline set then hold for both
themes. The owner chose this on 4 December 2026.

The renderer tone maps the background along with the frame. The paper is authored in display sRGB, so the provider hands the renderer the pre-tone-map color from `preToneMapBackdropFor` in `core/environment/tone-mapping.ts`. Neutral tone mapping at exposure 1 then draws the paper as authored. A color the operator cannot reach is drawn as the nearest reachable one: any channel at 255 and light saturated colors fall short, the peak is capped at 0.999, and channels are clamped at 0. A change to the drafting operator or exposure must change that inverse too.

### The edge overlay rule

In drafting the edge overlay is always drawn. The "Surface edges" toggle shows as pressed and
unavailable, with the reason, and the user's own choice is kept and applies again in daylight.
The gate assumes the overlay. The owner chose this on 4 December 2026.

### The `T` key

The `toggle-view-style` command in `editor/commands/view-style-commands.ts` binds `T`; the binding is built.

The owner chose on 4 December 2026 to bind a key now rather than leave the switch palette-only.
`T` is the key the keyboard and command model
(`docs/specs/2026-07-06-keyboard-and-command-model.md`) already reserves for this toggle. That
model scopes it to Interior-pane focus. No pane-focus scope exists yet, so `T` binds through the
command registry and acts only while the 3D view shows, in the split view or the 3D-only view.
It takes the guards every registry shortcut has: no modifier, not in a text field, and not
behind a modal.

The owner ruled on 4 December 2026 that the switch belongs to the 3D view alone, because the
plan view never reads the style. In the plan-only view the command is disabled, the palette
leaves it out as it does every disabled command, and `T` does nothing. The Environment panel's
View style control still sets the style in any layout. `T` is neither a tool-rack letter nor a
reserved anchor, so the binding collides with nothing. When pane-focus scopes land, the binding
narrows from "the 3D view shows" to the model's Interior-pane focus.

### Amendments to earlier records

- [[ADR-0147-per-mode-tone-mapping]]: the operator follows the view style, not the lighting
  mode. Daylight takes AgX, drafting takes Neutral, and the color check takes Neutral in both.
- [[ADR-0174-live-pane-webgl-fallback]]: the WebGL 2 fallback renders the same light model as
  WebGPU in both styles. The levels of the quality policy change sampling cost and never the
  light.
- [[ADR-0065-three-dimensional-lighting-and-color-temperature]]: the color-temperature slider
  is out of the interface and returns with lamps. The removal also took out
  `kelvinToLinearRgb` and the rest of `core/color/color-temperature.ts`, which had no caller
  outside its tests.
- [[ADR-0132-surface-edge-overlay-opt-in-view-toggle]]: see the harness and the edge overlay rule
  above.

## Amendment 2026-12-14: daylight is the default view style

Issue #1312. `DEFAULT_ENVIRONMENT_STATE.style` in `core/environment/environment-state.ts` is now
`'daylight'`, so a new project opens its 3D view in daylight. Drafting stays one key press or one
Environment panel choice away, and the `openInDrafting` device setting still opens the view in
drafting. The `T` key, the legibility gate, and the paper background are unchanged.

The owner ruled on 4 December 2026 that the timing run does not gate the switch, so this record
carries no timing figures. The quality record keeps
its Timing section as it was. Baselines
that read the drafting look now select drafting by name, and the harness states with no realistic
environment still draw drafting, as the harness section above says.

## Consequences

- One provider, one light model, and one set of baselines per style. Drafting needs no separate
  rig to keep in step with daylight.
- A change to the front direction, the paint palettes, or the overlay is caught by the gate, and
  not by an eye on a baseline. The gate holds legibility and the unit test holds the key light
  level: a drop to 0.70 still clears the raw Charcoal threshold, and only the logged one-code
  reading would fail. A new palette that holds a darker paint
  than Charcoal fails the harness-paint test, so the gate stays on the darkest paint.
- The gate's readings are for darwin Metal. The Linux lane has to be read before its numbers are
  claimed. The thresholds were set with margin on one platform, and the one-code deduction in
  the level rule is the allowance for a platform that reads low.
- The color-temperature slider and its baselines are gone until lamps arrive. The specification
  of 2026-11-15 states this too.

## Alternatives considered

- **Keep a second provider for drafting.** Rejected: two rigs drift, and the daylight provider
  already runs without a sky and without shadows once told to.
- **Midpoint thresholds, as other pixel gates use.** Rejected: the reading with no key light is in
  the same frame, so a midpoint would follow the shipped level and never fail.
- **Set the level by eye.** This was the schematic rig's method. It left no record of what
  legible meant, and the first drafting key level of 0.5 failed the darkest paint at its corner
  in the live view.
- **A paper color that follows the theme.** Rejected: it doubles the baselines and the legibility
  readings, and the owner ruled for the light paper in both themes.
- **Leave the switch palette-only.** The owner chose a key. See the `T` section.

## References

- `docs/specs/2026-11-15-daylight-and-shadow.md`, sections 6.6 and 6.9.
- `docs/plans/2026-12-04-daylight-default-view.md`, cycles 7, 8, 9, and 12.
- `e2e/tests/scene-drafting-legibility.spec.ts`: the gate and its measured readings.
- [[ADR-0144-solar-lighting-provider-and-sky]]: the provider that drafting now configures.
