import { pointInRegion, type PlanRegion } from '../geometry/region-difference'
import { standsOverFloorFromGrade } from '../model/story-below'
import type { Chimney, Floor, Point } from '../model/types'
import { chimneyFootprintCorners } from './chimney-footprint'

/** Roof height in world millimeters at a plan point, or undefined where no roof covers it. */
export type RoofHeightQuery = (point: Point) => number | undefined

export const NO_ROOF_OVER: RoofHeightQuery = () => undefined

/** The outer outline and the holes of each room with a roof over it, by floor id. */
export type HouseOutlines = ReadonlyMap<string, readonly PlanRegion[]>

export interface ChimneyExtentContext {
  floors: readonly Floor[]
  gradeElevation: number
  roofHeightAt: RoofHeightQuery
  /** Left out means not known: only a stack on the lowest floor then goes to grade. */
  houseOutlines?: HouseOutlines | undefined
}

export interface ChimneyExtent {
  bottomWorld: number
  topWorld: number
  roofOver: boolean
}

/** The four footprint corners and the center, where the stack is compared with the roof and rooms. */
function samplePoints(chimney: Chimney): Point[] {
  return [...chimneyFootprintCorners(chimney), chimney.position]
}

/**
 * Whether only basements lie under the base floor and a corner or the center of the stack is
 * outside every room of the floors up to that one. A basement here is a floor that starts below
 * grade.
 */
export function standsOutsideOverBasements(
  chimney: Chimney,
  baseFloor: Floor,
  context: Omit<ChimneyExtentContext, 'roofHeightAt'>,
): boolean {
  const { floors, gradeElevation, houseOutlines } = context
  if (houseOutlines === undefined) return false
  if (standsOverFloorFromGrade(floors, baseFloor, gradeElevation)) return false
  const house = floors
    .filter((floor) => floor.elevation <= baseFloor.elevation)
    .flatMap((floor) => houseOutlines.get(floor.id) ?? [])
  return samplePoints(chimney).some(
    (point) => !house.some((region) => pointInRegion(point, region)),
  )
}

/**
 * The base floor, or grade when that is lower and the stack goes to the ground: the base is the
 * lowest floor, or the stack stands outside the house with only basements under its base (ADR-0329).
 */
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
  const goesToGround =
    baseElevation === lowestElevation || standsOutsideOverBasements(chimney, baseFloor, context)
  return goesToGround ? Math.min(baseElevation, gradeElevation) : baseElevation
}

/** The roof heights over the footprint corners and center; empty where no roof covers them. */
function roofSamples(chimney: Chimney, roofHeightAt: RoofHeightQuery): number[] {
  return samplePoints(chimney)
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
