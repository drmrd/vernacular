import type { HarnessScene } from '../bridge'
import type { CameraPose, ObservationInstant, QualityLevel, Site } from '../core'
import { openingInstant, referenceLightingInput } from '../core'
import { chimneyBreastEnvironmentStates } from './harness-environment-chimney-breasts'
import { TWO_STORY_SCENE_KEYS } from './harness-environment-two-story'

/**
 * A named canonical environment for the scene harness: a fixed site, a fixed
 * observation instant, and realistic lighting on, so a harness baseline captures a
 * reproducible solar render with lighting as the only variable.
 */
export interface HarnessEnvironmentState {
  site: Site
  observedAt: ObservationInstant
  realistic: true
  cloudCover?: number
  colorCheck?: boolean
  // The harness geometry fixture this environment pairs with (e.g. 'furniture' for
  // the ambient-occlusion baseline), so a single `?scene=` name selects both the
  // lighting and the geometry it should light.
  scene?: HarnessScene
  // The pose a state supplies when the default auto-frame would not expose its
  // subject (e.g. an interior view through a window). When a state supplies one,
  // the harness view uses it in preference to the standing auto-frame.
  cameraPose?: CameraPose
}

// The one canonical harness site (40 N, 75 W, plan-up as true north, Eastern time).
// Every named state shares it except two: daylight-reference uses
// DAYLIGHT_REFERENCE_SITE below, and sample-daylight has no site.
const CANONICAL_SITE: Site = {
  latLong: { latitude: 40, longitude: -75 },
  northBearing: 0,
  timezone: 'America/New_York',
}

const CIVIL_NOON_MINUTES = 720
const MID_AFTERNOON_MINUTES = 960
// Fully overcast: the sky model's cloud-cover fraction saturates at 1.
const FULLY_OVERCAST_CLOUD_COVER = 1
// 09:00 Eastern, the summer-solstice reference instant from
// core/environment/solar-position.test.ts, where the sun sits due east (azimuth
// ~89 deg, altitude ~37 deg).
const WINDOW_LIGHT_MORNING_MINUTES = 540

// 19:05 Eastern, shortly before sunset at the canonical site on the low-sun date.
const LOW_SUN_EVENING_MINUTES = 1145

// The March-equinox-at-civil-noon instant, shared by every state that pins the
// March-equinox civil-noon sun.
const EQUINOX_NOON_OBSERVATION: ObservationInstant = {
  date: '2026-03-20',
  minutesSinceMidnight: CIVIL_NOON_MINUTES,
}

// The shell fixture's only window sits in the east wall, and the shared
// equinox-noon instant above puts the sun almost due south, which grazes that
// wall and casts no window shadow. This instant instead puts the sun due east,
// so the window-light state actually shows daylight through the glass.
const WINDOW_LIGHT_OBSERVATION: ObservationInstant = {
  date: '2026-06-21',
  minutesSinceMidnight: WINDOW_LIGHT_MORNING_MINUTES,
}

// The shell room is a 4000 x 3000 mm plan rectangle; planToWorld maps plan (x, y)
// to world (x, height, -y). The east-wall window is centered at plan (4000, 1500),
// with glass from 900 to 2100 mm up. This vantage stands inside the room, west of
// and below the window head, aimed east and slightly down, so the window (with the
// sun beyond it) and the floor just inside the sill are both in frame at 320x240.
// Starting values only; tuned against the capture in a later task.
const WINDOW_LIGHT_CAMERA_POSE: CameraPose = {
  position: { x: 500, y: 1900, z: -1500 },
  target: { x: 3000, y: 600, z: -1500 },
  near: 100,
  far: 10000,
}

// The equinox-noon sun throws a patch on the floor through the south window. This vantage
// stands in the north-east part of the room and aims at a floor point the patch covers, so
// the frame holds the window and the lit floor.
const SOUTH_WINDOW_LIGHT_CAMERA_POSE: CameraPose = {
  position: { x: 3600, y: 1800, z: -2700 },
  target: { x: 530, y: 0, z: -1000 },
  near: 100,
  far: 10000,
}

