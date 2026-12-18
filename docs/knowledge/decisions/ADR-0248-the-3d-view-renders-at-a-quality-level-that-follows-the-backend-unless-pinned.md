---
slug: decisions/ADR-0248-the-3d-view-renders-at-a-quality-level-that-follows-the-backend-unless-pinned
title: 'ADR-0248: The 3D view renders at a quality level that follows the backend unless pinned'
type: decision
tags: [rendering, quality-levels, settings, webgpu, webgl2, harness, timing, 3d-preview]
related:
  [
    decisions/ADR-0171-live-view-ci-render-lane,
    decisions/ADR-0174-live-pane-webgl-fallback,
    decisions/ADR-0180-one-settings-port,
    decisions/ADR-0186-performance-gated-on-counts-and-reported-as-times,
    decisions/ADR-0247-drafting-is-a-style-of-the-daylight-provider,
  ]
sourceFiles:
  [
    docs/specs/2026-11-15-daylight-and-shadow.md,
    docs/plans/2026-12-04-daylight-default-view.md,
    core/environment/quality-level.ts,
    bridge/react/quality-setting.ts,
    bridge/react/use-quality-settings.ts,
    bridge/react/use-ambient-occlusion.ts,
    bridge/react/scene-lighting.tsx,
    bridge/react/scene-harness-view.tsx,
    app/harness-environment.ts,
    editor/shell/settings-dialog.tsx,
    tests/performance/timing/render-variants.ts,
    tests/performance/timing/reference-scene-stage.tsx,
    e2e/tests/scene-solar.spec.ts,
  ]
status: current
updated: 2026-12-17
---

# ADR-0248: The 3D view renders at a quality level that follows the backend unless pinned

## Status

Current. This record lands with the quality-level pull request of the plan
`docs/plans/2026-12-04-daylight-default-view.md`. It carries out rows 17 and 18 of
`docs/specs/2026-11-15-daylight-and-shadow.md` and section 6.7 of the same file. It carries out
row 19 except for one sentence: the owner's ruling of 4 December 2026 replaces the sentence that
holds the default switch on a missed budget (see "Timing"). The automatic step-down (spec row 10)
is not built. No timing figure is recorded yet; the "Timing" section says what is missing.

## Context

With daylight as the default view, every frame can pay for a shadow depth pass, the occlusion
prepass with its 16-sample gather, and multisampling. The WebGL 2 fallback of
[[ADR-0174-live-pane-webgl-fallback]] has to show the same sun, sky, and white point as WebGPU
without paying for the costly passes. The spec asks for one policy that decides how much of
that a view pays for, a user setting that can pin it, and a harness that does not drift when a
machine or a setting changes.

## Decision

### Two levels and one policy table

There are two levels, `QualityLevel = 'full' | 'plain'`, and one table in
`core/environment/quality-level.ts`:

| Level | Occlusion gather | Shadow map size | Pixel-ratio cap |
| ----- | ---------------- | --------------- | --------------- |
| full  | on               | 2048            | none            |
| plain | off              | 1024            | 1               |

`qualitySettingsFor(level)` returns the row. The light model is the same at both levels: the sun,
the sky, and the white point do not change. Plain still looks different from full in two ways
that "sampling cost" does not describe.

- Shadow reach. The cap on the shadow fit follows the map size (`MAX_SHADOW_TEXEL_MM * size / 2`
  in `engine/lighting/solar-lighting-provider.ts`), so plain caps the fit radius at 7,936 mm where
  full allows 15,872 mm. The casters of the reference project have a radius near 12.7 m, so at
  plain the fit is the casters alone, and at a low sun the far end of the lawn shadow gives way
  (`core/environment/shadow-fit.ts`). The plan chose this cap.
- Occlusion. At plain the whole occlusion pipeline is off, not only its gather, because the
  takeover that draws through it is inactive (`ambientOcclusionActiveFor`). Contact and corner
  shading is missing. Room darkening is not in the engine yet. When it arrives through the
  occlusion context, its spike runs at plain. If the spike fails there, the spec's risk row has
  plain keep the scene pass with the gather held at 1.

