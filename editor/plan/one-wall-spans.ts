import { isSameFace, type AlongRef, type FaceSpan, type ScopeFace } from '../../core'
import { neighborsAround, wrapSpans } from '../paint/finish-area-shapes'
import { seenEnds, spanWithSeenEnds } from './face-side-words'

/** Spans that belong to one wall, as those of an accent panel or of a wrap around the corners. */
export interface OneWallSpans<Wall extends ScopeFace> {
  /** Absent when the one wall that the span is on is not in the list. */
  wall: Wall | undefined
  /** The same spans on another wall, as a person who faces it sees them. */
  movedTo: (wall: ScopeFace) => FaceSpan[]
}

function isSameAlong(one: AlongRef | undefined, other: AlongRef | undefined): boolean {
  return one?.from === other?.from && one?.mm === other?.mm
}

function isSameSpan(one: FaceSpan, other: FaceSpan): boolean {
  return (
    isSameFace(one, other) && isSameAlong(one.from, other.from) && isSameAlong(one.to, other.to)
  )
}

function wrapWidths(wall: ScopeFace, spans: readonly FaceSpan[]): (number | undefined)[] {
  return neighborsAround(wall).map((neighbor) => {
    const strip = neighbor && spans.find((span) => isSameFace(span, neighbor.face))
    return (strip?.from ?? strip?.to)?.mm
  })
}

function isWrapAround(wall: ScopeFace, spans: readonly FaceSpan[]): boolean {
  const wrap = wrapSpans(wall, wrapWidths(wall, spans))
  return (
    wrap.length === spans.length &&
    wrap.every((expected) => spans.some((span) => isSameSpan(span, expected)))
  )
}

/**
 * The one wall that the spans belong to, or undefined for spans on walls that are chosen one by one.
 * A single whole wall is such a choice too.
 */
export function oneWallSpans<Wall extends ScopeFace>(
  spans: readonly FaceSpan[],
  walls: readonly Wall[],
): OneWallSpans<Wall> | undefined {
  const [first] = spans
  if (first === undefined) return undefined
  if (spans.length > 1) {
    const wall = walls.find((candidate) => isWrapAround(candidate, spans))
    return wall && { wall, movedTo: (next) => wrapSpans(next, wrapWidths(wall, spans)) }
  }
  if (first.from === undefined && first.to === undefined) return undefined
  return {
    wall: walls.find(({ face }) => isSameFace(face, first)),
    movedTo: ({ face }) => [spanWithSeenEnds(face, seenEnds(first))],
  }
}