// The shadow-on-lawn state looks from the north and above, back toward the shell, down at
// the lawn north of the shell's north wall (plan y 3000 maps to world z -3000, so the lawn
// begins past z -3060). The target stands on the ground 4.2 m north of the plan origin, where
// the north wall's noon shadow falls (about 2.2 m north and 1.0 m west of the wall). The
// frame keeps lit lawn past the shadow's tip, so a longer shadow still fits.
const SHADOW_ON_LAWN_CAMERA_POSE: CameraPose = {
  position: { x: 1500, y: 7000, z: -8500 },
  target: { x: 1500, y: 0, z: -4200 },
  near: 100,
  far: 40000,
}

// The raised-furniture state looks from the west across the lawn south of the shell at the box
// (world x 2000, y 2700 to 3000, z 4000; planToWorld maps plan (x, y) to world (x, height, -y))
// and its shadow on the lawn about 2300 mm north and 1100 mm west of it (the sun stands south-
// south-east), so the shadow sits nearer the camera than the box, with sunlit grass between.
const RAISED_FURNITURE_CAMERA_POSE: CameraPose = {
  position: { x: -6500, y: 2800, z: 3000 },
  target: { x: 2000, y: 1200, z: 3000 },
  near: 100,
  far: 40000,
}

// The image-textures state stands in the middle of its 6000 by 4000 mm room, 1500 mm up, and
// looks south-west and slightly down at a point 900 mm up near the south-west corner, so the
// frame holds the floor, the ceiling, the west and south walls, the return wall, and the door.
const IMAGE_TEXTURES_INTERIOR_CAMERA_POSE: CameraPose = {
  position: { x: 3700, y: 1500, z: -2700 },
  target: { x: 500, y: 900, z: -500 },
  near: 100,
  far: 40000,
}

// The image-textures-exterior-close state stands 1800 mm south of the south wall's centerline,
// 1200 mm up, and looks straight north at the wall's exterior face between the door and the
// south-east corner, so the face fills the frame width and one 300 mm brick course of a 600 mm
// tile spans about 27 of the frame's 240 px (75 degree vertical field of view).
const IMAGE_TEXTURES_EXTERIOR_CLOSE_CAMERA_POSE: CameraPose = {
  position: { x: 4000, y: 1200, z: 1800 },
  target: { x: 4000, y: 1200, z: 0 },
  near: 100,
  far: 40000,
}

// The reference instant of the daylight calibration: the place and instant that core states
// for the calibration (read here from its reference lighting input, so they are written once),
// with plan-up as true north and UTC. It sets no cloud cover, so the default of 0 applies and
// the sky is clear. The camera looks from the south-west, so the frame shows the sunlit south
// wall (the front, by its door) and the west wall in shade.
const DAYLIGHT_REFERENCE_LIGHTING = referenceLightingInput()
const DAYLIGHT_REFERENCE_SITE: Site = {
  latLong: DAYLIGHT_REFERENCE_LIGHTING.latLong,
  northBearing: DAYLIGHT_REFERENCE_LIGHTING.northBearing,
  timezone: 'UTC',
}
const DAYLIGHT_REFERENCE_CAMERA_POSE: CameraPose = {
  position: { x: -4500, y: 3200, z: 5000 },
  target: { x: 2000, y: 1300, z: -1500 },
  near: 100,
  far: 40000,
}

// The color-accuracy gate samples the shell floor under the color-check reference lighting,
// but the shell is a closed box (floor, four walls, and a ceiling), so the exterior auto-frame
// hides the floor. This interior camera stands just under the 2600 mm ceiling directly above
// the floor centre (world (2000, 0, -1500); planToWorld maps plan (x, y) to world (x, height,
// -y)) and looks straight down, with north as screen-up so the look direction is not parallel
// to the default up vector. The floor fills the canvas, so a centre sample patch is
// unambiguously floor. The camera differs from the color-check state, but the reference
// lighting (ADR-0156) is unchanged; see ADR-0157.
const COLOR_ACCURACY_CAMERA_POSE: CameraPose = {
  position: { x: 2000, y: 2400, z: -1500 },
  target: { x: 2000, y: 0, z: -1500 },
  up: { x: 0, y: 0, z: -1 },
  near: 100,
  far: 10000,
}

