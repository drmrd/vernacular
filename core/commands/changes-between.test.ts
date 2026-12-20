import { describe, expect, expectTypeOf, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import { createElementKindRegistry } from '../elements/element-kind'
import { testElementKind } from '../elements/element-kind-test-support'
import { elementKey, type ElementRef } from '../elements/element-ref'
import { createDimension, createFloor, createWall } from '../model/factories'
import type { Dimension, Floor, Project, Wall } from '../model/types'
import { NO_CHANGES, type ProjectPart } from './change-set'
import { changesBetween } from './changes-between'
import { boxRoof } from './testing/box-roof'

const ORIGIN = { x: 0, y: 0 }
const EAST = { x: 4000, y: 0 }
const FAR_EAST = { x: 5000, y: 0 }

const SOUTH = createWall(ORIGIN, EAST, { id: 'south' })
const NORTH = createWall({ x: 0, y: 3000 }, { x: 4000, y: 3000 }, { id: 'north' })
const LONGER_SOUTH: Wall = { ...SOUTH, end: FAR_EAST }

const GROUND = createFloor('Ground', { id: 'ground', walls: [SOUTH, NORTH] })
const UPPER = createFloor('Upper', { id: 'upper', walls: [{ ...SOUTH, id: 'upper-south' }] })
const COPIED_NORTH: Wall = { ...NORTH }
/** A floor with walls of its own under the ids of the ground floor walls. */
const COPY_OF_GROUND = createFloor('Copy', { id: 'copy', walls: [{ ...SOUTH }, COPIED_NORTH] })

function measureOf(id: string): Dimension {
  return createDimension({ start: ORIGIN, end: EAST, offset: 0, id })
}

/** The changes from the ground floor alone to the ground floor with these fields. */
function changesOfGround(fields: Partial<Floor>) {
  return changesBetween(
    { floors: [GROUND] },
    { floors: [{ ...GROUND, ...fields }] },
    BUILTIN_ELEMENT_KINDS,
  )
}

function keysOf(refs: readonly ElementRef[]): string[] {
  return refs.map(elementKey).sort()
}

describe('changesBetween on the lists of a floor', () => {
  it('lists an element that only the later list holds as created', () => {
    const east = createWall(EAST, { x: 4000, y: 3000 }, { id: 'east' })

    expect(changesOfGround({ walls: [SOUTH, NORTH, east] })).toEqual({
      ...NO_CHANGES,
      created: [{ kind: 'wall', id: 'east' }],
    })
  })

  it('lists an element that another object stands for as changed', () => {
    expect(changesOfGround({ walls: [LONGER_SOUTH, NORTH] })).toEqual({
      ...NO_CHANGES,
      changed: [{ kind: 'wall', id: 'south' }],
    })
  })

  it('lists an element that only the earlier list holds as removed', () => {
    expect(changesOfGround({ walls: [NORTH] })).toEqual({
      ...NO_CHANGES,
      removed: [{ kind: 'wall', id: 'south' }],
    })
  })

  it('lists nothing for a new list that holds the same objects', () => {
    expect(changesOfGround({ walls: [...GROUND.walls] })).toEqual(NO_CHANGES)
  })

  it('tells two elements of two kinds apart that share an id', () => {
    const before: Floor = { ...GROUND, dimensions: [measureOf('south')] }
    const after: Floor = { ...before, walls: [LONGER_SOUTH, NORTH] }

    const changes = changesBetween({ floors: [before] }, { floors: [after] }, BUILTIN_ELEMENT_KINDS)

    expect(changes.changed).toEqual([{ kind: 'wall', id: 'south' }])
  })

  it('reads a list that a floor does not have as empty', () => {
    const roof = boxRoof('roof')

    expect(changesOfGround({ roofs: [roof] }).created).toEqual([{ kind: 'roof', id: 'roof' }])
    expect(
      changesBetween(
        { floors: [{ ...GROUND, roofs: [roof] }] },
        { floors: [GROUND] },
        BUILTIN_ELEMENT_KINDS,
      ).removed,
    ).toEqual([{ kind: 'roof', id: 'roof' }])
  })

  it('lists the changes of several lists on several floors together', () => {
    const before = { floors: [GROUND, UPPER] }
    const after = {
      floors: [
        { ...GROUND, walls: [LONGER_SOUTH], dimensions: [measureOf('width')] },
        { ...UPPER, walls: [] },
      ],
    }

    const changes = changesBetween(before, after, BUILTIN_ELEMENT_KINDS)

    expect(keysOf(changes.created)).toEqual(['dimension:width'])
    expect(keysOf(changes.changed)).toEqual(['wall:south'])
    expect(keysOf(changes.removed)).toEqual(['wall:north', 'wall:upper-south'])
  })

  // A loaded file can hold one id on two floors. A change that goes unseen would be put back.
  it.each([
    ['the first', { ...GROUND, walls: [LONGER_SOUTH, NORTH] }, COPY_OF_GROUND],
    ['the second', GROUND, { ...COPY_OF_GROUND, walls: [LONGER_SOUTH, COPIED_NORTH] }],
  ])(
    'lists an id that two floors use as changed when %s of the two objects is another one',
    (_which, ground, copy) => {
      const before = { floors: [GROUND, COPY_OF_GROUND] }

      expect(changesBetween(before, { floors: [ground, copy] }, BUILTIN_ELEMENT_KINDS)).toEqual({
        ...NO_CHANGES,
        changed: [{ kind: 'wall', id: 'south' }],
      })
    },
  )

  it('lists an id that two floors use as changed when only one of them loses it', () => {
    const before = { floors: [GROUND, COPY_OF_GROUND] }
    const after = { floors: [{ ...GROUND, walls: [NORTH] }, COPY_OF_GROUND] }

    expect(changesBetween(before, after, BUILTIN_ELEMENT_KINDS)).toEqual({
      ...NO_CHANGES,
      changed: [{ kind: 'wall', id: 'south' }],
    })
  })

  it('finds the lists through the kinds it is given and reports a list that no kind names as a field of its floor', () => {
    const marks = createElementKindRegistry([
      testElementKind({ id: 'mark', store: { floorList: 'dimensions' } }),
      testElementKind({ id: 'derived' }),
    ])
    const after = { ...GROUND, walls: [], dimensions: [measureOf('width')] }

    expect(changesBetween({ floors: [GROUND] }, { floors: [after] }, marks)).toEqual({
      ...NO_CHANGES,
      created: [{ kind: 'mark', id: 'width' }],
      floors: { ...NO_CHANGES.floors, changed: ['ground'] },
    })
  })

  it('lists nothing between two documents with no slices', () => {
    expect(changesBetween({}, {}, BUILTIN_ELEMENT_KINDS)).toEqual(NO_CHANGES)
  })
})

describe('the parts of a change set', () => {
  it('are the slices of a project that hold no floors and no elements', () => {
    type ElementSlice = 'floors' | 'stairs' | 'chimneys'

    expectTypeOf<ProjectPart>().toEqualTypeOf<Exclude<keyof Project, ElementSlice>>()
  })
})
