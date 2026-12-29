import {
  distance,
  midpoint,
  nearestPointOnSegment,
  translatePoint,
  type FacePolygon,
  type Point,
} from '../../core'

/** The size of a wall face in millimeters, from its left end on the floor. */
export interface FaceSize {
  widthMm: number
  heightMm: number
}

/** An upright rectangle in face millimeters, such as a door or a window. */
export interface FaceRectangle {
  fromMm: number
  toMm: number
  bottomMm: number
  topMm: number
}

interface BandShape extends FaceRectangle {
  kind: 'band'
}

/** A part of a finish region, resolved to face millimeters. */
export type FaceShape = BandShape | { kind: 'outline'; corners: readonly Point[] }

/** What a dragged handle can snap to. */
export interface SnapTargets {
  face: FaceSize
  openings: readonly FaceRectangle[]
  others: readonly FacePolygon[]
}

type Axis = 'x' | 'y'

/** A corner added or removed: the outline it leaves, the handle to focus next, and what to say. */
export interface CornerEdit<Shape = FaceShape> {
  shape: Shape
  focusId: string
  announcement: string
}

/** A place on the drawing that moves an edge or a corner of the shape. */
export interface FaceHandle<Shape = FaceShape> {
  id: string
  name: string
  at: Point
  /** For the edge of a band, which slides along one axis between two limits. Its value is its place
   *  on that axis, unless another one is given. */
  slide?: { axis: Axis; minMm: number; maxMm: number; valueMm?: number }
  /** The nearest place to the point that the handle may go to. */
  reach: (point: Point) => Point
  /** The shape with the handle at a place that it may go to. */
  shapeAt: (place: Point) => Shape
  /** For the edge of an outline: the outline with a corner more, in the middle of the edge. */
  added?: CornerEdit<Shape>
  /** For the corner of an outline that can spare it: the outline without the corner. */
  removed?: CornerEdit<Shape>
}

export const FEWEST_CORNERS = 3

/** What the keys do on the handles of a shape, for a screen reader. */
export const KEYS_DESCRIPTION = {
  band: 'Arrow keys move it, with Shift by more',
  outline:
    'Arrow keys move it, with Shift by more. Enter on an edge adds a corner, and Delete removes a corner',
}

export function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high)
}

export const isSamePlace = (one: Point, other: Point): boolean =>
  one.x === other.x && one.y === other.y

/**
 * The limits widened to a place that already lies past them, as after a wall is shortened. A move
 * then never goes farther out, and a move along the other axis changes nothing on this one.
 */
export function limitsAround(place: number, low: number, high: number): [number, number] {
  return [Math.min(place, low), Math.max(place, high)]
}

/** The corners of an upright rectangle, around it from its lower left. */
export function cornersOfRectangle({ fromMm, toMm, bottomMm, topMm }: FaceRectangle): Point[] {
  return [
    { x: fromMm, y: bottomMm },
    { x: toMm, y: bottomMm },
    { x: toMm, y: topMm },
    { x: fromMm, y: topMm },
  ]
}

function cornersOfFace({ widthMm, heightMm }: FaceSize): Point[] {
  return cornersOfRectangle({ fromMm: 0, toMm: widthMm, bottomMm: 0, topMm: heightMm })
}

/** The corners of a shape, around it. */
export function cornersOfShape(shape: FaceShape): FacePolygon {
  return shape.kind === 'band' ? cornersOfRectangle(shape) : shape.corners
}

/** The path of an SVG drawing through some polygons, with the floor at the bottom. */
export function pathOfPolygons(polygons: readonly FacePolygon[], { heightMm }: FaceSize): string {
  return polygons
    .map((polygon) => `M${polygon.map(({ x, y }) => `${x} ${heightMm - y}`).join('L')}Z`)
    .join('')
}

function nearestOnEdges(point: Point, polygon: FacePolygon): Point[] {
  return polygon.map((corner, index) =>
    nearestPointOnSegment(point, polygon.at(index - 1) ?? corner, corner),
  )
}

/** The openings and the other areas, each as the corners around it. */
function outlinesOf({ openings, others }: SnapTargets): FacePolygon[] {
  return [...openings.map(cornersOfRectangle), ...others]
}

/** The place nearest to the point, when that is within the reach, and else the point itself. */
function nearestWithin(point: Point, places: readonly Point[], reachMm: number): Point {
  const nearest = places.reduce((best, place) =>
    distance(place, point) < distance(best, point) ? place : best,
  )
  return distance(nearest, point) <= reachMm ? nearest : point
}

/**
 * The point moved to the nearest place on the outline of an opening or of another area, or to the
 * nearest corner of the face, when that is within the reach.
 */
export function snappedPoint(point: Point, targets: SnapTargets, reachMm: number): Point {
  const places = [
    ...cornersOfFace(targets.face),
    ...outlinesOf(targets).flatMap((outline) => nearestOnEdges(point, outline)),
  ]
  return nearestWithin(point, places, reachMm)
}

/**
 * The point moved along one axis until it is level with a corner of the face, of an opening, or of
 * another area. The whole edge of a band snaps this way, wherever along it the target lies.
 */
