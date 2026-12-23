import { bayForm, facetLengths, type Bay } from '../../../core'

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

/** A facet of a bay with the name that the inspector gives it. */
export interface NamedBayFacet {
  /** 0 is the facet nearest the start of the host wall. */
  readonly index: number
  readonly name: string
}

const FACET_NAMES_FROM_THE_LEFT = ['Left side', 'Front', 'Right side']

function facetName(bay: Bay, place: number): string {
  return bayForm(bay) === 'bow'
    ? `Facet ${place + 1}`
    : (FACET_NAMES_FROM_THE_LEFT[place] as string)
}

/**
 * The facets of a bay from the left, named as the size fields name their lengths. The facets of a
 * bow are numbered from the left.
 */
export function facetsFromTheLeft(bay: Bay): NamedBayFacet[] {
  const fromTheStart = facetLengths(bay).map((_, index) => index)
  const fromTheLeft = leftSideEnd(bay) === 'start' ? fromTheStart : fromTheStart.reverse()
  return fromTheLeft.map((index, place) => ({ index, name: facetName(bay, place) }))
}
