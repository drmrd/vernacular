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

/** Bottom is the base floor, or grade when that is lower and the base is the lowest floor; top follows the roof, else the highest ceiling. */
export function chimneyExtent(chimney: Chimney, context: ChimneyExtentContext): ChimneyExtent {
  const { floors, gradeElevation, roofHeightAt } = context
  const baseElevation =
    floors.find((floor) => floor.id === chimney.baseFloorId)?.elevation ?? gradeElevation
  const lowestElevation = Math.min(...floors.map((floor) => floor.elevation))
  const bottomWorld =
    baseElevation === lowestElevation ? Math.min(baseElevation, gradeElevation) : baseElevation
  const samples = [...chimneyFootprintCorners(chimney), chimney.position]
    .map(roofHeightAt)
    .filter((height): height is number => height !== undefined)
  const roofOver = samples.length > 0
  const highestSurface = roofOver
    ? Math.max(...samples)
    : Math.max(...floors.map((floor) => floor.elevation + floor.defaultCeilingHeight))
  const topWorld = Math.max(highestSurface + chimney.heightAboveRoof, bottomWorld)
  return { bottomWorld, topWorld, roofOver }
}