function snappedAlong(
  point: Point,
  { axis, targets }: { axis: Axis; targets: SnapTargets },
  reachMm: number,
): Point {
  const level = [cornersOfFace(targets.face), ...outlinesOf(targets)]
    .flat()
    .map((corner) => ({ ...point, [axis]: corner[axis] }))
  return nearestWithin(point, level, reachMm)
}

/** The place where a handle that is dragged to the point goes. */
export function snappedPlace(
  { slide, reach }: Pick<FaceHandle, 'slide' | 'reach'>,
  { point, targets }: { point: Point; targets: SnapTargets },
  reachMm: number,
): Point {
  return reach(
    slide
      ? snappedAlong(point, { axis: slide.axis, targets }, reachMm)
      : snappedPoint(point, targets, reachMm),
  )
}

function bandHandles(band: BandShape, { widthMm, heightMm }: FaceSize): FaceHandle[] {
  const { fromMm, toMm, bottomMm, topMm } = band
  const middle = midpoint({ x: fromMm, y: bottomMm }, { x: toMm, y: topMm })
  const edges = [
    { id: 'Bottom', axis: 'y', field: 'bottomMm', minMm: 0, maxMm: Math.min(topMm, heightMm) },
    { id: 'Top', axis: 'y', field: 'topMm', minMm: Math.max(bottomMm, 0), maxMm: heightMm },
    { id: 'Left', axis: 'x', field: 'fromMm', minMm: 0, maxMm: Math.min(toMm, widthMm) },
    { id: 'Right', axis: 'x', field: 'toMm', minMm: Math.max(fromMm, 0), maxMm: widthMm },
  ] as const
  return edges.map(({ id, axis, field, ...limits }) => {
    const [minMm, maxMm] = limitsAround(band[field], limits.minMm, limits.maxMm)
    return {
      id,
      name: `${id} edge`,
      at: { ...middle, [axis]: band[field] },
      slide: { axis, minMm, maxMm },
      reach: (point) => ({ ...middle, [axis]: clamp(point[axis], minMm, maxMm) }),
      shapeAt: (place) => ({ ...band, [field]: place[axis] }),
    }
  })
}

/** How the listed corners of an outline move together, so that none of them goes farther out of the face. */
function cornerMoves(
  corners: readonly Point[],
  { indices, at }: { indices: readonly number[]; at: Point },
  face: FaceSize,
): Pick<FaceHandle, 'at' | 'reach' | 'shapeAt'> {
  const moved = corners.filter((_, index) => indices.includes(index))
  const along = (axis: Axis, value: number, extentMm: number): number => {
    const values = moved.map((corner) => corner[axis])
    const low = at[axis] - Math.min(...values)
    const high = at[axis] + extentMm - Math.max(...values)
    return clamp(value, ...limitsAround(at[axis], low, high))
  }
  return {
    at,
    reach: ({ x, y }) => ({ x: along('x', x, face.widthMm), y: along('y', y, face.heightMm) }),
    shapeAt: (place) => {
      const delta = { x: place.x - at.x, y: place.y - at.y }
      return {
        kind: 'outline',
        corners: corners.map((corner, index) =>
          indices.includes(index) ? translatePoint(corner, delta) : corner,
        ),
      }
    },
  }
}

const cornerId = (index: number): string => `corner-${index}`

function withCornerAfter(corners: readonly Point[], index: number, corner: Point): CornerEdit {
  const added = index + 1
  return {
    shape: {
      kind: 'outline',
      corners: [...corners.slice(0, added), corner, ...corners.slice(added)],
    },
    focusId: cornerId(added),
    announcement: `Corner ${added + 1} added, ${corners.length + 1} corners`,
  }
}

function withoutCorner(corners: readonly Point[], index: number): CornerEdit {
  const left = corners.filter((_, other) => other !== index)
  return {
    shape: { kind: 'outline', corners: left },
    focusId: cornerId((index === 0 ? left.length : index) - 1),
    announcement: `Corner ${index + 1} removed, ${left.length} corners left`,
  }
}

/** The handles of the corners and the edges of an outline. `placeWords` says where a corner is. */
export function outlineHandles(
  corners: readonly Point[],
  face: FaceSize,
  placeWords: (corner: Point) => string,
): FaceHandle[] {
  const count = corners.length
  return corners.flatMap((corner, index) => {
    const next = (index + 1) % count
    const middle = midpoint(corner, corners[next] ?? corner)
    return [
      {
        id: cornerId(index),
        name: `Corner ${index + 1} of ${count}, ${placeWords(corner)}`,
        ...cornerMoves(corners, { indices: [index], at: corner }, face),
        ...(count > FEWEST_CORNERS && { removed: withoutCorner(corners, index) }),
      },
      {
        id: `edge-${index}`,
        name: `Edge from corner ${index + 1} to corner ${next + 1}`,
        ...cornerMoves(corners, { indices: [index, next], at: middle }, face),
        added: withCornerAfter(corners, index, middle),
      },
    ]
  })
}

/** The handles of a shape in the order in which they take focus. `read` words a length. */
export function handlesOf(
  shape: FaceShape,
  face: FaceSize,
  read: (mm: number) => string,
): FaceHandle[] {
  const placeWords = ({ x, y }: Point): string =>
    `${read(x)} from the left, ${read(y)} above the floor`
  return shape.kind === 'band'
    ? bandHandles(shape, face)
    : outlineHandles(shape.corners, face, placeWords)
}
