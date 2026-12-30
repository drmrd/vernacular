import { describe, expect, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import { createFloor, createWall } from '../model/factories'
import type { Floor, Project } from '../model/types'
import { NO_CHANGES, type ProjectPart } from './change-set'
import { changesBetween } from './changes-between'
import { boxRoof } from './testing/box-roof'
import { listed, listing } from './testing/listed-changes'
import { schemaFixture } from './testing/schema-fixture'

const ORIGIN = { x: 0, y: 0 }
const SOUTH = createWall(ORIGIN, { x: 4000, y: 0 }, { id: 'south' })
const NORTH = createWall({ x: 0, y: 3000 }, { x: 4000, y: 3000 }, { id: 'north' })
const EAST = createWall({ x: 4000, y: 0 }, { x: 4000, y: 3000 }, { id: 'east' })
const GROUND = createFloor('Ground', { id: 'ground', walls: [SOUTH, NORTH] })

function between(before: Partial<Project>, after: Partial<Project>) {
  return listed(changesBetween(before, after, BUILTIN_ELEMENT_KINDS))
}

function required<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('the fixture lacks a part that the test needs')
  return value
}

/** A copy of each part with new objects and the same content. */
const EQUAL_COPIES: Record<ProjectPart, (project: Project) => Partial<Project>> = {
  meta: (project) => ({ meta: { ...project.meta } }),
  roomRecords: (project) => ({ roomRecords: [...required(project.roomRecords)] }),
  finishRegions: (project) => ({ finishRegions: [...required(project.finishRegions)] }),
  palettes: (project) => ({ palettes: [...required(project.palettes)] }),
  paint: (project) => ({ paint: { ...required(project.paint) } }),
  site: (project) => ({ site: { ...required(project.site) } }),
  environmentScenes: (project) => ({ environmentScenes: [...required(project.environmentScenes)] }),
  openingLight: (project) => ({ openingLight: { ...required(project.openingLight) } }),
  extensions: (project) => ({ extensions: { ...required(project.extensions) } }),
}

