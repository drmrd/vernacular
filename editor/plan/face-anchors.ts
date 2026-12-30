import {
  isSameFace,
  midpoint,
  type FaceRun,
  type FaceSpan,
  type OutlineCorner,
  type Point,
  type WallFaceId,
} from '../../core'
import type { Band } from '../paint/finish-area-shapes'
import {
  isSamePlace,
  type FaceRectangle,
  type FaceShape,
  type FaceSize,
} from './face-diagram-geometry'
import { coversWall } from './face-runs'
import { seenAlong, seenEnds, spanWithSeenEnds, storedAlong, WALL_ENDS } from './face-side-words'
import type { NamedWall } from './finish-area-walls'
import type { Measure } from './measure-field'
import { measuredFrom } from './measured-from'

/** A wall face with the size that a person sees of it. */
export interface SeenFace {
  face: WallFaceId
  size: FaceSize
}

type SeenWidth = Pick<FaceSize, 'widthMm'>

/** One axis of a face: the end that the drawing counts from, and the length from there. */
interface FaceAxis<From extends string> {
  nearEnd: From
  lengthMm: number
}

export const acrossAxis = ({ widthMm }: SeenWidth): FaceAxis<'left' | 'right'> => ({
  nearEnd: 'left',
  lengthMm: widthMm,
})

const upAxis = ({ heightMm }: FaceSize): FaceAxis<'bottom' | 'top'> => ({
  nearEnd: 'bottom',
  lengthMm: heightMm,
})

/** The place of a measure on the drawing. */
export function placeOf<From extends string>(
  measure: Measure<From | 'center'>,
  axis: FaceAxis<From>,
): number {
  return measuredFrom(axis.nearEnd, measure, axis).mm
}

/** The measure at another place of the drawing. It is measured from where it was before. */
export function movedTo<From extends string>(
  placeMm: number,
  measure: Measure<From | 'center'>,
  axis: FaceAxis<From>,
): Measure<From | 'center'> {
  if (placeOf(measure, axis) === placeMm) return measure
  return measuredFrom(measure.from, { from: axis.nearEnd, mm: placeMm }, axis)
}

/** The corners of an outline as places on the drawing of its face. */
export function cornerPlaces(
  corners: readonly OutlineCorner[],
  { face: { side }, size }: SeenFace,
): Point[] {
  return corners.map(({ along, up }) => ({
    x: placeOf(seenAlong(side, along), acrossAxis(size)),
    y: placeOf(up, upAxis(size)),
  }))
}

/**
 * For each new place, the corner that was there before. A list of places that is one longer or
 * shorter has one corner more or less. A corner more goes by the one before it.
 */
export function cornersAt<Corner>(
  places: readonly Point[],
  corners: readonly Corner[],
  before: readonly Point[],
): (Corner | undefined)[] {
  const change = places.findIndex((place, index) => {
    const old = before[index]
    return old === undefined || !isSamePlace(place, old)
  })
  const added = places.length - corners.length
  return places.map((_, index) => corners[change === -1 || index < change ? index : index - added])
}

/** The corners at new places, each measured from where it was before. */
export function cornersMovedTo(
  places: readonly Point[],
  corners: readonly OutlineCorner[],
  seen: SeenFace,
): OutlineCorner[] {
  const { face, size } = seen
  const cornersBefore = cornersAt(places, corners, cornerPlaces(corners, seen))
  return places.flatMap(({ x, y }, index) => {
    const corner = cornersBefore[index]
    if (corner === undefined) return []
    const along = movedTo(x, seenAlong(face.side, corner.along), acrossAxis(size))
    return [{ along: storedAlong(face.side, along), up: movedTo(y, corner.up, upAxis(size)) }]
  })
}

/** The corners with one more in the middle of the edge from the last one to the first. */
export function withCornerAtEnd(
  corners: readonly OutlineCorner[],
  seen: SeenFace,
): OutlineCorner[] {
  const places = cornerPlaces(corners, seen)
  const [first, last] = [places.at(0), places.at(-1)]
  return first && last ? cornersMovedTo([...places, midpoint(last, first)], corners, seen) : []
}

/** The stretches of a run. A run on all walls has the whole of each wall that it covers. */
function spansOfRun(run: FaceRun, walls: readonly NamedWall[]): readonly FaceSpan[] {
  if (run.kind === 'faces') return run.spans
  return walls.map(({ face }) => face).filter((face) => coversWall(run, face))
}

/** The stretch that the diagram of a face edits: the first one there. */
function spanOnFace(spans: readonly FaceSpan[], face: WallFaceId): FaceSpan {
  return spans.find((span) => isSameFace(span, face)) ?? face
}

/** A face that a band covers, among the walls of the scope. */
export interface BandFace extends SeenFace {
  walls: readonly NamedWall[]
}

/** The ends of the stretch of a run that the diagram edits on a face, from the left of the face. */
export function seenStretch(
  run: FaceRun,
  { face, size, walls }: Pick<BandFace, 'face' | 'walls'> & { size: SeenWidth },
): Pick<FaceRectangle, 'fromMm' | 'toMm'> {
  const ends = seenEnds(spanOnFace(spansOfRun(run, walls), face))
  return {
    fromMm: placeOf(ends.left ?? WALL_ENDS.left, acrossAxis(size)),
    toMm: placeOf(ends.right ?? WALL_ENDS.right, acrossAxis(size)),
  }
}

/** A band as a shape on the drawing of one of its faces. */
export function bandShape(
  { run, bottom, top }: Band,
  on: BandFace,
): FaceRectangle & { kind: 'band' } {
  const { size } = on
  return {
    kind: 'band',
    ...seenStretch(run, on),
    bottomMm: placeOf(bottom, upAxis(size)),
    topMm: placeOf(top, upAxis(size)),
  }
}

/** The run with other ends on one face. A run on all walls then names each of its walls. */
function runWithEnds(
  run: FaceRun,
  { fromMm, toMm }: FaceRectangle,
  { face, size, walls }: BandFace,
): FaceRun {
  const spans = spansOfRun(run, walls)
  const span = spanOnFace(spans, face)
  const ends = seenEnds(span)
  const moved = spanWithSeenEnds(face, {
    left: movedTo(fromMm, ends.left ?? WALL_ENDS.left, acrossAxis(size)),
    right: movedTo(toMm, ends.right ?? WALL_ENDS.right, acrossAxis(size)),
  })
  return { kind: 'faces', spans: spans.map((other) => (other === span ? moved : other)) }
}

/** The band after a change of its shape on one face. Each edge is measured from where it was before. */
export function bandMovedTo(shape: FaceShape, band: Band, on: BandFace): Band {
  if (shape.kind !== 'band') return band
  const before = bandShape(band, on)
  const isAlongSame = shape.fromMm === before.fromMm && shape.toMm === before.toMm
  return {
    ...band,
    run: isAlongSame ? band.run : runWithEnds(band.run, shape, on),
    bottom: movedTo(shape.bottomMm, band.bottom, upAxis(on.size)),
    top: movedTo(shape.topMm, band.top, upAxis(on.size)),
  }
}
