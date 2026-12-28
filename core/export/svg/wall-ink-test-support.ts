import { createDimension } from '../../model/factories'
import type { Point, Project } from '../../model/types'
import { ringsOfPathData } from './svg-room-cut-test-support'

/** The id that starts the mark that `withPlanOrigin` adds. */
const MARK_ID = 'plan-origin'
/** Longer than an arrowhead barb, so the dimension line is the longest line of the mark. */
const MARK_LENGTH_MM = 1000

/** The project with a dimension on each floor from the plan origin, so a test can find it. */
export function withPlanOrigin(project: Project): Project {
  const floors = project.floors.map((floor) => {
    const mark = createDimension({
      id: `${MARK_ID}-${floor.id}`,
      start: { x: 0, y: 0 },
      end: { x: MARK_LENGTH_MM, y: 0 },
      offset: 0,
    })
    return { ...floor, dimensions: [...floor.dimensions, mark] }
  })
  return { ...project, floors }
}

function lineEnds(line: Element): [Point, Point] {
  const number = (name: string): number => Number(line.getAttribute(name))
  return [
    { x: number('x1'), y: number('y1') },
    { x: number('x2'), y: number('y2') },
  ]
}

const lengthOf = ([from, to]: [Point, Point]): number => Math.hypot(to.x - from.x, to.y - from.y)

/** Where the plan point (0, 0) is in an export of a project that `withPlanOrigin` marked. */
export function planOriginOf(svg: Document): Point {
  const lines = svg.querySelectorAll(`[data-node-id^="dimension:${MARK_ID}"] line`)
  const [longest] = [...lines].map(lineEnds).sort((a, b) => lengthOf(b) - lengthOf(a))
  if (longest === undefined) {
    throw new Error('expected the export of a project with a plan origin mark')
  }
  const [from, to] = longest
  return from.x < to.x ? from : to
}

/** The filled paths of the walls layer, of one floor or of all of them. */
export function wallPathsOf(svg: Document, floorId?: string): Element[] {
  return [...svg.querySelectorAll('[data-layer="walls"] path')].filter(
    (path) => floorId === undefined || path.getAttribute('data-floor-id') === floorId,
  )
}

/** The floor of each wall path, in document order. */
export function wallFloorIdsOf(svg: Document): (string | null)[] {
  return wallPathsOf(svg).map((path) => path.getAttribute('data-floor-id'))
}

/** The rings of the wall paths, in SVG units. Throws when the walls layer holds no path. */
export function wallRingsOf(svg: Document, floorId?: string): Point[][] {
  const paths = wallPathsOf(svg, floorId)
  if (paths.length === 0) {
    throw new Error('expected a filled wall path in the walls layer')
  }
  return paths
    .flatMap((path) => ringsOfPathData(path.getAttribute('d') ?? ''))
    .map((ring) => [...ring.points])
}

/** The box around the wall rings, in SVG units. */
export function wallBoxOf(svg: Document, floorId?: string) {
  const points = wallRingsOf(svg, floorId).flat()
  const xs = points.map((point) => point.x)
  const ys = points.map((point) => point.y)
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  }
}

/** Positive or negative as the edge from `from` to `to` passes the point going one way or the other. */
function windingStep(from: Point, to: Point, point: Point): number {
  const side = (to.x - from.x) * (point.y - from.y) - (point.x - from.x) * (to.y - from.y)
  if (from.y <= point.y && to.y > point.y && side > 0) return 1
  if (from.y > point.y && to.y <= point.y && side < 0) return -1
  return 0
}

/** Whether the rings fill the point by the nonzero rule. */
function filledBy(rings: readonly (readonly Point[])[], point: Point): boolean {
  const winding = rings
    .flatMap((ring) =>
      ring.map((from, index) => windingStep(from, ring[(index + 1) % ring.length]!, point)),
    )
    .reduce((sum, step) => sum + step, 0)
  return winding !== 0
}

/**
 * Whether the exported walls ink the plan point. The export must be of a project that
 * `withPlanOrigin` marked.
 */
export function wallInkAt(svg: Document, point: Point, floorId?: string): boolean {
  const origin = planOriginOf(svg)
  const onPage = { x: origin.x + point.x, y: origin.y - point.y }
  return filledBy(wallRingsOf(svg, floorId), onPage)
}

/** The points of `points` that the exported walls ink. */
export function inkedOf(svg: Document, points: readonly Point[], floorId?: string): Point[] {
  return points.filter((point) => wallInkAt(svg, point, floorId))
}

/** The points of `points` that the exported walls leave without ink. */
export function bareOf(svg: Document, points: readonly Point[], floorId?: string): Point[] {
  return points.filter((point) => !wallInkAt(svg, point, floorId))
}
