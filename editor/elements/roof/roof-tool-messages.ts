import type { FloorStoryCoverRefusal, Point } from '../../../core'
import type { RoofCorner } from './roof-corners'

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

export const ROOF_PLACED_SENTENCE = 'Roof placed'

const STORY_COVERED_PREFIX = 'Story covered with '

export function storyCoveredSentence(count: number): string {
  return `${STORY_COVERED_PREFIX}${count} ${count === 1 ? 'roof' : 'roofs'}`
}

/** Whether a sentence announces a finished placement, which the next pointer move retires. */
export function isPlacementSentence(sentence: string | undefined): boolean {
  return sentence === ROOF_PLACED_SENTENCE || sentence?.startsWith(STORY_COVERED_PREFIX) === true
}

export const CORNER_CLEARED_SENTENCE = 'Roof corner cleared'

/** The sentence for a first corner set from the keyboard, which says whether it snapped. */
export function cornerSetSentence(corner: RoofCorner): string {
  return corner.along === undefined ? 'Roof corner set' : 'Roof corner set on a wall face'
}

/** Where the keyboard candidate is, in the sentence the built-in tools speak. */
export function candidateSentence(point: Point): string {
  return `Candidate at ${point.x}, ${point.y}`
}
