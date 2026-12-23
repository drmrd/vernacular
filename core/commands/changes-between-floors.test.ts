import { describe, expect, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import {
  createChimney,
  createDimension,
  createFloor,
  createStair,
  createWall,
} from '../model/factories'
import type { Chimney, Floor, Project, Stair, Wall } from '../model/types'
import { changesBetween } from './changes-between'
import { listed, listing, type ListedChanges } from './testing/listed-changes'

const ORIGIN = { x: 0, y: 0 }
const SOUTH = createWall(ORIGIN, { x: 4000, y: 0 }, { id: 'south' })
const NORTH = createWall({ x: 0, y: 3000 }, { x: 4000, y: 3000 }, { id: 'north' })
const ATTIC_WALL = createWall(ORIGIN, { x: 0, y: 2000 }, { id: 'attic-wall' })
const GROUND = createFloor('Ground', { id: 'ground', walls: [SOUTH, NORTH] })
const UPPER = createFloor('Upper', {
  id: 'upper',
  walls: [createWall(ORIGIN, ORIGIN, { id: 'up' })],
})
const ATTIC = createFloor('Attic', { id: 'attic' })
const FIRST_STAIR = createStair({
  id: 'stair-1',
  connection: { fromFloorId: 'ground', toFloorId: 'upper' },
})
const SECOND_STAIR = createStair({
  id: 'stair-2',
  connection: { fromFloorId: 'ground', toFloorId: 'upper' },
  position: { x: 2000, y: 0 },
})
const STACK = createChimney({ id: 'stack', position: ORIGIN, baseFloorId: 'ground' })

function between(before: Partial<Project>, after: Partial<Project>) {
  return listed(changesBetween(before, after, BUILTIN_ELEMENT_KINDS))
}

function withWalls(floor: Floor, walls: Wall[]): Floor {
  return { ...floor, walls }
}

describe('changesBetween on stairs and chimneys', () => {
  it('lists a chimney that only the earlier document holds as removed', () => {
    expect(between({ chimneys: [STACK] }, {})).toEqual(listing({ removed: ['chimney:stack'] }))
  })

  it('lists a chimney that only the later document holds as created', () => {
    expect(between({}, { chimneys: [STACK] })).toEqual(listing({ created: ['chimney:stack'] }))
  })

  it('lists a chimney that another object stands for as changed', () => {
    const moved: Chimney = { ...STACK, position: { x: 500, y: 0 } }

    expect(between({ chimneys: [STACK] }, { chimneys: [moved] })).toEqual(
      listing({ changed: ['chimney:stack'] }),
    )
  })

  interface StairCase {
    change: string
    before: Stair[]
    after: Stair[]
    expected: Partial<ListedChanges>
  }
  const STAIR_CASES: StairCase[] = [
    {
      change: 'created',
      before: [],
      after: [FIRST_STAIR],
      expected: { created: ['stair:stair-1'] },
    },
    {
      change: 'removed',
      before: [FIRST_STAIR],
      after: [],
      expected: { removed: ['stair:stair-1'] },
    },
    {
      change: 'changed',
      before: [FIRST_STAIR],
      after: [{ ...FIRST_STAIR, rotation: 90 }],
      expected: { changed: ['stair:stair-1'] },
    },
  ]

  it.each(STAIR_CASES)('lists a stair as $change', ({ before, after, expected }) => {
    expect(between({ stairs: before }, { stairs: after })).toEqual(listing(expected))
  })
})

describe('changesBetween on an element that moves to another floor', () => {
  it('lists the same object on another floor as changed once, and not as created or removed', () => {
    const before = { floors: [GROUND, ATTIC] }
    const after = { floors: [withWalls(GROUND, [NORTH]), withWalls(ATTIC, [SOUTH])] }

    expect(between(before, after)).toEqual(listing({ changed: ['wall:south'] }))
  })
})

describe('changesBetween on a floor that is created or removed', () => {
  const crowded = {
    ...withWalls(
      UPPER,
      [SOUTH, ATTIC_WALL].map((wall) => ({ ...wall, id: `up-${wall.id}` })),
    ),
    dimensions: [createDimension({ start: ORIGIN, end: ORIGIN, offset: 0, id: 'width' })],
  }

  it('lists the floor and each of its elements as created', () => {
    expect(between({ floors: [GROUND] }, { floors: [GROUND, crowded] })).toEqual(
      listing({
        floorsCreated: ['upper'],
        created: ['wall:up-south', 'wall:up-attic-wall', 'dimension:width'],
      }),
    )
  })

  it('lists the floor and each of its elements as removed', () => {
    expect(between({ floors: [GROUND, crowded] }, { floors: [GROUND] })).toEqual(
      listing({
        floorsRemoved: ['upper'],
        removed: ['wall:up-south', 'wall:up-attic-wall', 'dimension:width'],
      }),
    )
  })
})

describe('changesBetween on a floor that holds an element which another floor held', () => {
  const LOST = createWall(ORIGIN, ORIGIN, { id: 'lost' })
  const crowded = withWalls(UPPER, [ATTIC_WALL, LOST])
  const kept = withWalls(GROUND, [SOUTH, NORTH, ATTIC_WALL])

  it('lists the wall that moved to another floor as changed and the rest of a removed floor as removed', () => {
    expect(between({ floors: [GROUND, crowded] }, { floors: [kept] })).toEqual(
      listing({ floorsRemoved: ['upper'], changed: ['wall:attic-wall'], removed: ['wall:lost'] }),
    )
  })

  it('lists the wall that came from another floor as changed and the rest of a created floor as created', () => {
    expect(between({ floors: [kept] }, { floors: [GROUND, crowded] })).toEqual(
      listing({ floorsCreated: ['upper'], changed: ['wall:attic-wall'], created: ['wall:lost'] }),
    )
  })
})

describe('changesBetween on the fields of a floor', () => {
  const FIELDS: readonly [string, Partial<Floor>][] = [
    ['name', { name: 'Main' }],
    ['elevation', { elevation: 300 }],
    ['defaultCeilingHeight', { defaultCeilingHeight: 2700 }],
    ['periodOverride', { periodOverride: 'victorian' }],
    ['styleOverride', { styleOverride: { styleId: 'queen-anne' } }],
    ['extensions', { extensions: { probe: { value: 2 } } }],
  ]
  const BASE: Floor = {
    ...GROUND,
    periodOverride: 'edwardian',
    styleOverride: { styleId: 'craftsman' },
    extensions: { probe: { value: 1 } },
  }

  it.each(FIELDS)('lists the floor, and nothing else, when its %s changes', (_field, fields) => {
    expect(between({ floors: [BASE] }, { floors: [{ ...BASE, ...fields }] })).toEqual(
      listing({ floorsChanged: ['ground'] }),
    )
  })

  it.each(['periodOverride', 'styleOverride', 'extensions'] as const)(
    'lists the floor when its %s is taken away',
    (field) => {
      const without = Object.fromEntries(
        Object.entries(BASE).filter(([key]) => key !== field),
      ) as Floor

      expect(between({ floors: [BASE] }, { floors: [without] })).toEqual(
        listing({ floorsChanged: ['ground'] }),
      )
    },
  )

  it('lists the floor when a field of a kind that no list names is added to it', () => {
    const withGalleries = { ...GROUND, galleries: [{ id: 'gallery-1' }] } as Floor

    expect(between({ floors: [GROUND] }, { floors: [withGalleries] })).toEqual(
      listing({ floorsChanged: ['ground'] }),
    )
  })

  it('lists the floor when the items of a key that no kind names come in another order', () => {
    const first = { id: 'gallery-1' }
    const second = { id: 'gallery-2' }
    const before = { ...GROUND, galleries: [first, second] } as Floor
    const after = { ...GROUND, galleries: [second, first] } as Floor

    expect(between({ floors: [before] }, { floors: [after] })).toEqual(
      listing({ floorsChanged: ['ground'] }),
    )
  })
})

describe('changesBetween on the place of floors', () => {
  it('lists both floors that swap places and no element', () => {
    expect(between({ floors: [GROUND, UPPER] }, { floors: [UPPER, GROUND] })).toEqual(
      listing({ floorsChanged: ['ground', 'upper'] }),
    )
  })

  it('lists only the floors whose place differs', () => {
    expect(between({ floors: [GROUND, UPPER, ATTIC] }, { floors: [GROUND, ATTIC, UPPER] })).toEqual(
      listing({ floorsChanged: ['upper', 'attic'] }),
    )
  })

  it('lists a floor taken from the front as removed and no other floor as changed', () => {
    expect(between({ floors: [ATTIC, GROUND, UPPER] }, { floors: [GROUND, UPPER] })).toEqual(
      listing({ floorsRemoved: ['attic'] }),
    )
  })

  it('lists a floor put in front as created and no other floor as changed', () => {
    expect(between({ floors: [GROUND, UPPER] }, { floors: [ATTIC, GROUND, UPPER] })).toEqual(
      listing({ floorsCreated: ['attic'] }),
    )
  })
})

describe('changesBetween on the place of elements', () => {
  it('lists both walls that swap places and not the floor', () => {
    expect(between({ floors: [GROUND] }, { floors: [withWalls(GROUND, [NORTH, SOUTH])] })).toEqual(
      listing({ changed: ['wall:north', 'wall:south'] }),
    )
  })

  it('lists both stairs that swap places', () => {
    expect(
      between({ stairs: [FIRST_STAIR, SECOND_STAIR] }, { stairs: [SECOND_STAIR, FIRST_STAIR] }),
    ).toEqual(listing({ changed: ['stair:stair-1', 'stair:stair-2'] }))
  })
})

describe('changesBetween on an id that occurs more than once', () => {
  it('lists the floor id once when the second of two floors with that id is another floor', () => {
    const twin = createFloor('Twin', { id: 'ground' })
    const renamed = { ...twin, name: 'Renamed twin' }

    expect(between({ floors: [GROUND, twin] }, { floors: [GROUND, renamed] })).toEqual(
      listing({ floorsChanged: ['ground'] }),
    )
  })
})
