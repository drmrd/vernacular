import {
  effectiveWallThickness,
  elementKey,
  leftNormal,
  pathEnd,
  pathStart,
  pointsCoincide,
  shift,
  subtract,
  unit,
  type ElementSceneNode,
  type Point,
  type WallSceneNode,
} from '../../core'

const HALF = 0.5

/** Whether the element that the node stands for, or is a part of, is among the selected nodes. */
export function inSelectedElement(
  node: ElementSceneNode,
  selectedNodeIds: ReadonlySet<string> | undefined,
): boolean {
  return selectedNodeIds?.has(elementKey(node.element)) === true
}

/**
 * The ends of the walls that are parts of selected elements: a wall node that stands for a part of
 * an element, so its id is not the id of that element.
 */
function endsOfSelectedParts(
  walls: readonly WallSceneNode[],
  selectedNodeIds: ReadonlySet<string>,
): Point[] {
  return walls
    .filter(
      (wall) => wall.id !== elementKey(wall.element) && inSelectedElement(wall, selectedNodeIds),
    )
    .flatMap((wall) => [pathStart(wall.path), pathEnd(wall.path)])
}

/** The two points of the centerline of `host` where the stretch begins and ends. */
function stretchEnds(host: WallSceneNode, stretch: { from: number; to: number }): [Point, Point] {
  const start = pathStart(host.path)
  const along = unit(subtract(pathEnd(host.path), start))
  return [shift(start, along, stretch.from), shift(start, along, stretch.to)]
}

/** The face lines on the two sides of a stretch of the centerline of `host`. */
function stretchFaces(host: WallSceneNode, [from, to]: [Point, Point]): [Point, Point][] {
  const half = effectiveWallThickness(host) * HALF
  const normal = leftNormal(from, to)
  return [half, -half].map((reach) => [shift(from, normal, reach), shift(to, normal, reach)])
}

/**
 * The face lines of every open stretch that selected elements leave in a wall. A stretch belongs to
 * the selected parts that begin where it begins and end where it ends.
 */
export function selectedStretchFaces(
  walls: readonly WallSceneNode[],
  selectedNodeIds: ReadonlySet<string> | undefined,
): [Point, Point][] {
  if (selectedNodeIds === undefined) return []
  const ends = endsOfSelectedParts(walls, selectedNodeIds)
  const isEnd = (point: Point) => ends.some((end) => pointsCoincide(end, point))
  return walls.flatMap((host) =>
    (host.openStretches ?? [])
      .map((stretch) => stretchEnds(host, stretch))
      .filter(([from, to]) => isEnd(from) && isEnd(to))
      .flatMap((stretchEnd) => stretchFaces(host, stretchEnd)),
  )
}