// The color-accuracy and finish-contrast states render the same interior shell under the
// same color-check reference lighting (ADR-0156, ADR-0157); only the sampled surface and
// therefore the camera pose differ between them, and the lane's plan reserves the right to
// tune finish-contrast's pose independently if the shared pose shows no specular lobe. So
// this constant carries every field the two states share, and each map entry below still
// states its own cameraPose.
const COLOR_ACCURACY_LIGHTING: Omit<HarnessEnvironmentState, 'cameraPose'> = {
  site: CANONICAL_SITE,
  observedAt: EQUINOX_NOON_OBSERVATION,
  realistic: true,
  colorCheck: true,
  scene: 'shell',
}

/**
 * The named canonical environment states, keyed by the harness `scene` parameter.
 * Each state's date and time match a core solar reference case (the March equinox
 * at civil noon, the December solstice in mid-afternoon, or the June solstice
 * morning), so the sun the harness renders is the same sun those cases pin.
 */
// These keys share the `scene` query-param namespace with HARNESS_GEOMETRY_SCENE_KEYS
// below; see resolveHarnessScene for the shared keyspace and resolution precedence.
const HARNESS_ENVIRONMENT_STATES = new Map<string, HarnessEnvironmentState>([
  [
    'equinox-noon',
    {
      site: CANONICAL_SITE,
      observedAt: EQUINOX_NOON_OBSERVATION,
      realistic: true,
      scene: 'shell-south-window',
    },
  ],
  [
    'winter-afternoon',
    {
      site: CANONICAL_SITE,
      observedAt: { date: '2026-12-21', minutesSinceMidnight: MID_AFTERNOON_MINUTES },
      realistic: true,
      scene: 'shell-south-window',
    },
  ],
  [
    'color-check',
    {
      site: CANONICAL_SITE,
      observedAt: EQUINOX_NOON_OBSERVATION,
      realistic: true,
      colorCheck: true,
    },
  ],
  [
    'color-accuracy',
    {
      ...COLOR_ACCURACY_LIGHTING,
      cameraPose: COLOR_ACCURACY_CAMERA_POSE,
    },
  ],
  [
    'finish-contrast',
    {
      ...COLOR_ACCURACY_LIGHTING,
      cameraPose: COLOR_ACCURACY_CAMERA_POSE,
    },
  ],
  [
    'overcast-noon',
    {
      site: CANONICAL_SITE,
      observedAt: EQUINOX_NOON_OBSERVATION,
      realistic: true,
      cloudCover: FULLY_OVERCAST_CLOUD_COVER,
      scene: 'shell-south-window',
    },
  ],
  [
    'shadow-on-lawn',
    {
      site: CANONICAL_SITE,
      observedAt: EQUINOX_NOON_OBSERVATION,
      realistic: true,
      scene: 'shell-south-window',
      cameraPose: SHADOW_ON_LAWN_CAMERA_POSE,
    },
  ],
  [
    'daylight-reference',
    {
      site: DAYLIGHT_REFERENCE_SITE,
      observedAt: DAYLIGHT_REFERENCE_LIGHTING.observedAt,
      realistic: true,
      scene: 'shell-south-window',
      cameraPose: DAYLIGHT_REFERENCE_CAMERA_POSE,
    },
  ],
  // On this evening the sun stands about 1.5 degrees above the horizon, a little north of
  // due west, so the west wall faces a sun just above the horizon and the south wall is in
  // shade; a pixel gate reads that a low sun adds almost no light. The south-west camera of
  // the reference state shows both walls.
  [
    'low-sun',
    {
      site: CANONICAL_SITE,
      observedAt: { date: '2026-03-25', minutesSinceMidnight: LOW_SUN_EVENING_MINUTES },
      realistic: true,
      scene: 'shell-south-window',
      cameraPose: DAYLIGHT_REFERENCE_CAMERA_POSE,
    },
  ],
  // A project with no site renders sample daylight: the sample place, with north implied so
  // that the front (the wall with the door) faces due south. It shares the camera of the
  // reference state, so its sunlit front can be compared with the reference frame.
  [
    'sample-daylight',
    {
      site: {},
      observedAt: openingInstant({ site: undefined }),
      realistic: true,
      scene: 'shell-south-window',
      cameraPose: DAYLIGHT_REFERENCE_CAMERA_POSE,
    },
  ],
  [
    'ambient-occlusion',
    {
      site: CANONICAL_SITE,
      observedAt: EQUINOX_NOON_OBSERVATION,
      realistic: true,
      scene: 'furniture',
    },
  ],
  [
    'window-light',
    {
      site: CANONICAL_SITE,
      observedAt: WINDOW_LIGHT_OBSERVATION,
      realistic: true,
      scene: 'shell',
      cameraPose: WINDOW_LIGHT_CAMERA_POSE,
    },
  ],
  [
    'south-window-light',
    {
      site: CANONICAL_SITE,
      observedAt: EQUINOX_NOON_OBSERVATION,
      realistic: true,
      scene: 'shell-south-window',
      cameraPose: SOUTH_WINDOW_LIGHT_CAMERA_POSE,
    },
  ],
  [
    'raised-furniture',
    {
      site: CANONICAL_SITE,
      observedAt: EQUINOX_NOON_OBSERVATION,
      realistic: true,
      scene: 'furniture-raised',
      cameraPose: RAISED_FURNITURE_CAMERA_POSE,
    },
  ],
  [
    'image-textures-interior',
    {
      site: CANONICAL_SITE,
      observedAt: EQUINOX_NOON_OBSERVATION,
      realistic: true,
      scene: 'image-textures',
      cameraPose: IMAGE_TEXTURES_INTERIOR_CAMERA_POSE,
    },
  ],
  [
    'image-textures-exterior-close',
    {
      site: CANONICAL_SITE,
      observedAt: EQUINOX_NOON_OBSERVATION,
      realistic: true,
      scene: 'image-textures',
      cameraPose: IMAGE_TEXTURES_EXTERIOR_CLOSE_CAMERA_POSE,
    },
  ],
  [
    'porch-steps-ghost-realistic',
    {
      site: CANONICAL_SITE,
      observedAt: EQUINOX_NOON_OBSERVATION,
      realistic: true,
      scene: 'porch-steps-ghost',
    },
  ],
  ...chimneyBreastEnvironmentStates(CANONICAL_SITE, EQUINOX_NOON_OBSERVATION),
])

