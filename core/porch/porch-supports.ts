import type { Point } from '../model/types'
import type { Porch, PorchSupports } from '../model/porch'
import { beamBottomUnder, porchPierTop } from './porch-dimensions'
import type { PorchLevels } from './porch-levels'
import { porchColumnPositions } from './porch-stations'

export interface PorchColumn {
  position: Point
  shape: PorchSupports['shape']
  width: number
  bottom: number
  top: number
}

export interface PorchPier {
  position: Point
  width: number
  bottom: number
  top: number
}

function unclippedPierTop(supports: PorchSupports, porch: Porch, levels: PorchLevels): number {
  return supports.pierHeight === 0 ? levels.deckBottom : porchPierTop(supports.pierHeight, porch)
}

function clippedPierTop(supports: PorchSupports, porch: Porch, levels: PorchLevels): number {
  return Math.min(unclippedPierTop(supports, porch, levels), beamBottomUnder(levels.plateHeight))
}

function pierStands(top: number, grade: number): boolean {
  return top > grade
}

/** Whether the pier under the porch's columns reaches above grade once clipped to the beam. */
export function raisedPierStands(porch: Porch, levels: PorchLevels): boolean {
  const { supports } = porch
  return supports !== undefined && pierStands(clippedPierTop(supports, porch, levels), levels.grade)
}

/** The columns of a porch, each from the top of its raised pier or the deck up to the beam. */
export function porchColumns(porch: Porch, levels: PorchLevels): PorchColumn[] {
  const { supports } = porch
  if (supports === undefined) return []
  const bottom = raisedPierStands(porch, levels)
    ? porchPierTop(supports.pierHeight, porch)
    : levels.deckTop
  const top = beamBottomUnder(levels.plateHeight)
  if (bottom >= top) return []
  return porchColumnPositions(porch).map((position) => ({
    position,
    shape: supports.shape,
    width: supports.columnWidth,
    bottom,
    top,
  }))
}

/** The piers of a porch, from grade up to the deck bottom or the pier top, never above the beam. */
export function porchPiers(porch: Porch, levels: PorchLevels): PorchPier[] {
  const { supports } = porch
  if (supports === undefined) return []
  const top = clippedPierTop(supports, porch, levels)
  if (!pierStands(top, levels.grade)) return []
  return porchColumnPositions(porch).map((position) => ({
    position,
    width: supports.pierWidth,
    bottom: levels.grade,
    top,
  }))
}
