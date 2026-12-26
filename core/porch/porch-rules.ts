import { cornersOf, nextOf, previousOf } from '../geometry/convex-loop-rules'
import { hasInsideCorner, rightAngleLoopFault } from '../geometry/right-angle-loop'
import { SUPPORTED_EXTENT_MM, withinSupportedExtent } from '../geometry/tolerance'
import { dot, subtract, unit } from '../geometry/vector'
import { SURFACE_KEY_SEPARATOR } from '../model/paint'
import type { Porch, PorchEdge, PorchParameters, PorchSteps, PorchSupports } from '../model/porch'
import { checkNumber, requireRule } from '../model/require-rule'
import type { Roof } from '../model/roof'
import { refusalOf } from '../model/rule-break'
import type { Floor, Point } from '../model/types'
import { checkedRoof } from '../roof/roof-rules'
import { checkCheekWalls } from './porch-cheek-wall-rules'
import { lineCrossing, movedEdgeLine } from './porch-column-line'
import { porchBeamBottom, porchPierTop } from './porch-dimensions'
import { edgeLength, flightLiesWithin, flightsOverlap } from './porch-flight-span'
import { PARAMETER_KEY_FLAGS, PARAMETER_KEYS } from './porch-parameters'
import { porchRoofEdge } from './porch-roof'
import { porchRoofLayout, type PorchRoofSide } from './porch-roof-bodies'
import { roofCoversEveryEdge } from './porch-roof-cover'
import { porchOnWoundOutline, woundPorchOutline, woundStoredPorch } from './porch-winding'

/** Porch paint keys join kind, porch id and part id with a colon, so no id may contain one. */
function checkIdsHaveNoColon(porch: Porch): void {
  const ids = [
    porch.id,
    ...porch.outline.map((edge) => edge.id),
    ...porch.steps.map((flight) => flight.id),
  ]
  requireRule(
    !ids.some((id) => id.includes(SURFACE_KEY_SEPARATOR)),
    'porch/id-separator',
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
  checkNumber(supports.columnWidth, aboveZero, {
    rule: 'porch/column-width',
    message: 'The column width must be above 0',
  })
  checkNumber(supports.maximumSpacing, aboveZero, {
    rule: 'porch/maximum-spacing',
    message: 'The maximum spacing must be above 0',
  })
  checkNumber(supports.pierHeight, zeroOrMore, {
    rule: 'porch/pier-height',
    message: 'The pier height must be 0 or more',
  })
  checkNumber(supports.pierWidth, aboveZero, {
    rule: 'porch/pier-width',
    message: 'The pier width must be above 0',
  })
}

function checkParameters(porch: Porch): void {
  checkNumber(porch.deckDrop, zeroOrMore, {
    rule: 'porch/deck-drop',
    message: 'The deck drop must be 0 or more',
  })
  if (porch.plateHeight !== undefined) {
    checkNumber(porch.plateHeight, aboveZero, {
      rule: 'porch/plate-height',
      message: 'The plate height must be above 0',
    })
  }
  if (porch.supports !== undefined) checkSupports(porch.supports)
  if (porch.railing !== undefined) {
    checkNumber(porch.railing.height, aboveZero, {
      rule: 'porch/railing-height',
      message: 'The railing height must be above 0',
    })
  }
}

function checkFlightSizes(flight: PorchSteps): void {
  checkNumber(flight.width, aboveZero, {
    rule: 'porch/steps-width',
    message: 'The width of the steps must be above 0',
  })
  checkNumber(flight.treadDepth, aboveZero, {
    rule: 'porch/steps-tread-depth',
    message: 'The tread depth of the steps must be above 0',
  })
  checkNumber(flight.position, () => true, {
    rule: 'porch/steps-position',
    message: 'The position of the steps must be finite',
  })
  if (flight.cheekWalls !== undefined) checkCheekWalls(flight.cheekWalls)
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
    'porch/steps-open-edge',
    'The steps must stand on an open edge, not an attached edge',
  )
  requireRule(
    flightLiesWithin(flight, edgeLength(outline, edge)),
    'porch/steps-within-edge',
    'The steps must lie within their edge of the porch',
  )
}

function checkSteps(steps: readonly PorchSteps[], outline: readonly PorchEdge[]): void {
  requireRule(
    new Set(steps.map((flight) => flight.id)).size === steps.length,
    'porch/steps-unique-ids',
    'Steps ids must be unique within a porch',
  )
  steps.forEach((flight) => checkFlight(flight, outline))
  requireRule(
    steps.every((flight, index) =>
      steps.slice(index + 1).every((other) => !flightsOverlap(flight, other)),
    ),
    'porch/steps-overlap',
    'Two flights of steps on one edge must not overlap',
  )
}

