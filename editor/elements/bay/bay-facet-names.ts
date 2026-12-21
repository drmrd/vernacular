import type { Bay } from '../../../core'

/** The end of the host wall that a side of a bay stands at. */
export type BaySideEnd = 'start' | 'end'

/**
 * The end of the host wall at the left side of a bay, for a person who stands at the host wall in
 * the room that the bay opens into and faces the front.
 */
export function leftSideEnd(bay: Pick<Bay, 'side'>): BaySideEnd {
  return bay.side === 'positive' ? 'start' : 'end'
}

/** The end of the host wall at the right side of a bay, as {@link leftSideEnd} sees it. */
export function rightSideEnd(bay: Pick<Bay, 'side'>): BaySideEnd {
  return bay.side === 'positive' ? 'end' : 'start'
}
