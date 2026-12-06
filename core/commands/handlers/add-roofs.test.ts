import { describe, expect, it } from 'vitest'
import { SUPPORTED_EXTENT_MM } from '../../geometry/tolerance'
import { polygonArea } from '../../geometry/polygon'
import { checkedRoof } from '../../roof/roof-rules'
import type { Roof } from '../../model/roof'
import type { Project } from '../../model/types'
import { ADD_ROOFS, addRoofs } from './roof-commands'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  boxRoof,
  clockwiseBoxRoof,
  projectWithRoofs,
  roofDispatcher,
} from './roof-commands-test-support'

const BOX_WIDTH_MM = 10_000
const OVERHANG_MM = 400
const CLEARANCE_MM = 1000

function groundRoofs(project: Project): Roof[] | undefined {
  return project.floors[0]?.roofs
}

function cornersOf(roof: Roof) {
  return roof.outline.map((edge) => edge.start)
}

/** A roof whose east side, grown by its overhang, ends `gapMm` short of the supported extent. */
function roofEndingShortOfExtent(gapMm: number): Roof {
  const westMm = SUPPORTED_EXTENT_MM - OVERHANG_MM - BOX_WIDTH_MM - gapMm
  return boxRoof('roof-far', { westMm, overhang: OVERHANG_MM })
}

const REFUSED_COMMANDS: { label: string; floorId: string; roofs: Roof[]; existing: Roof[] }[] = [
  {
    label: 'a floor id that does not exist',
    floorId: 'floor-missing',
    roofs: [boxRoof('r1')],
    existing: [],
  },
  { label: 'an empty list', floorId: GROUND_FLOOR_ID, roofs: [], existing: [] },
  {
    label: 'a roof with pitch 0',
    floorId: GROUND_FLOOR_ID,
    roofs: [boxRoof('r1', { pitch: 0 })],
    existing: [],
  },
  {
    label: 'a roof id that is already on the floor',
    floorId: GROUND_FLOOR_ID,
    roofs: [boxRoof('r1', { southMm: 20_000 })],
    existing: [boxRoof('r1')],
  },
  {
    label: 'one roof id twice in the command',
    floorId: GROUND_FLOOR_ID,
    roofs: [boxRoof('r1'), boxRoof('r1', { southMm: 20_000 })],
    existing: [],
  },
]

describe('addRoofs', () => {
  it('carries its type and the floor and roofs it was given', () => {
    const roof = boxRoof('r1')

    const command = addRoofs(GROUND_FLOOR_ID, [roof])

    expect(command.type).toBe(ADD_ROOFS)
    expect(command.params).toEqual({ floorId: GROUND_FLOOR_ID, roofs: [roof] })
  })

  it('gives a floor with no roofs a roofs list that holds the new roofs in order', () => {
    const project = projectWithRoofs()
    const first = boxRoof('r1')
    const second = boxRoof('r2', { southMm: 20_000 })

    roofDispatcher(project).dispatch(addRoofs(GROUND_FLOOR_ID, [first, second]))

    expect(groundRoofs(project)).toEqual([first, second])
  })

  it('puts the new roofs after the roofs already on the floor', () => {
    const existing = boxRoof('r1')
    const project = projectWithRoofs([existing])
    const added = boxRoof('r2', { southMm: 20_000 })

    roofDispatcher(project).dispatch(addRoofs(GROUND_FLOOR_ID, [added]))

    expect(groundRoofs(project)?.map((roof) => roof.id)).toEqual(['r1', 'r2'])
  })

  it('leaves the other floors as they were', () => {
    const project = projectWithRoofs()
    const upperBefore = project.floors[1]

    roofDispatcher(project).dispatch(addRoofs(GROUND_FLOOR_ID, [boxRoof('r1')]))

    expect(project.floors[1]).toBe(upperBefore)
  })

  it('stores a clockwise roof counterclockwise, as the roof rules return it', () => {
    const project = projectWithRoofs()
    const clockwise = clockwiseBoxRoof('r1')

    roofDispatcher(project).dispatch(addRoofs(GROUND_FLOOR_ID, [clockwise]))

    const stored = groundRoofs(project)?.[0]
    expect(stored).toEqual(checkedRoof(clockwise))
    expect(polygonArea(cornersOf(stored as Roof))).toBeGreaterThan(0)
  })

  it('takes back both roofs of one command with one undo and restores them with one redo', () => {
    const project = projectWithRoofs()
    const dispatcher = roofDispatcher(project)
    dispatcher.dispatch(
      addRoofs(GROUND_FLOOR_ID, [boxRoof('r1'), boxRoof('r2', { southMm: 20_000 })]),
    )

    dispatcher.undo()
    expect('roofs' in (project.floors[0] ?? {})).toBe(false)

    dispatcher.redo()
    expect(groundRoofs(project)?.map((roof) => roof.id)).toEqual(['r1', 'r2'])
  })

  it.each([
    [1, 'Add roof'],
    [2, 'Add roofs'],
  ])('describes the command for %i roofs as "%s"', (count, description) => {
    const roofs = Array.from({ length: count }, (_, index) =>
      boxRoof(`r${index}`, { southMm: index * 20_000 }),
    )

    expect(addRoofs(GROUND_FLOOR_ID, roofs).description).toBe(description)
  })
})

describe('addRoofs when the roofs do not fit the document', () => {
  it('accepts a roof whose overhang ends just inside the supported extent', () => {
    const project = projectWithRoofs()

    roofDispatcher(project).dispatch(
      addRoofs(GROUND_FLOOR_ID, [roofEndingShortOfExtent(CLEARANCE_MM)]),
    )

    expect(groundRoofs(project)).toHaveLength(1)
  })

  it('refuses a roof whose overhang ends just outside the supported extent, and names the rule', () => {
    const project = projectWithRoofs()
    const before = structuredClone(project)
    const dispatcher = roofDispatcher(project)

    let thrown: unknown
    expect(() => {
      try {
        dispatcher.dispatch(addRoofs(GROUND_FLOOR_ID, [roofEndingShortOfExtent(-CLEARANCE_MM)]))
      } catch (error) {
        thrown = error
        throw error
      }
    }).toThrow(/rolled back/)

    expect(((thrown as Error).cause as Error).message).toMatch(/extent/i)
    expect(project).toEqual(before)
  })

  it.each(REFUSED_COMMANDS)('throws and changes nothing for $label', (refused) => {
    const project = projectWithRoofs(refused.existing)
    const before = structuredClone(project)

    expect(() =>
      roofDispatcher(project).dispatch(addRoofs(refused.floorId, refused.roofs)),
    ).toThrow(/rolled back/)

    expect(project).toEqual(before)
  })

  it('refuses a roof id that is already on another floor', () => {
    const project = projectWithRoofs([boxRoof('r1')])
    const before = structuredClone(project)

    expect(() =>
      roofDispatcher(project).dispatch(
        addRoofs(UPPER_FLOOR_ID, [boxRoof('r1', { southMm: 20_000 })]),
      ),
    ).toThrow(/rolled back/)

    expect(project).toEqual(before)
  })
})
