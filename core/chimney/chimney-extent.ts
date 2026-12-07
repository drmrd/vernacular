import type { Chimney, Floor, Point } from '../model/types'
import { chimneyFootprintCorners } from './chimney-footprint'

/** Roof height in world millimeters at a plan point, or undefined where no roof covers it. */
export type RoofHeightQuery = (point: Point) => number | undefined

export const NO_ROOF_OVER: RoofHeightQuery = () => undefined

export interface ChimneyExtentContext {
  floors: readonly Floor[]
  gradeElevation: number
  roofHeightAt: RoofHeightQuery
}

export interface ChimneyExtent {
  bottomWorld: number
  topWorld: number
  roofOver: boolean
}

/** The base floor, or grade when that is lower and the base is the lowest floor. */
function chimneyBottom(chimney: Chimney, context: ChimneyExtentContext): number {
  const { floors, gradeElevation } = context
  const baseFloor = floors.find((floor) => floor.id === chimney.baseFloorId)
  if (!baseFloor) {
    throw new Error(
      `Chimney ${chimney.id}: its base floor ${chimney.baseFloorId} is not in the project`,
    )
  }
  const baseElevation = baseFloor.elevation
  const lowestElevation = Math.min(...floors.map((floor) => floor.elevation))
  return baseElevation === lowestElevation ? Math.min(baseElevation, gradeElevation) : baseElevation
}

/** The roof heights over the footprint corners and center; empty where no roof covers them. */
function roofSamples(chimney: Chimney, roofHeightAt: RoofHeightQuery): number[] {
  return [...chimneyFootprintCorners(chimney), chimney.position]
    .map(roofHeightAt)
    .filter((height): height is number => height !== undefined && Number.isFinite(height))
}

/** Follows the roof when one covers the footprint, else the highest ceiling. */
function chimneyTop(
  chimney: Chimney,
  floors: readonly Floor[],
  samples: readonly number[],
): number {
  const highestSurface =
    samples.length > 0
      ? Math.max(...samples)
      : Math.max(...floors.map((floor) => floor.elevation + floor.defaultCeilingHeight))
  return highestSurface + chimney.heightAboveRoof
}

export function chimneyExtent(chimney: Chimney, context: ChimneyExtentContext): ChimneyExtent {
  const bottomWorld = chimneyBottom(chimney, context)
  const samples = roofSamples(chimney, context.roofHeightAt)
  const topWorld = Math.max(chimneyTop(chimney, context.floors, samples), bottomWorld)
  return { bottomWorld, topWorld, roofOver: samples.length > 0 }
}
