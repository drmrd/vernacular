import {
  builtinFloorPatterns,
  builtinInteriorWallCoverings,
  builtinSurfacePatterns,
  colorFromHex,
  getEntry,
  roomSurfaceKey,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  treatmentForPattern,
  type AssetReference,
  type Color,
  type SurfaceRef,
  type SurfaceTextureRole,
  type SurfaceTextureRoleMap,
  type SurfaceTreatment,
} from '../core'
import {
  brickAndSidingPaintStore,
  brickStackPaintStore,
  cladBuildingPaintStore,
  harnessBrickSizePaintStore,
  harnessCladdingPaintStore,
} from './harness-paint-cladding'
import { parseSurfaceTextureEntries } from './surface-texture-entries'

// Two fixed paint stores share this floor-plus-four-walls shape: the painted-shell demo
// (`?fixture=scene-harness&paint=demo`) and the specular-contrast gate
// (`?fixture=scene-harness&paint=finish-contrast`). Each pins one color/finish pair to
// the floor and another to every wall, so the committed baselines show real paint.
const DEMO_FLOOR_HEX = '#cc6633'
const DEMO_WALL_HEX = '#3f7f5f'
// The id of the harness room's one floor, which owns the floor and ceiling surface refs.
const HARNESS_FLOOR_ID = 'demo'
// The harness room's four walls (model ids, the scene `wall:` prefix stripped). South
// hosts the door (an opening wall), so painting all four exercises both wall mesh paths.
const DEMO_WALL_IDS = ['south', 'east', 'north', 'west']
// The four shell walls run counter-clockwise, so the room lies on each wall's left-hand
// side (the normal (-dy, dx) of its start-to-end direction); the other side is the exterior.
const SHELL_ROOM_SIDE = 'left'
const EXTERIOR_SIDE = 'right'

// The finish-contrast gate's shared base color: the floor and every wall paint this
// same hue but differ in finish, so the gate isolates specular response from hue.
const FINISH_CONTRAST_HEX = '#808080'

// A bare six-hex-digit `?paint=` value (e.g. `cc6633`), used by the color-accuracy gate
// (`?fixture=scene-harness&scene=color-check&paint=<hex>`) to paint the harness floor an
// arbitrary swatch color for sampling.
const SIX_HEX_DIGITS = /^[0-9a-fA-F]{6}$/

/**
 * The tint the harness gives every tiled-image finish. It is far from the neutral color a
 * surface shows without a treatment, so a frame whose texture cannot load tells the drawn tint
 * from an ignored finish.
 */
export const HARNESS_TILED_IMAGE_TINT_HEX = '#4f6d8a'

/** A surface color and the finish it is painted with. */
interface ColorFinish {
  readonly color: Color
  readonly finishId: string
}

/** The wall color and finish, plus the one face of each wall that receives it. */
interface WallPaint extends ColorFinish {
  readonly side: 'left' | 'right'
}

/** Paints the harness floor `floor` and all four demo walls `walls`, on `walls.side` only. */
function buildFloorAndWallsStore(
  floor: ColorFinish,
  walls: WallPaint,
): Record<string, SurfaceTreatment> {
  const store: Record<string, SurfaceTreatment> = {
    [surfaceKey({ kind: 'floor', floorId: HARNESS_FLOOR_ID })]: solidTreatment(
      floor.color,
      floor.finishId,
    ),
  }
  for (const wallId of DEMO_WALL_IDS) {
    store[surfaceKey({ kind: 'wall-face', wallId, side: walls.side })] = solidTreatment(
      walls.color,
      walls.finishId,
    )
  }
  return store
}

function demoPaintStore(): Record<string, SurfaceTreatment> {
  return buildFloorAndWallsStore(
    { color: colorFromHex(DEMO_FLOOR_HEX), finishId: 'matte' },
    { color: colorFromHex(DEMO_WALL_HEX), finishId: 'matte', side: 'right' },
  )
}

function finishContrastPaintStore(): Record<string, SurfaceTreatment> {
  const baseColor = colorFromHex(FINISH_CONTRAST_HEX)
  return buildFloorAndWallsStore(
    { color: baseColor, finishId: 'semi-gloss' },
    { color: baseColor, finishId: 'matte', side: SHELL_ROOM_SIDE },
  )
}

