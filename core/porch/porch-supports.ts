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

function reachesAboveBase(top: number, base: number): boolean {
  return top > base
}

/** Whether the porch's columns stand on raised piers that reach above their base once clipped to the beam. */
export function columnsStandOnPiers(porch: Porch, levels: PorchLevels): boolean {
  const { supports } = porch
  return (
    supports !== undefined &&
    supports.pierHeight > 0 &&
    reachesAboveBase(clippedPierTop(supports, porch, levels), levels.base)
  )
}

/** The columns of a porch, each from the top of its raised pier or the deck up to the beam. */
export function porchColumns(porch: Porch, levels: PorchLevels): PorchColumn[] {
  const { supports } = porch
  if (supports === undefined) return []
  const bottom = columnsStandOnPiers(porch, levels)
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

/** The piers of a porch, from their base up to the deck bottom or the pier top, never above the beam. */
export function porchPiers(porch: Porch, levels: PorchLevels): PorchPier[] {
  const { supports } = porch
  if (supports === undefined) return []
  const top = clippedPierTop(supports, porch, levels)
  if (!reachesAboveBase(top, levels.base)) return []
  return porchColumnPositions(porch).map((position) => ({
    position,
    width: supports.pierWidth,
    bottom: levels.base,
    top,
  }))
}
