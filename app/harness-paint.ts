import {
  colorFromHex,
  solidTreatment,
  surfaceKey,
  surfaceTint,
  tiledImageTreatment,
  type Color,
  type SurfaceRef,
  type SurfaceTextureRole,
  type SurfaceTextureRoleMap,
  type SurfaceTreatment,
} from '../core'
import { parseSurfaceTextureEntries } from './surface-texture-entries'

// Two fixed paint stores share this floor-plus-four-walls shape: the painted-shell demo
// (`?fixture=scene-harness&paint=demo`) and the specular-contrast gate
// (`?fixture=scene-harness&paint=finish-contrast`). Each pins one color/finish pair to
// the floor and another to every wall, so the committed baselines show real paint.
const DEMO_FLOOR_HEX = '#cc6633'
const DEMO_WALL_HEX = '#3f7f5f'
// The harness room's four walls (model ids, the scene `wall:` prefix stripped). South
// hosts the door (an opening wall), so painting all four exercises both wall mesh paths.
// The id of the harness room's one floor, which owns the floor and ceiling surface refs.
const HARNESS_FLOOR_ID = 'demo'
const DEMO_WALL_IDS = ['south', 'east', 'north', 'west']
// The four shell walls run counter-clockwise, so the room lies on each wall's left-hand
// side (the normal (-dy, dx) of its start-to-end direction); the exterior side stays bare.
const SHELL_ROOM_SIDE = 'left'

// The finish-contrast gate's shared base color: the floor and every wall paint this
// same hue but differ in finish, so the gate isolates specular response from hue.
const FINISH_CONTRAST_HEX = '#808080'

// A bare six-hex-digit `?paint=` value (e.g. `cc6633`), used by the color-accuracy gate
// (`?fixture=scene-harness&scene=color-check&paint=<hex>`) to paint the harness floor an
// arbitrary swatch color for sampling.
const FLOOR_HEX_PATTERN = /^[0-9a-fA-F]{6}$/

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
      colorFromHex(`#${hex}`),
      'matte',
    ),
  }
}

const EXTERIOR_SIDE = 'right'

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

const TILED_IMAGE_PREFIX = 'tiled-image:'
const TILED_IMAGE_EXTERIOR_SIDE = 'right'

// The harness room's surfaces of each texture role: the shell walls' outward and inward faces,
// the floor, and the ceiling.
function harnessSurfacesOfRole(role: SurfaceTextureRole): SurfaceRef[] {
  if (role === 'floor') return [{ kind: 'floor', floorId: HARNESS_FLOOR_ID }]
  if (role === 'ceiling') return [{ kind: 'ceiling', floorId: HARNESS_FLOOR_ID }]
  const side = role === 'exterior' ? TILED_IMAGE_EXTERIOR_SIDE : SHELL_ROOM_SIDE
  return DEMO_WALL_IDS.map((wallId) => ({ kind: 'wall-face', wallId, side }))
}

function tiledImagePaintStore(roles: SurfaceTextureRoleMap): Record<string, SurfaceTreatment> {
  const store: Record<string, SurfaceTreatment> = {}
  for (const [role, texture] of Object.entries(roles) as [
    SurfaceTextureRole,
    NonNullable<SurfaceTextureRoleMap[SurfaceTextureRole]>,
  ][]) {
    for (const ref of harnessSurfacesOfRole(role)) {
      store[surfaceKey(ref)] = tiledImageTreatment(texture, { tint: surfaceTint(undefined) })
    }
  }
  return store
}

/**
 * Resolves the `?paint=` harness query parameter to a paint store: `'demo'` paints the
 * fixed demo floor and walls, `'finish-contrast'` paints the floor and walls one shared
 * base color with contrasting finishes, a bare six-hex-digit value paints just the floor
 * with that color, `tiled-image:<role>:<asset reference>,...` gives each named role's
 * surfaces a tiled-image finish with the neutral tint, and anything else (including no parameter) leaves paint unset.
 */
export function resolveHarnessPaint(
  paintParam: string | null,
): Record<string, SurfaceTreatment> | undefined {
  if (paintParam === 'demo') return demoPaintStore()
  if (paintParam === 'finish-contrast') return finishContrastPaintStore()
  if (paintParam === 'daylight-white') return daylightWhitePaintStore()
  if (paintParam === 'drafting-charcoal') return draftingCharcoalPaintStore()
  if (paintParam?.startsWith(TILED_IMAGE_PREFIX)) {
    const { roles } = parseSurfaceTextureEntries(paintParam.slice(TILED_IMAGE_PREFIX.length))
    return Object.keys(roles).length === 0 ? undefined : tiledImagePaintStore(roles)
  }
  if (paintParam !== null && FLOOR_HEX_PATTERN.test(paintParam)) return floorPaintStore(paintParam)
  return undefined
}
