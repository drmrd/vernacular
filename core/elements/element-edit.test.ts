// core/elements/element-edit.test.ts
import { describe, expect, it } from 'vitest'
import { createFurnitureInstance, createStair, createWall } from '../model/factories'
import type { Project } from '../model/types'
import { BUILTIN_ELEMENT_KINDS } from './builtin-kinds'
import { floorWith, projectWith } from './edit-test-support'
import { removableElements, translatableElements, withoutMissingElements } from './element-edit'
import { createElementKindRegistry } from './element-kind'
import { testElementKind } from './element-kind-test-support'
import type { ElementRef } from './element-ref'

const KEEPS_PROJECT = (project: unknown) => project

const CASES = [
  { name: 'removableElements', field: 'remove', select: removableElements },
  { name: 'translatableElements', field: 'translate', select: translatableElements },
] as const

function ref(kind: string, id: string): ElementRef {
  return { kind, id }
}

describe.each(CASES)('$name', ({ field, select }) => {
  const registry = createElementKindRegistry([
    testElementKind({ id: 'capable', [field]: KEEPS_PROJECT }),
    testElementKind({ id: 'plain' }),
  ])

  it(`keeps a reference whose kind has ${field} and drops one whose kind has none`, () => {
    const selected = [ref('capable', 'a'), ref('plain', 'b')]

    expect(select(registry, selected)).toEqual([ref('capable', 'a')])
  })

  it('drops a reference whose kind is not in the registry', () => {
    const selected = [ref('unregistered', 'a'), ref('capable', 'b')]

    expect(select(registry, selected)).toEqual([ref('capable', 'b')])
  })

  it('keeps the order of the references', () => {
    const selected = [
      ref('capable', 'c'),
      ref('plain', 'x'),
      ref('capable', 'a'),
      ref('capable', 'b'),
    ]

    expect(select(registry, selected)).toEqual([
      ref('capable', 'c'),
      ref('capable', 'a'),
      ref('capable', 'b'),
    ])
  })

  it('gives an empty list for an empty selection', () => {
    expect(select(registry, [])).toEqual([])
  })
})

/** Two floors without a `roofs` list, with a wall on each and a second one upstairs. */
function twoFloorProject(): Project {
  const wall = (id: string) => createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id })
  const chair = createFurnitureInstance({
    id: 'chair',
    assetRef: { scope: 'user', contentHash: 'hash-chair' },
    position: { x: 1000, y: 1000 },
    footprint: { width: 500, depth: 500 },
  })
  const floors = [
    floorWith('ground', { walls: [wall('ground-wall')], furniture: [chair] }),
    floorWith('upper', { walls: [wall('upper-north'), wall('upper-south')] }),
  ]
  const stair = createStair({
    id: 'main-stair',
    connection: { fromFloorId: 'ground', toFloorId: 'upper' },
  })
  return { ...projectWith(floors), stairs: [stair] }
}

describe('withoutMissingElements', () => {
  const stored = (elements: readonly ElementRef[]) =>
    withoutMissingElements(twoFloorProject(), BUILTIN_ELEMENT_KINDS, elements)

  it('keeps stored elements of any floor and of the project in the given order', () => {
    const selected = [
      ref('stair', 'main-stair'),
      ref('wall', 'upper-south'),
      ref('furniture', 'chair'),
    ]

    expect(stored(selected)).toEqual(selected)
  })

  it('drops a wall, a chimney, and a roof that the project does not store', () => {
    const selected = [ref('wall', 'gone'), ref('chimney', 'gone'), ref('roof', 'gone')]

    expect(stored(selected)).toEqual([])
  })

  it('drops a reference whose id is stored only for another kind', () => {
    expect(stored([ref('furniture', 'ground-wall')])).toEqual([])
  })

  it('keeps a reference of a kind without a store, such as a room', () => {
    expect(stored([ref('room', 'parlor')])).toEqual([ref('room', 'parlor')])
  })
})
