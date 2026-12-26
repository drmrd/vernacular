import { houseFloor, houseProject, houseWall, houseWalls } from '../../bay/bay-house-test-support'
import type { Bay } from '../../model/bay'
import type { Point } from '../../model/types'
import { SvgPlanExporter } from './svg-plan-exporter'

const NORTH_MM = 6000

export interface Stroke {
  wallId: string
  from: Point
  to: Point
  cap: string
}

/** The SVG plan of the sample house with these bays, its south wall drawn backwards on request. */
export function exportedPlan(bays: readonly Bay[], reversedSouth = false): string {
  const walls = reversedSouth
    ? houseWalls().map((wall) =>
        wall.id === 'south' ? houseWall('south', wall.end, wall.start) : wall,
      )
    : houseWalls()
  const project = houseProject(houseFloor(bays, { walls }))
  return new SvgPlanExporter().export(project).content
}

export function number(text: string | undefined): number {
  return Number.parseFloat(text ?? 'NaN')
}

/** Every wall stroke of the plan, in the plan millimeters of the SVG. */
export function wallStrokes(svg: string): Stroke[] {
  const pattern =
    /<line x1="([^"]*)" y1="([^"]*)" x2="([^"]*)" y2="([^"]*)" stroke="#222222" stroke-width="[^"]*" stroke-linecap="([^"]*)" data-node-id="wall:([^"]*)"\/>/g
  return [...svg.matchAll(pattern)].map((match) => ({
    wallId: match[6] ?? '',
    from: { x: number(match[1]), y: number(match[2]) },
    to: { x: number(match[3]), y: number(match[4]) },
    cap: match[5] ?? '',
  }))
}

/**
 * Where the plan millimeters of the house are in the SVG. The west wall runs along x = 0 and the
 * north wall along y = 6000, and neither is touched by a bay on the south wall, so their strokes
 * give the x of the west edge and the y of the north edge, and y runs the other way in an SVG.
 */
export function planToHouse(svg: string): (point: Point) => Point {
  const strokes = wallStrokes(svg)
  const west = strokes.find((stroke) => stroke.wallId.endsWith('west'))
  const north = strokes.find((stroke) => stroke.wallId.endsWith('north'))
  const originX = west?.from.x ?? Number.NaN
  const northY = north?.from.y ?? Number.NaN
  return (point) => ({ x: point.x - originX, y: NORTH_MM - (point.y - northY) })
}
