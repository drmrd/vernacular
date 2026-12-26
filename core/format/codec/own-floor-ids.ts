import type { Floor, Project } from '../../model/types'

/** The number after the id of the first floor that repeats it: `floor-ground-2`. */
const FIRST_REPEAT_NUMBER = 2

/** A project whose floors have different ids, and whether a floor needed a new id for that. */
export interface OwnFloorIds {
  readonly project: Project
  readonly floorIdsReplaced: boolean
}

function freeIdFrom(id: string, taken: ReadonlySet<string>): string {
  let number = FIRST_REPEAT_NUMBER
  while (taken.has(`${id}-${number}`)) {
    number += 1
  }
  return `${id}-${number}`
}

/**
 * Gives each floor that repeats the id of an earlier floor an id of its own, since every lookup and
 * command names a floor by its id alone. The first floor keeps the id, so what refers to the id
 * refers to that floor. The new ids follow from the document, so each read of one file gives the
 * same ids.
 */
export function withOwnFloorIds(project: Project): OwnFloorIds {
  const taken = new Set(project.floors.map(({ id }) => id))
  if (taken.size === project.floors.length) {
    return { project, floorIdsReplaced: false }
  }
  const kept = new Set<string>()
  const floors = project.floors.map((floor): Floor => {
    if (!kept.has(floor.id)) {
      kept.add(floor.id)
      return floor
    }
    const id = freeIdFrom(floor.id, taken)
    taken.add(id)
    return { ...floor, id }
  })
  return { project: { ...project, floors }, floorIdsReplaced: true }
}
