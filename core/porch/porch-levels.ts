import type { BayGrounds } from '../bay/bay-ground'
import type { Porch } from '../model/porch'
import type { Floor } from '../model/types'
import type { HouseSolid } from './house-solids'
import { PORCH_DECK_THICKNESS_MM, porchPlateHeight } from './porch-dimensions'

export interface PorchContext {
  floor: Pick<Floor, 'elevation' | 'defaultCeilingHeight'>
  /** World grade elevation, from `resolveGradeElevation(project.site)`. */
  gradeElevation: number
  /** Whether the host floor stands over another story. Left out means no. */
  overStory?: boolean
  /** What stands around the porch. Left out: nothing does. */
  solids?: readonly HouseSolid[]
  /** The ground of each bay window near the porch. Left out means none. */
  bayGrounds?: BayGrounds
}

/** Heights above the finished floor of the host floor. */
export interface PorchLevels {
  deckTop: number
  deckBottom: number
  grade: number
  /** Where the piers start and the apron ends: grade, or the deck top over another story. */
  base: number
  plateHeight: number
}

export function porchLevels(porch: Porch, context: PorchContext): PorchLevels {
  const deckTop = -porch.deckDrop
  const grade = context.gradeElevation - context.floor.elevation
  return {
    deckTop,
    deckBottom: deckTop - PORCH_DECK_THICKNESS_MM,
    grade,
    base: context.overStory ? deckTop : grade,
    plateHeight: porchPlateHeight(porch, context.floor),
  }
}
