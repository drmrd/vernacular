import { pointsCoincide } from '../geometry/tolerance'
import type { Point } from '../model/types'

/** An upright part that runs from one point to another along the eave of one edge. */
interface PartAlongEave {
  readonly edgeId: string
  readonly from: Point
  readonly to: Point
}

/** One part for two along one eave that meet end to end. */
export function joinedAlongEave<Part extends PartAlongEave>(
  first: Part,
  second: Part,
): Part | undefined {
  if (first.edgeId !== second.edgeId) return undefined
  if (pointsCoincide(first.to, second.from)) return { ...first, to: second.to }
  return pointsCoincide(second.to, first.from) ? { ...first, from: second.from } : undefined
}
