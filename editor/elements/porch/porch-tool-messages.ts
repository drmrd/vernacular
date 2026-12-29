import {
  dot,
  formatAdaptiveLength,
  formatArea,
  hasInsideCorner,
  HOUSE_SOLID_NAMES,
  JOIN_DISTANCE_MM,
  porchArea,
  preferencesForUnits,
  shift,
  snapToOutlines,
  solidInTheWayOfNewSteps,
  stepsInTheWaySentence,
  subtract,
  unit,
  type FlightCandidate,
  type HouseSolidKind,
  type Point,
  type Porch,
  type PorchArmRefusal,
  type PorchContext,
  type PorchPlacementRefusal,
  type UnitSystem,
} from '../../../core'
import type { OutlineCorner } from '../../plan/outline-corners'

/* eslint-disable @typescript-eslint/naming-convention -- the keys are refusal reasons, which are data. */
const REFUSAL_SENTENCES: Record<PorchPlacementRefusal, string> = {
  'no-floor': 'Choose a floor to draw a porch',
  'no-porch-fits': 'No porch fits that rectangle',
  'inside-the-house': 'A porch cannot stand inside the house',
}

const ARM_REFUSAL_SENTENCES: Record<PorchArmRefusal, string> = {
  'no-floor': REFUSAL_SENTENCES['no-floor'],
  'no-porch': REFUSAL_SENTENCES['no-porch-fits'],
  'does-not-touch': 'An arm must touch the porch',
  'no-porch-fits': REFUSAL_SENTENCES['no-porch-fits'],
}
/* eslint-enable @typescript-eslint/naming-convention */

export function porchRefusalSentence(refusal: PorchPlacementRefusal): string {
  return REFUSAL_SENTENCES[refusal]
}

export function porchArmRefusalSentence(refusal: PorchArmRefusal): string {
  return ARM_REFUSAL_SENTENCES[refusal]
}

export const PORCH_CORNER_CLEARED_SENTENCE = 'Porch corner cleared'

export const PORCH_PLACED_SENTENCE = 'Porch placed'

export const PORCH_STEPS_ARMED_SENTENCE = 'Click an open edge of the porch to add steps'

export const PORCH_STEPS_REFUSED_SENTENCE = 'Place steps on an open edge of the selected porch'

export const PORCH_STEPS_ADDED_SENTENCE = 'Steps added'

/** What a keyboard arm says: the flight the ghost shows and the keys that work it. */
export function porchStepsReadySentence(name: string): string {
  return `${name} ready. Arrow keys move them, Enter adds them, Escape cancels`
}

/** What an arm with the plan hidden says: the keys, and how to aim and add in Walk. */
export function porchStepsReadyInSceneSentence(name: string): string {
  return `${name} ready. Arrow keys move them, Enter adds them. In Walk, the center dot aims them and a click adds them`
}

/** Where an arrow key put the ghost: its flight and the position along its side. */
export function porchStepsGhostSentence(name: string, position: number, units: UnitSystem): string {
  return `${name}, position ${formatAdaptiveLength(position, preferencesForUnits(units))}`
}

export const PORCH_STEPS_OUT_OF_REACH_SENTENCE = 'No open edge within reach'

/** "No open edge has room for steps beside a bay window" */
export function noRoomBesideHouseSentence(kind: HouseSolidKind): string {
  return `No open edge has room for steps beside ${HOUSE_SOLID_NAMES[kind]}`
}

/** The sentence for a candidate that cannot be placed, when the house is the reason. Else undefined. */
export function houseRefusalSentence(
  candidate: FlightCandidate | undefined,
  porch: Porch,
  context: PorchContext,
): string | undefined {
  if (candidate === undefined) {
    const solid = solidInTheWayOfNewSteps(porch, context)
    return solid && noRoomBesideHouseSentence(solid.kind)
  }
  if (candidate.kind === 'snapped') return undefined
  return candidate.blockedBy && stepsInTheWaySentence(candidate.blockedBy.kind)
}

export const PORCH_ARM_ARMED_SENTENCE = 'Draw a rectangle that touches the porch'

export const PORCH_ARM_ADDED_SENTENCE = 'Arm added'

/** The sentence for a first corner, which says whether it snapped to a wall face. */
function cornerSetSentence(part: string, { along }: OutlineCorner): string {
  return along === undefined ? `${part} corner set` : `${part} corner set on a wall face`
}

export function porchCornerSetSentence(corner: OutlineCorner): string {
  return cornerSetSentence('Porch', corner)
}

/** Says first whether the corner lies on a side of the porch, also when it did not snap there. */
export function porchArmCornerSetSentence(
  corner: OutlineCorner,
  porchOutline: readonly Point[],
): string {
  const isOnThePorch = snapToOutlines(corner.point, [porchOutline], JOIN_DISTANCE_MM) !== undefined
  return isOnThePorch ? 'Arm corner set on an edge of the porch' : cornerSetSentence('Arm', corner)
}

const ORIGIN: Point = { x: 0, y: 0 }

/** The sides of the box around the porch in the directions of its first edge, as vectors. */
function boxSides({ outline }: Porch): [Point, Point] {
  const [first, second] = outline.map((edge) => edge.start) as [Point, Point]
  const along = unit(subtract(second, first))
  const across = { x: -along.y, y: along.x }
  const extent = (direction: Point): number => {
    const reaches = outline.map(({ start }) => dot(start, direction))
    return Math.max(...reaches) - Math.min(...reaches)
  }
  return [shift(ORIGIN, along, extent(along)), shift(ORIGIN, across, extent(across))]
}

/**
 * The size of a porch in the units of the project: the box around it in the directions of its first
 * edge, which for a rectangle is the rectangle. The first length is the side that runs more across
 * the plan. A porch with inside corners also gives its floor area.
 */
export function porchSizeSentence(porch: Porch, units: UnitSystem): string {
  const preferences = preferencesForUnits(units)
  const [across, along] = boxSides(porch)
    .sort((one, other) => Math.abs(unit(other).x) - Math.abs(unit(one).x))
    .map((side) => formatAdaptiveLength(Math.hypot(side.x, side.y), preferences))
  const size = `Porch ${across} by ${along}`
  if (!hasInsideCorner(porch.outline.map(({ start }) => start))) return size
  return `${size}, floor area ${formatArea(porchArea(porch), preferences)}`
}
