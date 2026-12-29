import { JOIN_DISTANCE_MM, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { shift, subtract, unit } from '../geometry/vector'
import type { Porch, PorchEdge, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import { DEFAULT_PORCH_MATERIAL_ID } from '../registries/porch-materials'
import { solidToName } from './flight-beside-house'
import { intervalsOfSolids, type SolidInterval } from './flight-strips'
import type { HouseSolid } from './house-solids'
import { edgeEnd, edgeLength, endOf, startOf } from './porch-flight-span'
import type { PorchContext } from './porch-levels'
import { woundStoredPorch } from './porch-winding'

export interface NewFlightPlace {
  readonly edgeId: string
  /** Distance of the flight's center from the edge's start, along the outline wound counterclockwise. */
  readonly position: number
}

export const NEW_PORCH_STEPS_WIDTH_MM = 1200
export const NEW_PORCH_STEPS_TREAD_DEPTH_MM = 280

/** Where a new flight sits on its edge and how wide it is. */
interface Placement {
  readonly width: number
  readonly position: number
}

/**
 * Copies the stored id, not the one `porchMaterialFor` resolves, so that a build that knows an id
 * this one does not shows the flight in the material of its deck.
 */
function materialFromDeck({ deckMaterial }: Porch): Pick<PorchSteps, 'material'> {
  return deckMaterial === undefined || deckMaterial === DEFAULT_PORCH_MATERIAL_ID
    ? {}
    : { material: deckMaterial }
}

function newFlightOn(
  wound: Porch,
  edge: PorchEdge,
  { position, width }: Placement,
): Omit<PorchSteps, 'id'> {
  return {
    edgeId: edge.id,
    position,
    width,
    treadDepth: NEW_PORCH_STEPS_TREAD_DEPTH_MM,
    ...materialFromDeck(wound),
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

/** The placement moved the least distance into the gap that holds it. */
function placementWithinGap(placement: Placement, gap: Gap): Placement {
  const halfWidth = placement.width / 2
  const position = Math.min(
    Math.max(placement.position, gap.start + halfWidth),
    gap.end - halfWidth,
  )
  return { width: placement.width, position }
}

/** The default width, or the whole length of an edge that is shorter. */
function newFlightWidth(length: number): number {
  return Math.min(NEW_PORCH_STEPS_WIDTH_MM, length)
}

/** The width of a new flight on an edge, and the gaps that hold it. */
interface Room {
  readonly width: number
  readonly gaps: readonly Gap[]
}

/** The room between the flights already on the edge, whatever the house takes of it. */
function roomBetweenFlights(wound: Porch, edge: PorchEdge): Room {
  const length = edgeLength(wound.outline, edge)
  const width = newFlightWidth(length)
  const onEdge = wound.steps.filter((flight) => flight.edgeId === edge.id)
  return { width, gaps: gapsAround(onEdge, length).filter((gap) => gapHolds(gap, width)) }
}

/** The positions on the edge where the middle of a new flight would stand in the house. */
function houseIntervals(wound: Porch, edge: PorchEdge, context?: PorchContext): SolidInterval[] {
  if (context === undefined) return []
  const width = newFlightWidth(edgeLength(wound.outline, edge))
  const flight = { id: '', ...newFlightOn(wound, edge, { width, position: 0 }) }
  return intervalsOfSolids(wound, flight, context)
}

/** Whether the solid takes a position from a flight of this width in the gap. */
function takesRoomIn(gap: Gap, width: number, { start, end }: SolidInterval): boolean {
  return (
    start + JOIN_DISTANCE_MM < gap.end - width / 2 && end - JOIN_DISTANCE_MM > gap.start + width / 2
  )
}

/** What the solid leaves of the gap: the pieces before and after it that hold the width. */
function gapsBesideSolid(gap: Gap, width: number, interval: SolidInterval): Gap[] {
  if (!takesRoomIn(gap, width, interval)) return [gap]
  const halfWidth = width / 2
  const first = gap.start + halfWidth
  const last = gap.end - halfWidth
  const before = { start: gap.start, end: Math.max(interval.start, first) + halfWidth }
  const after = { start: Math.min(interval.end, last) - halfWidth, end: gap.end }
  return [
    ...(first <= interval.start + JOIN_DISTANCE_MM ? [before] : []),
    ...(last >= interval.end - JOIN_DISTANCE_MM ? [after] : []),
  ]
}

/** The room on the edge between its flights and clear of the solids of the context. */
function roomOn(wound: Porch, edge: PorchEdge, context?: PorchContext): Room {
  const { width, gaps } = roomBetweenFlights(wound, edge)
  const clear = houseIntervals(wound, edge, context).reduce<readonly Gap[]>(
    (left, interval) => left.flatMap((gap) => gapsBesideSolid(gap, width, interval)),
    gaps,
  )
  return { width, gaps: clear }
}

/** A gap on an open edge that holds a new flight. */
interface FreeStretch {
  readonly edge: PorchEdge
  readonly gap: Gap
}

function freeStretchesOn(wound: Porch, edge: PorchEdge, context?: PorchContext): FreeStretch[] {
  return roomOn(wound, edge, context).gaps.map((gap) => ({ edge, gap }))
}

/** Whether a gap on the open edge of the wound porch holds one more flight, clear of the house. */
export function hasRoomForNewFlight(
  wound: Porch,
  edge: PorchEdge,
  context?: PorchContext,
): boolean {
  return edge.kind === 'open' && freeStretchesOn(wound, edge, context).length > 0
}

/** The solids that take the last room on the edge. None when it has room, or has none without them. */
function solidsTakingLastRoomOn(
  wound: Porch,
  edge: PorchEdge,
  context: PorchContext,
): HouseSolid[] {
  if (edge.kind !== 'open' || hasRoomForNewFlight(wound, edge, context)) return []
  const { width, gaps } = roomBetweenFlights(wound, edge)
  return houseIntervals(wound, edge, context)
    .filter((interval) => gaps.some((gap) => takesRoomIn(gap, width, interval)))
    .map(({ solid }) => solid)
}

/** What of the house takes the last room for a new flight on the edge with this id, if anything does. */
export function solidInTheWayOnEdge(
  porch: Porch,
  edgeId: string,
  context: PorchContext,
): HouseSolid | undefined {
  const wound = woundStoredPorch(porch)
  const onEdge = wound.outline.filter(({ id }) => id === edgeId)
  return solidToName(onEdge.flatMap((edge) => solidsTakingLastRoomOn(wound, edge, context)))
}

/**
 * What of the house takes the last room for a new flight. Undefined when an edge has room, or none
 * would without the house.
 */
export function solidInTheWayOfNewSteps(
  porch: Porch,
  context: PorchContext,
): HouseSolid | undefined {
  const wound = woundStoredPorch(porch)
  if (wound.outline.some((edge) => hasRoomForNewFlight(wound, edge, context))) return undefined
  return solidToName(wound.outline.flatMap((edge) => solidsTakingLastRoomOn(wound, edge, context)))
}

/** The steps with one more flight at the place, in the nearest gap that holds it. */
function withNewPorchStepsAt(
  wound: Porch,
  place: NewFlightPlace,
  context?: PorchContext,
): PorchSteps[] | undefined {
  const edge = wound.outline.find((candidate) => candidate.id === place.edgeId)
  if (edge === undefined || edge.kind !== 'open') return undefined
  const { width, gaps } = roomOn(wound, edge, context)
  const placements = gaps.map((gap) => placementWithinGap({ width, position: place.position }, gap))
  const nearest = placements.reduce<Placement | undefined>(
    (best, candidate) =>
      best === undefined ||
      Math.abs(candidate.position - place.position) < Math.abs(best.position - place.position)
        ? candidate
        : best,
    undefined,
  )
  if (nearest === undefined) return undefined
  const id = globalThis.crypto.randomUUID()
  return [...wound.steps, { id, ...newFlightOn(wound, edge, nearest) }]
}

/**
 * The steps of the porch with one more flight, last in the list, centered at the place on its
 * edge. The flight is narrowed to an edge shorter than the default width and moved to the nearest
 * gap between the flights already on the edge that holds it, flush with a flight or an edge end
 * when the place is too close. On a tie in distance, the gap earlier along the counterclockwise
 * edge wins. Flights already on the edge stay where they are. With a context, the flight also keeps
 * clear of its solids, flush with the one that is in the way. The porch is wound counterclockwise
 * first, so the list is in the frame `setPorchSteps` expects, whichever way the outline is stored.
 * The new flight stores the material the deck stores, and none when that is wood or absent. It
 * gets a fresh random id; the function is otherwise pure. Undefined when the edge is unknown or
 * attached, or no gap holds the flight.
 */
export function withNewPorchSteps(
  porch: Porch,
  at: NewFlightPlace,
  context?: PorchContext,
): PorchSteps[] | undefined {
  return withNewPorchStepsAt(woundStoredPorch(porch), at, context)
}

function stretchLength({ gap }: FreeStretch): number {
  return gap.end - gap.start
}

/**
 * The middle of the longest free stretch of any open edge, in the wound frame, or undefined when no
 * open edge has room. A tie goes to the edge first in the wound outline, then the stretch earlier
 * along it.
 */
export function startingFlightPlace(
  porch: Porch,
  context?: PorchContext,
): NewFlightPlace | undefined {
  const wound = woundStoredPorch(porch)
  const longest = wound.outline
    .filter((edge) => edge.kind === 'open')
    .flatMap((edge) => freeStretchesOn(wound, edge, context))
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
export function startingFlightPoint(porch: Porch, context?: PorchContext): Point | undefined {
  const place = startingFlightPlace(porch, context)
  return place && pointAtPlace(woundStoredPorch(porch).outline, place)
}
