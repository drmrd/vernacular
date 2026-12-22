import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { shift, subtract, unit } from '../geometry/vector'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import { edgeEnd, edgeLength, endOf, longestEdge, startOf } from './porch-flight-span'
import { woundStoredPorch } from './porch-winding'

export interface NewFlightPlace {
  readonly edgeId: string
  /** Distance of the flight's center from the edge's start, along the outline wound counterclockwise. */
  readonly position: number
}

export const NEW_PORCH_STEPS_WIDTH_MM = 1200
export const NEW_PORCH_STEPS_TREAD_DEPTH_MM = 280

function longestFreeOpenEdge(porch: Porch): PorchEdge | undefined {
  const free = porch.outline.filter(
    (edge) => edge.kind === 'open' && !porch.steps.some((flight) => flight.edgeId === edge.id),
  )
  return longestEdge(porch.outline, free)
}

function longestOpenEdgeWithRoom(wound: Porch): PorchEdge | undefined {
  const withRoom = wound.outline.filter((edge) => hasRoomForNewFlight(wound, edge))
  return longestEdge(wound.outline, withRoom)
}

/** Where a new flight sits on its edge and how wide it is. */
interface Placement {
  readonly width: number
  readonly position: number
}

function newFlightOn(edge: PorchEdge, placement: Placement, id: string): PorchSteps {
  return {
    id,
    edgeId: edge.id,
    position: placement.position,
    width: placement.width,
    treadDepth: NEW_PORCH_STEPS_TREAD_DEPTH_MM,
  }
}

/** A stretch of an edge that no flight covers. */
interface Gap {
  readonly start: number
  readonly end: number
}

/** The stretches between the flights and the edge ends, in order along the edge. */
function gapsAround(flights: readonly PorchSteps[], length: number): Gap[] {
  const gaps: Gap[] = []
  let cursor = 0
  for (const flight of [...flights].sort((earlier, later) => earlier.position - later.position)) {
    gaps.push({ start: cursor, end: startOf(flight) })
    cursor = Math.max(cursor, endOf(flight))
  }
  gaps.push({ start: cursor, end: length })
  return gaps
}

/** Whether the gap is long enough for a flight of this width. */
function gapHolds(gap: Gap, width: number): boolean {
  return gap.end - gap.start >= width - LENGTH_TOLERANCE_MM
}

/** The placement moved the least distance into the gap, or none when the gap is too small for it. */
function placementWithinGap(placement: Placement, gap: Gap): Placement[] {
  if (!gapHolds(gap, placement.width)) return []
  const halfWidth = placement.width / 2
  const position = Math.min(
    Math.max(placement.position, gap.start + halfWidth),
    gap.end - halfWidth,
  )
  return [{ width: placement.width, position }]
}

/** The default width, or the whole length of an edge that is shorter. */
function newFlightWidth(length: number): number {
  return Math.min(NEW_PORCH_STEPS_WIDTH_MM, length)
}

/** The width of a new flight on the edge, and the gaps between the flights already on it. */
function roomOn(wound: Porch, edge: PorchEdge): { width: number; gaps: Gap[] } {
  const length = edgeLength(wound.outline, edge)
  const onEdge = wound.steps.filter((flight) => flight.edgeId === edge.id)
  return { width: newFlightWidth(length), gaps: gapsAround(onEdge, length) }
}

/** Where a new flight fits on the open edge, one placement per gap that holds it. */
function placementsOn(wound: Porch, edge: PorchEdge, position: number): Placement[] {
  const { width, gaps } = roomOn(wound, edge)
  return gaps.flatMap((gap) => placementWithinGap({ width, position }, gap))
}

/** A gap on an open edge that holds a new flight. */
interface FreeStretch {
  readonly edge: PorchEdge
  readonly gap: Gap
}

function freeStretchesOn(wound: Porch, edge: PorchEdge): FreeStretch[] {
  const { width, gaps } = roomOn(wound, edge)
  return gaps.filter((gap) => gapHolds(gap, width)).map((gap) => ({ edge, gap }))
}

/** Whether a gap on the open edge of the wound porch holds one more flight. */
export function hasRoomForNewFlight(wound: Porch, edge: PorchEdge): boolean {
  return edge.kind === 'open' && freeStretchesOn(wound, edge).length > 0
}