/** Resolves a named canonical environment state; unknown or absent names resolve to none. */
export function harnessEnvironmentState(name: string | null): HarnessEnvironmentState | undefined {
  return name === null ? undefined : HARNESS_ENVIRONMENT_STATES.get(name)
}

/**
 * The harness geometry fixture keys the `?scene=` query param can name directly
 * (`?fixture=scene-harness&scene=junctions` and friends): `junctions` renders the
 * T-junction and acute-bay fixture (ADR-0080), `furniture` renders the wall shell with
 * one massing box (ADR-0094), and `adjacent-rooms` renders two rooms sharing a wall,
 * viewed from below, for the shared-slab-boundary baseline (ADR-0150), and `image-textures`
 * renders a 6000 by 4000 mm room with a 900 mm return wall and a south door (the shell's wall
 * and floor ids, so the harness paint reaches it), for tiled-image finishes. The roof scenes
 * (`hip-roof`, `gable-roof`) and chimney scenes (`chimney`, `chimney-roof`) render a 6000 by 4000 mm
 * room under a roof, with a bare stack, or both. The porch scenes (`porch`, `porch-stoop`) stand a
 * porch and a small stoop on the south wall of that room, with the site grade below the floor, and
 * `porch-roof-join` puts a porch whose roof stands above the eave under the hip roof of the room.
 * `porch-l-shaped` wraps a porch with no roof round the south-west corner of that room, so its deck
 * shows as one surface round the corner, and `porch-wrap-around` gives that porch a hip roof that
 * turns the corner below the eave of the hip roof over the room. `porch-inside-corner` puts a porch
 * in the angle of an L-shaped house, whose roof takes a valley at the porch's inside corner.
 * `porch-mansard` gives a porch on the south wall of the room a mansard roof with a flat deck beside
 * the hip roof of the room, and `porch-mansard-wrap-around` gives the wrap-around porch a mansard
 * roof whose upper planes turn the corner and run on. `porch-steps-ghost` and
 * `porch-steps-ghost-floating` draw the wide porch with the ghost of a new flight of steps, snapped
 * to an open side in the first and floating off the porch in the second. The
 * `joined-roofs` scene is a two-story test house whose hip roof meets a cross gable and whose
 * one-story wing roof meets the main walls. The `canted-bay-roof` scene is a two-story test house
 * whose ground-floor canted bay has its own hip roof against the main wall. The `bay-and-bow` scene
 * is a one-story test house with a canted bay under a head of wall on its front and a bow window on
 * its east wall. The
 * `every-roof-building` scene is a two-story test house that holds every roof, porch, chimney, and
 * bay window case together: a gambrel roof with box gutters and a cross gable, a canted bay with a
 * roof, a garden window, a mansard porch, a one-story wing whose roof meets the main wall and takes
 * a porch roof along valleys, two chimney stacks, and a walled courtyard with no roof. The
 * `every-roof-building-rear` scene is the same house from behind, with its oriel, its bow window,
 * and its wrap-around porch. The
 * `two-plane-roof-house` scene is a two-story test house whose upper floor has a mansard roof with a
 * flat deck and whose one-story wing has a gambrel roof running into the main block. The
 * `edge-courtyard-roof` scene is a one-story test house with a walled yard on its far side, roofed
 * by the cover of its story over the house rooms only, so the yard and its garden wall stay bare. The
 * `box-gutter-house` scene is a two-story test house with copper-lined box gutters on two eaves of
 * its hip roof and EPDM-lined ones on the eaves of its one-story wing, seen down into the corner
 * where the copper ones meet. The `story-joint` scene is a two-story test house whose upper story
 * overhangs its front and covers only part of the ground floor, with a porch under the overhang,
 * and `story-joint-interior` is the same house from inside its main ground-floor room.
 * `story-joint-painted` looks at the front west corner of its upper story, for finishes there. The
 * `shed-roof-upper-porch` scene is a two-story test house with a shed roof seen from below its high
 * side, a one-story wing whose shed roof has a gable that is not square to its eave, and a porch on
 * each story.
 */
