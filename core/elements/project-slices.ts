import type { Floor, Project } from '../model/types'

/** Every floor through `update`. The same project when every floor came back unchanged. */
export function mapFloors(project: Project, update: (floor: Floor) => Floor): Project {
  const floors = project.floors.map(update)
  const unchanged = floors.every((floor, index) => floor === project.floors[index])
  return unchanged ? project : { ...project, floors }
}

/** The items whose id is not in `ids`. The same array when none was removed. */
export function withoutIds<Item extends { id: string }>(
  items: Item[],
  ids: ReadonlySet<string>,
): Item[] {
  const kept = items.filter((item) => !ids.has(item.id))
  return kept.length === items.length ? items : kept
}

/** The items, with `update` applied to those in `ids`. The same array when none matched. */
export function mapIds<Item extends { id: string }>(
  items: Item[],
  ids: ReadonlySet<string>,
  update: (item: Item) => Item,
): Item[] {
  return items.some((item) => ids.has(item.id))
    ? items.map((item) => (ids.has(item.id) ? update(item) : item))
    : items
}

/** The value without its own keys that hold `undefined`, so an optional field reads as absent. */
export function withoutUnsetKeys<T extends object>(value: { [K in keyof T]: T[K] | undefined }): T {
  return Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined)) as T
}
