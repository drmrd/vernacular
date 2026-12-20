import { toDegrees } from '../environment/angle-units'
import { withoutUnsetKeys } from '../elements/project-slices'
import type { Bay } from '../model/bay'
import { bayAtFace, type BayFace } from './bay-face-measures'
import { frontLength, sideAngles } from './bay-facets'

/** A measure that a person types for a bay, read along one face of its walls. */
export interface TypedBayMeasure {
  readonly face: BayFace
  readonly measure: 'depth' | 'width' | 'front' | 'startSide' | 'endSide'
  /** In millimeters. */
  readonly value: number
}

/**
 * The degrees of a side of this length. No side is shorter than the depth of its bay, so such a
 * length gives a square side, which the bay rules refuse for a canted bay.
 */
function angleOfSide(length: number, depth: number): number {
  return toDegrees(Math.asin(Math.max(-1, Math.min(1, depth / length))))
}

/**
 * The bay that reads the typed value at that face. A depth keeps the width and the angles, a front
 * or a width moves only the width, and a side moves only its own angle. The sides of a box stand
 * square to the wall, so a side typed on a box leaves it as it was. The bay rules are not checked
 * here.
 */
export function bayFromFaceMeasure(bay: Bay, hostThickness: number, typed: TypedBayMeasure): Bay {
  const { value } = typed
  const isSide = typed.measure === 'startSide' || typed.measure === 'endSide'
  if (isSide && sideAngles(bay) === undefined) return bay
  const atFace = bayAtFace(bay, hostThickness, typed.face)
  switch (typed.measure) {
    case 'depth':
      return { ...bay, depth: bay.depth + (value - atFace.depth) }
    case 'width':
      return { ...bay, width: bay.width + (value - atFace.width) }
    case 'front':
      return { ...bay, width: bay.width + (value - frontLength(atFace)) }
    case 'startSide':
      return withoutUnsetKeys<Bay>({
        ...bay,
        sideAngle: angleOfSide(value, atFace.depth),
        endSideAngle: bay.endSideAngle ?? bay.sideAngle,
      })
    case 'endSide':
      return { ...bay, endSideAngle: angleOfSide(value, atFace.depth) }
  }
}