/** The steps with one more flight at the place, in the nearest gap that holds it. */
function withNewPorchStepsAt(wound: Porch, place: NewFlightPlace): PorchSteps[] | undefined {
  const edge = wound.outline.find((candidate) => candidate.id === place.edgeId)
  if (edge === undefined || edge.kind !== 'open') return undefined
  const nearest = placementsOn(wound, edge, place.position).reduce<Placement | undefined>(
    (best, candidate) =>
      best === undefined ||
      Math.abs(candidate.position - place.position) < Math.abs(best.position - place.position)
        ? candidate
        : best,
    undefined,
  )
  return nearest === undefined
    ? undefined
    : [...wound.steps, newFlightOn(edge, nearest, globalThis.crypto.randomUUID())]
}

/**
 * The steps of the porch with one more flight, last in the list, at the middle of the longest
 * open edge that holds no flight. When every open edge holds a flight, the flight goes to the
 * longest open edge with room left, in the gap nearest its middle, as with `at`. Undefined when
 * no open edge has room. The porch is wound counterclockwise first, so the list is in the frame
 * `setPorchSteps` expects, whichever way the outline is stored. On a tie in length, the first edge in the wound outline order wins.
 * On an edge shorter than the default width, the flight is as wide as the edge. The new flight
 * gets a fresh random id; the function is otherwise pure.
 * With `at`, the flight is instead centered at that place on that edge, narrowed to a short
 * edge, and moved to the nearest gap between the flights already on the edge that holds it,
 * flush with a flight or an edge end when the place is too close. On a tie in distance, the gap
 * earlier along the counterclockwise edge wins. Flights already on the edge stay where they are.
 * Undefined when the edge is unknown or attached, or no gap holds the flight.
 */
export function withNewPorchSteps(porch: Porch, at?: NewFlightPlace): PorchSteps[] | undefined {
  const wound = woundStoredPorch(porch)
  if (at !== undefined) return withNewPorchStepsAt(wound, at)
  const edge = longestFreeOpenEdge(wound)
  if (edge === undefined) {
    const edgeWithRoom = longestOpenEdgeWithRoom(wound)
    if (edgeWithRoom === undefined) return undefined
    const middle = edgeLength(wound.outline, edgeWithRoom) / 2
    return withNewPorchStepsAt(wound, { edgeId: edgeWithRoom.id, position: middle })
  }
  const length = edgeLength(wound.outline, edge)
  const placement = { width: newFlightWidth(length), position: length / 2 }
  return [...wound.steps, newFlightOn(edge, placement, globalThis.crypto.randomUUID())]
}

function stretchLength({ gap }: FreeStretch): number {
  return gap.end - gap.start
}

/**
 * The middle of the longest free stretch of any open edge, in the wound frame, or undefined when no
 * open edge has room. A tie goes to the edge first in the wound outline, then the stretch earlier
 * along it.
 */
export function startingFlightPlace(porch: Porch): NewFlightPlace | undefined {
  const wound = woundStoredPorch(porch)
  const longest = wound.outline
    .filter((edge) => edge.kind === 'open')
    .flatMap((edge) => freeStretchesOn(wound, edge))
    .reduce<FreeStretch | undefined>(
      (best, stretch) =>
        best === undefined || stretchLength(stretch) > stretchLength(best) + LENGTH_TOLERANCE_MM
          ? stretch
          : best,
      undefined,
    )
  return longest && { edgeId: longest.edge.id, position: (longest.gap.start + longest.gap.end) / 2 }
}

/** The point in plan at the place on its edge of the outline, or undefined where the outline lacks the edge. */
export function pointAtPlace(
  outline: readonly PorchEdge[],
  place: NewFlightPlace,
): Point | undefined {
  const edge = outline.find(({ id }) => id === place.edgeId)
  return (
    edge && shift(edge.start, unit(subtract(edgeEnd(outline, edge), edge.start)), place.position)
  )
}

/** The point on the deck edge where a new flight starts, or undefined when no open side has room. */
export function startingFlightPoint(porch: Porch): Point | undefined {
  const place = startingFlightPlace(porch)
  return place && pointAtPlace(woundStoredPorch(porch).outline, place)
}
