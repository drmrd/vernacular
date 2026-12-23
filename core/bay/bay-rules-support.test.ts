import { describe, expect, it } from 'vitest'
import {
  GROUND_FLOOR_ID,
  HOST_WALL_ID,
  UPPER_FLOOR_ID,
  bayDispatcher,
  expectMessage,
  projectWithBays,
  refusalOf,
} from '../commands/handlers/bay-commands-test-support'
import { addBay, setBay } from '../commands/handlers/bay-commands'
import { createFloor, createWall } from '../model/factories'
import type { Bay } from '../model/bay'
import type { Project } from '../model/types'
import { BAY_MESSAGES } from './bay-messages'
import { sampleBay, sampleBoxBay } from './bay-test-support'

// The sentence is pinned here, as the sentences of the other rules are.
const ORIEL_ON_THE_LOWEST_FLOOR = 'An oriel cannot stand on the lowest floor'
const STOREY_MM = 3000
const UPPER_WALL_ID = 'south-upper'

function oriel(overrides: Partial<Bay> = {}): Bay {
  return sampleBay({ support: 'bracket', ...overrides })
}

/** The ground floor at 0 with the host wall, and an upper floor one storey higher with its own. */
function twoStoreyHouse(): Project {
  const project = projectWithBays()
  const upperWall = createWall({ x: 0, y: 0 }, { x: 8000, y: 0 }, { id: UPPER_WALL_ID })
  project.floors = [
    ...project.floors.slice(0, 1),
    createFloor('Upper', { id: UPPER_FLOOR_ID, elevation: STOREY_MM, walls: [upperWall] }),
  ]
  return project
}

function storedBays(project: Project, floorId: string): Bay[] | undefined {
  return project.floors.find((floor) => floor.id === floorId)?.bays
}

describe('the rule that an oriel is not on the lowest floor', () => {
  it.each([
    ['a canted oriel', oriel()],
    ['a box bay on brackets', sampleBoxBay({ support: 'bracket' })],
  ])('refuses to add %s to the lowest floor and leaves the project as it was', (_, bay) => {
    const project = twoStoreyHouse()
    const before = structuredClone(project)

    const rejection = refusalOf(bayDispatcher(project), addBay(GROUND_FLOOR_ID, bay))

    expectMessage(rejection, ORIEL_ON_THE_LOWEST_FLOOR)
    expect(rejection.rule).toBe('bay/support')
    expect(Object.values(BAY_MESSAGES)).toContain(ORIEL_ON_THE_LOWEST_FLOOR)
    expect(project).toEqual(before)
  })

  it('adds the same oriel to a floor above the lowest one', () => {
    const project = twoStoreyHouse()
    const bay = oriel({ hostWallId: UPPER_WALL_ID })

    bayDispatcher(project).dispatch(addBay(UPPER_FLOOR_ID, bay))

    expect(storedBays(project, UPPER_FLOOR_ID)).toEqual([bay])
  })

  it('adds a bay with no support to the lowest floor', () => {
    const project = twoStoreyHouse()
    const bay = sampleBay({ hostWallId: HOST_WALL_ID })

    bayDispatcher(project).dispatch(addBay(GROUND_FLOOR_ID, bay))

    expect(storedBays(project, GROUND_FLOOR_ID)).toEqual([bay])
  })

  it('counts a floor below the ground floor as the lowest, so the ground floor takes an oriel', () => {
    const project = twoStoreyHouse()
    project.floors = [
      createFloor('Basement', { id: 'floor-basement', elevation: -STOREY_MM }),
      ...project.floors,
    ]
    const bay = oriel()

    bayDispatcher(project).dispatch(addBay(GROUND_FLOOR_ID, bay))

    expect(storedBays(project, GROUND_FLOOR_ID)).toEqual([bay])
  })

  it('refuses to set the support of a bay on the lowest floor to brackets', () => {
    const project = projectWithBays({ ground: [sampleBay()] })
    const before = structuredClone(project)

    const rejection = refusalOf(
      bayDispatcher(project),
      setBay(GROUND_FLOOR_ID, 'bay-1', { support: 'bracket' }),
    )

    expectMessage(rejection, ORIEL_ON_THE_LOWEST_FLOOR)
    expect(project).toEqual(before)
  })

  it('still changes another value of an oriel that already stands on the lowest floor', () => {
    const project = projectWithBays({ ground: [oriel()] })

    bayDispatcher(project).dispatch(setBay(GROUND_FLOOR_ID, 'bay-1', { width: 2300 }))

    expect(storedBays(project, GROUND_FLOOR_ID)?.[0]).toEqual(oriel({ width: 2300 }))
  })
})
