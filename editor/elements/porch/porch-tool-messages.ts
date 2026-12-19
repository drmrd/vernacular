import type { PorchPlacementRefusal } from '../../../core'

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
