import type { Point } from '../model/types'
import type { Porch, PorchSupports } from '../model/porch'
import { PORCH_BEAM_DEPTH_MM, porchPierTop } from './porch-dimensions'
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

function beamBottom(levels: PorchLevels): number {
  return levels.plateHeight - PORCH_BEAM_DEPTH_MM
}

function unclippedPierTop(supports: PorchSupports, porch: Porch, levels: PorchLevels): number {
  return supports.pierHeight === 0 ? levels.deckBottom : porchPierTop(supports.pierHeight, porch)
}

function columnBottom(supports: PorchSupports, porch: Porch, levels: PorchLevels): number {
  return supports.pierHeight === 0 ? levels.deckTop : porchPierTop(supports.pierHeight, porch)
}

/** The columns of a porch, each from the top of its pier or the deck up to the beam. */
export function porchColumns(porch: Porch, levels: PorchLevels): PorchColumn[] {
  const { supports } = porch
  if (supports === undefined) return []
  const bottom = columnBottom(supports, porch, levels)
  const top = beamBottom(levels)
  if (bottom >= top) return []
  return porchColumnPositions(porch).map((position) => ({
    position,
    shape: supports.shape,
    width: supports.columnWidth,
    bottom,
    top,
  }))
}

/** The piers of a porch, from grade up to the deck or the pier top, never above the beam. */
export function porchPiers(porch: Porch, levels: PorchLevels): PorchPier[] {
  const { supports } = porch
  if (supports === undefined) return []
  const top = Math.min(unclippedPierTop(supports, porch, levels), beamBottom(levels))
  return porchColumnPositions(porch).map((position) => ({
    position,
    width: supports.pierWidth,
    bottom: levels.grade,
    top,
  }))
}
