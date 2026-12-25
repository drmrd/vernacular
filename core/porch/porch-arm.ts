import { clipToHalfPlanes, insideHalfPlanes } from '../geometry/convex-clip'
import { cornersOf } from '../geometry/convex-loop-rules'
import { midpoint } from '../geometry/point'
import { outsetPolygon } from '../geometry/polygon'
import { longestSideVector } from '../geometry/right-angle-grid'
import { rightAngleRegionOutline } from '../geometry/right-angle-region'
import { JOIN_DISTANCE_MM } from '../geometry/tolerance'
import { unit } from '../geometry/vector'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import type { Floor, Point, Project } from '../model/types'
import { withAttachedEdges, withDefaultKindsWhereChanged } from './porch-attachment'
import { edgeEnd, longestEdge } from './porch-flight-span'
import { flightsLeftBy } from './porch-flights-left'
import { houseOutlines } from './porch-house-overlap'
import { porchOutlineCarriedOver } from './porch-outline-carried-over'
import { isWithinAJoin } from './porch-placement'
import { acceptedPorch } from './porch-rules'
import { woundStoredPorch } from './porch-winding'
import { withShedRoofEdgeKindsKept } from './starting-roof-edges'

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

/** The unit vector along the longest side of the porch, the direction that an arm is drawn in. */
export function porchArmDirection(porch: Porch): Point {
  return unit(longestSideVector([cornersOf(porch.outline)], JOIN_DISTANCE_MM))
}

/** Whether the arm, a rectangle wound counterclockwise at any angle, comes within a join of the porch. */
function touches(corners: readonly Point[], arm: readonly Point[]): boolean {
  const grown = outsetPolygon(
    [...arm],
    arm.map(() => JOIN_DISTANCE_MM),
  )
  return clipToHalfPlanes(corners, insideHalfPlanes(grown)).length > 0
}

/** Whether the arm, with the house left out of account, stands apart from the porch. */
function missesThePorch(corners: readonly Point[], arm: readonly Point[]): boolean {
  const joined = rightAngleRegionOutline([corners, arm], [], JOIN_DISTANCE_MM)
  if (!('fault' in joined)) return false
  if (joined.fault === 'several-pieces') return true
  return joined.fault === 'not-square' && !touches(corners, arm)
}

/** The corners of the porch and the arm together, less the part inside the house. */
function cornersWithArm(
  porch: Porch,
  arm: readonly Point[],
  house: readonly (readonly Point[])[],
): Point[] | PorchArmRefusal {
  const corners = cornersOf(porch.outline)
  if (missesThePorch(corners, arm)) return 'does-not-touch'
  const region = rightAngleRegionOutline([corners, arm], house, JOIN_DISTANCE_MM)
  const addsNothing = 'fault' in region || isWithinAJoin(corners, region.outline)
  return addsNothing ? 'no-porch-fits' : region.outline
}

function porchWithArm(porch: Porch, corners: readonly Point[], walls: Floor['walls']): Porch {
  const carried = porchOutlineCarriedOver(porch.outline, corners)
  const joined = withDefaultKindsWhereChanged(withAttachedEdges(carried, walls), carried)
  const outline = withShedRoofEdgeKindsKept(porch.outline, joined)
  return { ...porch, outline, steps: flightsLeftBy(porch, outline) }
}

/**
 * The outline and the steps of a porch with a drawn rectangle joined to it as an arm, or the reason
 * that none fits. The house is cut out of the arm at the outer faces of its walls. An edge that the
 * arm leaves keeps its id, its roof edge kind, and its flights, but the open edges of a shed porch
 * take the kinds that a new one with the joined outline starts with, except on the line of an edge
 * whose kind the user had changed (ADR-0323). A flight under the arm is dropped.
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