// Matte, so the sampled diffuse color is not skewed by specular highlights.
function floorPaintStore(hex: string): Record<string, SurfaceTreatment> {
  return {
    [surfaceKey({ kind: 'floor', floorId: HARNESS_FLOOR_ID })]: solidTreatment(
      colorFromHex(hex),
      'matte',
    ),
  }
}

// Covers the exterior (right) face of all four walls and no floor.
function exteriorWallsPaintStore(hex: string): Record<string, SurfaceTreatment> {
  const store: Record<string, SurfaceTreatment> = {}
  for (const wallId of DEMO_WALL_IDS) {
    store[surfaceKey({ kind: 'wall-face', wallId, side: EXTERIOR_SIDE })] = solidTreatment(
      colorFromHex(hex),
      'matte',
    )
  }
  return store
}

// A neutral white paint with a reflectance of about 0.85 (the linear value of `#ededed`,
// within 0.005), which the daylight gates read. See exteriorWallsPaintStore.
function daylightWhitePaintStore(): Record<string, SurfaceTreatment> {
  return exteriorWallsPaintStore('#ededed')
}

// The darkest shipped paint (the Charcoal entry of the built-in palettes), which the
// drafting legibility gate reads. See exteriorWallsPaintStore.
function draftingCharcoalPaintStore(): Record<string, SurfaceTreatment> {
  return exteriorWallsPaintStore('#33312e')
}

// The roof of the roof harness scenes (the gable roof and the hip roof both name it `roof`),
// finished in wood shingles overall with slate on the plane of the `south` edge, the two
// treatments the roof finish section writes.
const GABLE_ROOF_ID = 'roof'
const GABLE_ROOF_OVERRIDE_EDGE_ID = 'south'

function builtinPatternTreatment(patternId: string): SurfaceTreatment {
  const pattern = getEntry(builtinSurfacePatterns, patternId)
  if (pattern === undefined)
    throw new Error(`No built-in surface pattern has the id "${patternId}"`)
  return treatmentForPattern(pattern)
}

function roofFinishesPaintStore(): Record<string, SurfaceTreatment> {
  const overall = { kind: 'roof-plane', roofId: GABLE_ROOF_ID } as const
  const southPlane = { ...overall, edgeId: GABLE_ROOF_OVERRIDE_EDGE_ID }
  return Object.fromEntries([
    [surfaceKey(overall), builtinPatternTreatment('wood-shingles')],
    [surfaceKey(southPlane), builtinPatternTreatment('slate')],
  ])
}

// The floor ids of both two-story harness houses, the `story-joint` and `masonry-openings` scenes.
const GROUND_FLOOR_ID = 'ground'
const UPPER_FLOOR_ID = 'upper'

// The ground-floor ceiling of the `story-joint` scene shares a plane with the underside of the
// floor structure above, so a color far from the unfinished one shows any flicker between them.
function storyJointPaintStore(): Record<string, SurfaceTreatment> {
  return {
    [surfaceKey({ kind: 'ceiling', floorId: GROUND_FLOOR_ID })]: solidTreatment(
      colorFromHex(DEMO_FLOOR_HEX),
      'matte',
    ),
  }
}

function twoStoryCladdingPaintStore(
  groundPatternId: string,
  upperPatternId: string,
): Record<string, SurfaceTreatment> {
  const ground = { kind: 'story-exterior', floorId: GROUND_FLOOR_ID } as const
  const upper = { kind: 'story-exterior', floorId: UPPER_FLOOR_ID } as const
  return Object.fromEntries([
    [surfaceKey(ground), builtinPatternTreatment(groundPatternId)],
    [surfaceKey(upper), builtinPatternTreatment(upperPatternId)],
  ])
}

// A cladding of its own on each story, so a frame tells the two apart.
function storyCladdingPaintStore(): Record<string, SurfaceTreatment> {
  return twoStoryCladdingPaintStore('slate', 'wood-shingles')
}

// Brick below and clapboard above, so only the openings of the ground story take stones.
function masonryOpeningsPaintStore(): Record<string, SurfaceTreatment> {
  return twoStoryCladdingPaintStore('brick-running-bond', 'clapboard')
}

