import {
  nodesOf,
  roofKind,
  type GableWallNode,
  type SceneGraph,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { firstTreatmentOf } from './first-treatment'

export type GableWallRef = Extract<SurfaceRef, { kind: 'gable-wall' }>

/** Whether a gable wall has a height somewhere; one with none is not drawn. */
export function hasHeight({ parts }: GableWallNode): boolean {
  return parts.some(({ corners }) => corners.some(({ bottom, top }) => top > bottom))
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
  const fallbacks = surface.side === 'outside' ? outsideFallbacks : []
  return firstTreatmentOf([surface, ...fallbacks], treatmentFor)
}
