import {
  cornersOf,
  nextOf,
  woundByArea,
  woundConvexLoop,
  type WoundLoop,
} from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { lineIntersection } from '../geometry/segment'
import {
  LENGTH_TOLERANCE_MM,
  SUPPORTED_EXTENT_MM,
  withinSupportedExtent,
} from '../geometry/tolerance'
import { dot, leftNormal, shift, subtract, unit } from '../geometry/vector'
import { SURFACE_KEY_SEPARATOR } from '../model/paint'
import type { Porch, PorchEdge, PorchParameters, PorchSteps, PorchSupports } from '../model/porch'
import { checkNumber, requireRule } from '../model/require-rule'
import type { Point } from '../model/types'
import { checkedRoof } from '../roof/roof-rules'
import { porchRoof } from './porch-roof'

/** Porch paint keys join kind, porch id and part id with a colon, so no id may contain one. */
function checkIdsHaveNoColon(porch: Porch): void {
  const ids = [
    porch.id,
    ...porch.outline.map((edge) => edge.id),
    ...porch.steps.map((flight) => flight.id),
  ]
  requireRule(
    !ids.some((id) => id.includes(SURFACE_KEY_SEPARATOR)),
    'Porch, edge, and steps ids must not contain a colon (:)',
  )
}

function aboveZero(value: number): boolean {
  return value > 0
}

function zeroOrMore(value: number): boolean {
  return value >= 0
}

function checkSupports(supports: PorchSupports): void {
  checkNumber(supports.columnWidth, aboveZero, 'The column width must be above 0')
  checkNumber(supports.maximumSpacing, aboveZero, 'The maximum spacing must be above 0')
  checkNumber(supports.pierHeight, zeroOrMore, 'The pier height must be 0 or more')
  checkNumber(supports.pierWidth, aboveZero, 'The pier width must be above 0')
}

function checkParameters(porch: Porch): void {
  checkNumber(porch.deckDrop, zeroOrMore, 'The deck drop must be 0 or more')
  if (porch.plateHeight !== undefined) {
    checkNumber(porch.plateHeight, aboveZero, 'The plate height must be above 0')
  }
  if (porch.supports !== undefined) checkSupports(porch.supports)
  if (porch.railing !== undefined) {
    checkNumber(porch.railing.height, aboveZero, 'The railing height must be above 0')
  }
}

function edgeLength(outline: readonly PorchEdge[], edge: PorchEdge): number {
  return distance(edge.start, nextOf(outline, outline.indexOf(edge), edge).start)
}

function checkFlightSizes(flight: PorchSteps): void {
  checkNumber(flight.width, aboveZero, `The width of steps ${flight.id} must be above 0`)
  checkNumber(flight.treadDepth, aboveZero, `The tread depth of steps ${flight.id} must be above 0`)
  checkNumber(flight.position, () => true, `The position of steps ${flight.id} must be finite`)
}

function flightEdge(flight: PorchSteps, outline: readonly PorchEdge[]): PorchEdge {
  const edge = outline.find((candidate) => candidate.id === flight.edgeId)
  if (edge === undefined) {
    throw new Error(
      `Steps ${flight.id} stand on edge ${flight.edgeId}, which is not in the outline`,
    )
  }
  return edge
}

function checkFlight(flight: PorchSteps, outline: readonly PorchEdge[]): void {
  checkFlightSizes(flight)
  const edge = flightEdge(flight, outline)
  requireRule(
    edge.kind === 'open',
    `Steps ${flight.id} must stand on an open edge, not the attached edge ${edge.id}`,
  )
  const halfWidth = flight.width / 2
  requireRule(
    flight.position - halfWidth >= -LENGTH_TOLERANCE_MM &&
      flight.position + halfWidth <= edgeLength(outline, edge) + LENGTH_TOLERANCE_MM,
    `Steps ${flight.id} must lie within edge ${edge.id}`,
  )
}

function flightsOverlap(first: PorchSteps, second: PorchSteps): boolean {
  const reach = (first.width + second.width) / 2
  return first.edgeId === second.edgeId && Math.abs(first.position - second.position) < reach
}

function checkSteps(steps: readonly PorchSteps[], outline: readonly PorchEdge[]): void {
  requireRule(
    new Set(steps.map((flight) => flight.id)).size === steps.length,
    'Steps ids must be unique within a porch',
  )
  steps.forEach((flight) => checkFlight(flight, outline))
  requireRule(
    steps.every((flight, index) =>
      steps.slice(index + 1).every((other) => !flightsOverlap(flight, other)),
    ),
    'Two flights of steps on one edge must not overlap',
  )
}

/** The line of an edge moved inward by `inset`, as a point on it and its direction. */
function movedEdgeLine(start: Point, end: Point, inset: number): { point: Point; dir: Point } {
  return { point: shift(start, leftNormal(start, end), inset), dir: subtract(end, start) }
}

