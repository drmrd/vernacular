import {
  formatAdaptiveLength,
  preferencesForUnits,
  subtract,
  unit,
  type Point,
  type Porch,
  type PorchArmRefusal,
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

export const PORCH_STEPS_ARMED_SENTENCE = 'Click an open side of the porch to add steps'

export const PORCH_STEPS_REFUSED_SENTENCE = 'Steps go on an open side'

export const PORCH_STEPS_ADDED_SENTENCE = 'Steps added'

export const PORCH_ARM_ARMED_SENTENCE = 'Draw a rectangle that touches the porch'

export const PORCH_ARM_ADDED_SENTENCE = 'Arm added'

/** The sentence for a first corner, which says whether it snapped to a wall face. */
function cornerSetSentence(part: string, { along }: OutlineCorner): string {
  return along === undefined ? `${part} corner set` : `${part} corner set on a wall face`
}

export function porchCornerSetSentence(corner: OutlineCorner): string {
  return cornerSetSentence('Porch', corner)
}

export function porchArmCornerSetSentence(corner: OutlineCorner): string {
  return cornerSetSentence('Arm', corner)
}

/**
 * The size of a rectangle porch in the units of the project; the first length is the side that runs
 * more across the plan.
 */
export function porchSizeSentence({ outline }: Porch, units: UnitSystem): string {
  const [first, second, third] = outline.map((edge) => edge.start) as [Point, Point, Point]
  const [across, along] = [subtract(second, first), subtract(third, second)]
    .sort((one, other) => Math.abs(unit(other).x) - Math.abs(unit(one).x))
    .map((side) => formatAdaptiveLength(Math.hypot(side.x, side.y), preferencesForUnits(units)))
  return `Porch ${across} by ${along}`
}
