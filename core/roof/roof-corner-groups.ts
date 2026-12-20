import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import type { Point } from '../model/types'
import { type RoofBodyPlane, eavePlaneHeightAt, type RoofBody } from './roof-body'

/**
 * A region corner, with the footprint lines through it and the eave planes that define it or have
 * a face there.
 */
export interface DefinedCorner {
  point: Point
  footprintLines: readonly number[]
  planes: readonly number[]
}

export interface CornerContext {
  body: RoofBody
  planes: readonly RoofBodyPlane[]
}

const JOINING_REACH_IN_TOLERANCES = 100

/**
 * How far apart two corners may be and still join, when every plane at either is at one height
 * within the length tolerance at both. Keys that are nearly concurrent land up to this far apart,
 * hence the reach. Farther corners stay apart even then, as the two ends of a long crease do; a
 * real crease shorter than this collapses (a 19 micrometer hip ridge at pitch 0.05, for example).
 */
const JOINING_REACH_MM = JOINING_REACH_IN_TOLERANCES * LENGTH_TOLERANCE_MM

function heightSpread(context: CornerContext, planes: readonly number[], point: Point): number {
  const heights = planes.flatMap((index) => {
    const plane = context.planes[index]
    return plane ? [eavePlaneHeightAt(context.body, plane, point)] : []
  })
  return Math.max(...heights) - Math.min(...heights)
}

/**
 * Two corners are one when they coincide in plan, or when they are near and no plane at either
 * tells them apart in height: then moving one onto the other keeps each face on its own plane.
 */
function isSameCorner(
  context: CornerContext,
  first: DefinedCorner,
  second: DefinedCorner,
): boolean {
  if (pointsCoincide(first.point, second.point)) return true
  if (distance(first.point, second.point) > JOINING_REACH_MM) return false
  const planes = [...first.planes, ...second.planes]
  return (
    heightSpread(context, planes, first.point) <= LENGTH_TOLERANCE_MM &&
    heightSpread(context, planes, second.point) <= LENGTH_TOLERANCE_MM
  )
}

function standingCorner(group: readonly DefinedCorner[]): DefinedCorner | undefined {
  return group.reduce<DefinedCorner | undefined>(
    (standing, corner) =>
      standing && standing.footprintLines.length >= corner.footprintLines.length
        ? standing
        : corner,
    undefined,
  )
}

/**
 * For each corner point, the point that stands for its group. A corner joins the first group whose
 * every corner is the same corner as it, so moving any corner of a group to any other keeps every
 * face that has either on its own plane. The corner on the most footprint lines stands for the
 * group, so a footprint corner stands for any group that has one; on a tie, the first one met. Two
 * footprint corners within the joining reach of each other can therefore merge into one.
 */
export function sharedCornerByCorner(
  context: CornerContext,
  corners: readonly DefinedCorner[],
): Map<Point, Point> {
  const groups: DefinedCorner[][] = []
  corners.forEach((corner) => {
    const group = groups.find((members) =>
      members.every((member) => isSameCorner(context, member, corner)),
    )
    if (group) group.push(corner)
    else groups.push([corner])
  })
  return new Map(
    groups.flatMap((group) => {
      const standing = standingCorner(group)?.point
      return group.map((corner) => [corner.point, standing ?? corner.point] as const)
    }),
  )
}