/** The column line's corner at the start of each edge: where the moved lines meet. */
function columnLineCorners(corners: readonly Point[], inset: number): (Point | null)[] {
  const lines = corners.map((corner, index) =>
    movedEdgeLine(corner, nextOf(corners, index, corner), inset),
  )
  return lines.map((line, index) => {
    const previous = lines[(index + lines.length - 1) % lines.length] ?? line
    return lineIntersection(previous.point, previous.dir, line.point, line.dir)
  })
}

/** Each column line edge must run the way its outline edge runs, for at least one pier width. */
function checkColumnLine(outline: readonly PorchEdge[], supports: PorchSupports): void {
  const corners = cornersOf(outline)
  const columnCorners = columnLineCorners(corners, supports.pierWidth / 2)
  const holds = corners.every((corner, index) => {
    const start = columnCorners[index] ?? null
    const end = columnCorners[(index + 1) % columnCorners.length] ?? null
    if (start === null || end === null) return false
    const direction = unit(subtract(nextOf(corners, index, corner), corner))
    return dot(subtract(end, start), direction) >= supports.pierWidth
  })
  requireRule(holds, 'The column line must keep every porch edge at least one pier width long')
}

function checkSupportedExtent(porch: Porch): void {
  requireRule(
    cornersOf(porch.outline).every(withinSupportedExtent),
    `Porch ${porch.id} leaves the supported extent of ${SUPPORTED_EXTENT_MM} mm`,
  )
}

/** A flight keeps its place in plan when its edge is reversed; a flight on no edge stays as it is. */
function flightOnReversedEdge(flight: PorchSteps, outline: readonly PorchEdge[]): PorchSteps {
  const edge = outline.find((candidate) => candidate.id === flight.edgeId)
  if (edge === undefined) return flight
  return { ...flight, position: edgeLength(outline, edge) - flight.position }
}

/** The porch on its wound outline, with each flight mirrored when the winding was reversed. */
function porchOnWoundOutline(porch: Porch, wound: WoundLoop<PorchEdge>): Porch {
  if (!wound.reversed) return porch
  return {
    ...porch,
    outline: wound.edges,
    steps: porch.steps.map((flight) => flightOnReversedEdge(flight, wound.edges)),
  }
}

/** The porch wound counterclockwise, flights moved with it. Throws an Error naming the rule. */
export function checkedPorch(porch: Porch): Porch {
  checkIdsHaveNoColon(porch)
  const wound = woundConvexLoop(porch.outline, 'porch')
  const outline = wound.edges
  requireRule(
    outline.some((edge) => edge.kind === 'open'),
    'A porch needs at least one open edge',
  )
  checkParameters(porch)
  checkSteps(porch.steps, outline)
  if (porch.supports !== undefined) checkColumnLine(outline, porch.supports)
  checkSupportedExtent(porch)
  const woundPorch = porchOnWoundOutline(porch, wound)
  const roof = porchRoof(woundPorch)
  if (roof !== undefined) checkedRoof(roof)
  return woundPorch
}

/**
 * The stored porch wound counterclockwise by its signed area alone, flights on stored edges moved
 * along. It checks no rule and never throws, so an outline edit can repair a stored loop that
 * breaks a rule, and an outline or steps edit can repair stored flights.
 */
function woundStoredPorch(porch: Porch): Porch {
  return porchOnWoundOutline(porch, woundByArea(porch.outline))
}

/**
 * The porch with a new outline, checked. Stored flight positions are measured along the stored
 * edges, which a file may store clockwise, so the stored porch is wound first and the new outline
 * is wound too. Either way the stored flights keep their place in plan.
 */
export function porchWithOutline(porch: Porch, outline: readonly PorchEdge[]): Porch {
  return checkedPorch({
    ...woundStoredPorch(porch),
    outline: woundConvexLoop(outline, 'porch').edges,
  })
}

/**
 * The porch with its flights of steps replaced, checked against the stored outline once it is wound
 * counterclockwise.
 */
export function porchWithSteps(porch: Porch, steps: readonly PorchSteps[]): Porch {
  return checkedPorch({ ...woundStoredPorch(porch), steps: [...steps] })
}

/** Every parameter key, so the compiler rejects a key added to `PorchParameters` but not listed. */
const PARAMETER_KEY_FLAGS = {
  deckDrop: true,
  plateHeight: true,
  wallTie: true,
  supports: true,
  railing: true,
  roof: true,
} satisfies Record<keyof PorchParameters, true>

const PARAMETER_KEYS = Object.keys(PARAMETER_KEY_FLAGS) as (keyof PorchParameters)[]

/** The porch with the six parameters replaced, checked. A parameter left out leaves no key. */
export function porchWithParameters(porch: Porch, parameters: PorchParameters): Porch {
  const kept = Object.entries(porch).filter(([key]) => !(key in PARAMETER_KEY_FLAGS))
  const given = PARAMETER_KEYS.filter((key) => key in parameters).map((key) => [
    key,
    parameters[key],
  ])
  return checkedPorch({ ...(Object.fromEntries(kept) as Porch), ...Object.fromEntries(given) })
}

/** The porch that `checkedPorch` gives, or undefined for a porch that it rejects. */
export function acceptedPorch(porch: Porch): Porch | undefined {
  try {
    return checkedPorch(porch)
  } catch {
    return undefined
  }
}