export const HARNESS_GEOMETRY_SCENE_KEYS: readonly HarnessScene[] = [
  'junctions',
  'furniture',
  'adjacent-rooms',
  'image-textures',
  'hip-roof',
  'gable-roof',
  'chimney',
  'chimney-roof',
  'porch',
  'porch-stoop',
  'porch-roof-join',
  'porch-l-shaped',
  'porch-wrap-around',
  'porch-inside-corner',
  'porch-mansard',
  'porch-mansard-wrap-around',
  'porch-steps-ghost',
  'porch-steps-ghost-floating',
  'joined-roofs',
  'canted-bay-roof',
  'bay-and-bow',
  'every-roof-building',
  'every-roof-building-rear',
  'chimney-breasts',
  'two-plane-roof-house',
  'edge-courtyard-roof',
  'box-gutter-house',
  ...TWO_STORY_SCENE_KEYS,
]

/**
 * Resolves the harness `?scene=` query param for both the geometry fixture it may
 * name directly and the environment state it may name instead, in one place, so the
 * param is parsed exactly one way. The `scene` param shares one namespace between the
 * geometry fixture keys above and the named environment state keys in
 * `HARNESS_ENVIRONMENT_STATES`; the two key sets must stay disjoint (this module's
 * tests pin that), so a name is never ambiguous between the two.
 *
 * Precedence: a name that is one of the geometry keys resolves to that geometry
 * fixture directly. Otherwise, a name that is a named environment state resolves to
 * the geometry fixture that state pairs with (e.g. `ambient-occlusion` pairs with
 * `furniture`), or to none if that state carries no paired fixture. An unknown or
 * absent name resolves to none.
 */
export function resolveHarnessScene(sceneParam: string | undefined): HarnessScene | undefined {
  for (const geometryKey of HARNESS_GEOMETRY_SCENE_KEYS) {
    if (geometryKey === sceneParam) {
      return geometryKey
    }
  }
  return harnessEnvironmentState(sceneParam ?? null)?.scene
}

/** The quality level the `?quality=` query param names: `plain`, or full for anything else. */
export function harnessQualityLevel(param: string | null): QualityLevel {
  return param === 'plain' ? 'plain' : 'full'
}
