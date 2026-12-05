# Daylight as the default view: implementation plan

> **Execution:** role-separated red, green, blue cycles, run from the orchestrating session with
> `/test-first`, `/implement`, `/clean-code-review`, and `/refactor`, as `CLAUDE.md` describes.

**Goal:** close issue #788. The 3D view opens in daylight. Drafting becomes a neutral style of the
one daylight provider. A "Daylight / Drafting" control sits in the 3D toolbar, the Environment
panel, and the command palette, and the `T` key switches between the two. A device setting in a
new Settings dialog opens the view in drafting. A quality policy in `core/` picks `full` or
`plain` sampling cost per device, with a "3D quality" setting in the same dialog.

**Spec:** `docs/specs/2026-11-15-daylight-and-shadow.md`, sections 6.5 (default and first view),
6.6 (drafting style), 6.7 (quality levels), 6.9 (gates table: drafting legibility, plain level,
live daylight frame), 7 (order), and 8 (records). Read the section a cycle names before starting
it. The previous plan, `docs/plans/2026-11-15-daylight-and-shadow.md`, has the gate procedure this
plan reuses.

**Tech stack:** TypeScript, Vitest, Playwright (`scene-webgl` for the harness and the macOS
WebGPU live lane, `chromium` for journeys, the story config for story baselines), three.js 0.184.0
through `engine/` only.

Line numbers below are as of `main` at `56ee4a2a5`.

## What the user sees when this lands

A new project opens its 3D view in daylight, facing the front (#627), with the entrance sunlit
and its shadow on the lawn (spec 6.5). The first frame is whole: the live canvas shows the
backdrop color until the lighting provider is ready, so no frame shows the scene without its sky.
Drafting is the white dome at radiance 1 plus one weak white key light from the front, Neutral
tone mapping, no sky mesh, no cast shadows, no darkened rooms, a paper-color background, and the
edge overlay on (spec 6.6). In drafting the Environment panel says "Drafting uses even light, so
the time and cloud cover change nothing. Switch to Daylight to move the sun." and the color
check is disabled with the hint "Drafting already shows paint at its swatch color." The
color-temperature slider leaves the 3D toolbar. While the 3D view shows, pressing `T` (no
modifier, not while typing in a field, not while a dialog is open) switches between Daylight and
Drafting. A Settings dialog,
opened from the palette and a header button, holds two device settings. "Open the 3D view in
drafting" changes the opening style and adds nothing to the document. "3D quality" (Automatic,
Full, Plain) pins the level; with no pin, WebGPU starts at `full` and WebGL 2 at `plain`. Levels
change sampling cost only, never the light model (spec 6.7), and no new text names the level in
the view.

Issue checklist items and the cycles that close them:

| Checklist item                                                                        | Cycles                                            |
| ------------------------------------------------------------------------------------- | ------------------------------------------------- |
| View style `'daylight' \| 'drafting'`, tone mapping per style                         | 2, 27                                             |
| `effectiveLightingMode` loses its location test                                       | done in the previous plan; 2 deletes the function |
| "Daylight / Drafting" control in toolbar and panel, a command, `T`                    | 13, 14, 16                                        |
| Whole first frame (backdrop held until lighting ready)                                | 26                                                |
| Drafting is a configuration of the one daylight provider                              | 3, 4, 6                                           |
| Remove `BasicLightingProvider`, `SUN_DIRECTION`, fill, ADR-0079 rig                   | 6                                                 |
| Key light is the weakest passing the legibility gate; harness shows the drafting look | 9                                                 |
| Drafting notice; color check disabled with hint                                       | 14, 15                                            |
| Device setting "Open the 3D view in drafting"                                         | 17, 18                                            |
| Color-temperature slider, its spec, and the warm baseline retire                      | 5                                                 |
| Quality policy in `core/`, harness pins `full`                                        | 1, 20, 21                                         |
| "3D quality" setting                                                                  | 22                                                |
| Timing in both styles and both levels, 8 ms budget at full                            | 23, 29                                            |
| Baselines: schematic to drafting, live daylight frame, plain frame                    | 10, 28, 24                                        |
| Records and spec edits                                                                | 12, 25, 29                                        |

## Global constraints

- Layer rules (`ARCHITECTURE.md`, ADR-0175): `core/` imports nothing in the repo and no React, no
  three.js, no DOM. `engine/` is the only three.js importer and imports only `core/`. `bridge/`
  imports `core`, `session`, `engine`. `editor/` imports `core`, `session`, `bridge`. The settings
  port is reached through `session/settings/settings-service.ts` and
  `bridge/react/settings-context.ts` (`useSetting`, `useSettingsService`), never `storage/`.
- three.js stays at 0.184.0. No new runtime dependency. No schema or document change: the view
  style and both settings are session or device state (spec 6.5, 6.6).
- Exposure stays 1. AgX stays the daylight operator. The color-accuracy and tone-map-extreme
  gates read the same six samples before and after every cycle (`scene-color-accuracy.spec.ts`
  `[reading]` lines). A cycle that moves them stops and reports.
- Pixel thresholds are measured and then frozen, by the procedure in "How a pixel gate is set"
  below. Node tests state exact values or closed forms.
- `pnpm rgb:audit` counts `test:` then `feat:` or `fix:` then `refactor:` (an empty marker when the
  review finds nothing). It does not count `test(e2e):` or `docs:`. Every product cycle starts with
  a Node or component test.
- The test author does not read implementation bodies; the implementer does not read test files.
  A RED that changes a public name or a shared required field greps every construction site and
  updates the tests, fixtures, and stories that use it, then runs `pnpm typecheck`. A RED also
  rewrites each existing case the cycle's contract contradicts; the cycles name the known ones.
  If GREEN finds another, the implementer stops and reports.
- Each cycle lists the files that may change. "Its test" means the `.test.ts` or `.test.tsx`
  beside the source file. An agent that needs another file stops and reports. No agent runs
  `git stash`.
- ESLint limits: 40-line functions, 300-line files, 3 parameters, no magic numbers outside tests,
  stories, registries, and config. `editor/environment/environment-panel.tsx` is 309 lines today
  and `bridge/react/scene-nav-toolbar.tsx` is 335; a cycle that adds to either moves the new part
  into a sibling file named in its file list.
- Commit subjects: Conventional Commits, plain English, at most 100 characters, no milestone code,
  no cycle or pull request number. No worktree directory name contains `scene-`.
- Local gate before each push, each exit code read on its own: `pnpm typecheck`, `pnpm lint`,
  `pnpm format:check`, `pnpm test`, `pnpm build`, `pnpm rgb:audit --range origin/main..HEAD`, and
  `pnpm exec playwright test --project=scene-webgl` (every pull request here touches rendering).
  Pull requests 3 and 5 also run `pnpm exec playwright test --project=chromium` for the journeys.
  `/clean-code-review` and `/review` run before every merge; merges are merge commits after
  `ci-complete` is green.
- Records are human-read prose: no em-dashes, the `humanizer` skill runs on them, frontmatter
  follows ADR-0186, amendments are `## Amendment <date>: <what changed>` with `updated:` bumped,
  and `pnpm knowledge:index` runs after each.
- US English in all new text (color, meter, labeled).

## Decisions this plan makes

These follow from the spec, the issue, the code, or the owner's rulings listed under
"Owner decisions (2026-12-04)" at the end.

1. The type is `ViewStyle = 'daylight' | 'drafting'` in `core/environment/environment-state.ts`,
   and the field is `EnvironmentState.style`. `LightingMode` and `.mode` go away in one rename
   (cycle 2). The default stays `'drafting'` until cycle 27 so every pull request before it ships
   today's opening look.
2. Drafting light is an `EnvironmentLighting` value from one core function,
   `draftingLighting(front: PlanDirection): EnvironmentLighting`: white sun and sky color
   (`NEUTRAL_REFERENCE_WHITE`), `skyAmbient = NEUTRAL_DOME_SPHERICAL_HARMONICS`, the key light as
   the "sun" with `sunLevel = DRAFTING_KEY_LIGHT_LEVEL`, aimed from the front direction raised
   45 degrees (`DRAFTING_KEY_LIGHT_ELEVATION_RADIANS = Math.PI / 4`). The level is the weakest step of 0.05 at which every shipped palette paint keeps a square
   corner's two faces at least 0.01 apart in OKLab L (half the just-noticeable difference) in
   rendered pixels, with one display code to spare. Cycle 9 measures it on Charcoal and Oxblood,
   changes the constant from its first value of 0.5, and holds it with an absolute gate on the
   reference white and on Charcoal. Reusing the daylight lighting record is what makes drafting
   "a configuration of the one provider" (spec 6.6).
3. The engine keeps one provider class, `SolarLightingProvider`, which gains an options object
   `{ sky: boolean; castShadow: boolean; shadowMapSize: number }`. Drafting passes
   `sky: false, castShadow: false`. With `sky: false` the provider never imports the sky mesh
   module and `whenReady` resolves once the environment map is attached.
