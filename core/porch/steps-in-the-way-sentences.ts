import type { HouseSolidKind } from './house-solids'

/** What a person calls each part of the house that steps cannot run through. */
export const HOUSE_SOLID_NAMES: Readonly<Record<HouseSolidKind, string>> = {
  bay: 'a bay window',
  wall: 'a wall of the house',
  chimney: 'a chimney',
}

/** Why steps are refused on an edge where the house leaves them no place. */
export function stepsInTheWaySentence(kind: HouseSolidKind): string {
  return `The steps would run into ${HOUSE_SOLID_NAMES[kind]}, and this edge has no other place for them`
}
