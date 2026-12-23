import {
  cornersOf,
  MINIMUM_LOOP_EDGE_LENGTH_MM,
  MINIMUM_LOOP_EDGES,
  woundConvexLoop,
} from '../geometry/convex-loop-rules'
import { SUPPORTED_EXTENT_MM, withinSupportedExtent } from '../geometry/tolerance'
import { SURFACE_KEY_SEPARATOR } from '../model/paint'
import { checkNumber, requireRule } from '../model/require-rule'
import type { Roof, RoofEdge, RoofGutter } from '../model/roof'
import { centeredSquare, roofFootprint } from './roof-body'
import { roofFaces } from './roof-faces'
import { roofThickness } from './roof-thickness'
import { withoutStrayGutters } from './stray-gutters'

export const MINIMUM_ROOF_EDGES = MINIMUM_LOOP_EDGES
export const MINIMUM_ROOF_EDGE_LENGTH_MM = MINIMUM_LOOP_EDGE_LENGTH_MM
export const MAXIMUM_ROOF_PITCH = 5
export const MAXIMUM_ROOF_OVERHANG_MM = 2000
export const MAXIMUM_GUTTER_WIDTH_MM = 600

/**
 * The pitch if a roof may have it, else null. A pitch past the steepest by no more than
 * `roundingError`, the error of a limit that was printed and typed again, gives the steepest.
 */
export function allowedRoofPitch(pitch: number, roundingError = 0): number | null {
  const isAllowed = pitch > 0 && pitch <= MAXIMUM_ROOF_PITCH + roundingError
  return isAllowed ? Math.min(pitch, MAXIMUM_ROOF_PITCH) : null
}

/** Roof paint keys join kind, roof id and edge id with a colon, so no id may contain one. */
function checkIdsHaveNoColon(roof: Roof): void {
  requireRule(
    ![roof.id, ...roof.outline.map((edge) => edge.id)].some((id) =>
      id.includes(SURFACE_KEY_SEPARATOR),
    ),
    'roof/id-separator',
    'Roof and edge ids must not contain a colon (:)',
  )
}

function checkOverhang(value: number, name: string): void {
  checkNumber(value, (overhang) => overhang >= 0 && overhang <= MAXIMUM_ROOF_OVERHANG_MM, {
    rule: 'roof/overhang-range',
    message: `The ${name} must be between 0 and ${MAXIMUM_ROOF_OVERHANG_MM} mm`,
  })
}

function checkHasEave(outline: readonly RoofEdge[]): void {
  requireRule(
    outline.some((edge) => edge.kind === 'eave'),
    'roof/needs-eave',
    'A roof needs at least one eave edge',
  )
}

function checkProfile(roof: Roof): void {
  if (roof.profile === undefined) return
  const { breaks } = roof.profile
  requireRule(
    breaks.length === 1,
    'roof/profile-break-count',
    'A roof profile needs exactly one break',
  )
  for (const roofBreak of breaks) {
    checkNumber(roofBreak.height, (height) => height > 0, {
      rule: 'roof/break-height',
      message: 'The break height must be above 0',
    })
    checkNumber(roofBreak.pitchAbove, (pitchAbove) => pitchAbove >= 0 && pitchAbove < roof.pitch, {
      rule: 'roof/upper-pitch',
      message: 'Upper pitch must be at least 0 and below Pitch',
    })
  }
}

function checkGutterSize({ width, depth }: RoofGutter): void {
  checkNumber(width, (value) => value > 0 && value <= MAXIMUM_GUTTER_WIDTH_MM, {
    rule: 'roof/gutter-width',
    message: `Gutter width must be above 0 and at most ${MAXIMUM_GUTTER_WIDTH_MM} mm`,
  })
  checkNumber(depth, (value) => value > 0 && value < roofThickness(), {
    rule: 'roof/gutter-depth',
    message: `Gutter depth must be above 0 and below the ${roofThickness()} mm depth of the eave`,
  })
}

function checkGutters(outline: readonly RoofEdge[]): void {
  for (const { kind, gutter } of outline) {
    if (gutter === undefined) continue
    requireRule(kind === 'eave', 'roof/gutter-on-eave', 'Only an eave can have a gutter')
    checkGutterSize(gutter)
  }
}

function checkParameters(roof: Roof): void {
  checkNumber(roof.pitch, (pitch) => allowedRoofPitch(pitch) !== null, {
    rule: 'roof/pitch-range',
    message: `The pitch must be above 0 and at most ${MAXIMUM_ROOF_PITCH}`,
  })
  checkOverhang(roof.overhang, 'overhang')
  checkOverhang(roof.rakeOverhang, 'rake overhang')
  if (roof.plateHeight !== undefined) {
    checkNumber(roof.plateHeight, (height) => height > 0, {
      rule: 'roof/plate-height',
      message: 'The plate height must be above 0',
    })
  }
}

/** A square twice the supported one, so the footprint is clipped to it only when it is far out. */
const WIDER_SQUARE = centeredSquare(2 * SUPPORTED_EXTENT_MM)

/**
 * The footprint is convex and holds the outline, so its corners decide whether the square cuts it.
 * The outline corners are checked too: a roof wholly beyond the wider square clips to an empty
 * footprint, and `every` on an empty list passes.
 */
function checkSupportedExtent(roof: Roof): void {
  requireRule(
    cornersOf(roof.outline).every(withinSupportedExtent) &&
      roofFootprint(roof, WIDER_SQUARE).every(withinSupportedExtent),
    'roof/supported-extent',
    `Roof ${roof.id} leaves the supported extent of ${SUPPORTED_EXTENT_MM} mm`,
  )
}

/** Heights do not decide whether a face exists, so the plate height is left at zero when unset. */
function checkHasFace(roof: Roof): void {
  requireRule(
    roofFaces({ roof, plateHeight: roof.plateHeight ?? 0 }).length > 0,
    'roof/has-face',
    `Roof ${roof.id} has no face: its outline is too thin to give a roof face`,
  )
}

/** The roof with its outline wound counterclockwise. Throws an Error that names the broken rule. */
export function checkedRoof(roof: Roof): Roof {
  checkIdsHaveNoColon(roof)
  const { edges: outline, reversed } = woundConvexLoop(roof.outline, 'roof')
  checkHasEave(outline)
  checkParameters(roof)
  checkProfile(roof)
  checkGutters(outline)
  const wound = reversed ? { ...roof, outline } : roof
  checkSupportedExtent(wound)
  checkHasFace(wound)
  return wound
}

function checkedOrUndefined(roof: Roof): Roof | undefined {
  try {
    return checkedRoof(withoutStrayGutters(roof))
  } catch {
    return undefined
  }
}

/**
 * The checks build the roof faces, so the result is kept for each roof object. The memo key is the
 * identity of the roof, which the model never changes in place.
 */
const acceptedByRoof = new WeakMap<Roof, Roof | undefined>()

/**
 * The stored roof as `checkedRoof` winds it, or undefined for a roof that it rejects. A gutter on an
 * edge that is no eave is read as absent, where `checkedRoof` refuses it.
 */
export function acceptedRoof(roof: Roof): Roof | undefined {
  if (!acceptedByRoof.has(roof)) acceptedByRoof.set(roof, checkedOrUndefined(roof))
  return acceptedByRoof.get(roof)
}
