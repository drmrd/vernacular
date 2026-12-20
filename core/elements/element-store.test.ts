import { describe, expect, expectTypeOf, it } from 'vitest'
import { FIXTURE_IDS, createExtensionsFixture } from '../commands/testing/extensions-fixture'
import type { Floor, Project } from '../model/types'
import { BUILTIN_ELEMENT_KINDS } from './builtin-kinds'
import type { ElementStore, FloorListKey } from './element-store'

const ids = FIXTURE_IDS

/** Each kind with stored elements, its list, and the ids that the list holds in the fixture. */
const STORES: readonly (readonly [kind: string, store: ElementStore, ids: readonly string[]])[] = [
  ['wall', { floorList: 'walls' }, [ids.mainWall, ids.sideWall]],
  ['opening', { floorList: 'openings' }, [ids.mainOpening, ids.sideOpening]],
  ['dimension', { floorList: 'dimensions' }, [ids.mainDimension, ids.spareDimension]],
  ['furniture', { floorList: 'furniture' }, [ids.furniture]],
  ['underlay', { floorList: 'underlays' }, [ids.mainUnderlay, ids.spareUnderlay]],
  ['roof', { floorList: 'roofs' }, [ids.mainRoof, ids.spareRoof]],
  ['porch', { floorList: 'porches' }, [ids.mainPorch, ids.sparePorch]],
  ['bay', { floorList: 'bays' }, [ids.mainBay, ids.spareBay]],
  ['stair', { projectList: 'stairs' }, [ids.mainStair, ids.spareStair]],
  ['chimney', { projectList: 'chimneys' }, [ids.mainChimney, ids.spareChimney]],
]

/** The keys of `Owner` that hold a list of items with an id, optional keys included. */
type IdListKey<Owner> = {
  [Key in keyof Owner]-?: NonNullable<Owner[Key]> extends readonly { id: string }[] ? Key : never
}[keyof Owner]

function idsIn(project: Project, store: ElementStore): string[] {
  const items: readonly { id: string }[] =
    'floorList' in store
      ? project.floors.flatMap((floor): readonly { id: string }[] => floor[store.floorList] ?? [])
      : (project[store.projectList] ?? [])
  return items.map((item) => item.id)
}

/** The store of a kind of the registry; fails for a kind that has none. */
function storeOf(kindId: string): ElementStore {
  const store = BUILTIN_ELEMENT_KINDS.kind(kindId)?.store
  if (store === undefined) throw new Error(`expected the ${kindId} kind to name its list`)
  return store
}

describe('the list that a kind names for its elements', () => {
  it.each(STORES)('is that of the %s kind', (kindId, store, elementIds) => {
    expect(storeOf(kindId)).toEqual(store)
    expect(idsIn(createExtensionsFixture(), storeOf(kindId))).toEqual(elementIds)
  })

  it('is absent for rooms, which are derived, and for no other kind', () => {
    const withoutStore = BUILTIN_ELEMENT_KINDS.kinds.filter((kind) => kind.store === undefined)

    expect(withoutStore.map((kind) => kind.id)).toEqual(['room'])
  })

  it('is the list of no other kind', () => {
    const lists = STORES.map(([kindId]) => JSON.stringify(storeOf(kindId)))

    expect(new Set(lists).size).toBe(STORES.length)
  })

  it('can be each list of a floor whose items have an id', () => {
    expectTypeOf<FloorListKey>().toEqualTypeOf<IdListKey<Floor>>()
  })
})
