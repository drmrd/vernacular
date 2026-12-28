import { houseFloor, houseProject, houseWall, houseWalls } from '../../bay/bay-house-test-support'
import type { Bay } from '../../model/bay'
import type { Point, Project } from '../../model/types'
import { SvgPlanExporter } from './svg-plan-exporter'
import { planOriginOf, withPlanOrigin } from './wall-ink-test-support'

/** The SVG plan of the sample house with these bays, its south wall drawn backwards on request. */
export function exportedPlan(bays: readonly Bay[], reversedSouth = false): string {
  const walls = reversedSouth
    ? houseWalls().map((wall) =>
        wall.id === 'south' ? houseWall('south', wall.end, wall.start) : wall,
      )
    : houseWalls()
  return exported(houseProject(houseFloor(bays, { walls })))
}

/** The plan with a mark at the plan origin, so that its ink can be read in house millimeters. */
export function exported(project: Project): string {
  return new SvgPlanExporter().export(withPlanOrigin(project)).content
}

export function number(text: string | undefined): number {
  return Number.parseFloat(text ?? 'NaN')
}

/** Where the plan millimeters of the house are in the SVG; y runs the other way in an SVG. */
export function planToHouse(svg: Document): (point: Point) => Point {
  const origin = planOriginOf(svg)
  return (point) => ({ x: point.x - origin.x, y: origin.y - point.y })
}