`qualityLevelFor(input)` picks the level. A pinned level always wins. With no pin, WebGPU starts
at full and WebGL 2 starts at plain. The input also carries `frameTimeMs`, which the function does
not read yet; it is reserved for the automatic step-down.

The live view reads the level through `useQualitySettings`
(`bridge/react/use-quality-settings.ts`). Core's backend type has two values, so the hook maps an
unsupported runtime to `webgl2`. A runtime with neither backend takes the fallback, which renders
at plain. The settings reach three places: the shadow map size of the daylight provider, the
occlusion gather in `use-ambient-occlusion.ts`, and the pixel-ratio range of the live canvas.

### The stored setting

The setting is `QUALITY_SETTING` in `bridge/react/quality-setting.ts`. Its stored name is
`renderQuality`, its choices are `'automatic'`, `'full'`, and `'plain'`, and its default is
`'automatic'`. Anything else counts as not stored. The plan names the same key; only the type
name differs (`QualityChoice` in the plan, `QualitySetting` in code). The setting goes through the
settings port of [[ADR-0180-one-settings-port]] like the other device settings.

Automatic means no pin, so the level follows the backend. A pin of Full on a WebGL 2 browser
renders at full, and a pin of Plain on a WebGPU browser renders at plain, with no reload.

### The Settings dialog group

The Settings dialog (`editor/shell/settings-dialog.tsx`) holds a radio group labeled "3D quality"
with "Automatic", "Full", and "Plain". Its hint reads "Automatic uses Full where the browser
supports WebGPU and Plain otherwise." The WebGL 2 notice of the scene pane keeps its wording and
says nothing about quality, at plain on WebGL 2 or with Plain pinned on WebGPU.

### The harness pin

The scene harness renders at full unless the URL asks otherwise, so its baselines do not move with
the machine, the backend, or a stored setting (`bridge/react/scene-harness-view.tsx`,
`app/harness-environment.ts`). The query `?quality=plain` renders at plain. One harness state uses
it: the `equinox-noon` daylight state at `quality=plain`. Its screenshot is named
`scene-equinox-noon-plain-webgl.png`, which is a snapshot name and not a harness state. The gate
has its own tolerance pair in `e2e/tests/scene-solar.spec.ts`, derived by the two-probe midpoint of
ADR-0157's amendment against the full-quality frame of the same state, because the standing
shell tolerances cannot tell the two levels apart. Only the darwin baseline is committed; the
Linux baseline comes from CI after the push, and the Linux counts of the derivation are repeated
then. The nine solar baselines and the color gates stay at full.

### What stays WebGPU-only

Section 6.7 of the spec lists the features that cost passes: occlusion denoising, any
screen-space bounce, and shadow maps larger than 2048 or cascaded. Those stay WebGPU only. The
WebGL 2 fallback does not get them.

### The automatic step-down is later work

Spec row 10 describes a view that steps down from full to plain once per session on a sustained
frame-time miss, and says so in a notice. That needs one owner of frame time, which the scene
stage (#689) provides. It is not built here. The `frameTimeMs` input is the reserved seam, and
the manual setting arrives first, as the spec orders it. The step-down notice and its window and
threshold are decided with that work.

## Timing

The first figures were recorded on 2026-12-17. They are in the table below. The full method, the
other timings, and the run-to-run spread are in `tests/performance/README.md`, and
`tests/performance/baseline-times.json` holds the run file.

The timing run now has eight variants, listed in `tests/performance/timing/render-variants.ts`:
floor and building, each in the daylight and drafting styles, each at the full and plain levels.
The planned default view, floor in daylight at full, comes first.

The run conditions are the ones in section 6.7 of the spec:

- The machine is the maintainer's Apple M5 Pro Mac.
- Other applications are closed, the Mac is on mains power, and the window has a fixed size.
- The record states the number of runs.
- The run is a controlled session that the owner schedules. A development session does not run it
  as a side effect, because other applications normally run on that machine and a casual run
  proves nothing.

The figures come from three full runs on the maintainer's Apple M5 Pro Mac (18 logical cores, 48
GiB, macOS on arm64), in Chromium 148 on the hardware WebGPU adapter (Metal). The Mac was on
mains power, the window stayed visible and focused, and other applications were closed. The
display ran at a pixel ratio of 2, and the 3D canvas was 960 x 600 CSS pixels (a 1920 x 1200
drawing buffer). Each cell below is the median of the three runs' medians (or of their p95
values), in milliseconds. `GPU done` runs from the start of the frame until the GPU reports it is finished,
so it is an upper bound.

