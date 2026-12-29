import type { AlongRef, FaceSpan, WallFaceId } from '../../core'

/** A distance along a wall as a person who faces it sees it. From the middle, a value below zero is
 *  toward the left. */
export interface SeenAlong {
  from: 'left' | 'right' | 'center'
  mm: number
}

/** The two ends of a span as a person who faces the wall sees them. */
export interface SeenEnds {
  left: SeenAlong | undefined
  right: SeenAlong | undefined
}

type Side = WallFaceId['side']

/** A person who faces the `left` side of a wall has its end on the left. */
function runsLeftToRight(side: Side): boolean {
  return side === 'right'
}

function middleMm(side: Side, mm: number): number {
  return runsLeftToRight(side) ? mm : 0 - mm
}

function seenAlong(side: Side, { from, mm }: AlongRef): SeenAlong {
  if (from === 'center') return { from, mm: middleMm(side, mm) }
  return { from: (from === 'start') === runsLeftToRight(side) ? 'left' : 'right', mm }
}

function storedAlong(side: Side, { from, mm }: SeenAlong): AlongRef {
  if (from === 'center') return { from, mm: middleMm(side, mm) }
  return { from: (from === 'left') === runsLeftToRight(side) ? 'start' : 'end', mm }
}

/** An absent end is the end of the wall. */
export function seenEnds({ side, from, to }: FaceSpan): SeenEnds {
  const first = from && seenAlong(side, from)
  const last = to && seenAlong(side, to)
  return runsLeftToRight(side) ? { left: first, right: last } : { left: last, right: first }
}

export function spanWithSeenEnds(
  { wallId, side }: WallFaceId,
  { left, right }: SeenEnds,
): FaceSpan {
  const [first, last] = runsLeftToRight(side) ? [left, right] : [right, left]
  return {
    wallId,
    side,
    ...(first && { from: storedAlong(side, first) }),
    ...(last && { to: storedAlong(side, last) }),
  }
}
