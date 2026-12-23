import type { Floor, Project } from '../model/types'

/** Every floor through `update`. The same project when every floor came back unchanged. */
export function mapFloors(project: Project, update: (floor: Floor) => Floor): Project {
  const floors = project.floors.map(update)
  const unchanged = floors.every((floor, index) => floor === project.floors[index])
  return unchanged ? project : { ...project, floors }
}

/** The keys of a floor whose value is always a list of items that carry an id. */
type RequiredFloorListKey = {
  [Key in keyof Floor]-?: Floor[Key] extends { id: string }[] ? Key : never
}[keyof Floor]

/** The project with one list on each floor run through `update`. A floor whose list came back as the same array stays the same object. */
export function mapFloorLists<Key extends RequiredFloorListKey>(
  project: Project,
  key: Key,
  update: (items: Floor[Key]) => Floor[Key],
): Project {
  return mapFloors(project, (floor) => {
    const items = update(floor[key])
    return items === floor[key] ? floor : { ...floor, [key]: items }
  })
}

/** The keys of a floor whose value is an optional list of items that carry an id. */
type OptionalFloorListKey = Exclude<
  {
    [Key in keyof Floor]-?: NonNullable<Floor[Key]> extends { id: string }[] ? Key : never
  }[keyof Floor],
  RequiredFloorListKey
>

/** As `mapFloorLists`, for a list that a floor may lack. A floor whose list ends up empty loses the key. */
export function mapOptionalFloorLists<Key extends OptionalFloorListKey>(
  project: Project,
  key: Key,
  update: (items: NonNullable<Floor[Key]>) => NonNullable<Floor[Key]>,
): Project {
  return mapFloors(project, (floor) => {
    const items = floor[key]
    if (items === undefined) return floor
    const updated = update(items as NonNullable<Floor[Key]>)
    if (updated === items) return floor
    return withoutUnsetKeys<Floor>({
      ...floor,
      [key]: updated.length === 0 ? undefined : updated,
    } as { [K in keyof Floor]: Floor[K] | undefined })
  })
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
