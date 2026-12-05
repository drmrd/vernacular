# South-window light inside the shell

Issue #492. After #750 the daylight harness states (`equinox-noon`, `winter-afternoon`,
`overcast-noon`) render the `shell-south-window` fixture, but their cameras stand outside,
so no baseline shows the sun pattern that the south window casts inside the room. This plan
adds one named harness state whose interior camera looks at the floor patch the equinox-noon
sun throws through the south window, and a darwin baseline for it. No fixture change, no
shadow-rule change, no ADR.

## Geometry (checked against `computeEnvironmentLighting`)

- Equinox noon at the canonical site (2026-03-20 12:00 EDT) gives the sun direction
  world (0.290, 0.733, 0.615): altitude about 47 degrees, about 25 degrees east of south.
  The light travels north and slightly west.
- The south window spans plan x 300 to 1300 in the wall at plan y 0, glass 900 to 2100 mm up.
  `planToWorld` maps plan (x, y) to world (x, height, -y).
- Per millimeter of drop the light moves 0.839 mm north and 0.395 mm west, so the floor patch
  covers about plan y 755 to 1762 and runs from about plan x 60 (the west wall's inner face) to 944. A floor point near world (530, 0, -1000) traces back to the glass near its lower middle.
- At the winter-afternoon instant the light instead reaches the east wall (sun about 5 degrees
  up in the west-southwest). The equinox floor patch is the chosen subject because the issue
  asks for the equinox-noon family; the east-wall view is not in scope.

## Change

- `app/harness-environment.ts`: a new state `south-window-light` with the canonical site, the
  shared `EQUINOX_NOON_OBSERVATION`, `realistic: true`, `scene: 'shell-south-window'`, and a
  `SOUTH_WINDOW_LIGHT_CAMERA_POSE`. Starting pose: position world (3600, 1800, -2700) in the
  north-east part of the room, target world (530, 0, -1000) on the lit patch, near 100,
  far 10000. The frame should hold the south window and the lit patch on the floor. Tune the
  pose against the capture; every tuned pose must still pass behavior 1.
- `e2e/tests/scene-solar.spec.ts`: one capture `scene-south-window-light-webgl.png` with the
  standing shell tolerances.
- `e2e/tests/scene-solar.spec.ts-snapshots/scene-south-window-light-webgl-scene-webgl-darwin.png`:
  new darwin baseline only.

## Behaviors (one red-green-blue cycle each, in order)

1. `harnessEnvironmentState('south-window-light')` resolves to the equinox-noon instant at the
   canonical site in realistic mode with the `shell-south-window` fixture and an interior camera:
   the position lies inside the shell's clear volume (plan 60 to 3940 by 60 to 2940, 0 to
   2600 mm up), and the target is a floor point (world y 0) that the state's own sun reaches
   through the south window glass. The test traces the ray from the target along the
   `computeEnvironmentLighting` sun direction to the wall plane (world z 0) and expects the hit
   within x 300 to 1300 and height 900 to 2100. Also expect `resolveHarnessScene` to return
   `'shell-south-window'` for the new name.
2. The scene harness renders `?scene=south-window-light` to the committed darwin baseline
   `scene-south-window-light-webgl.png` (RED: the new spec test fails with no baseline; GREEN:
   generate the darwin baseline and check by eye that the frame shows the window and the sash
   pattern of sunlight on the floor; tune the pose in `app/harness-environment.ts` if not).

## File fence

- `app/harness-environment.ts` (implementer only).
- `app/harness-environment.test.ts` (test-author only). Its effective length is about 268 of
  the 300-line limit; if the new test would pass 300, put it in a new sibling
  `app/harness-environment-south-window.test.ts` instead.
- `e2e/tests/scene-solar.spec.ts` (test-author) and the one new darwin PNG under
  `e2e/tests/scene-solar.spec.ts-snapshots/` (GREEN).
- Nothing else. Do not touch `bridge/react/harness-fixtures.ts`, any existing baseline, or the
  CHANGELOG. No linux baseline by hand.

## Verify

- `pnpm vitest run app/harness-environment` (both test files if split).
- `pnpm exec playwright test e2e/tests/scene-solar.spec.ts --project=scene-webgl -g "south-window"`
  with the sandbox off; GREEN adds `--update-snapshots=all` once, then a plain run passes.
- The full check chain and `pnpm green:proof --commit HEAD` per the standing workflow.

## Landing notes

- The linux baseline `scene-south-window-light-webgl-scene-webgl-linux.png` comes from the
  refresh-scene-baselines workflow on CI after the PR opens; until then the scene-visual job
  fails on the missing linux file. Land only after that refresh commit.
- The PR body says `Closes #492`.