describe('changesBetween on documents with equal content', () => {
  it('lists nothing for a floor that is a new object with the same fields and lists', () => {
    expect(
      changesBetween({ floors: [GROUND] }, { floors: [{ ...GROUND }] }, BUILTIN_ELEMENT_KINDS),
    ).toEqual(NO_CHANGES)
  })

  it('lists nothing for an element that is a new object with the same fields, points included', () => {
    const copy = { ...SOUTH, start: { ...SOUTH.start }, end: { ...SOUTH.end } }

    expect(
      between({ floors: [GROUND] }, { floors: [{ ...GROUND, walls: [copy, NORTH] }] }),
    ).toEqual(listing())
  })

  it('lists nothing for a new extensions record with the same keys and identical values', () => {
    const shared = { note: 'kept' }
    const before: Floor = { ...GROUND, extensions: { probe: shared } }
    const after: Floor = { ...before, extensions: { probe: shared } }

    expect(
      changesBetween({ floors: [before] }, { floors: [after] }, BUILTIN_ELEMENT_KINDS),
    ).toEqual(NO_CHANGES)
  })

  it('lists nothing for a floor whose extensions are an equal copy at every depth', () => {
    const before: Floor = { ...GROUND, extensions: { probe: { value: 1 } } }
    const after: Floor = { ...GROUND, extensions: { probe: { value: 1 } } }

    expect(between({ floors: [before] }, { floors: [after] })).toEqual(listing())
  })

  it('lists a floor when a value deep in its extensions differs', () => {
    const before: Floor = { ...GROUND, extensions: { probe: { value: 1 } } }
    const after: Floor = { ...GROUND, extensions: { probe: { value: 2 } } }

    expect(between({ floors: [before] }, { floors: [after] })).toEqual(
      listing({ floorsChanged: ['ground'] }),
    )
  })

  it('lists a wall whose extensions hold another date, because dates compare by identity', () => {
    const before = { ...SOUTH, extensions: { seen: new Date(0) } }
    const after = { ...SOUTH, extensions: { seen: new Date(1) } }

    expect(
      between(
        { floors: [{ ...GROUND, walls: [before, NORTH] }] },
        { floors: [{ ...GROUND, walls: [after, NORTH] }] },
      ),
    ).toEqual(listing({ changed: ['wall:south'] }))
  })

  it('lists the extensions part when it holds another date', () => {
    expect(
      between({ extensions: { seen: new Date(0) } }, { extensions: { seen: new Date(1) } }),
    ).toEqual(listing({ parts: ['extensions'] }))
  })

  it('lists nothing for lists that are absent in one document and empty in the other', () => {
    const withEmptyRoofs: Floor = { ...GROUND, roofs: [] }

    expect(between({ floors: [GROUND] }, { floors: [withEmptyRoofs] })).toEqual(listing())
    expect(between({}, { chimneys: [] })).toEqual(listing())
    expect(between({ chimneys: [] }, {})).toEqual(listing())
  })

  it('lists nothing for a key that no kind names when it holds the same items in a new array', () => {
    const bay = { id: 'bay-1' }
    const before = { ...GROUND, bays: [bay] } as Floor
    const after = { ...GROUND, bays: [bay] } as Floor

    expect(between({ floors: [before] }, { floors: [after] })).toEqual(listing())
  })

  it('lists an element that another object stands for, and not the floor that holds it', () => {
    const longer = { ...SOUTH, end: { x: 5000, y: 0 } }
    const after: Floor = { ...GROUND, walls: [longer, NORTH] }

    expect(between({ floors: [GROUND] }, { floors: [after] })).toEqual(
      listing({ changed: ['wall:south'] }),
    )
  })

  it('lists only the removed element when the first one goes and the others keep their order', () => {
    const before: Floor = { ...GROUND, walls: [SOUTH, NORTH, EAST] }
    const after: Floor = { ...GROUND, walls: [NORTH, EAST] }

    expect(between({ floors: [before] }, { floors: [after] })).toEqual(
      listing({ removed: ['wall:south'] }),
    )
  })

  it('lists only the created element when it is put in front of the others', () => {
    const before: Floor = { ...GROUND, walls: [NORTH, EAST] }
    const after: Floor = { ...GROUND, walls: [SOUTH, NORTH, EAST] }

    expect(between({ floors: [before] }, { floors: [after] })).toEqual(
      listing({ created: ['wall:south'] }),
    )
  })

  it('lists an object that a list holds twice, against once, as changed one time', () => {
    const before: Floor = { ...GROUND, walls: [SOUTH, NORTH] }
    const after: Floor = { ...GROUND, walls: [SOUTH, NORTH, SOUTH] }

    expect(between({ floors: [before] }, { floors: [after] })).toEqual(
      listing({ changed: ['wall:south'] }),
    )
  })

  it('lists a new object of an element that moves to another floor as changed once', () => {
    const attic = createFloor('Attic', { id: 'attic' })
    const moved = { ...SOUTH, end: { x: 4500, y: 0 } }
    const before = { floors: [GROUND, attic] }
    const after = {
      floors: [
        { ...GROUND, walls: [NORTH] },
        { ...attic, walls: [moved] },
      ],
    }

    expect(between(before, after)).toEqual(listing({ changed: ['wall:south'] }))
  })

  it('lists nothing for a floor with a roof list when the same roof object stays', () => {
    const roof = boxRoof('roof')
    const floor: Floor = { ...GROUND, roofs: [roof] }

    expect(between({ floors: [floor] }, { floors: [{ ...floor, roofs: [roof] }] })).toEqual(
      listing(),
    )
  })

  it.each(Object.keys(EQUAL_COPIES) as ProjectPart[])(
    'lists nothing for a new %s with the same content',
    (part) => {
      const project = schemaFixture()

      expect(between(project, { ...project, ...EQUAL_COPIES[part](project) })).toEqual(listing())
    },
  )
})

describe('changesBetween on the kind of a nested value', () => {
  it('lists the extensions part when a list in it becomes a record with the same index keys', () => {
    const list = [1]

    expect(between({ extensions: { held: list } }, { extensions: { held: { ...list } } })).toEqual(
      listing({ parts: ['extensions'] }),
    )
  })

  it('lists nothing for the extensions part when it holds an equal record with no prototype', () => {
    const bare = () => Object.assign(Object.create(null) as object, { value: 1 })

    expect(between({ extensions: { held: bare() } }, { extensions: { held: bare() } })).toEqual(
      listing(),
    )
  })
})
