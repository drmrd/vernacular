import type { FloorStoryCoverRefusal, OutlineRoofRefusal } from '../../../core'
import type { RectangleCorner } from '../../plan/rectangle-corners'

/* eslint-disable @typescript-eslint/naming-convention -- the keys are refusal reasons, which are data. */
const REFUSAL_SENTENCES: Record<FloorStoryCoverRefusal, string> = {
  'no-rooms': 'This story has no rooms to cover',
  'has-roofs': 'This story already has a roof',
  'slanted-side': 'This story has a slanted side. Draw its roof by corners',
  'separate-outlines': 'The rooms of this story do not form one outline',
  'short-side': 'A side of this story is too short to roof',
  'roof-rule': 'No roof fits this story',
}
/* eslint-enable @typescript-eslint/naming-convention */

export function coverRefusalSentence(refusal: FloorStoryCoverRefusal): string {
  return REFUSAL_SENTENCES[refusal]
}

export const RECTANGLE_REFUSAL_SENTENCE = 'No roof fits that rectangle'

export const COVERED_RECTANGLE_SENTENCE = 'A roof already covers that rectangle'

/* eslint-disable @typescript-eslint/naming-convention -- the keys are refusal reasons, which are data. */
const OUTLINE_REFUSAL_SENTENCES: Record<OutlineRoofRefusal, string> = {
  'too-few-corners': 'A roof needs at least three corners',
  'turns-inward': 'A roof outline cannot turn inward',
  'roof-rule': 'No roof fits that outline',
}
/* eslint-enable @typescript-eslint/naming-convention */

export function outlineRefusalSentence(refusal: OutlineRoofRefusal): string {
  return OUTLINE_REFUSAL_SENTENCES[refusal]
}

export const COVERED_OUTLINE_SENTENCE = 'A roof already covers that outline'

/** The sentence for a roof placed, which counts the sides set against a wall. */
export function roofPlacedSentence(sideCount: number): string {
  if (sideCount === 0) return 'Roof placed'
  return `Roof placed with ${sideCount} ${sideCount === 1 ? 'side' : 'sides'} against a wall`
}

export function storyCoveredSentence(count: number): string {
  return `Story covered with ${count} ${count === 1 ? 'roof' : 'roofs'}`
}

export const NO_FLOOR_SENTENCE = 'Choose a floor to draw a roof'

export const CORNER_CLEARED_SENTENCE = 'Roof corner cleared'

export const CORNER_REMOVED_SENTENCE = 'Roof corner removed'

/** The sentence for a corner set, which says whether it snapped to a wall face. */
export function cornerSetSentence(corner: RectangleCorner): string {
  return corner.along === undefined ? 'Roof corner set' : 'Roof corner set on a wall face'
}
