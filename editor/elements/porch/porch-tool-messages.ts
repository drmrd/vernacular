import type { PorchPlacementRefusal } from '../../../core'
import type { RectangleCorner } from '../../plan/rectangle-corners'

/* eslint-disable @typescript-eslint/naming-convention -- the keys are refusal reasons, which are data. */
const REFUSAL_SENTENCES: Record<PorchPlacementRefusal, string> = {
  'no-floor': 'Choose a floor to draw a porch',
  'no-porch-fits': 'No porch fits that rectangle',
  'inside-the-house': 'A porch cannot stand inside the house',
}
/* eslint-enable @typescript-eslint/naming-convention */

export function porchRefusalSentence(refusal: PorchPlacementRefusal): string {
  return REFUSAL_SENTENCES[refusal]
}

export const PORCH_CORNER_CLEARED_SENTENCE = 'Porch corner cleared'

export const PORCH_PLACED_SENTENCE = 'Porch placed'

export const PORCH_STEPS_ARMED_SENTENCE = 'Click an open side of the porch to add steps'

export const PORCH_STEPS_REFUSED_SENTENCE = 'Steps go on an open side'

export const PORCH_STEPS_ADDED_SENTENCE = 'Steps added'

/** The sentence for a first corner, which says whether it snapped to a wall face. */
export function porchCornerSetSentence(corner: RectangleCorner): string {
  return corner.along === undefined ? 'Porch corner set' : 'Porch corner set on a wall face'
}
