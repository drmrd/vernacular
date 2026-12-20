import { formatDegrees } from '../../plan/angles'

export const OCCUPIED_SENTENCE = 'A chimney already stands there'

export const CHIMNEY_PLACED_SENTENCE = 'Chimney placed'

/** The sentence for a stack turned to `rotation`, in the degrees an angle field shows for it. */
export function angleSentence(rotation: number): string {
  return `Angle ${formatDegrees(rotation)} degrees`
}

/** The sentence for a rotation the tool holds while a wall turns the stack instead. */
export function heldAngleSentence(rotation: number): string {
  return `The wall sets the angle here. Held angle ${formatDegrees(rotation)} degrees`
}
