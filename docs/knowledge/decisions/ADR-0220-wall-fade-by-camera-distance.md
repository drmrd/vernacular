---
slug: decisions/ADR-0220-wall-fade-by-camera-distance
title: "ADR-0220: An exterior wall fades by the camera's distance from it"
type: decision
tags: [3d-preview, transparency, walls, camera, picking, toolbar, accessibility]
related:
  [
    decisions/ADR-0086-near-wall-transparency,
    decisions/ADR-0056-surface-paint-selection-and-treatments,
    decisions/ADR-0224-one-3d-pick-gives-the-selection-and-the-paint-target,
    decisions/ADR-0087-opening-fade-with-host-wall,
    decisions/ADR-0103-junction-fill-fade-coordination,
    decisions/ADR-0140-conditional-junction-fill-fade,
    decisions/ADR-0145-furniture-fades-with-attached-exterior-wall,
    decisions/ADR-0164-perceived-color-readout,
    decisions/ADR-0218-exterior-walls-follow-the-rooms-along-the-wall,
    decisions/ADR-0222-public-beta-scope-of-stairs-and-the-cutaway,
  ]
sourceFiles:
  [
    docs/specs/2026-11-19-first-view-of-a-project.md,
    docs/specs/2026-11-14-architecture-refactor-round.md,
    core/scene/camera-framing.ts,
    core/scene/camera-presets.ts,
    core/scene/exterior-walls.ts,
    core/scene/camera-outside-building.ts,
    engine/scene/near-wall-transparency.ts,
    engine/scene/near-wall-transparency-enrollment.ts,
    engine/scene/faded-for-picking.ts,
    bridge/react/near-wall-fade.tsx,
    bridge/react/live-scene-view.tsx,
    bridge/react/fit-camera.ts,
    bridge/react/scene-nav-toolbar.tsx,
    bridge/react/scene-display-menu.tsx,
    bridge/scene-session/scene-session-store.ts,
  ]
status: current
updated: 2026-12-12
---

# ADR-0220: An exterior wall fades by the camera's distance from it

## Status

Current. The project owner decided the rule on 23 November 2026, on issue #744, after he tried a
local build of a distance fade in the browser. The build follows this record. It amends ADR-0086,
ADR-0056, and ADR-0224, section 6 of `docs/specs/2026-11-14-architecture-refactor-round.md`, and open
question 5 of `docs/specs/2026-11-19-first-view-of-a-project.md` (see "What this record amends").

## Context

Under ADR-0086, an exterior run fades when the orbit camera is on its outward side and outside the
rooms. Distance plays no part. From across the yard the near facade drops to an opacity of 0.1
(`FADED_OPACITY` in `engine/scene/near-wall-transparency.ts`), so the default view never shows the
house as a solid object with its facade and its paint. On 15 November 2026 the owner proposed that
the fade depend on how far the camera is from the wall: far away the house stays solid, and close
up the user sees past the wall. The 2026-11-15 amendment of ADR-0056 recorded the proposal and left
it to #744.

The first-view specification adds a constraint. Its entry view looks at the front entrance from
outside, so under today's rule the front wall and its door fade. The owner chose on 18 November to
build the distance rule first (answer 4 of that specification). Its open question 5 asks that the
front wall stay solid at the entry distance for a house of any size, and a fixed distance in
millimeters cannot do that, because the entry distance grows with the house.

Picking follows the fade. A faded object never takes a click (ADR-0056, 2026-11-15), and ADR-0224 left
open where a gradual fade stops taking clicks.

## Decision

The owner chose each point below on 23 November 2026, in four rounds of questions. Points that
come from no recorded choice are marked as builder calls.

### What is measured

Each exterior run fades by the camera's distance to that run: to the run's own stretch of wall
line and its height, not to the building box and not to the orbit target. A wall the camera walks
up to opens while a wall farther along the same side stays solid, and the rule does not change
after a pan.

The distance is a fraction of the diagonal of the framed box, the same box the entry view and the
five presets frame (`framingBounds` in `bridge/react/framed-scene.ts`). The picture is then the
same for a one-room cottage and for a large house.

Builder call: the line is the run's stretch of the wall centerline, and the height is the run
meshes' vertical extent. The run's own line comes from the wall path (`core/geometry/wall-path.ts`),
not from the axis-aligned box of the run's meshes, which would make an angled wall fade too early.

### The shape of the fade

A short straight ramp. Call `d` the distance divided by the diagonal.

| Camera distance       | Fade amount         | Opacity of a wall with a solid baseline |
| --------------------- | ------------------- | --------------------------------------- |
| `d` of 0.35 or more   | 0                   | the baseline (1)                        |
| `d` from 0.20 to 0.35 | `(0.35 - d) / 0.15` | from 1 down to 0.1                      |
| `d` of 0.20 or less   | 1                   | 0.1                                     |

