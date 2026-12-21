import { cornersOf } from '../geometry/convex-loop-rules'
import { distance, midpoint } from '../geometry/point'
import { rightAngleRegionOutline } from '../geometry/right-angle-region'
import { pointOnSegment } from '../geometry/segment'
import { JOIN_DISTANCE_MM } from '../geometry/tolerance'
import { shift, subtract, unit } from '../geometry/vector'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import type { Floor, Point, Project } from '../model/types'
import { withAttachedEdges, withDefaultKindsWhereChanged } from './porch-attachment'
import { edgeEnd, longestEdge } from './porch-flight-span'
import { houseOutlines } from './porch-house-overlap'
import { porchOutlineCarriedOver } from './porch-outline-carried-over'
import { isWithinAJoin } from './porch-placement'
import { acceptedPorch } from './porch-rules'
import { stepsFittedTo } from './porch-steps-fit'
import { woundStoredPorch } from './porch-winding'

export type PorchArmRefusal = 'no-floor' | 'no-porch' | 'does-not-touch' | 'no-porch-fits'

export type PorchArmPlacement =
  | { outline: PorchEdge[]; steps: PorchSteps[] }
  | { refusal: PorchArmRefusal }

/** Where the keyboard starts an arm: the middle of the longest open edge, or undefined with none. */
export function middleOfLongestOpenEdge(porch: Porch): Point | undefined {
  const { outline } = woundStoredPorch(porch)
  const open = outline.filter(({ kind }) => kind === 'open')
  const longest = longestEdge(outline, open)
  return longest && midpoint(longest.start, edgeEnd(outline, longest))
}

/** Where the middle of a flight stands in plan. */
function flightCenter({ outline }: Porch, flight: PorchSteps): Point | undefined {
  const edge = outline.find(({ id }) => id === flight.edgeId)
  return (
    edge && shift(edge.start, unit(subtract(edgeEnd(outline, edge), edge.start)), flight.position)
  )
}

/**
 * The flights that still stand on an open edge of the new outline, each in its place in plan on the
 * edge that is there now, which is another edge where the arm splits the old one.
 */
function flightsLeftBy(porch: Porch, outline: readonly PorchEdge[]): PorchSteps[] {
  const standing = porch.steps.flatMap((flight) => {
    const center = flightCenter(porch, flight)
    const edge = outline.find(
      (candidate) =>
        candidate.kind === 'open' &&
        center !== undefined &&
        pointOnSegment(center, candidate.start, edgeEnd(outline, candidate), JOIN_DISTANCE_MM),
    )
    if (center === undefined || edge === undefined) return []
    return [{ ...flight, edgeId: edge.id, position: distance(edge.start, center) }]
  })
  return stepsFittedTo({ ...porch, outline: [...outline], steps: standing }, outline)
}

/** The corners of the porch and the arm together, less the part inside the house. */
function cornersWithArm(
  porch: Porch,
  arm: readonly Point[],
  house: readonly (readonly Point[])[],
): Point[] | PorchArmRefusal {
  const corners = cornersOf(porch.outline)
  const joined = rightAngleRegionOutline([corners, arm], [], JOIN_DISTANCE_MM)
  if ('fault' in joined && joined.fault === 'several-pieces') return 'does-not-touch'
  const region = rightAngleRegionOutline([corners, arm], house, JOIN_DISTANCE_MM)
  const addsNothing = 'fault' in region || isWithinAJoin(corners, region.outline)
  return addsNothing ? 'no-porch-fits' : region.outline
}

function porchWithArm(porch: Porch, corners: readonly Point[], walls: Floor['walls']): Porch {
  const carried = porchOutlineCarriedOver(porch.outline, corners)
  const outline = withDefaultKindsWhereChanged(withAttachedEdges(carried, walls), carried)
  return { ...porch, outline, steps: flightsLeftBy(porch, outline) }
}

/**
 * The outline and the steps of a porch with a drawn rectangle joined to it as an arm, or the reason
 * that none fits. The house is cut out of the arm at the outer faces of its walls. An edge that the
 * arm leaves keeps its id, its roof edge kind, and its flights. A flight under the arm is dropped.
 */
export function porchArmPlacement(
  project: Project,
  target: { floorId: string; porchId: string },
  corners: readonly Point[],
): PorchArmPlacement {
  const floor = project.floors.find(({ id }) => id === target.floorId)
  if (floor === undefined) return { refusal: 'no-floor' }
  const stored = floor.porches?.find(({ id }) => id === target.porchId)
  if (stored === undefined) return { refusal: 'no-porch' }
  const porch = woundStoredPorch(stored)
  const outline = cornersWithArm(porch, corners, houseOutlines(project, floor))
  if (typeof outline === 'string') return { refusal: outline }
  const accepted = acceptedPorch(porchWithArm(porch, outline, floor.walls))
  if (accepted === undefined) return { refusal: 'no-porch-fits' }
  return { outline: accepted.outline, steps: accepted.steps }
}