4. While drafting, the color check stays stored but has no effect, and its toggle is disabled and
   shown not pressed. Switching back to daylight restores the stored check. The tone-mapping
   function still returns Neutral for drafting either way.
5. The toolbar control is a `role="group"` named "View style" holding two `ToolbarButton`s,
   "Daylight" and "Drafting", each with `aria-pressed`. The panel's segmented group is renamed
   from "Lighting mode" to "View style" with the same two labels. Bridge cannot import the
   editor's `Segmented`, so the two controls are separate components.
6. The palette command is one toggle: id `toggle-view-style`, label
   "Switch between Daylight and Drafting", keybinding `['T']` (owner decision B), enabled only
   while the 3D view shows: `isEnabled` is `view.mode !== 'plan'`, so it is enabled in the split
   view (`'split'`) and the 3D-only view (`'preview'`) and disabled in the plan-only view
   (`'plan'`). The plan view never reads the style: nothing under `editor/plan/` or
   `editor/viewport/` reads the environment session or the lighting mode, the store's readers
   are the 3D view's `bridge/react/` modules and the rail's Environment panel
   (`editor/shell/tool-rail.tsx:78`), and the plan-only layout does not mount the 3D view at all
   (`editor/viewport/view-mode-viewport.tsx:92-94`). A key that changes nothing visible is a
   silent no-op to the user, so the owner's ruling (B) puts the switch on the 3D view only. In
   the plan-only view the command follows the registry's existing pattern for a disabled command:
   the palette leaves it out of its list (`filterCommands` in
   `editor/commands/command-palette.tsx:41` drops every command whose `isEnabled` is false;
   `EditorCommand` has no disabled-reason field, and the palette shows no disabled rows), and
   `resolveCommandForEvent` (`editor/commands/command.ts:31`) skips it, so `T` does nothing and
   keeps its default there. The Environment panel's View style control (cycle 14) stays available
   in every layout, so the style can still be set before the 3D view opens. The key runs through
   the command registry and `useKeybindings`, like the view digits, so it takes the shared guards:
   no modifier, not while a text field holds focus (`ownsKeystroke`), and not while a modal
   dialog or the palette is open (the focus trap holds the keystroke back from the bubble-phase
   listener). No pane-focus scope exists yet, so "while the 3D view shows" is the closest the app
   comes to the keyboard model's Interior-pane scope for `T`; `T` is not a tool-rack letter or a
   reserved anchor of the keyboard model, and nothing in the app binds it today. The command
   reads the layout through the `view: ViewControls` dependency `createCommandSet` already takes
   (supplied by `useViewMode()` from `editor/viewport/view-mode.tsx` in both `KeybindingLayer`
   and the palette's `useUnboundCommandSet`; the `view` object changes with the mode, so the
   memoized command set rebuilds on each layout change). It also needs the environment session
   store, so `createCommandSet` gains a required `environment: EnvironmentSessionStore`
   dependency, and `KeybindingLayer` and `CommandPalette` move inside
   `EnvironmentSessionProvider` in `editor/shell/shell-providers.tsx`.
7. Setting keys: `OPEN_IN_DRAFTING_SETTING: SettingKey<boolean>` (name
   `'open-3d-view-in-drafting'`, default `false`) in `editor/environment/`, read once where the
   environment session store is made; `QUALITY_SETTING: SettingKey<QualityChoice>` (name
   `'3d-quality'`, `QualityChoice = 'automatic' | 'full' | 'plain'`, default `'automatic'`) in
   `bridge/react/quality-setting.ts`, because the live view in `bridge/` reads it and the editor
   writes it.
8. The opening style is a core function, `openingStyleFor(opensInDrafting: boolean): ViewStyle`,
   applied in `shell-providers.tsx` over `openingEnvironmentFor(...)`. `openingEnvironmentFor`
   keeps its three parameters (the ESLint limit).
9. The scene harness keeps drafting for every state that names no environment, so the
   environment-less baselines do not move when the app default flips. In drafting it draws what
   the live view draws: the edge overlay and the paper background (cycle 9). A state with a
   realistic environment keeps the overlay off. The harness pins quality `full` (spec 6.7) and
   accepts `quality=plain` for the plain-level frame.
10. The live top-down baseline (`scene-live-view-visual-regression.spec.ts`) selects Drafting
    explicitly from cycle 27 on, and a second test in that file pins the live daylight frame.
11. `RENDER_VARIANTS` names become `'floor, daylight, full'` and so on, eight variants, default
    view first (`'floor, daylight, full'`).

## Dependencies and gates outside this plan

