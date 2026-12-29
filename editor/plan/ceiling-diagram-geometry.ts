import {
  dot,
  shift,
  subtract,
  type CeilingPoint,
  type FinishRegionPart,
  type Point,
} from '../../core'
import type { CeilingPlan, CeilingWall } from '../paint/ceiling-plan'
import {
  directionsAt,
  movedAlong,
  movedOnCeiling,
  placeBeside,
  placeOnCeiling,
  seenFromLeft,
  wallOf,
  type CeilingDrawing,
} from './ceiling-places'
import { cornersAt, seenStretch } from './face-anchors'
import {
  clamp,
  limitsAround,
  outlineHandles,
  type CornerEdit,
  type FaceHandle,
  type FaceShape,
} from './face-diagram-geometry'
import { coversWall } from './face-runs'

export type CeilingBand = Extract<FinishRegionPart, { kind: 'ceiling-band' }>
export type CeilingSide = Extract<FinishRegionPart, { kind: 'ceiling-side' }>
export type CeilingOutline = Extract<FinishRegionPart, { kind: 'ceiling-outline' }>
export type CeilingPart = CeilingBand | CeilingSide | CeilingOutline

/** Words a length in the units of the project. */
type Read = (mm: number) => string

/** The handle on the inner edge of a border beside one wall, which slides away from the wall. */
function depthHandle(
  band: CeilingBand,
  { outline, walls }: CeilingPlan,
  wall: CeilingWall,
): FaceHandle<CeilingPart> {
  const { face, name, lengthMm } = wall
  const { fromMm, toMm } = seenStretch(band.run, { face, size: { widthMm: lengthMm }, walls })
  const onWall = placeBeside(wall, { leftMm: (fromMm + toMm) / 2, inMm: 0 })
  const { intoRoom } = directionsAt(wall)
  const depthAt = (place: Point): number => dot(subtract(place, onWall), intoRoom)
  const [minMm, maxMm] = limitsAround(band.depthMm, 0, Math.max(...outline.map(depthAt)))
  return {
    id: `depth ${face.wallId} ${face.side}`,
    name: `Inner edge along ${name}`,
    at: shift(onWall, intoRoom, band.depthMm),
    slide: {
      axis: Math.abs(intoRoom.x) > Math.abs(intoRoom.y) ? 'x' : 'y',
      minMm,
      maxMm,
      valueMm: band.depthMm,
    },
    reach: (point) => shift(onWall, intoRoom, clamp(depthAt(point), minMm, maxMm)),
    shapeAt: (place) => ({ ...band, depthMm: depthAt(place) }),
  }
}

/** The handle on one end of a line, which slides along the wall that the end is on. */
function lineEndHandle(
  { point, id, withPoint }: LineEnd,
  wall: CeilingWall,
  read: Read,
): FaceHandle<CeilingPart> {
  const at = placeOnCeiling(wall, point)
  const leftMm = seenFromLeft(wall, point)
  const { right } = directionsAt(wall)
  const [minMm, maxMm] = limitsAround(leftMm, 0, wall.lengthMm)
  const leftOf = (place: Point): number => leftMm + dot(subtract(place, at), right)
  return {
    id,
    name: `End of the line on ${wall.name}, ${read(leftMm)} from the left`,
    at,
    reach: (place) => shift(at, right, clamp(leftOf(place), minMm, maxMm) - leftMm),
    shapeAt: (place) => withPoint(movedAlong(wall, point, leftOf(place))),
  }
}

interface LineEnd {
  id: string
  point: CeilingPoint
  /** The part with the end at another point. */
  withPoint: (point: CeilingPoint) => CeilingSide
}

const LINE_ENDS = ['from', 'to'] as const

/** The ends of the lines of a part, each with the part that a change of it makes. */
export function lineEndsOf(side: CeilingSide): LineEnd[] {
  const { lines } = side
  return lines.flatMap((line, index) =>
    LINE_ENDS.map((end) => ({
      id: `line-${index}-${end}`,
      point: line[end],
      withPoint: (point) => ({
        ...side,
        lines: lines.map((other) => (other === line ? { ...line, [end]: point } : other)),
      }),
    })),
  )
}

/** The handles of an outline, or none when one of its corners is measured from a lost wall. */
function cornerHandles(
  outline: CeilingOutline,
  { ceiling, size }: CeilingDrawing,
  read: Read,
): FaceHandle<CeilingPart>[] {
  const { corners } = outline
  const places = corners.flatMap((corner) => {
    const wall = wallOf(ceiling, corner)
    return wall ? [placeOnCeiling(wall, corner)] : []
  })
  if (places.length < corners.length) return []
  const cornersFor = (moved: readonly Point[]): CeilingPoint[] => {
    const before = cornersAt(moved, corners, places)
    return moved.flatMap((place, index) => {
      const corner = before[index]
      const wall = corner && wallOf(ceiling, corner)
      return wall ? [movedOnCeiling(wall, corner, place)] : []
    })
  }
  const partFor = (shape: FaceShape): CeilingPart =>
    shape.kind === 'outline' ? { ...outline, corners: cornersFor(shape.corners) } : outline
  const editFor = (edit: CornerEdit): CornerEdit<CeilingPart> => ({
    ...edit,
    shape: partFor(edit.shape),
  })
  const placeWords = ({ x, y }: Point): string =>
    `${read(x)} from the left, ${read(y)} from the bottom`
  return outlineHandles(places, size, placeWords).map(({ shapeAt, added, removed, ...handle }) => ({
    ...handle,
    shapeAt: (place) => partFor(shapeAt(place)),
    ...(added && { added: editFor(added) }),
    ...(removed && { removed: editFor(removed) }),
  }))
}

/** The handles of a part of a ceiling in the order in which they take focus. */
export function ceilingHandlesOf(
  part: CeilingPart,
  drawing: CeilingDrawing,
  read: Read,
): FaceHandle<CeilingPart>[] {
  const { ceiling } = drawing
  if (part.kind === 'ceiling-outline') return cornerHandles(part, drawing, read)
  if (part.kind === 'ceiling-band') {
    return ceiling.walls
      .filter(({ face }) => coversWall(part.run, face))
      .map((wall) => depthHandle(part, ceiling, wall))
  }
  return lineEndsOf(part).flatMap((end) => {
    const wall = wallOf(ceiling, end.point)
    return wall ? [lineEndHandle(end, wall, read)] : []
  })
}