/** The column line's corner at the start of each edge: where the moved lines meet. */
function columnLineCorners(corners: readonly Point[], inset: number): (Point | null)[] {
  const lines = corners.map((corner, index) =>
    movedEdgeLine(corner, nextOf(corners, index, corner), inset),
  )
  return lines.map((line, index) => lineCrossing(previousOf(lines, index, line), line))
}

/**
 * Each column line edge must run the way its outline edge runs, for at least one pier width, and
 * the line must keep the piers on the two sides of a neck apart.
 */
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
  requireRule(
    holds,
    'porch/column-line',
    'The column line must keep every porch edge at least one pier width long',
  )
  requireRule(
    !hasInsideCorner(corners) ||
      rightAngleLoopFault(columnCorners.filter((corner) => corner !== null)) !== 'crosses-itself',
    'porch/column-line-crossing',
    'The column line of a porch must not cross or touch itself',
  )
}

function checkSupportedExtent(porch: Porch): void {
  requireRule(
    cornersOf(porch.outline).every(withinSupportedExtent),
    'porch/supported-extent',
    `The porch leaves the supported extent of ${SUPPORTED_EXTENT_MM} mm`,
  )
}

function checkRoofSides(porch: Porch, sides: readonly PorchRoofSide[]): void {
  const kindsById = new Map(porch.outline.map((edge) => [edge.id, porchRoofEdge(edge).kind]))
  requireRule(
    sides.every(({ edgeIds, kind }) => edgeIds.every((edgeId) => kindsById.get(edgeId) === kind)),
    'porch/roof-side-kind',
    'Porch edges under one roof slope must have the same roof edge kind',
  )
}

function checkRoofCover(porch: Porch, bodies: readonly Roof[]): void {
  requireRule(
    porch.roof === undefined || roofCoversEveryEdge(porch, bodies),
    'porch/roof-cover',
    'The porch has an edge with no roof body: the outline is too thin there to give a roof',
  )
}

/** The porch wound counterclockwise, flights moved with it. Throws an Error naming the rule. */
export function checkedPorch(porch: Porch): Porch {
  checkIdsHaveNoColon(porch)
  const wound = woundPorchOutline(porch.outline)
  const outline = wound.edges
  requireRule(
    outline.some((edge) => edge.kind === 'open'),
    'porch/needs-open-edge',
    'A porch needs at least one open edge',
  )
  checkParameters(porch)
  checkSteps(porch.steps, outline)
  if (porch.supports !== undefined) checkColumnLine(outline, porch.supports)
  checkSupportedExtent(porch)
  const woundPorch = porchOnWoundOutline(porch, wound)
  const { bodies, sides } = porchRoofLayout(woundPorch)
  checkRoofSides(woundPorch, sides)
  checkRoofCover(woundPorch, bodies)
  bodies.forEach(checkedRoof)
  return woundPorch
}

// Pier top and beam bottom both measure from the floor's finished floor, so the elevation cancels.
export function requirePierBelowBeam(floor: Floor, porch: Porch): void {
  if (porch.supports === undefined) return
  const pierTop = porchPierTop(porch.supports.pierHeight, porch)
  requireRule(
    pierTop < porchBeamBottom(porch, floor),
    'porch/pier-below-beam',
    'Porch pier top is at or above the bottom of the porch beam',
  )
}

/**
 * The porch with a new outline, checked. Stored flight positions are measured along the stored
 * edges, which a file may store clockwise, so the stored porch is wound first and the new outline
 * is wound too. Either way the stored flights keep their place in plan.
 */
export function porchWithOutline(porch: Porch, outline: readonly PorchEdge[]): Porch {
  return checkedPorch({
    ...woundStoredPorch(porch),
    outline: woundPorchOutline(outline).edges,
  })
}

/**
 * The porch with a new outline and the flights fitted to it, checked as a whole. The flights are
 * positioned along the new outline wound counterclockwise, so only the outline is wound.
 */
export function porchWithOutlineAndSteps(
  porch: Porch,
  outline: readonly PorchEdge[],
  steps: readonly PorchSteps[],
): Porch {
  return checkedPorch({
    ...porch,
    outline: woundPorchOutline(outline).edges,
    steps: [...steps],
  })
}

/**
 * The porch with its flights of steps replaced, checked against the stored outline once it is wound
 * counterclockwise.
 */
export function porchWithSteps(porch: Porch, steps: readonly PorchSteps[]): Porch {
  return checkedPorch({ ...woundStoredPorch(porch), steps: [...steps] })
}

/** The porch with the parameters replaced, checked. A parameter left out leaves no key. */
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

/** The sentence of the first rule that `checkedPorch` refuses the porch by, or undefined for none. */
export function porchRuleRefusal(porch: Porch): string | undefined {
  return refusalOf(() => checkedPorch(porch))?.message
}
