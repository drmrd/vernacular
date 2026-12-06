import type { Chimney, Floor } from '../model/types'
import { chimneyExtent, type ChimneyExtent, type ChimneyExtentContext } from './chimney-extent'

/** The part of a stack that stands on one floor; heights run from that floor's finished floor. */
export interface ChimneySegment {
  floorId: string
  bottom: number
  top: number
  isLast: boolean
}

export interface ChimneySegments {
  extent: ChimneyExtent
  segments: ChimneySegment[]
}

/** The base floor first, then each floor above its elevation and below the top, in floor order. */
function crossedFloors(chimney: Chimney, floors: readonly Floor[], extent: ChimneyExtent): Floor[] {
  const base = floors.filter((floor) => floor.id === chimney.baseFloorId)
  const baseElevation = base[0]?.elevation ?? extent.bottomWorld
  const above = floors.filter(
    (floor) =>
      floor.id !== chimney.baseFloorId &&
      floor.elevation > baseElevation &&
      floor.elevation < extent.topWorld,
  )
  return [...base, ...above]
}

/** Splits a stack at the elevation of each floor it crosses. */
export function chimneySegments(chimney: Chimney, context: ChimneyExtentContext): ChimneySegments {
  const extent = chimneyExtent(chimney, context)
  const crossed = crossedFloors(chimney, context.floors, extent)
  const segments = crossed.map((floor, index) => {
    const next = crossed[index + 1]
    const bottomWorld = index === 0 ? extent.bottomWorld : floor.elevation
    const topWorld = next?.elevation ?? extent.topWorld
    return {
      floorId: floor.id,
      bottom: bottomWorld - floor.elevation,
      top: topWorld - floor.elevation,
      isLast: next === undefined,
    }
  })
  return { extent, segments }
}
