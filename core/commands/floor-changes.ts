import type { Floor } from '../model/types'
import type { IdChanges } from './change-set'
import { idChanges } from './id-changes'
import type { ListPair } from './id-changes'
import { sameContentAtEveryDepth, sameFields } from './same-content'

/** One floor as it is in the document before a change and in the document after it. */
export interface FloorPair {
  readonly before: Floor | undefined
  readonly after: Floor | undefined
}

/** The floors that differ in their place or in a field of their own, which is any key not in `lists`. */
export function floorChanges(floors: ListPair<Floor>, lists: ReadonlySet<string>): IdChanges {
  const ownFields = (floor: Floor): object =>
    Object.fromEntries(Object.entries(floor).filter(([key]) => !lists.has(key)))
  return idChanges(
    [floors],
    (one, other) =>
      one === other || sameFields(ownFields(one), ownFields(other), sameContentAtEveryDepth),
  )
}

/** Each floor of one document with the floor of the same id in the other. */
export function floorPairs({ before, after }: ListPair<Floor>): readonly FloorPair[] {
  const floorsBefore = floorsByOccurrence(before)
  const floorsAfter = floorsByOccurrence(after)
  const keys = new Set([...floorsBefore.keys(), ...floorsAfter.keys()])
  return [...keys].map((key) => ({ before: floorsBefore.get(key), after: floorsAfter.get(key) }))
}

/** A loaded document can hold two floors of one id, so the first and the second have their own key. */
function floorsByOccurrence(floors: readonly Floor[]): ReadonlyMap<string, Floor> {
  const occurrences = new Map<string, number>()
  return new Map(
    floors.map((floor) => {
      const earlier = occurrences.get(floor.id) ?? 0
      occurrences.set(floor.id, earlier + 1)
      return [`${earlier}:${floor.id}`, floor]
    }),
  )
}