// The two upper walls of the `story-joint-painted` scene that meet at its front west corner,
// each on its outward side. The image shows how a finish runs on into the floor structure.
const STORY_JOINT_IMAGED_FACE = { kind: 'wall-face', wallId: 'upper-0', side: 'right' } as const
const STORY_JOINT_COLORED_FACE = { kind: 'wall-face', wallId: 'upper-5', side: 'right' } as const

function storyJointPaintedStore(texture: AssetReference): Record<string, SurfaceTreatment> {
  const tint = colorFromHex(HARNESS_TILED_IMAGE_TINT_HEX)
  return {
    [surfaceKey(STORY_JOINT_IMAGED_FACE)]: tiledImageTreatment(texture, { tint }),
    [surfaceKey(STORY_JOINT_COLORED_FACE)]: solidTreatment(colorFromHex(DEMO_WALL_HEX), 'matte'),
  }
}

// The floor of the `adjacent-rooms-finishes` scene, and beside it a finish of its own for the
// left room, under the id of that room's record.
const ROOM_FINISHES_ROOM_HEX = '#3f6f9f'
const ROOM_FINISHES_RECORD_ID = 'left-room'

function roomFinishesPaintStore(): Record<string, SurfaceTreatment> {
  return {
    ...floorPaintStore(DEMO_FLOOR_HEX),
    [roomSurfaceKey('room-floor', ROOM_FINISHES_RECORD_ID)]: solidTreatment(
      colorFromHex(ROOM_FINISHES_ROOM_HEX),
      'matte',
    ),
  }
}

// The fixed paint stores, by their `?paint=` value.
const NAMED_PAINT_STORES: ReadonlyMap<string, () => Record<string, SurfaceTreatment>> = new Map([
  ['demo', demoPaintStore],
  ['finish-contrast', finishContrastPaintStore],
  ['daylight-white', daylightWhitePaintStore],
  ['drafting-charcoal', draftingCharcoalPaintStore],
  ['roof-finishes', roofFinishesPaintStore],
  ['story-joint', storyJointPaintStore],
  ['story-cladding', storyCladdingPaintStore],
  ['room-finishes', roomFinishesPaintStore],
  ['masonry-openings', masonryOpeningsPaintStore],
  ['clad-building', cladBuildingPaintStore],
  ['brick-and-siding', brickAndSidingPaintStore],
  ['brick-stack', brickStackPaintStore],
])

function floorPatternPaintStore(patternId: string): Record<string, SurfaceTreatment> | undefined {
  const pattern = getEntry(builtinFloorPatterns, patternId)
  const floorKey = surfaceKey({ kind: 'floor', floorId: HARNESS_FLOOR_ID })
  return pattern && { [floorKey]: treatmentForPattern(pattern) }
}

function wallCoveringPaintStore(coveringId: string): Record<string, SurfaceTreatment> | undefined {
  const covering = getEntry(builtinInteriorWallCoverings, coveringId)
  const wallsKey = surfaceKey({ kind: 'story-walls', floorId: HARNESS_FLOOR_ID })
  return covering && { [wallsKey]: treatmentForPattern(covering) }
}

// The harness room's surfaces of each texture role: the shell walls' outward and inward faces,
// the floor, and the ceiling.
function harnessSurfacesOfRole(role: SurfaceTextureRole): SurfaceRef[] {
  if (role === 'floor') return [{ kind: 'floor', floorId: HARNESS_FLOOR_ID }]
  if (role === 'ceiling') return [{ kind: 'ceiling', floorId: HARNESS_FLOOR_ID }]
  const side = role === 'exterior' ? EXTERIOR_SIDE : SHELL_ROOM_SIDE
  return DEMO_WALL_IDS.map((wallId) => ({ kind: 'wall-face', wallId, side }))
}

function tiledImagePaintStore(roles: SurfaceTextureRoleMap): Record<string, SurfaceTreatment> {
  const tint = colorFromHex(HARNESS_TILED_IMAGE_TINT_HEX)
  const store: Record<string, SurfaceTreatment> = {}
  for (const [role, texture] of Object.entries(roles) as [
    SurfaceTextureRole,
    NonNullable<SurfaceTextureRoleMap[SurfaceTextureRole]>,
  ][]) {
    for (const ref of harnessSurfacesOfRole(role)) {
      store[surfaceKey(ref)] = tiledImageTreatment(texture, { tint })
    }
  }
  return store
}