- **#627** (open the 3D view facing the front entrance) is OPEN. The entrance guess and mark have
  merged (#1065, #1085); the view-from-front camera has not. Cycle 27 does not start until #627
  is merged on `main` (spec 6.5, 7).
- **#684** (performance baseline, the local timing command of ADR-0186) is OPEN. Much of
  `tests/performance/timing/` is on `main`, but no `package.json` script runs a 3D timing (only
  `perf:report`). Cycle 23 extends the variants; the run itself needs the command.
- **The timing run** is owner-scheduled on the Apple M5 Pro under the conditions of spec 6.7
  (other applications closed, mains power, fixed window, stated run count). No session runs it as
  a side effect. Cycle 27 does not start until the run shows `full` daylight within the 8 ms render
  budget, or the defect it finds is fixed first (issue #788).
- **#740 and #851** already track the Intel-class integrated GPU measurement. The record cites
  them; no new tracking issue is filed.
- **#1082** (WebGPU API present but no adapter) is OPEN. Until it lands, `detectRenderBackend`
  reports `'webgpu'` on such a browser, so Automatic picks `full` on what is really the WebGL 2
  fallback. Listed under Risks.

## How a pixel gate is set

Same as the previous plan. For each gate: render the shipped state and the defect probe in the
harness with `--repeat-each=5`, read the named metric from the `[reading]` log lines, set the
threshold at the midpoint between the shipped and probe readings, check that the midpoint clears
the run-to-run noise by at least five times the spread, and freeze it as a named constant with a
comment quoting the readings, the date, and the platform. A gate whose midpoint fails the noise
check stops and reports.

The drafting legibility gate of cycle 9 is the one exception. Its thresholds are absolute,
because the reading with no key light is in the same frame and a midpoint would follow whatever
level ships.

## Baselines and color gates

| Baseline set                                                                                                            | Moves in | How                                             |
| ----------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------- |
| `scene-visual-regression.spec.ts-snapshots/` shell, shell-painted, junctions, furniture, adjacent-rooms (darwin, linux) | 10       | become drafting                                 |
| `scene-shell-warm-webgl-scene-webgl-{darwin,linux}.png`                                                                 | 5        | deleted with the `&temp=2700` test              |
| `scene-live-view-visual-regression.spec.ts-snapshots/live-view-top-down-webgpu-scene-webgl-darwin.png`                  | 10       | becomes drafting                                |
| new `live-view-daylight-webgpu-scene-webgl-darwin.png`                                                                  | 28       | added                                           |
| new `scene-solar.spec.ts-snapshots/plain-level-*` (darwin, linux)                                                       | 24       | added                                           |
| the nine `scene-solar.spec.ts-snapshots/` daylight states                                                               | never    | the harness pins `full`; a move stops the cycle |
| story `editor-environmentpanel--{default,sample-daylight,missing-timezone}-linux.png`                                   | 19       | labels and notice                               |
| new stories (toolbar style group, settings dialog, drafting panel)                                                      | 19, 22   | added                                           |

- macOS `scene-webgl`: `pnpm exec playwright test --project=scene-webgl --update-snapshots=all`
  with the sandbox off, then `git restore` every baseline the cycle does not list.
- Linux `scene-webgl`: `gh workflow run refresh-scene-baselines.yml --ref <branch> --repo
drmrd/vernacular`, download the `scene-baselines` artifact, copy only the listed files.
- Story baselines: `gh workflow run refresh-story-baselines.yml --ref <branch> --repo
drmrd/vernacular`, artifact `story-baselines`.
- Every baseline commit is `test(e2e):` and the pull request body shows each moved image's diff.
- Green per cycle: every cycle leaves `pnpm typecheck`, `pnpm lint`, `pnpm test`, and
  `pnpm rgb:audit` green. Cycles 6 to 9 change the drafting look on purpose, so between them the
  five drafting harness baselines and the live top-down baseline are known red. Those cycles run
  `scene-webgl` with `--grep-invert "pins the|scene-shell|junctions|furniture|adjacent-rooms"`
  adjusted to the exact test titles, and read the color gates and the `scene-solar` states,
  which must stay green. Cycle 10 refreshes the six baselines together, and nothing is pushed
  before it.

## Order

| Pull request                                  | Cycles   | Visible change on `main`                   |
| --------------------------------------------- | -------- | ------------------------------------------ |
| 1. Policy and names                           | 1, 2     | none                                       |
| 2. Drafting through the daylight provider     | 3 to 12  | the drafting look; slider gone             |
| 3. The style control and the drafting setting | 13 to 19 | the control, `T`, the notice, the setting  |
| 4. Quality levels                             | 20 to 25 | plain on WebGL 2; the setting              |
| 5. Daylight by default                        | 26 to 29 | the default flip and the whole first frame |

Pull requests 3 and 4 may run in parallel worktrees after 2 merges; they share
`editor/shell/settings-dialog.tsx` (cycles 18 and 22), so 4 rebases on 3 if 3 merges first.
Pull request 5 waits for #627, #684, and the owner's timing run.

---

## Pull request 1: policy and names

### Cycle 1: the quality policy

**Files:** `core/environment/quality-level.ts` (new), its test, `core/index.ts`.

**RED** (`core/environment/quality-level.test.ts`):

- `qualityLevelFor` returns the pinned level whenever one is given, for both backends.
- With no pin it returns `'full'` for `'webgpu'` and `'plain'` for `'webgl2'`.
- A `frameTimeMs` value does not change the result (the step-down is #689's work).
- `qualitySettingsFor('full')` equals `{ occlusionGather: true, shadowMapSize: 2048,
maxPixelRatio: undefined }`; `qualitySettingsFor('plain')` equals `{ occlusionGather: false,
shadowMapSize: 1024, maxPixelRatio: 1 }`.
- The names are exported from `core/index.ts` (import from `'../index'` in the test).

**GREEN:** the types and two functions of spec 6.7, verbatim shapes. Named constants for 2048,
1024, and 1.

**Commits:** `test: pick a 3D quality level from the backend and the pinned choice`,
`feat: add the 3D quality policy`, `refactor: ...` or an empty marker.

### Cycle 2: the view style replaces the lighting mode

**Files:** `core/environment/environment-state.ts`, `core/environment/tone-mapping.ts`,
`core/index.ts`, `bridge/react/effective-lighting-mode.ts` (deleted) and its test (deleted),
`bridge/react/use-ambient-occlusion.ts`, `engine/postprocessing/ambient-occlusion-params.ts`,
`engine/index.ts`, `bridge/react/live-scene-view.tsx`, `bridge/react/scene-lighting.tsx`,
`bridge/react/scene-view-toolbar.tsx`, `bridge/react/scene-nav-toolbar.tsx`,
`bridge/react/environment-controls.tsx`, `bridge/react/scene-harness-view.tsx`,
`app/harness-environment.ts`, `editor/environment/environment-panel.tsx`,
`tests/performance/timing/render-variants.ts`, and the tests and stories that name the old type
or field: `bridge/environment/environment-session-store.test.ts`,
`bridge/react/{scene-canvas-tone-mapping,scene-lighting,scene-nav-toolbar-inert-controls,scene-view-toolbar}.test.tsx`,
`core/environment/{color-check,environment-state,light-model,tone-mapping}.test.ts`,
`editor/environment/environment-panel.test.tsx`, `editor/environment/environment-panel.stories.tsx`,
`editor/shell/shell-providers-opening-light.test.tsx`,
`engine/lighting/{basic-lighting-provider,lighting-provider,lighting-rig,sky-environment}.test.ts`,
`engine/postprocessing/ambient-occlusion-params.test.ts`,
`tests/performance/timing/reference-scene-stage.test.tsx`. The test author greps
`LightingMode\|'schematic'\|'realistic'\|\.mode\b` over `core bridge engine editor app tests`
first and adds any file the grep finds.

**RED:**

- `core/environment/environment-state.test.ts`: `DEFAULT_ENVIRONMENT_STATE.style` is
  `'drafting'`; `applyEnvironmentScene` keeps `style`.
- `core/environment/tone-mapping.test.ts`: `toneMappingOperatorFor('daylight', false)` is
  `'agx'`, `toneMappingOperatorFor('drafting', false)` is `'neutral'`, and the color check gives
  `'neutral'` for both.
- `engine/postprocessing/ambient-occlusion-params.test.ts`: `ambientOcclusionParamsFor('daylight')`
  is `AO_DEFAULT_PARAMS`, `('drafting')` is `null`.
- Delete `bridge/react/effective-lighting-mode.test.ts`. The callers read
  `environment.style` directly.
- Every other listed test swaps the names only; no expectation changes. The panel labels stay
  "Schematic" and "Realistic" in this cycle (they change in cycle 14), keyed by the new values.

**GREEN:** rename, delete `effective-lighting-mode.ts`, keep the default `'drafting'`.
`RENDER_VARIANTS` keeps four entries with the names `'floor, drafting'`, `'floor, daylight'`,
`'building, drafting'`, `'building, daylight'` (cycle 23 widens it).

**Gate:** the full local gate including `scene-webgl`; no baseline moves.

**Commits:** `test: name the view styles daylight and drafting`,
`feat: replace the lighting mode with the view style`, `refactor: ...`.

---

## Pull request 2: drafting through the daylight provider

### Cycle 3: drafting light in core

**Files:** `core/environment/drafting-lighting.ts` (new), its test, `core/index.ts`.

**RED** (`core/environment/drafting-lighting.test.ts`):

- `draftingLighting(front).skyAmbient` equals `NEUTRAL_DOME_SPHERICAL_HARMONICS`;
  `sunColor` and `skyColor` equal `NEUTRAL_REFERENCE_WHITE`.
- `sunLevel` equals `DRAFTING_KEY_LIGHT_LEVEL` (by name, not a number) and does not depend on
  any time; it is greater than 0 and less than `COLOR_CHECK_SUN_LEVEL`.
- `sunDirection` is a unit vector whose horizontal part points along `front` (for the plan
  directions `{ x: 1, y: 0 }`, `{ x: 0, y: 1 }`, `{ x: -1, y: 0 }`, `{ x: 0, y: -1 }`, by the
  same plan-to-world mapping `daylightSiteFor` uses) and whose elevation is
  `DRAFTING_KEY_LIGHT_ELEVATION_RADIANS`.
- The result does not depend on site, date, or cloud cover (the signature takes only `front`).

**GREEN:** the function and the two named constants of decision 2.

**Commits:** `test: light drafting with the white dome and a weak key from the front`,
`feat: add the drafting lighting`, `refactor: ...`.

### Cycle 4: the daylight provider runs without sky and shadows

**Files:** `engine/lighting/solar-lighting-provider.ts`, its test, `engine/lighting/lighting-rig.ts`,
its test, `engine/index.ts`.

**RED** (`engine/lighting/solar-lighting-provider.test.ts`):

- `new SolarLightingProvider({ sky: false, castShadow: false, shadowMapSize: 2048 })`: after
  `apply(scene)` and `update(scene, draftingLighting({ x: 0, y: 1 }), bounds)`, the scene holds no
  `SkyMesh`, the sun light has `castShadow === false`, the environment map is attached, and
  `whenReady()` resolves without the sky module being imported (spy on the loader seam the
  existing tests use).
- With `{ sky: true, castShadow: true, shadowMapSize: 1024 }` the sky attaches as today and the
  sun's `shadow.mapSize` is 1024 by 1024.
- Existing cases that construct the provider with no argument pass
  `{ sky: true, castShadow: true, shadowMapSize: 2048 }` and keep their expectations.

**GREEN:** the options object of decision 3; `buildLightingRig` takes the shadow map size from it
instead of `SHADOW_MAP_SIZE` (the constant stays as the full-level default only if a caller still
needs it; otherwise it goes).

**Commits:** `test: run the daylight provider without its sky and shadows`,
`feat: configure the daylight provider per style`, `refactor: ...`.

### Cycle 4a: the shadow bias and fit radius follow the shadow map size

Added after the cycle 4 review. The depth bias, the normal bias, and the provider's largest
shadow fit radius all derive from the 2048 `SHADOW_MAP_SIZE` constant (ADR-0158 derives the
bias from one texel diagonal). Cycle 20 passes 1024 at the plain level, so at 1024 the bias
would be half a texel too small (shadow acne) and the fit radius would allow texels twice the
`MAX_SHADOW_TEXEL_MM` cap. This cycle runs before cycle 5. The cycle 4 review also asked for a
shadow options object in place of the `castShadow` boolean of `buildLightingRig`, so the rig sets
`shadow.mapSize` itself; that change lands in this cycle's GREEN, because the rig needs the map size
here. The 2048 literal in `scene-lighting.tsx` stays until cycle 20 replaces it with the hook's
`shadowMapSize`.

**Files:** `engine/lighting/lighting-rig.ts`, its test, `engine/lighting/solar-lighting-provider.ts`,
its test, `engine/lighting/basic-lighting-provider.ts`.

**RED:**

- `lighting-rig.test.ts`: a rig built with a 1024 shadow map has twice the depth bias and twice
  the normal bias of a rig built with 2048 (same sign); at 2048 the values are unchanged.
- `solar-lighting-provider.test.ts`: with `shadowMapSize: 1024`, a scene whose casters need a fit
  radius between `MAX_SHADOW_TEXEL_MM * 512` and `MAX_SHADOW_TEXEL_MM * 1024` is clamped to the
  1024 cap (the shadow camera's half-width equals `MAX_SHADOW_TEXEL_MM * 512`); at 2048 the same
  scene fits unclamped.

**GREEN:** `buildLightingRig` takes a shadow options object (`castShadow`, `shadowMapSize`) in place
of its `castShadow` boolean, sets `shadow.mapSize` from it, and both providers pass it (the solar
provider drops its `mapSize` overwrite after the build). The texel diagonal, both biases, and the
fit-radius cap take the map size from those options; `SHADOW_MAP_SIZE` stays only as the full-level
default.

**Commits:** `test: scale the shadow bias and fit radius with the shadow map size`,
`fix: scale the shadow bias and fit radius with the shadow map size`, `refactor: ...`.

### Cycle 5: the color-temperature slider leaves the toolbar

**Files:** `bridge/react/environment-controls.tsx` (deleted if empty, else trimmed),
`bridge/react/scene-nav-toolbar.tsx`, `bridge/react/scene-view-toolbar.tsx`,
`bridge/react/live-scene-view.tsx`, `bridge/react/use-scene-environment.ts`,
`bridge/scene-session/scene-session-store.ts`, `bridge/react/scene-lighting.tsx`,
`bridge/react/scene-harness-view.tsx`, `bridge/index.ts`, and their tests:
`bridge/react/scene-nav-toolbar.test.tsx`, `bridge/react/scene-view-toolbar.test.tsx`,
`bridge/react/scene-nav-toolbar-inert-controls.test.tsx`,
`bridge/scene-session/scene-session-store.test.ts`, `bridge/react/scene-harness-view.test.ts`,
`bridge/react/scene-lighting.test.tsx`. `e2e/tests/scene-color-temperature.spec.ts` (deleted),
the `&temp=2700` test in `e2e/tests/scene-visual-regression.spec.ts` and its two
`scene-shell-warm-*` baselines (deleted). `core/color/color-temperature.ts` does not change.

**RED:** `scene-view-toolbar.test.tsx`: the 3D toolbar has no slider named
"Color temperature" (query by role `slider`). `scene-session-store.test.ts`: the default state
has no `colorTemperatureK`. Rewrite the existing slider and Kelvin cases in the listed tests to
match. Separate `test(e2e):` commit deletes the spec, the warm test, and the warm baselines.

**GREEN:** remove the slider, the `colorTemperatureK` field and setter, the `temp` harness query,
and the tint path in `SceneLighting` (drafting is lit white from cycle 6).

**Commits:** `test: drop the color temperature slider from the 3D toolbar`,
`test(e2e): retire the color temperature spec and the warm shell baseline`,
`feat: remove the color temperature slider until lamps arrive`, `refactor: ...`.

### Cycle 6: one provider for both styles

**Files:** `bridge/react/scene-lighting.tsx`, its test, `bridge/react/live-scene-view.tsx`,
`engine/lighting/basic-lighting-provider.ts` (deleted) and its test (deleted),
`engine/lighting/lighting-rig.ts`, its test, `engine/lighting/sky-environment.ts`, its test,
`engine/index.ts`.

**RED** (`bridge/react/scene-lighting.test.tsx`):

- With `style: 'drafting'`, `SceneLighting` builds a `SolarLightingProvider` with
  `{ sky: false, castShadow: false }` and updates it with `draftingLighting(front)`; changing
  `observedAt` or `cloudCover` does not call `update` again with different lighting.
- With `style: 'daylight'` it builds the provider with `{ sky: true, castShadow: true }`, as
  today.
- Switching style disposes the old provider and applies the new one exactly once.
- `colorCheck: true` in drafting still updates with `draftingLighting(front)` (decision 4).
- Rewrite: cases that expect `BasicLightingProvider` or a schematic tint.
- `engine/lighting/lighting-rig.test.ts`: the rig has no hemisphere fill and no
  `SUN_DIRECTION`/`SCHEMATIC_SUN_INTENSITY`/`FILL_INTENSITY`/`GROUND_FILL` exports; rewrite cases
  that read them. `sky-environment.test.ts`: `attachSkyEnvironment` no longer zeroes a fill.

**GREEN:** one provider per style config; delete the basic provider, the fixed sun direction,
the fill, and the ADR-0079 constants; remove `fitSunShadowToBounds` if nothing calls it.

**Gate:** the drafting harness baselines fail here, as expected; they refresh in cycle 10. Read
the color gates: unchanged.

**Commits:** `test: light both styles through the daylight provider`,
`feat: draw drafting with the daylight provider and remove the basic rig`, `refactor: ...`.

### Cycle 6a: remove the lighting code that only tests use

Added after the cycle 6 review. Cycle 6 left code that only tests reached: `fitSunShadowToBounds`,
the `lightColor` option of the surface material provider (a 6500 K value nothing read), and
`EnvironmentLighting.skyColor` (the hemisphere light that used it is gone).

**RED:** move the rig tests to `fitSunShadowToDirection`; stop passing `lightColor` and stop
reading `skyColor` in tests; pin that the three are gone.

**GREEN:** remove them and their producers. The spec
`docs/specs/2026-07-01-realistic-environmental-lighting.md` still names `fitSunShadowToBounds`
(lines 104 and 189); fix it with the spec change that cycle 12 records in an ADR.

**Commits:** `test: remove the lighting code that only tests use`,
`feat: remove the lighting code that only tests use`, `refactor: ...`.

**Carried into cycle 7's RED:** `kelvinToLinearRgb` and `DEFAULT_COLOR_TEMPERATURE_K`
(`core/color/color-temperature.ts`) now have only test callers; remove them with their tests.

### Cycle 7: the paper background in drafting

Drafting shows the light paper in both themes (owner decision D), so drafting looks the same in
the dark theme and one legibility reading and one baseline set hold for both.

**Files:** `editor/design-system/tokens.css` (one new token `--color-canvas-drafting-backdrop`,
`var(--vellum-50)` in both the light and the dark theme),
`editor/shell/scene-pane.tsx`, `editor/shell/scene-pane.test.tsx`,
`bridge/react/live-scene-view.tsx`, `bridge/react/scene-lighting.tsx`, its test,
`engine/lighting/solar-lighting-provider.ts`, its test.

**RED:**

- `engine/lighting/solar-lighting-provider.test.ts`: given `backdrop: '#fbf7ef'` in the options
  and `sky: false`, `apply(scene)` sets `scene.background` to that color; with `sky: true` it
  leaves `scene.background` alone; `dispose` restores what was there.
- `bridge/react/scene-lighting.test.tsx`: the `backdrop` prop reaches the drafting provider.
- `editor/shell/scene-pane.test.tsx`: the pane passes the resolved token value to the live view
  (mock `getComputedStyle` the way `plan-view` tests do), and passes the same paper value under
  the dark theme.

**GREEN:** the option, the prop, and an editor resolver beside `editor/plan/plan-palette.ts`'s
pattern (read the token with `getComputedStyle(root).getPropertyValue`, fall back to
`#fbf7ef`). The engine gets a value, never a CSS name (spec 6.6).

**Commits:** `test: show drafting on the paper color`, `feat: give drafting the paper background`,
`refactor: ...`.

### Cycle 8: the edge overlay in drafting

The overlay is always on in drafting, the "Surface edges" toggle shows as unavailable there, and
the user's own choice is kept for daylight (owner decision C). The legibility gate of cycle 9
assumes the overlay.

**Files:** `bridge/react/use-framed-scene.ts`, its test, `bridge/react/scene-display-options.tsx`,
its test, `bridge/react/live-scene-view.tsx`.

**RED:**

- Carried from the cycle 7 review: the rest of `core/color/color-temperature.ts` (formatter,
  label, minimum and maximum) has no production caller. The barrel pin asserts that the core
  barrel no longer exports them, and their own tests go. GREEN deletes the module.
- `use-framed-scene` test: with `style: 'drafting'` the reconciler is created with
  `edgeOverlay: true` whatever the scene session's `edgeOverlay` is; with `'daylight'` it follows
  the session value (default `false`).
- `scene-display-options` test: in drafting the "Surface edges" toggle is pressed and
  unavailable, stays focusable, and names the reason "Drafting always shows surface edges"
  (ADR-0227); in daylight it is live and shows the session value. Switching from drafting back
  to daylight shows the value the user last chose there.

**GREEN:** derive the effective overlay from style and session value; leave the session default
unchanged.

**Commits:** `test: show surface edges whenever the view is drafting`,
`feat: turn on the edge overlay in drafting`, `refactor: ...`.

### Cycle 9: the harness shows the drafting look, and the legibility gate holds the key light

**Files:** `bridge/react/scene-harness-view.tsx`, `bridge/react/scene-harness-view.test.ts`
(and `scene-harness-view-test-support.ts` if the test needs it), `app/app.tsx`,
`app/harness-paint.ts`, `app/harness-paint.test.ts`, `core/environment/drafting-lighting.ts`,
`core/environment/drafting-lighting.test.ts`, `e2e/tests/scene-drafting-legibility.spec.ts`
(new). `app/harness-environment.ts` does not change: the gate needs no key-level control.

**Part 1, the harness look (red, green, blue).** A harness state with no realistic environment
is drafting, and it must look like the live drafting view:

- the scene is built with the edge overlay on:
  `buildFramedScene(fixture, paint, { edgeOverlay: edgeOverlayDrawn(style, false) })`, where
  `style` is drafting unless the environment is realistic;
- the background is the paper color. `SceneHarnessViewProps` gains an optional paper value,
  `app/app.tsx` passes `DEFAULT_DRAFTING_BACKDROP` from `editor/plan/drafting-backdrop.ts` (the
  constant, not the theme lookup, so one frame holds for both themes), and the harness hands it
  to `SceneLighting` as `backdrop`. `bridge/` does not import `editor/`;
- a state with a realistic environment is unchanged: overlay off, background as today.

**RED:** `test:` in `bridge/react/scene-harness-view.test.ts`: with no environment the framed
scene carries the edge overlay and the lighting receives the paper value; with a realistic
environment neither holds. **GREEN:** `feat:`. After GREEN, run the `scene-solar` states and
the daylight and color gates on `scene-webgl`; none may move. **BLUE:** the `refactor:` commit
also replaces "Provisional until the drafting look is frozen." in
`core/environment/drafting-lighting.ts` with: "Held by the drafting legibility gate (spec 6.9).
ADR-0247 gives the derivation."

**Part 2, the dark paint key (red, green, blue).** `?paint=drafting-charcoal` paints the
exterior face of all four harness walls Charcoal `#33312e` matte and no floor, as
`daylight-white` does with `#ededed`. **RED:** `test:` in `app/harness-paint.test.ts`: the key
resolves to that store; the color equals the Charcoal entry of `builtinPalettes`; no color in
any built-in palette has a lower OKLab L, so the gate stays on the darkest shipped paint when a
palette changes. **GREEN:** `feat:`. **BLUE:** share the exterior-face store with
`daylight-white`.

**Part 3, the level (measure, then red, green, blue).** The level is the weakest step of 0.05
that passes this rule for Charcoal and for Oxblood, in the harness on WebGL 2 and in the live
shell on WebGPU: `L(darkest lit triple, each channel minus 1) - L(brightest unlit triple) >=
0.01`. A triple is a code triple that holds at least 1 percent of its region's pixels. Read
every pixel with `samplePatchPixels`, never a patch mean: at 0.5 the Charcoal lit face reads
four triples, and the strip beside the corner reads (29,25,18) against (27,23,16), a step of
0.0087 where the patch mean reads 0.00995.

The sweep is scratch work and is never committed. One measuring agent edits only the number in
`core/environment/drafting-lighting.ts` in the working tree, reads the harness state
`?fixture=scene-harness&paint=drafting-charcoal` and the live shell painted Charcoal and then
Oxblood, and restores the file with `git checkout`. Start at 0.80; go down 0.05 while the level
passes and up 0.05 while it fails; range 0.55 to 1.00. Expected answer 0.80: Charcoal's darkest
lit triple at (31,27,19) or better against (27,23,16), a step of 0.0171 or more. Stop and report
if 1.00 fails, if the lanes differ by more than one code on a channel, or if the answer is
outside 0.70 to 0.90.

**RED:** `test:` in `core/environment/drafting-lighting.test.ts`, a new case that pins
`DRAFTING_KEY_LIGHT_LEVEL` to the measured number; the case that reads the level by name stays.
**GREEN:** `fix:` changes the constant. **BLUE:** `refactor:`, or the empty marker.

**Part 4, the gate.** Spec 6.9 row "Drafting legibility", two harness states on `scene-webgl`.
Log `[reading]` lines and run with `--repeat-each=5`. Both thresholds are absolute. There is no
sweep and no probe with the key off in the committed spec: the face the key does not reach is
that probe, in the same frame.

- White state, `?fixture=scene-harness&paint=daylight-white`: read L on the south exterior face,
  which the key light reaches, and on the east exterior face, which it does not. Check
  `DEFAULT_VIEW_SOUTH_WALL` and `DEFAULT_VIEW_EAST_WALL` on this frame with the overlay drawn:
  each region must lie on the painted face, clear of the door and of every edge line. Use them
  if they do; otherwise measure new regions and name them in the spec file. Assert
  `south L - east L >= MIN_CORNER_LIGHTNESS_STEP`, with `MIN_CORNER_LIGHTNESS_STEP = 0.01` (half
  the OKLab just-noticeable difference of 0.02, because the two faces share an edge), and that
  both faces read at least `MIN_WHITE_FACE_LIGHTNESS = 0.908` (one just-noticeable difference
  under the face the key light does not reach). Expected: east 0.9280 (231,231,231) at every
  level; south 0.9521 (239) at 0.70 and 0.75, 0.9551 (240) at 0.80 to 0.90; spread 0.
- Charcoal state, `?fixture=scene-harness&paint=drafting-charcoal`: read every pixel of a south
  face region that includes the strip beside the south-east corner, and of the east face
  region. Assert `L(darkest south triple) - L(brightest east triple) >=
MIN_CORNER_LIGHTNESS_STEP`. The level of part 3 leaves this one display code to spare on
  every channel, so the linux lane passes too.

The comment on each constant quotes the measured readings, the date, and the platform, as
`scene-sunlit-wall.spec.ts` does. If a white reading is more than one display code (0.003) from
the expected value, if the spread is not under a fifth of the margin, or if the Charcoal state
passes with less than one code to spare on either platform, stop and report; do not loosen the
threshold.

**Commits:** `test: show surface edges and the paper background in the drafting harness`,
`feat: draw surface edges and the paper background in the drafting harness`, `refactor: ...`,
`test: paint the harness shell in the darkest shipped paint`,
`feat: add the Charcoal paint key to the scene harness`, `refactor: ...`,
`test: hold the drafting key light at the measured level`,
`fix: raise the drafting key light so the darkest paint keeps its corner`, `refactor: ...`,
`test(e2e): gate drafting legibility on corner contrast and white faces`.

### Cycle 9: the harness shows the drafting look, and the legibility gate holds the key light

**Files:** `bridge/react/scene-harness-view.tsx`, `bridge/react/scene-harness-view.test.ts`
(and `scene-harness-view-test-support.ts` if the test needs it), `app/app.tsx`,
`app/harness-paint.ts`, `app/harness-paint.test.ts`, `core/environment/drafting-lighting.ts`,
`core/environment/drafting-lighting.test.ts`, `e2e/tests/scene-drafting-legibility.spec.ts`
(new). `app/harness-environment.ts` does not change: the gate needs no key-level control.

**Part 1, the harness look (red, green, blue).** A harness state with no realistic environment
is drafting, and it must look like the live drafting view:

- the scene is built with the edge overlay on:
  `buildFramedScene(fixture, paint, { edgeOverlay: edgeOverlayDrawn(style, false) })`, where
  `style` is drafting unless the environment is realistic;
- the background is the paper color. `SceneHarnessViewProps` gains an optional paper value,
  `app/app.tsx` passes `DEFAULT_DRAFTING_BACKDROP` from `editor/plan/drafting-backdrop.ts` (the
  constant, not the theme lookup, so one frame holds for both themes), and the harness hands it
  to `SceneLighting` as `backdrop`. `bridge/` does not import `editor/`;
- a state with a realistic environment is unchanged: overlay off, background as today.

**RED:** `test:` in `bridge/react/scene-harness-view.test.ts`: with no environment the framed
scene carries the edge overlay and the lighting receives the paper value; with a realistic
environment neither holds. **GREEN:** `feat:`. After GREEN, run the `scene-solar` states and
the daylight and color gates on `scene-webgl`; none may move. **BLUE:** the `refactor:` commit
also replaces "Provisional until the drafting look is frozen." in
`core/environment/drafting-lighting.ts` with: "Held by the drafting legibility gate (spec 6.9).
ADR-0247 gives the derivation."

**Part 2, the gate.** Spec 6.9 row "Drafting legibility". Open
`?fixture=scene-harness&paint=daylight-white` (the plain shell, drafting, exterior faces painted
`#ededed` matte). Read L (OKLab) on the south exterior face, which the key light reaches, and on
the east exterior face, which it does not. Check `DEFAULT_VIEW_SOUTH_WALL` and
`DEFAULT_VIEW_EAST_WALL` on this frame with the overlay drawn: each region must lie on the
painted face, clear of the door and of every edge line. Use them if they do; otherwise measure
new regions and name them in the spec file. Log `[reading]` lines and run with `--repeat-each=5`.

The gate asserts:

- `south L - east L >= MIN_CORNER_LIGHTNESS_STEP`, with `MIN_CORNER_LIGHTNESS_STEP = 0.01`: half
  the OKLab just-noticeable difference of 0.02, because the two faces share an edge;
- both faces read at least `MIN_WHITE_FACE_LIGHTNESS = 0.908`: one just-noticeable difference
  under the reading of the face the key light does not reach.

Both thresholds are absolute. There is no sweep and no probe with the key off: the face the key
does not reach is that probe, in the same frame, so the corner step with no key is 0. Expected
readings from the light model: south 0.9461 (237,237,237), east 0.9280 (231,231,231), step
0.0181, spread 0. The comment on each constant quotes the measured readings, the date, and the
platform, as `scene-sunlit-wall.spec.ts` does. If a reading is more than one display code
(0.003) from the expected value, or the spread is not under a fifth of the margin, stop and
report.

**The level.** `DRAFTING_KEY_LIGHT_LEVEL` stays 0.5 and no `test:` or `fix:` commit changes it.
It is the weakest step of 0.05 at which every shipped palette paint keeps a square corner's two
faces at least 0.01 apart by more than a rounding margin (model table in ADR-0247). Before the
gate commit, read Charcoal and Oxblood once in the live shell with the scratch probe (not
committed). Expected corner steps: 0.0128 and 0.0120. If either reads under 0.01, stop and report.

**Commits:** `test: show surface edges and the paper background in the drafting harness`,
`feat: draw surface edges and the paper background in the drafting harness`, `refactor: ...`,
`test(e2e): gate drafting legibility on corner contrast and white faces`.

### Cycles 10 to 12: drafting baselines, specs, and the record

Cycle 10, **harness baselines.** `test(e2e): refresh the drafting harness baselines`: the five
`scene-visual-regression` baselines, darwin locally and linux from the workflow. They are
captured after cycle 9, so each shows the drafting look as shipped: the paper background, the
edge overlay, the white dome, and the key light. Before the commit, look at each image against
the live drafting view of the same geometry; a navy background or a frame with no edge lines
means cycle 9 part 1 did not land, so stop. No `scene-solar` baseline moves in this cycle; if
one does, stop and report.

Cycle 10, **live top-down baseline.** `test(e2e): refresh the live top-down baseline in drafting`:
darwin only, on the WebGPU lane.

Cycle 11, **specs that read the drafting look.** Run `scene-ambient-occlusion.spec.ts`,
`scene-edge-overlay-resources.spec.ts`, `scene-orbit-pivot-holds.spec.ts`,
`journeys/scene-view-switch-keeps-state.spec.ts`, `journeys/close-doors-and-windows.spec.ts`,
`journeys/toggle-three-d.spec.ts`. Fix any that assumed the fill or the slider in one
`test(e2e):` commit per spec.

Cycle 12, **the record.** `docs: record drafting as a style of the daylight provider` writes ADR-0247:
the view style and its default (the default switches in pull request 5, stated as pending),
drafting as a configuration, the legibility gate with its two absolute thresholds and the measured table that fixes the level
(the pixel census of Charcoal and Oxblood per level and per lane, and the note that the matte
light model reads about one code low on the dark channels of dark paints) (this changes the threshold rule in spec 6.9, and the same commit edits that row and the
key light line of spec 6.6), the scene harness drawing the overlay and the paper in drafting
(a refinement of ADR-0132, whose harness default was off), the paper background in
both themes, the edge overlay rule, and the `T` key (binding lands in pull request 3, stated as
pending). The `T` section says: the owner chose on 2026-12-04 to bind a key now rather than
leave the switch palette-only; `T` is the key the keyboard and command model
(`docs/specs/2026-07-06-keyboard-and-command-model.md`) already reserves for this toggle; that
model scopes it to Interior-pane focus, and no pane-focus scope exists yet, so `T` binds through
the command registry and acts only while the 3D view shows (split or 3D only), with the guards
every registry shortcut has (no modifier, not in a text field, not behind a modal); the owner
ruled on 2026-12-04 that the switch belongs to the 3D view alone because the plan view never
reads the style, so in the plan-only view the command is disabled, the palette leaves it out as
it does every disabled command, and `T` does nothing; the Environment panel's View style control
still sets the style in any layout; `T` is neither a tool-rack letter nor a reserved anchor, so
the binding collides with nothing; when pane-focus scopes land, the binding narrows from "the 3D
view shows" to the model's Interior-pane focus. It supersedes ADR-0079's rig and locked decision 2 of
`docs/specs/2026-07-01-realistic-environmental-lighting.md`, closes the ADR-0153 open question on
schematic shadows (none in drafting), amends ADR-0147 (operator per style) and ADR-0174 (the
fallback renders the same light model), and notes the slider removal against ADR-0065, with one
line that cycle 7 removed `kelvinToLinearRgb`. The same
commit edits the lighting spec's locked decision 2 to point at ADR-0247, and replaces the stale
ADR-0194 and ADR-0195 names in section 8 of `docs/specs/2026-11-15-daylight-and-shadow.md` with
ADR-0247 and ADR-0248 (see "Records"). It also removes the mentions of the functions that cycle 7
removed from `docs/specs/2026-07-01-realistic-environmental-lighting.md` (lines 104 and 189).

---

## Pull request 3: the style control and the drafting setting

### Cycle 13: Daylight / Drafting in the 3D toolbar

**Files:** `bridge/react/view-style-control.tsx` (new), its test, `bridge/react/scene-nav-toolbar.tsx`,
`bridge/react/scene-view-toolbar.tsx`, its test, `bridge/react/live-scene-view.tsx`,
`bridge/react/view-style-control.stories.tsx` (new).

**RED** (`bridge/react/view-style-control.test.tsx` and `scene-view-toolbar.test.tsx`):

- The toolbar holds a group named "View style" with buttons "Daylight" and "Drafting"; the one
  matching `environment.style` has `aria-pressed="true"`.
- Clicking "Drafting" sets the environment session's style to `'drafting'` and leaves
  `observedAt`, `cloudCover`, and `colorCheck` unchanged; clicking the pressed button changes
  nothing.

**GREEN:** decision 5. The control writes through the environment session store
(`setEnvironment({ ...state, style })`).

**Commits:** `test: switch between daylight and drafting from the 3D toolbar`,
`feat: add the daylight and drafting control to the 3D toolbar`, `refactor: ...`.

### Cycle 14: Daylight / Drafting in the Environment panel, with the drafting notice

In drafting the time and cloud controls are disabled but focusable, with the drafting notice as
their reason (owner decision E, ADR-0227 style, matching today's behavior outside realistic).

**Files:** `editor/environment/environment-panel.tsx`, `editor/environment/drafting-notice.tsx`
(new, to keep the panel under 300 lines), `editor/environment/environment-panel.test.tsx`,
`editor/environment/environment-panel.stories.tsx`, `e2e/tests/environment-panel.spec.ts`,
`e2e/tests/journeys/opening-light.spec.ts`.

**RED:**

- The panel's segmented group is named "View style" with "Daylight" and "Drafting".
- In drafting the panel shows exactly "Drafting uses even light, so the time and cloud cover
  change nothing. Switch to Daylight to move the sun." and no longer shows
  `SCHEMATIC_LIGHTING_NOTICE`.
- In drafting the time and cloud controls are disabled and focusable and name the notice as
  their reason.
- Rewrite the existing "Schematic"/"Realistic" and "Lighting mode" cases. The two e2e specs
  change their selectors in one `test(e2e):` commit.

**Commits:** `test: name the panel's style control and explain drafting's even light`,
`test(e2e): select the view style by its new names`,
`feat: show daylight and drafting in the Environment panel`, `refactor: ...`.

### Cycle 15: the color check is disabled in drafting

**Files:** `editor/environment/environment-panel.tsx` or the `ColorCheckToggle` it holds (moved
to `editor/environment/color-check-toggle.tsx` if the panel is over the line limit),
`editor/environment/environment-panel.test.tsx`.

**RED:** in drafting the color check toggle is disabled, focusable, not pressed, and shows the
hint "Drafting already shows paint at its swatch color."; the stored `colorCheck` is unchanged;
back in daylight the toggle shows the stored value again (decision 4).

**Commits:** `test: disable the color check in drafting with a hint`,
`feat: disable the color check while drafting`, `refactor: ...`.

### Cycle 16: the palette command and the `T` key

The command binds `T` (owner decision B, decision 6). Before RED, the orchestrating session greps
`keybindings:` over `editor bridge app` and the single-letter key handlers
(`event.key`, `event.code`, `_KEY =`) to confirm nothing else binds `T` or `KeyT`; a hit stops the
cycle and is reported. As of `56ee4a2a5` nothing does: the registry binds only Mod chords,
`Escape`, `Delete`, `Backspace`, and the digits `1` to `3`, and the tool-local keys are `R`, `F`,
`C`, `X`, `V`, and the walk keys.

**Files:** `editor/commands/view-style-commands.ts` (new), its test, `editor/commands/command-set.ts`,
its test, `editor/commands/keybinding.ts`, its test, `editor/commands/use-keybindings.test.tsx`,
`editor/commands/command-palette.tsx`, `editor/commands/command-palette.test.tsx`,
`editor/commands/entrance-commands.test.ts`, `editor/shell/shell-providers.tsx`,
`editor/commands/command-palette.stories.tsx` (it renders `CommandPalette` through
`useUnboundCommandSet`, so its harness gains an `EnvironmentSessionProvider`), and
`docs/specs/2026-07-06-keyboard-and-command-model.md` (the `docs:` step below).

`createCommandSet` construction sites as of `9d0f683a7`, which the RED brief retrofits with an
`environment` store: `editor/commands/command-set.test.ts` (its `buildDeps()` helper, used at
lines 15, 24, 27, and 32), `editor/commands/entrance-commands.test.ts:160`, and
`editor/commands/command-palette.test.tsx:306`; the production sites are
`editor/shell/shell-providers.tsx:54` (`KeybindingLayer`) and
`editor/commands/command-palette.tsx:179` (`useUnboundCommandSet`). No story calls
`createCommandSet` directly. Re-grep `createCommandSet(` before RED. The `view` dependency
already exists at every site, so only `environment` is new.

**RED:**

- `view-style-commands.test.ts`: the command `toggle-view-style`, labeled
  "Switch between Daylight and Drafting", has the keybindings `['T']`, flips the store's style
  each run, is enabled when the view mode is `'split'` or `'preview'`, and is disabled when it is
  `'plan'`.
- `command-set.test.ts`: the set includes `toggle-view-style`, and no other command in the set
  binds `T`. Every `createCommandSet` call in tests passes an `environment` store (the
  construction sites are listed above).
- `use-keybindings.test.tsx`, with the real `toggle-view-style` command over an environment
  store and a view mode, following the file's existing `Probe` and `renderBehindDiscardDialog`
  patterns. Every case below runs in the split view unless it names another:
  - The `T` key with no modifier (event key `'t'`) and focus on `document.body` flips the style
    once and prevents the default; with Caps Lock on (event key `'T'`, `shiftKey` false) it does
    the same.
  - `T` in the 3D-only view (`'preview'`) flips the style once.
  - `T` in the plan-only view (`'plan'`) leaves the style unchanged and does not prevent the
    default.
  - `T` with `ctrlKey`, `metaKey`, `altKey`, or `shiftKey` set does not run the command and leaves
    the browser default, on both a Mac and a non-Mac platform (mock `isMacPlatform`).
  - `T` typed into the probe's text field does not run the command and keeps its default, so the
    letter reaches the field; the same holds for a `contenteditable` region.
  - `T` behind the open `DiscardDialog` does not run the command.
  - `T` while the command palette is open (its search field holds focus) types into the search
    field and does not run the command.
- `keybinding.test.ts`: a binding with no modifier does not match an event that has Alt held, or
  that has the platform's non-Mod control key held (Ctrl on a Mac, Meta elsewhere). Today
  `eventToKeystroke` and `keystrokesMatch` read only the key, Mod, and Shift, so these cases fail;
  rewrite any existing case that assumed an Alt or non-Mod control press matches a bare binding.
- `command-palette.test.tsx`: in the split view, the palette row for "Switch between Daylight
  and Drafting" shows the key `T`; in the plan-only view, the palette lists no such row (the
  palette's existing pattern for a disabled command; `EditorCommand` has no disabled-reason
  field and this cycle adds none).

**GREEN:** decision 6, including moving `KeybindingLayer` and `CommandPalette` inside
`EnvironmentSessionProvider`. In `keybinding.ts`, `Keystroke` gains the Alt state and the
non-Mod control state, so a binding matches only when every modifier agrees; bindings keep their
current string form (no `Alt` token is added to the parser, since no binding uses one).

**Docs:** after the refactor step, one `docs:` commit edits the Interior pane table of
`docs/specs/2026-07-06-keyboard-and-command-model.md`: the row "Toggle editing and realistic
render" becomes "Switch between Daylight and Drafting", its scope becomes "While the 3D view
shows, split or 3D only (no modifier, not in a text field, not behind a modal) until pane-focus
scopes exist", and its note says the plan view never reads the style, so `T` does nothing in the
plan-only view, and cites ADR-0247. ADR-0247 (cycle 12) already states the change, as `CLAUDE.md` requires for a spec edit.

**Commits:** `test: switch the view style from the command palette and the T key`,
`feat: add the view style command on the T key`, `refactor: ...`,
`docs: bind T to the daylight and drafting switch in the keyboard model`.

### Cycle 17: the opening style follows the device setting

**Files:** `core/environment/environment-state.ts`, its test, `core/index.ts`,
`editor/environment/open-in-drafting-setting.ts` (new), its test, `editor/shell/shell-providers.tsx`,
`editor/shell/shell-providers-opening-light.test.tsx`.

**RED:**

- `environment-state.test.ts`: `openingStyleFor(true)` is `'drafting'`; `openingStyleFor(false)`
  is `DEFAULT_ENVIRONMENT_STATE.style`.
- `open-in-drafting-setting.test.ts`: the key's name, default `false`, and `parse` (booleans pass,
  anything else is `undefined`).
- `shell-providers-opening-light.test.tsx`: with the setting `true` in an in-memory settings
  port, the environment session starts in drafting; with it unset, it starts at the default.
  Nothing about the style is written to the document (the saved project bytes are unchanged).

**Commits:** `test: open the 3D view in drafting when the device asks`,
`feat: read the open in drafting setting when a project opens`, `refactor: ...`.

### Cycle 18: the Settings dialog with "Open the 3D view in drafting"

The two device settings live in a new Settings dialog (owner decision A), opened from the palette
and a header button; it can take the theme later, and the step-down notice of spec 6.7 already
points "in Settings".

**Files:** `editor/shell/settings-dialog.tsx` (new), its test, its story,
`editor/commands/settings-commands.ts` (new), its test, `editor/commands/command-set.ts`, its
test, `editor/shell/editor-shell.tsx`, its test.

**RED:**

- The dialog, opened by the command `open-settings` ("Settings") and by a header button next to
  `ThemeToggle`, holds a checkbox "Open the 3D view in drafting" bound to
  `OPEN_IN_DRAFTING_SETTING` through `useSetting`.
- Checking it writes the setting and does not change the current view's style.
- The dialog meets the design-system dialog contract its siblings test (focus trap, Escape).

**Commits:** `test: choose to open the 3D view in drafting from Settings`,
`feat: add a Settings dialog with the drafting opening choice`, `refactor: ...`.

### Cycle 19: story baselines

`test(e2e): refresh the Environment panel story baselines` (three stories) and add baselines for
the new stories (view style control, settings dialog, drafting panel state). Add each new story
to the story-coverage allowlist only if the coverage check asks for it.

---

## Pull request 4: quality levels

### Cycle 20: the live view applies the quality settings

**Files:** `bridge/react/use-quality-settings.ts` (new), its test, `bridge/react/quality-setting.ts`
(new), its test, `bridge/react/live-scene-view.tsx`, `bridge/react/scene-lighting.tsx`, its test,
`bridge/react/use-ambient-occlusion.ts`, its test, `editor/shell/scene-pane.test.tsx`.

**RED:**

- `quality-setting.test.ts`: `QUALITY_SETTING` name `'3d-quality'`, default `'automatic'`, parse
  accepts the three choices only.
- `use-quality-settings.test.ts`: with `detectRenderBackend` mocked to `'webgl2'` and the
  setting `'automatic'`, the hook returns `qualitySettingsFor('plain')`; with `'webgpu'` it
  returns `full`; a `'full'` pin on `'webgl2'` returns `full`.
- `scene-lighting.test.tsx`: the daylight provider is built with the hook's `shadowMapSize`.
- `use-ambient-occlusion.test.ts`: at plain, the occlusion gather is not built even in daylight.
- The live canvas receives `dpr={[1, maxPixelRatio]}` at plain and the device ratio at full
  (assert the prop on the `SceneRendererCanvas` mock).
- `editor/shell/scene-pane.test.tsx`: the WebGL 2 notice text is unchanged at plain (spec 6.7),
  and no new text names the quality level, at plain on WebGL 2 or with Plain pinned on WebGPU
  (owner decision F; the setting itself shows the level, and the step-down notice arrives with
  #689). Add each case to the RED only if it is not already covered.

**Commits:** `test: apply the 3D quality level to shadows, occlusion, and pixel ratio`,
`feat: render the live view at its quality level`, `refactor: ...`.

### Cycle 21: the harness pins full

**Files:** `bridge/react/scene-harness-view.tsx`, its test, `app/harness-environment.ts`.

**RED:** `scene-harness-view.test.ts`: the harness renders at `qualitySettingsFor('full')` with
no query, and at `qualitySettingsFor('plain')` with `quality=plain`.

**Gate:** the nine `scene-solar` baselines and the color gates do not move.

**Commits:** `test: pin the scene harness to full quality`,
`feat: let the harness render at a named quality level`, `refactor: ...`.

### Cycle 22: the "3D quality" setting

The choice joins the Settings dialog of cycle 18 (owner decision A).

**Files:** `editor/shell/settings-dialog.tsx`, its test, its story.

**RED:** the dialog holds a group "3D quality" with "Automatic", "Full", and "Plain", bound to
`QUALITY_SETTING`; choosing "Plain" on a WebGPU device makes the live view render at plain
without a reload.

**Commits:** `test: choose the 3D quality level in Settings`,
`feat: add the 3D quality choice to Settings`, `refactor: ...`, then a story baseline
`test(e2e):` commit.

### Cycle 23: timing variants in both styles and both levels

**Files:** `tests/performance/timing/render-variants.ts`,
`tests/performance/timing/reference-scene-stage.tsx`, `reference-scene-stage.test.tsx`,
`fake-timing-phases.ts`, `run-timing-guards.test.ts`.

**RED:** `reference-scene-stage.test.tsx`: `RENDER_VARIANTS` has eight entries, floor and
building by daylight and drafting by full and plain, `'floor, daylight, full'` first; the stage
renders each variant at its pinned style and level.

**Commits:** `test: time every style at every quality level`,
`feat: widen the timing variants to styles and quality levels`, `refactor: ...`.

### Cycle 24: the plain-level frame

`test(e2e): pin one daylight state at the plain quality level` in `e2e/tests/scene-solar.spec.ts`
(`equinox-noon` with `quality=plain`), darwin and linux baselines, ADR-0171 tolerances.

### Cycle 25: the quality record

`docs: record the 3D quality levels` writes ADR-0248 (see "Records"): the policy, the setting, the harness pin, what stays WebGPU-only (spec 6.7), and a
"Timing" section stating that no figure is recorded yet and naming the run conditions.

---

## Pull request 5: daylight by default

Cycle 26 needs none of the outside gates and may start any time after pull request 2. Cycles
27 to 29 start only when #627 has merged, the timing command of #684 runs, and the owner's
timing run shows `full` daylight within 8 ms (or the defect it found is fixed).

### Cycle 26: the whole first frame

**Files:** `bridge/react/use-live-view-readiness.ts`, its test, `bridge/react/live-scene-view.tsx`,
`bridge/react/scene-lighting.tsx`, its test, `bridge/react/scene-readiness-boundary.tsx`.

**RED:**

- `use-live-view-readiness` test: the view is not ready until a new note
  `noteLightingReady` has been called, in addition to the present notes.
- `scene-lighting.test.tsx`: in the live view, `onReady` fires once when the provider's
  `whenReady` resolves, and again after a style switch builds a new provider.
- `live-scene-view` test (or its readiness test): until lighting is ready the scene contents are
  not drawn and the canvas shows the backdrop color (paper in drafting, the pane's backdrop in
  daylight); after it, they are.

**Commits:** `test: hold the live canvas on its backdrop until the light is ready`,
`fix: draw the first live frame only once the lighting is ready`, `refactor: ...`.

### Cycle 27: daylight is the default

**Files:** `core/environment/environment-state.ts`, its test, and the e2e specs listed under
Risks that assumed drafting at open.

**RED:** `environment-state.test.ts`: `DEFAULT_ENVIRONMENT_STATE.style` is `'daylight'` and
`openingStyleFor(false)` is `'daylight'`. Separate `test(e2e):` commits: the live top-down spec
clicks "Drafting" first (decision 10); each spec that measured the drafting look at open selects
Drafting explicitly.

**Commits:** `test: open the 3D view in daylight`,
`test(e2e): select drafting where a spec reads the drafting look`,
`feat: make daylight the default view style`, `refactor: ...`.

### Cycle 28: the live daylight frame

`test(e2e): pin the live daylight frame on WebGPU` adds a second test to
`scene-live-view-visual-regression.spec.ts` that captures the default view after
`waitForLiveViewReady`, darwin only, with the file's existing tolerances (ADR-0171).

### Cycle 29: the timing record and the closing records

`docs: record the daylight default and its timing`:

- Amend ADR-0247 with the default switch and its date.
- Add the owner's figures to the quality record's "Timing" section: both styles, both levels,
  the run conditions, the chip (Apple M5 Pro), and the two limits of spec 6.7 (the machine is far
  above the design floor; no Intel-class integrated GPU was measured, see #740 and #851).
- Check `docs/delivery-strategy.md` for text that says schematic is the default and fix it.
- After merge: confirm #755 is closed as a duplicate (it is closed already), tick the issue
  checklist, and file the deferred items if they have no issue yet: contact shading in drafting
  and the automatic step-down, both under the scene stage (#689), milestone `1.0` unless they
  block the beta.

---

## Records

- **ADR-0247** (this lane): the view style, the default, drafting as a configuration of the
  daylight provider, and the `T` key with its 3D-view scope and the keyboard model edit. Written
  in cycle 12, amended in cycle 29.
- **ADR-0248** (pre-assigned by the orchestrator): quality levels and the timing record. ADR-0244
  belongs to the recovery lane, and ADR-0245 and ADR-0246 belong to the roofs and porches design.
- The spec's section 8 names ADR-0194 and ADR-0195; neither exists on disk. Cycle 12 replaces the
  names, and ADR-0247 states the spec change, as `CLAUDE.md` requires for any spec edit.

## Risks

- **Rendering.** Drafting under a uniform white dome makes every face of the same paint the same
  value apart from the key light; form rests on the key light and the edge overlay. If a cycle 9 white reading is more than one display code from the light model, if no key level
  up to 1.0 keeps Charcoal's corner 0.01 apart with one display code to spare, or if the measured
  level is outside 0.70 to 0.90, cycle 9 stops and reports.
  Removing the hemisphere fill changes the ambient in any path that still read it; the color gates
  catch the daylight side, the drafting baselines the rest. The paper background behind thin
  geometry can make edges near white faces hard to read in the light theme.
- **Performance.** Daylight by default runs a shadow pass, the occlusion prepass, and multisampling
  on every 3D view. The only timing so far is none; the 8 ms budget at `full` is measured on a
  machine far above the design floor. #1082 means a browser with the WebGPU API and no adapter
  gets `full` on the WebGL 2 fallback until that fix lands. Cycle 20's `dpr` cap is the largest
  saving on high-density screens and also softens the image there.
- **Baseline churn.** Pull request 2 moves five harness baselines on two platforms and the live
  top-down frame; pull request 3 moves three story baselines; pull requests 4 and 5 add three
  frames. A refresh that touches a `scene-solar` daylight state or moves a color gate reading
  means the harness is not pinned as decision 9 says; stop and fix that, do not refresh it.
- **E2E tests assuming the drafting look or default.** `environment-panel.spec.ts` and
  `journeys/opening-light.spec.ts` select "Realistic" under "Lighting mode" (cycle 14 renames).
  `scene-live-view-visual-regression.spec.ts` pins the default live frame (cycles 10, 27, 28).
  `journeys/close-doors-and-windows.spec.ts`, `journeys/scene-view-switch-keeps-state.spec.ts`,
  `scene-edge-overlay-resources.spec.ts`, `scene-orbit-pivot-holds.spec.ts`, and
  `journeys/toggle-three-d.spec.ts` render the default live view and may count resources, compare
  frames, or wait on readiness that changes with the sky and the backdrop hold (cycles 11, 26,
  27). `journeys/perceived-color-readout.spec.ts` reads a hex by pattern only, so the operator
  change at the default flip does not break it, but its readout values change. A green CI run
  can hide a flaky new e2e test; read the job log for "flaky" after cycles 26 to 28.
- **Readiness.** Cycle 26 adds a readiness note; any spec that waits for `data-live-view-ready`
  now waits for the sky module too. The ready timeout in `e2e/tests/live-pane.ts` may need room.
- **Shared files across lanes.** `editor/shell/shell-providers.tsx`, `editor/commands/command-set.ts`,
  and `bridge/react/live-scene-view.tsx` change in several pull requests here and are common edit
  sites for other lanes; rebase before each pull request's baseline cycles.

## Owner decisions (2026-12-04)

A. **Device settings** (opening style, 3D quality) live in a new Settings dialog, opened from the
palette and a header button. Cycles 18 and 22.

B. **The Daylight / Drafting switch** binds the `T` key now, not palette-only: no modifier, not
while typing in a text field, not while a modal is open. Scope ruling (2026-12-04, about 17:15
EST): the owner asked whether the switch makes sense in the 2D plan view and, if not, to keep it
to the 3D view, following UX best practice. The plan view never reads the style (decision 6
cites the code), so `T` and the palette command act only while the 3D view shows (split or 3D
only); in the plan-only view the command is disabled and left out of the palette, and `T` does
nothing. ADR-0247 records it, and the keyboard model spec is updated. Cycles 12 and 16,
decision 6.

C. **The edge overlay in drafting** is always on; the "Surface edges" toggle shows as unavailable
there, and the user's choice is kept for daylight. Cycle 8.

D. **Drafting's background in the dark theme** is always the light paper (`--vellum-50`).
Cycle 7.

E. **The time and cloud controls in drafting** are disabled but focusable, with the drafting
notice as their reason. Cycle 14.

F. **The plain quality level** gets no new text beyond the WebGL 2 notice. Cycle 20.