The fully faded opacity stays 0.1. A material's opacity runs in a straight line from its baseline
at amount 0 to 0.1 at amount 1. An empty or zero-size scene gives amount 0 everywhere. The opacity
depends only on where the camera is now: there is no timed animation and no memory of earlier
frames, so a still frame looks the same on every run and Reduce Motion needs no special path.

Builder call: the draw flags of ADR-0086 (`transparent` on, `depthWrite` off) hold for any amount
above 0, and the baseline flags come back at amount 0. The material is marked for a new program only
when the amount crosses 0, as the 2026-11-19 note of ADR-0086 requires. A change of opacity alone
marks nothing.

### How it combines with the other rules

A run fades only when both rules hold: it faces the camera (the direction test of ADR-0086 stays as
it is) and the camera is close. The outside gate stays too. With the camera inside the rooms,
nothing fades. The owner first left this gate open and then kept it in #744 after the explanation.
The occlusion rule and interior walls (part 4 of #256) get their own brief, and the distance rule,
the ramp, and the click cut carry over to it.

Walk mode never fades, as today. The camera presets hold no fade state. The rule applies wherever
the camera lands, so Top down, North, South, East, and West now show solid facades.

### What fades with a run

Openings in a run and furniture attached to it take the run's amount (ADR-0087, ADR-0145). A held
junction fill stays solid (ADR-0103, ADR-0140). A conditional junction fill fades no further than the least
faded of its runs, which turns the "every incident wall fades" rule of ADR-0140 into a minimum.

### The click cut

An object is faded for picking when its fade amount is above one half. For a wall with a solid
baseline that is an opacity below 0.55. At or above 0.55 the wall takes the click. Picking and
drawing read the same amount, so `isFadedForPicking` keeps one source of truth. The pixel under the
pointer in the middle of the ramp blends the wall and what is behind it, and the click then goes to
whichever the pixel mostly shows.

### The "Reveal interior" control

The toolbar control gets three states: Off (every wall solid), Near (the distance rule, the
default), and Always (the direction rule at any distance, which is today's behavior). Always is how
a keyboard user sees inside, since the orbit camera has no keyboard zoom today and every preset now stands
too far away for the distance rule. The control shows its state to assistive technology and shows the
selected state in forced colors. It stays inert in walk mode, as today.

On 29 November 2026 the owner chose a compact layout for the control. The visible caption reads
"Reveal", and the control's accessible name is still "Reveal interior". The label "Near" replaces
"When close", the label chosen on 23 November. The longer words made the control too wide for the
first toolbar row, and in a 1280 by 720 window in Chromium the 3D view lost 50 px of height.

Builder calls: the state stays in the scene session store in memory, as `revealInterior` does
today, and is not written to the project. The names of the states in code are left to the build.

## The numbers and why they are safe

The entry view, the corner view, and all five presets stand at the fit distance from the center of
the framed box (`cameraFitDistance` in `core/scene/camera-framing.ts`). That distance is
`(diagonal / 2) / sin(h) * 1.1`, where `h` is the narrower half-angle of the pane and 1.1 is
`FRAME_MARGIN`. The live view uses a vertical field of view of 75 degrees (`DEFAULT_FOV_DEGREES` in
`bridge/react/fit-camera.ts`). In a landscape pane `h` is 37.5 degrees and the fit distance is 0.90
diagonals. A taller pane has a smaller horizontal half-angle, so the camera stands farther back.

Every point of the framed box lies within half a diagonal of its center. So at the fit distance the
camera is at least 0.40 diagonals from every run inside the box, which is past the 0.35 where the
fade starts. No run fades at a preset or at the entry view, in a pane of any shape, for a house of
any size. This answers open question 5 of the first-view specification.

The margin depends on two constants. With the 1.1 margin, the guarantee holds for a vertical field
of view up to about 80 degrees. At 75 degrees, it holds for a margin of about 1.04 or more. A change to
either constant must run the guarantee test again.

The guarantee covers runs inside the framed box. In the floor view the box is the active floor
alone (ADR-0222, amendment of 22 November), and the floors below are drawn without widening it. A
run of a lower floor that reaches outside the box can be closer than 0.40 diagonals at a preset.
Builder call: such a run follows the same rule with the same diagonal and is not treated apart.

## Alternatives considered

- Distance in meters. It gives a human scale, but a room of 4 m by 3 m is framed from about 5 m, so
  any useful distance in meters fades its front wall at entry, which breaks the first-view
  constraint.
- Relative, with an upper limit in meters, so that a large house never starts to fade from far
  away. It also meets the constraint, but it adds a second number that the try-out could not show.
  It can be added later without rework, as its own issue. The owner chose the plain relative scale.
- The building box. One distance for the whole house is wrong for a notch: a camera in the corner
  of an L-shaped house is inside the box at distance zero while the walls are meters away.
- The orbit target. The fade would follow the zoom and ignore where the walls are, so after a pan
  the camera could stand at a wall that stays solid.
- One threshold. It is the clearest for picking, but a whole facade vanishes in one step of the
  wheel.
- A timed fade across a threshold. It is the smoothest, but it needs animation state per run, frames
  that keep drawing after the camera stops, a Reduce Motion path, and tests that wait for the fade
  to settle.
- A delay band that depends on the direction of travel. The same camera position could then show
  two pictures.
- Distance without direction. On a shallow wing the back wall is also close, so it fades too and the
  user looks through the whole wing. The room needs its back wall.
- Two-state controls. "On means the distance rule, off means solid" loses the interior view from far
  away, and its label reveals nothing at the entry distance. "On means today's rule, off means the
  distance rule" loses the solid facade for close work, such as reading a color.
- A cut at the first sign of fading, or only at the full fade. The first lets a click pass a wall at
  95 percent opacity. The second makes a wall at 15 percent opacity take the click while the user
  aims at what is behind it.
- A dithered fade in place of blending. It was not among the options put to the owner. Blending is
  what the fade does today, and the ramp keeps it.

## Consequences

- The default view, Reset view, and every preset show a solid house with its facade and paint. A
  user opens a wall by zooming toward it, or picks Always.
- The view from the front of the first-view specification is unblocked, and its entry test can use
  the guarantee test's interface.
- The color readout (ADR-0164) can now sample a pixel through a wall that is part faded and name the
  surface behind it. This is a known limit. Issue #1120 asks the readout to flag such samples.
- Journeys that rely on a faded near wall at the fit distance change: the perceived color readout
  journey, the walk view after a rebuild (which selects Always to keep its meaning), and the live
  view startup journey, which presses the present toggle. A new journey zooms in until a click
  passes the near wall and zooms out until the wall takes it again.
- The harness scene baselines do not mount the fade, so none of them moves. The top-down live-view
  baseline is checked first, and any baseline that moves is refreshed in its own commit.
- The per-frame update works out one distance per run and must allocate nothing per frame.

## What this record amends

- ADR-0086: the fade gains the distance rule, the smooth ramp that its alternatives list deferred, and
  the three-state control. A dated note there points here.
- ADR-0056: what a click hits in the ramp. A dated amendment there points here.
- ADR-0224: its "Not decided here" entry on the opacity where a wall counts as faded is decided.
- Section 6 of the refactor round specification: the distance rule is built ahead of the 3D scene
  stage, apart from the other refinements of #256 (call 17 of the first-view specification).
- Open question 5 of the first-view specification: settled on option (a).

## Evidence

The owner's choices are those of 23 November 2026 listed in the Decision. The build pins them with
tests, written first:

- a pure rule in `core/` for the distance to a run and the fade amount, with the empty scene;
- engine tests for the ramp, the flags marked only when the amount crosses 0, the followers, and the
  click cut on both sides of one half;
- a guarantee test: at the fit distance, for panes from tall to wide and several house shapes, no
  run fades at any of the five presets or at a pose 30 degrees off the front and 20 degrees down;
- bridge tests for the three-state control and the walk-mode restore;
- the live journey above, on the real renderer.

## Not measured

- The time of the per-frame update.
- The look of a part-faded wall under every lighting setup. The owner judged the ramp on one sample
  house.

## Update (2026-12-05): compact toolbar buttons

The Entrance button joined the scene objects group of the 3D toolbar, and the secondary toolbar
buttons are now compact (`padding: 0 var(--space-1)`). The toolbar stays at three rows at 1280x720
and the 3D pane keeps 346 px. The top-down baseline did not move. The live entry baseline was
re-recorded at 796x346.

## Update (2026-12-11): the Display menu and the one-row header

The three-row count above no longer holds. The View style group and the Surface edges, Aim guide,
Daylight, and Drafting toggles now sit in one "Display" disclosure button, and its panel opens below
the button (`bridge/react/scene-display-menu.tsx`). Escape closes the panel without reaching the
editor's keybindings. A resize closes it, and so does a scroll that moves the button. The 3D toolbar
is two rows.

The Light, Dark, and System theme control moved from the editor header into the Settings dialog, so
the header stays on one row at 1280x720. With both changes the 3D pane at that size is 796x384. The
pane on `main` before this change measures 796x374.

## Update (2026-12-12): Reset view moves to the start of Camera presets

The new Show roof button needed room in the scene toolbar. Reset view now sits at the start of the
Camera presets group, so the toolbar stays at two rows at 1280x720 with Show roof added (commits
4db617902 and cc0e78cf5).