| View                      | Main thread median | Main thread p95 | GPU done median | GPU done p95 |
| ------------------------- | -----------------: | --------------: | --------------: | -----------: |
| floor, daylight, full     |               4.04 |            4.41 |            6.97 |         7.47 |
| floor, daylight, plain    |               1.88 |            2.14 |            3.50 |         3.88 |
| floor, drafting, full     |               1.42 |            1.71 |            4.09 |         4.68 |
| floor, drafting, plain    |               1.47 |            1.73 |            3.87 |         4.50 |
| building, daylight, full  |              19.79 |           20.38 |           26.20 |        26.81 |
| building, daylight, plain |               9.04 |            9.56 |           14.38 |        15.28 |
| building, drafting, full  |               6.85 |            7.23 |           14.46 |        15.43 |
| building, drafting, plain |               6.60 |            7.36 |           13.72 |        14.97 |

The floor variants stay inside the 8 ms render budget. The planned default view (floor, daylight,
full) takes about 4.0 ms on the main thread and 7.0 ms until the GPU is done. Every building
variant misses the budget: the building views in the drafting style stay under it on the main
thread but take 13.7 to 14.5 ms until the GPU is done, and building, daylight, full takes about
19.8 ms on the main thread and 26.2 ms until the GPU is done. The miss is tracked as
`#TBD-render-budget`.

Two limits apply to these figures. This machine is far above the floor of the design specification
(Intel Iris-class integrated GPUs and Apple M1), so the result says nothing about the floor, and no
Intel-class integrated GPU has been measured; #740 and #851 track that. And the timed scene draws
the ground without its grass texture: every mount of the 3D view logged `Failed to load texture`
for that asset, which has no description. The figures leave out the cost of that texture.

The owner ruled on 4 December 2026 that the timing run does not gate the switch to daylight as
the default. That ruling replaces the sentence of spec row 19, and the last bullet of section 6.7,
which say that a miss of the budget holds the default switch until the defect is corrected. The
spec table of slices records the ruling. A miss of the 8 ms render budget at full on
that machine is a performance defect with its own issue. The starting levels do not change: full
on WebGPU and plain on WebGL 2, with the manual setting.

## Consequences

- The WebGL 2 fallback and WebGPU show one light model. They differ in sample counts, in how far
  the lawn shadow reaches at a low sun, and in contact and corner shading, which plain lacks.
- A user can pin either level in Settings, and the setting survives a reload through the settings
  port.
- The harness stays deterministic. A baseline moves only when the policy table or the light model
  moves, not when a machine's backend does.
- One known gap: a browser that offers the WebGPU API but no adapter is reported as WebGPU until
  #1082 lands, so Automatic picks full on what is really the fallback.
- The timing run has no recorded result. Anyone reading this record before the amendment cannot
  claim the render budget holds at either level.

## Alternatives considered

- **Choose the level from the backend only, with no setting.** Rejected: a user with a weak
  WebGPU device has no way out, and a user who wants the lighter view on a strong machine has
  none either.
- **Let the harness follow the machine.** Rejected: baselines would depend on the backend of the
  machine that rendered them.
- **Gate the daylight default on the timing figures.** Rejected by the owner on 4 December 2026.

## References

- `docs/specs/2026-11-15-daylight-and-shadow.md`, section 6.7 and decision rows 10 and 17 to 19.
- `docs/plans/2026-12-04-daylight-default-view.md`, cycles 20 to 25.
- `core/environment/quality-level.ts`: the policy table.
- `bridge/react/quality-setting.ts`: the stored setting.
- [[ADR-0180-one-settings-port]]: the port the setting uses.
- [[ADR-0186-performance-gated-on-counts-and-reported-as-times]]: the timing command and its report.
- [[ADR-0247-drafting-is-a-style-of-the-daylight-provider]]: the view styles the timing variants
  cross with the levels.
