import type { Roof } from '../model/roof'
import { type RoofForm, roofFormOf } from './roof-form'

/** What a roof reads as: its form, or a mansard or gambrel when it has a profile. */
export type RoofShape = RoofForm | 'mansard' | 'gambrel' | 'mixed'

/**
 * A profile on edges that read as hip makes a mansard, and on edges that read as gable a gambrel;
 * on any other outline it is mixed. A roof with no profile is its form. A deck does not change it.
 */
export function roofShapeOf(roof: Roof, joinedEnds?: ReadonlySet<string>): RoofShape {
  const form = roofFormOf(roof.outline, joinedEnds)
  if (roof.profile === undefined) return form
  if (form === 'hip') return 'mansard'
  if (form === 'gable') return 'gambrel'
  return 'mixed'
}