function tiledImageEntriesPaintStore(
  entries: string,
): Record<string, SurfaceTreatment> | undefined {
  const { roles } = parseSurfaceTextureEntries(entries)
  return Object.keys(roles).length === 0 ? undefined : tiledImagePaintStore(roles)
}

function storyJointEntriesPaintStore(
  entries: string,
): Record<string, SurfaceTreatment> | undefined {
  const { exterior } = parseSurfaceTextureEntries(entries).roles
  return exterior && storyJointPaintedStore(exterior)
}

// Six hex digits after `exterior:` paint the exterior side of the four walls instead of the
// floor, the solid reference the image texture gate reads.
function exteriorHexPaintStore(hex: string): Record<string, SurfaceTreatment> | undefined {
  return SIX_HEX_DIGITS.test(hex) ? exteriorWallsPaintStore(`#${hex}`) : undefined
}

// The parameterized paint stores, by the `?paint=` text up to and including its first colon.
// Each one reads the rest of the value.
const PREFIXED_PAINT_STORES: ReadonlyMap<
  string,
  (value: string) => Record<string, SurfaceTreatment> | undefined
> = new Map([
  ['tiled-image:', tiledImageEntriesPaintStore],
  ['story-joint-painted:', storyJointEntriesPaintStore],
  ['exterior:', exteriorHexPaintStore],
  ['floor-pattern:', floorPatternPaintStore],
  ['cladding:', harnessCladdingPaintStore],
  ['brick-size:', harnessBrickSizePaintStore],
  ['wall-covering:', wallCoveringPaintStore],
])

/**
 * Resolves the `?paint=` harness query parameter to a paint store: `'demo'` paints the
 * fixed demo floor and walls, `'finish-contrast'` paints the floor and walls one shared
 * base color with contrasting finishes, `'roof-finishes'` finishes the roof of a roof
 * harness scene in wood shingles with a slate south plane, `'story-joint'` paints the
 * ground-floor ceiling of the `story-joint` scene, `'story-cladding'` clads the ground story of
 * that house in slate and the upper one in wood shingles, `'room-finishes'` finishes the floor of
 * the `adjacent-rooms-finishes` scene and gives its left room a floor finish of its own,
 * `'masonry-openings'` clads the ground story of the `masonry-openings` scene in brick and the
 * upper one in clapboard,
 * `'clad-building'` clads the stories, four walls, and the stacks of the `every-roof-building`
 * scenes, `cladding:<id>` clads the story of the `image-textures` room in that cladding (the default
 * shell has no plan geometry, so it shows none), `brick-size:<id>` clads that story in Flemish bond
 * at that listed brick size, `'brick-and-siding'` clads it in Flemish bond with clapboard on the
 * east wall, `'brick-stack'` lays the stack of the chimney scenes in common bond,
 * `story-joint-painted:exterior:<asset reference>` puts that image and a solid color on two upper
 * walls of that house, a bare six-hex-digit value paints just the floor with that color,
 * `exterior:` and six hex digits paint the exterior side of the four walls a matte of that color,
 * `tiled-image:<role>:<asset reference>,...` gives each named role's surfaces a tiled-image finish
 * with the harness tint (`HARNESS_TILED_IMAGE_TINT_HEX`), `floor-pattern:<id>` finishes the floor
 * in the built-in floor pattern of that id, `wall-covering:<id>` finishes the inner side of the walls
 * in the built-in interior covering of that id, and anything else (including no parameter) leaves
 * paint unset.
 */
export function resolveHarnessPaint(
  paintParam: string | null,
): Record<string, SurfaceTreatment> | undefined {
  if (paintParam === null) return undefined
  const named = NAMED_PAINT_STORES.get(paintParam)
  if (named !== undefined) return named()
  const prefixEnd = paintParam.indexOf(':') + 1
  const prefixed = PREFIXED_PAINT_STORES.get(paintParam.slice(0, prefixEnd))
  if (prefixed !== undefined) return prefixed(paintParam.slice(prefixEnd))
  return SIX_HEX_DIGITS.test(paintParam) ? floorPaintStore(`#${paintParam}`) : undefined
}
