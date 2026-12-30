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

/** The ends of the wall, which an absent end of a span stands for. */
export const WALL_ENDS: Record<'left' | 'right', SeenAlong> = {
  left: { from: 'left', mm: 0 },
  right: { from: 'right', mm: 0 },
}

/** The distance from the left edge of the visible part of a face to a distance along its wall. */
export function seenFromLeftMm(
  side: Side,
  { fromMm, toMm }: { fromMm: number; toMm: number },
  alongMm: number,
): number {
  return runsLeftToRight(side) ? alongMm - fromMm : toMm - alongMm
}

function middleMm(side: Side, mm: number): number {
  return runsLeftToRight(side) ? mm : 0 - mm
}

export function seenAlong(side: Side, { from, mm }: AlongRef): SeenAlong {
  if (from === 'center') return { from, mm: middleMm(side, mm) }
  return { from: (from === 'start') === runsLeftToRight(side) ? 'left' : 'right', mm }
}

/** The place along the wall of a side, as it is stored. */
export function storedAlong(side: Side, { from, mm }: SeenAlong): AlongRef {
  if (from === 'center') return { from, mm: middleMm(side, mm) }
  return { from: (from === 'left') === runsLeftToRight(side) ? 'start' : 'end', mm }
}

/** An absent end is the end of the wall. */
export function seenEnds({ side, from, to }: FaceSpan): SeenEnds {
  const first = from && seenAlong(side, from)
  const last = to && seenAlong(side, to)
  return runsLeftToRight(side) ? { left: first, right: last } : { left: last, right: first }
}

function isAtWallEnd({ from, mm }: AlongRef, wallEnd: 'start' | 'end'): boolean {
  return from === wallEnd && mm === 0
}

/** An end that is at its own end of the wall is left out, so that a whole wall has one form. */
export function spanWithSeenEnds(
  { wallId, side }: WallFaceId,
  { left, right }: SeenEnds,
): FaceSpan {
  const [first, last] = runsLeftToRight(side) ? [left, right] : [right, left]
  const from = first && storedAlong(side, first)
  const to = last && storedAlong(side, last)
  return {
    wallId,
    side,
    ...(from && !isAtWallEnd(from, 'start') && { from }),
    ...(to && !isAtWallEnd(to, 'end') && { to }),
  }
}
