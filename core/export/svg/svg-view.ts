import type { PlacedPlanPrimitive } from '../../elements/plan-primitive'
import { dimensionGeometry } from '../../geometry/dimension'
import { planBoundsOf, type PlanBounds } from '../../geometry/plan-bounds'
import type { Point } from '../../model/types'
import { openingFootprint } from '../../topology/openings'
import { openingProjectionBox } from '../../scene/opening-projection'
import type { SceneGraph } from '../../scene/scene-graph'
import { type FloorWallCut, wallCutsByFloor } from '../../scene/wall-cut-of-floor'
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

/** Everything the plan SVG draws. */
interface PlanContent {
  readonly graph: SceneGraph
  /** The wall cuts of the floors of `graph`. */
  readonly walls: readonly FloorWallCut[]
  readonly drawn: readonly PlacedPlanPrimitive[]
  readonly labels: readonly SvgPlanLabel[]
}

/** Collect the points that bound the plan SVG's shapes and lines, across all geometry sources. */
function drawnPlanPoints({ graph, walls, drawn }: PlanContent): Point[] {
  const points = walls.flatMap(({ solid }) => solid.flat())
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
 * The content bounds of everything the plan SVG draws: the rings of the cut
 * walls, room polygons, opening footprints and the boxes of projecting
 * windows, dimension geometry, every point of every drawn element primitive,
 * and the given lines of text. null for an empty plan.
 */
export function planContentBounds(
  graph: SceneGraph,
  drawn: readonly PlacedPlanPrimitive[],
  labels: readonly SvgPlanLabel[] = [],
): PlanBounds | null {
  return boundsOfPlanContent({ graph, walls: wallCutsByFloor(graph), drawn, labels })
}

/** `planContentBounds` for a caller that has the wall cuts of the graph already. */
export function boundsOfPlanContent(content: PlanContent): PlanBounds | null {
  const labelCorners = content.labels.map(svgPlanLabelBounds).flatMap(({ min, max }) => [min, max])
  return planBoundsOf([...drawnPlanPoints(content), ...labelCorners])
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
