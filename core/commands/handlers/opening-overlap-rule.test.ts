import { describe, expect, it } from 'vitest'
import { sampleBay } from '../../bay/bay-test-support'
import { createEmptyProject, createFloor, createOpening, createWall } from '../../model/factories'
import type { Opening, Project } from '../../model/types'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { placeOpening } from './opening-commands'

const FLOOR = 'ground'
const HOST_WALL = 'south'
const WALL_THICKNESS_MM = 150
const DOOR_WIDTH_MM = 900

interface HouseWithABay {
  wallLengthMm: number
  bayPositionMm: number
}

// The bay is 2400 wide. On the long wall it stands where it is stored, at 2800 to 5200.
const LONG_WALL: HouseWithABay = { wallLengthMm: 8000, bayPositionMm: 4000 }
// The wall is now too short for that place, so the bay is drawn at 1450 to 3850.
const SLID_BAY: HouseWithABay = { wallLengthMm: 4000, bayPositionMm: 4000 }
// The wall is too short for the bay at all, so the bay is set aside.
const BAY_SET_ASIDE: HouseWithABay = { wallLengthMm: 2600, bayPositionMm: 2000 }

function door(id: string, position: number): Opening {
  return createOpening({
    id,
    type: 'single-swing-door',
    hostWallId: HOST_WALL,
    position,
    width: DOOR_WIDTH_MM,
  })
}

function houseWithABay({ wallLengthMm, bayPositionMm }: HouseWithABay): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const wall = createWall(
    { x: 0, y: 0 },
    { x: wallLengthMm, y: 0 },
    { id: HOST_WALL, thickness: WALL_THICKNESS_MM },
  )
  const bay = sampleBay({ hostWallId: HOST_WALL, position: bayPositionMm })
  project.floors = [{ ...createFloor('Ground', { id: FLOOR, walls: [wall] }), bays: [bay] }]
  return project
}

describe('placing an opening where a bay takes up its wall', () => {
  it.each([
    ['wholly inside the bay', LONG_WALL, 4000],
    ['over one end of the bay', LONG_WALL, 2500],
    ['where a bay is drawn that a shorter wall has moved', SLID_BAY, 2000],
  ])('is refused %s, names the bay, and keeps the project', (_where, house, position) => {
    const project = houseWithABay(house)
    const before = structuredClone(project)
    const dispatcher = projectDispatcher(project)

    const rejection = rejectionOfOutcome(
      dispatcher.dispatch(placeOpening(FLOOR, door('door-added', position))),
    )

    expect(rejection.rule).toBe('opening/no-overlap')
    expect(rejection.detail).toEqual({ openingIds: [], bayIds: ['bay-1'] })
    expect(rejection.message).toMatch(/bay/i)
    expect(project).toEqual(before)
    expect(dispatcher.history()).toEqual([])
  })

  it.each([
    ['that ends where the bay begins', LONG_WALL, 2350],
    ['over the stored place of a bay that is set aside', BAY_SET_ASIDE, 2000],
  ])('is applied for an opening %s', (_where, house, position) => {
    const dispatcher = projectDispatcher(houseWithABay(house))

    const outcome = dispatcher.dispatch(placeOpening(FLOOR, door('door-added', position)))

    expect(outcome.status).toBe('applied')
  })
})
