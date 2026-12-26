import type { PlacedPlanPrimitive } from '../../elements/plan-primitive'
import { dimensionGeometry } from '../../geometry/dimension'
import {
  expandBounds,
  planBoundsOf,
  requiredPlanBounds,
  type PlanBounds,
} from '../../geometry/plan-bounds'
import { pathEnd, pathStart } from '../../geometry/wall-path'
import type { Point } from '../../model/types'
import { openingFootprint } from '../../topology/openings'
import { effectiveWallThickness } from '../../scene/construction-profile'
import { openingProjectionBox } from '../../scene/opening-projection'
import type { SceneGraph, WallSceneNode } from '../../scene/scene-graph'
import { svgPlanLabelBounds, type SvgPlanLabel } from './svg-plan-labels'

/** Default margin around the plan content, in world millimeters. */
const MARGIN_MM_DEFAULT = 100

/** A world-millimeter (y-up) to SVG-user-unit (y-down) mapping with a margin. */
export interface SvgView {
  /** SVG viewport width in user units (content width + 2 * margin). */
  width: number
  /** SVG viewport height in user units. */
  height: number
  /** Map a world point (mm, y-up) to an SVG point (user units, y-down). */
  project(point: Point): Point
}

export interface SvgViewOptions {
  /** Margin around the content in world millimeters. Default 100. */
  marginMm?: number
}

/** The box around a wall's stroke, whose round ends reach past the centerline by half the thickness. */
function wallBounds(wall: WallSceneNode): PlanBounds {
  const centerline = requiredPlanBounds([pathStart(wall.path), pathEnd(wall.path)])
  return expandBounds(centerline, effectiveWallThickness(wall) / 2)
}

/** Collect the points that bound the plan SVG's shapes and lines, across all geometry sources. */
function drawnPlanPoints(graph: SceneGraph, drawn: readonly PlacedPlanPrimitive[]): Point[] {
  const points: Point[] = []
  for (const wall of graph.walls) {
    const { min, max } = wallBounds(wall)
    points.push(min, max)
  }
  for (const room of graph.rooms) {
    points.push(...room.polygon)
  }
  for (const opening of graph.openings) {
    points.push(
      ...openingFootprint(
        opening.center,
        opening.along,
        opening.normal,
        opening.width,
        // The host wall's thickness is the opening's across-wall depth: the
        // footprint spans the full thickness of the wall it cuts through.
        opening.hostThickness,
      ),
      ...openingProjectionBox(opening),
    )
  }
  for (const dimension of graph.dimensions) {
    const geometry = dimensionGeometry(dimension.start, dimension.end, dimension.offset)
    points.push(geometry.lineStart, geometry.lineEnd, dimension.start, dimension.end)
  }
  for (const { primitive } of drawn) {
    points.push(...primitive.points)
  }
  return points
}

/**
 * The content bounds of everything the plan SVG draws: walls at their full
 * thickness, room polygons, opening footprints and the boxes of projecting
 * windows, dimension geometry, every point of every drawn element primitive,
 * and the given lines of text. null for an empty plan.
 */
export function planContentBounds(
  graph: SceneGraph,
  drawn: readonly PlacedPlanPrimitive[],
  labels: readonly SvgPlanLabel[] = [],
): PlanBounds | null {
  const labelCorners = labels.map(svgPlanLabelBounds).flatMap(({ min, max }) => [min, max])
  return planBoundsOf([...drawnPlanPoints(graph, drawn), ...labelCorners])
}

/** Build the view for the given content bounds. An empty plan yields a minimal margin-only view. */
export function createSvgView(bounds: PlanBounds | null, options?: SvgViewOptions): SvgView {
  const margin = options?.marginMm ?? MARGIN_MM_DEFAULT

  if (bounds === null) {
    return {
      width: 2 * margin,
      height: 2 * margin,
      project: (point) => ({ x: point.x + margin, y: point.y + margin }),
    }
  }

  const { min, max } = bounds
  return {
    width: max.x - min.x + 2 * margin,
    height: max.y - min.y + 2 * margin,
    project: (point) => ({ x: point.x - min.x + margin, y: max.y - point.y + margin }),
  }
}
