import type { Porch } from '../model/porch'
import type { Floor } from '../model/types'
import { PORCH_DECK_THICKNESS_MM, porchPlateHeight } from './porch-dimensions'

export interface PorchContext {
  floor: Pick<Floor, 'elevation' | 'defaultCeilingHeight'>
  /** World grade elevation, from `resolveGradeElevation(project.site)`. */
  gradeElevation: number
}

/** Heights above the finished floor of the host floor. */
export interface PorchLevels {
  deckTop: number
  deckBottom: number
  grade: number
  plateHeight: number
}

export function porchLevels(porch: Porch, context: PorchContext): PorchLevels {
  const deckTop = -porch.deckDrop
  return {
    deckTop,
    deckBottom: deckTop - PORCH_DECK_THICKNESS_MM,
    grade: context.gradeElevation - context.floor.elevation,
    plateHeight: porchPlateHeight(porch, context.floor),
  }
}
