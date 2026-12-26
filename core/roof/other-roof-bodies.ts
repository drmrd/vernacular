import { expandBounds, planBoundsOverlap, requiredPlanBounds } from '../geometry/plan-bounds'
import type { Segment } from '../geometry/segment-parts'
import type { Point } from '../model/types'
import type { BoxFaces } from './eave-ends-behind-faces'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { atHeight, roofFootprint, type RoofPoint } from './roof-body'
import { roofEaves, type RoofEaves } from './roof-eaves'
import { regionsHiddenFrom } from './shared-gable-line'

/**
 * How far past the box around a footprint a face can lie and still be tested against the body. It
 * is far more than any length tolerance, so it only skips bodies that are clear of the face.
 */
const REACH_MARGIN_MM = 1

/**
 * Another body as the body being cut meets it. What it holds is derived on first use and then kept,
 * because the faces of the body being cut ask for the same few heights.
 */
export interface OtherBody extends PlacedRoofBody {
  /** The boxed eave it has on its own, with heights above its own elevation. */
  ownEaves: () => RoofEaves
  /** The faces of that eave, with heights above the elevation of the body being cut. */
  boxFacesInCutFrame: () => BoxFaces
  /** Whether the plan segment comes near its footprint. It hides nothing of a face that does not. */
  reaches: (segment: Segment) => boolean
  /** The convex regions where it hides a level surface that high above the elevation of the body being cut. */
  regionsAt: (height: number) => Point[][]
}

/** The fascias and the eave ends moved up by `rise`. */
export function boxFacesRaised({ fascias, eaveEnds }: BoxFaces, rise: number): BoxFaces {
  const raised = (corner: RoofPoint): RoofPoint => atHeight(corner, corner.height + rise)
  return {
    fascias: fascias.map((fascia) => ({
      ...fascia,
      bottom: fascia.bottom + rise,
      top: fascia.top + rise,
    })),
    eaveEnds: eaveEnds.map((eaveEnd) => {
      const [first, second, third, fourth] = eaveEnd.corners
      return {
        ...eaveEnd,
        corners: [raised(first), raised(second), raised(third), raised(fourth)],
      }
    }),
  }
}

/** The function with its result kept after the first call. */
function once<Value>(compute: () => Value): () => Value {
  let result: { value: Value } | undefined
  return () => {
    result ??= { value: compute() }
    return result.value
  }
}

/** The regions with those of each height kept after the first call for it. */
function oncePerHeight(regionsAt: (height: number) => Point[][]): (height: number) => Point[][] {
  const kept = new Map<number, Point[][]>()
  return (height) => {
    const regions = kept.get(height) ?? regionsAt(height)
    kept.set(height, regions)
    return regions
  }
}

/** The other bodies as the body being cut meets them. */
export function othersAround(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
): OtherBody[] {
  return others.map((other) => {
    const ownEaves = once(() => roofEaves(other.body))
    const reach = once(() =>
      expandBounds(requiredPlanBounds(roofFootprint(other.body.roof)), REACH_MARGIN_MM),
    )
    return {
      ...other,
      ownEaves,
      reaches: ({ from, to }) => planBoundsOverlap(reach(), requiredPlanBounds([from, to])),
      boxFacesInCutFrame: once(() =>
        boxFacesRaised(ownEaves(), other.elevation - placed.elevation),
      ),
      regionsAt: oncePerHeight((height) => {
        const plane = { base: placed.elevation + height, gradient: { x: 0, y: 0 } }
        return regionsHiddenFrom(placed, plane, other)
      }),
    }
  })
}
