import { describe, expect, it } from 'vitest'
import { sampleBay } from '../../bay/bay-test-support'
import { createEmptyProject, createFloor, createOpening, createWall } from '../../model/factories'
import type { Opening, Project } from '../../model/types'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { moveOpening, placeOpening, resizeOpening, resizeOpeningEdge } from './opening-commands'

const FLOOR = 'ground'
const HOST_WALL = 'south'
const OTHER_WALL = 'north'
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

function door(id: string, position: number, changes: Partial<Opening> = {}): Opening {
  const opening = createOpening({
    id,
    type: 'single-swing-door',
    hostWallId: HOST_WALL,
    position,
    width: DOOR_WIDTH_MM,
  })
  return { ...opening, ...changes }
}

function houseWithABay(
  { wallLengthMm, bayPositionMm }: HouseWithABay,
  openings: Opening[] = [],
): Project {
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
  const otherWall = createWall({ x: 0, y: 3000 }, { x: wallLengthMm, y: 3000 }, { id: OTHER_WALL })
  const floor = createFloor('Ground', { id: FLOOR, walls: [wall, otherWall] })
  const bay = sampleBay({ hostWallId: HOST_WALL, position: bayPositionMm })
  project.floors = [{ ...floor, openings, bays: [bay] }]
  return project
}

/** A door to the west and one to the east of the bay of the long wall. */
function houseWithTwoDoors(): Project {
  return houseWithABay(LONG_WALL, [door('door-west', 1000), door('door-east', 6500)])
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

describe('placing an opening where another stands', () => {
  it.each([
    ['on the same place', door('door-added', 1000), { openingIds: ['door-west'], bayIds: [] }],
    ['over one end', door('door-added', 1800), { openingIds: ['door-west'], bayIds: [] }],
    [
      'across both doors and the bay',
      door('door-added', 3750, { width: 6000 }),
      { openingIds: ['door-west', 'door-east'], bayIds: ['bay-1'] },
    ],
  ])(
    'is refused %s, names what is in the way, and keeps the project',
    (_where, added, inTheWay) => {
      const project = houseWithTwoDoors()
      const before = structuredClone(project)
      const dispatcher = projectDispatcher(project)

      const rejection = rejectionOfOutcome(dispatcher.dispatch(placeOpening(FLOOR, added)))

      expect(rejection.rule).toBe('opening/no-overlap')
      expect(rejection.detail).toEqual(inTheWay)
      expect(project).toEqual(before)
      expect(dispatcher.history()).toEqual([])
    },
  )

  it.each([
    ['that ends where another begins', door('door-added', 1900)],
    [
      'at the same distance along another wall',
      door('door-added', 1000, { hostWallId: OTHER_WALL }),
    ],
  ])('is applied for an opening %s', (_where, added) => {
    const dispatcher = projectDispatcher(houseWithTwoDoors())

    const outcome = dispatcher.dispatch(placeOpening(FLOOR, added))

    expect(outcome.status).toBe('applied')
  })
})

/** Two doors that already share a stretch of the wall, as an imported plan may hold them. */
function houseWithStackedDoors(): Project {
  return houseWithABay(LONG_WALL, [door('door-under', 1000), door('door-over', 1300)])
}

describe('moving an opening', () => {
  it.each([
    [
      'onto another',
      moveOpening(FLOOR, 'door-east', 1000),
      { openingIds: ['door-west'], bayIds: [] },
    ],
    [
      'partly over another',
      moveOpening(FLOOR, 'door-east', 1800),
      { openingIds: ['door-west'], bayIds: [] },
    ],
    ['into a bay', moveOpening(FLOOR, 'door-west', 4000), { openingIds: [], bayIds: ['bay-1'] }],
  ])('%s is refused and keeps the project', (_where, command, inTheWay) => {
    const project = houseWithTwoDoors()
    const before = structuredClone(project)
    const dispatcher = projectDispatcher(project)

    const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

    expect(rejection.rule).toBe('opening/no-overlap')
    expect(rejection.detail).toEqual(inTheWay)
    expect(project).toEqual(before)
    expect(dispatcher.history()).toEqual([])
  })

  it.each([
    ['until it touches another', moveOpening(FLOOR, 'door-east', 1900)],
    ['over the place it leaves', moveOpening(FLOOR, 'door-west', 1200)],
  ])('%s is applied', (_where, command) => {
    const dispatcher = projectDispatcher(houseWithTwoDoors())

    expect(dispatcher.dispatch(command).status).toBe('applied')
  })

  it('clear of a stored overlap is applied', () => {
    const dispatcher = projectDispatcher(houseWithStackedDoors())

    const outcome = dispatcher.dispatch(moveOpening(FLOOR, 'door-over', 2000))

    expect(outcome.status).toBe('applied')
  })

  it('that leaves a stored overlap in place is refused', () => {
    const dispatcher = projectDispatcher(houseWithStackedDoors())

    const outcome = dispatcher.dispatch(moveOpening(FLOOR, 'door-over', 1200))

    expect(rejectionOfOutcome(outcome).detail).toEqual({ openingIds: ['door-under'], bayIds: [] })
  })
})

/** Two doors with 300 mm between them, west of the bay. */
function houseWithNeighboringDoors(): Project {
  return houseWithABay(LONG_WALL, [door('door-first', 1000), door('door-second', 2200)])
}

function widen(openingId: string, width: number) {
  const { height, sillHeight } = door(openingId, 0)
  return resizeOpening(FLOOR, openingId, { width, height, sillHeight })
}

describe('resizing an opening', () => {
  it.each([
    [
      'by its width into another',
      widen('door-first', 1600),
      { openingIds: ['door-second'], bayIds: [] },
    ],
    ['by its width into a bay', widen('door-second', 1400), { openingIds: [], bayIds: ['bay-1'] }],
    [
      'by one edge into another',
      resizeOpeningEdge(FLOOR, 'door-first', 1500, 1300),
      { openingIds: ['door-second'], bayIds: [] },
    ],
    [
      'by one edge into a bay',
      resizeOpeningEdge(FLOOR, 'door-second', 1300, 2400),
      { openingIds: [], bayIds: ['bay-1'] },
    ],
  ])('%s is refused and keeps the project', (_how, command, inTheWay) => {
    const project = houseWithNeighboringDoors()
    const before = structuredClone(project)
    const dispatcher = projectDispatcher(project)

    const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

    expect(rejection.rule).toBe('opening/no-overlap')
    expect(rejection.detail).toEqual(inTheWay)
    expect(project).toEqual(before)
    expect(dispatcher.history()).toEqual([])
  })

  it.each([
    ['by its width until it touches another', widen('door-first', 1500)],
    ['by one edge until it touches another', resizeOpeningEdge(FLOOR, 'door-first', 1200, 1150)],
  ])('%s is applied', (_how, command) => {
    const dispatcher = projectDispatcher(houseWithNeighboringDoors())

    expect(dispatcher.dispatch(command).status).toBe('applied')
  })
})
