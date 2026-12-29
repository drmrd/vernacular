import {
  eavePlanes,
  nodesOf,
  onSamePlane,
  roofBodyPlanes,
  roofEdgeFacing,
  roofFaces,
  roofKind,
  surfaceKey,
  type GableWallNode,
  type Roof,
  type RoofBodyPlane,
  type SceneGraph,
  type SurfaceRef,
  type SurfaceTreatment,
  type UnitPreferences,
} from '../../../core'
import { namesBySide } from '../compass-side-names'
import { gutteredEaves } from './guttered-eaves'

const WHOLE_ROOF_VALUE = 'whole-roof'

export interface RoofFinishParts {
  /** The gable walls of the roof's scene node. */
  readonly gableWalls: readonly GableWallNode[]
  /** Whether the roof draws a soffit, a fascia, or an eave end. */
  readonly hasTrim: boolean
  readonly northBearing: number | undefined
  readonly preferences: UnitPreferences
}

export type ScopeOptions = [ScopeOption, ...ScopeOption[]]

export interface ScopeOption {
  value: string
  label: string
  /** The surface that choosing the option targets; on a gable, its outside. */
  surface: SurfaceRef
  /** Set on the option of a gable wall. */
  gable?: GableWallNode
}

// "Plane 2" on a plain roof; "Plane 2 (lower)" or "Plane 2 (upper)" on a roof with a profile.
function planeLabel(roof: Roof, number: number, tier: number | undefined): string {
  if (roof.profile === undefined) return `Plane ${number}`
  return `Plane ${number} (${tier === undefined ? 'lower' : 'upper'})`
}

function planeOption(roof: Roof, edgeIds: readonly string[], plane: RoofBodyPlane): ScopeOption {
  const { edgeId, tier } = plane
  const surface: SurfaceRef =
    edgeId === undefined
      ? { kind: 'roof-deck', roofId: roof.id }
      : { kind: 'roof-plane', roofId: roof.id, edgeId, ...(tier === undefined ? {} : { tier }) }
  const label = edgeId === undefined ? 'Deck' : planeLabel(roof, edgeIds.indexOf(edgeId) + 1, tier)
  return { value: surfaceKey(surface), label, surface }
}

// A plane above a break is on the roof only where the roof alone has a face for it: a break above
// the ridge, or slopes that meet below it, leave a plane with no face. A plate height of 0 is
// enough, since it moves every plane by the same amount and so changes no face.
function planesOnRoof(roof: Roof): RoofBodyPlane[] {
  const faces = roofFaces({ roof, plateHeight: 0 })
  return roofBodyPlanes(roof).filter(
    (plane) => plane.tier === undefined || faces.some((face) => onSamePlane(face, plane)),
  )
}

// The lining of the box gutters, on a roof that stores at least one.
function liningOptions(roof: Roof): ScopeOption[] {
  if (gutteredEaves(roof.outline).length === 0) return []
  const surface: SurfaceRef = { kind: 'roof-gutter', roofId: roof.id }
  return [{ value: surfaceKey(surface), label: 'Gutter lining', surface }]
}

export type GableWallRef = Extract<SurfaceRef, { kind: 'gable-wall' }>

/** Whether a gable wall has a height somewhere; one with none is not drawn. */
function hasHeight({ parts }: GableWallNode): boolean {
  return parts.some(({ corners }) => corners.some(({ bottom, top }) => top > bottom))
}

// The gable walls that the roof draws, each edge once, named by the compass side they are on.
function gableOptions(roof: Roof, { gableWalls, northBearing }: RoofFinishParts): ScopeOption[] {
  const drawn = gableWalls
    .filter(hasHeight)
    .filter(({ edgeId }, index, all) => all.findIndex((one) => one.edgeId === edgeId) === index)
  const onSides = drawn.flatMap(({ edgeId }) => {
    const side = roofEdgeFacing(roof, edgeId, northBearing)
    return side === undefined ? [] : [{ id: edgeId, side }]
  })
  const names = namesBySide(onSides, 'gable')
  return drawn.flatMap((gable) => {
    const label = names.get(gable.edgeId)
    const surface = gable.outside
    return label === undefined ? [] : [{ value: surfaceKey(surface), label, surface, gable }]
  })
}

function trimOptions(roof: Roof, { hasTrim }: RoofFinishParts): ScopeOption[] {
  const surface: SurfaceRef = { kind: 'roof-trim', roofId: roof.id }
  return hasTrim ? [{ value: surfaceKey(surface), label: 'Trim', surface }] : []
}

/**
 * One option for the whole roof, then the lower planes in outline order, then the planes above
 * each break, which end in the deck when the roof has one, then the gutter lining, the gable walls,
 * and the trim.
 */
export function scopeOptions(roof: Roof, parts: RoofFinishParts | undefined): ScopeOptions {
  const edgeIds = eavePlanes(roof).map(({ edgeId }) => edgeId)
  const planes = planesOnRoof(roof).map((plane) => planeOption(roof, edgeIds, plane))
  const whole = {
    value: WHOLE_ROOF_VALUE,
    label: 'Whole roof',
    surface: { kind: 'roof-plane', roofId: roof.id } satisfies SurfaceRef,
  }
  const beyondCovering =
    parts === undefined ? [] : [...gableOptions(roof, parts), ...trimOptions(roof, parts)]
  return [whole, ...planes, ...liningOptions(roof), ...beyondCovering]
}

/**
 * The option that holds the active surface, with the surface that the controls finish: a plane by
 * edge and tier, the gutter lining, a side of a gable, or the trim. The whole roof for any other
 * surface.
 */
export function selectedScope(
  options: ScopeOptions,
  active: SurfaceRef | null,
): { option: ScopeOption; surface: SurfaceRef } {
  const [whole, ...narrower] = options
  const key = active && surfaceKey(active)
  for (const option of narrower) {
    const surfaces = option.gable ? [option.surface, option.gable.inside] : [option.surface]
    const surface = surfaces.find((candidate) => surfaceKey(candidate) === key)
    if (surface !== undefined) return { option, surface }
  }
  return { option: whole, surface: whole.surface }
}

/** The gable wall that `surface` is a side of, when its roof draws that wall. */
export function drawnGableWallOf(
  { roofId, edgeId }: GableWallRef,
  graph: Pick<SceneGraph, 'elements'>,
): GableWallNode | undefined {
  return nodesOf(graph, roofKind)
    .find((roof) => roof.roofId === roofId)
    ?.gableWalls.find((gable) => gable.edgeId === edgeId && hasHeight(gable))
}

/**
 * What a side of a gable wall shows: its own finish, or else, on the outside, the first of the
 * fallbacks that has one.
 */
export function shownGableTreatment(
  surface: GableWallRef,
  outsideFallbacks: readonly SurfaceRef[],
  treatmentFor: (ref: SurfaceRef) => SurfaceTreatment | undefined,
): SurfaceTreatment | undefined {
  return [surface, ...(surface.side === 'outside' ? outsideFallbacks : [])]
    .map((candidate) => treatmentFor(candidate))
    .find((treatment) => treatment !== undefined)
}
