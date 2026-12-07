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

/** The base floor, which `chimneyExtent` has already required to exist. */
function baseFloorOf(chimney: Chimney, floors: readonly Floor[]): Floor {
  const baseFloor = floors.find((floor) => floor.id === chimney.baseFloorId)
  if (!baseFloor) throw new Error(`Chimney ${chimney.id}: its base floor is not in the project`)
  return baseFloor
}

/**
 * The base floor first, then each floor above its elevation and below the top, in elevation order.
 * Floors sharing an elevation yield one entry: the first of them in project order.
 */
function crossedFloors(chimney: Chimney, floors: readonly Floor[], extent: ChimneyExtent): Floor[] {
  const baseFloor = baseFloorOf(chimney, floors)
  const above = floors
    .filter(
      (floor) =>
        floor.id !== baseFloor.id &&
        floor.elevation > baseFloor.elevation &&
        floor.elevation < extent.topWorld,
    )
    .sort((left, right) => left.elevation - right.elevation)
  const distinctAbove = above.filter(
    (floor, index) => index === 0 || floor.elevation !== above[index - 1]?.elevation,
  )
  return [baseFloor, ...distinctAbove]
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
