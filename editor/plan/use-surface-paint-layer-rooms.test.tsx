import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  colorFromHex,
  createOpening,
  drawnIndoorFaces,
  tiledImageTreatment,
  type Floor,
  type SurfaceRef,
} from '../../core'
import {
  STOREY_MM,
  UPPER_FLOOR_ID,
  houseFloor,
  houseProject,
  southBay,
} from '../../core/bay/bay-house-test-support'
import { FINISHES, MID } from './cladding-on-the-plan-test-support'
import { mountCladPlan } from './live-cladding-test-support'
import {
  EAST_POINT,
  MARKS,
  OUTSIDE,
  OUTSIDE_MARKS,
  STRIPS,
  STRIP_NAMES,
  WEST_POINT,
  WEST_STRETCHES,
  besideEachFacet,
  onEastRoom,
  onStretches,
  onWestRoom,
  partitionedFloor,
  wallsOfRoomAt,
} from './room-walls-on-the-plan-test-support'

vi.mock('../../core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../core')>()
  return { ...actual, drawnIndoorFaces: vi.fn(actual.drawnIndoorFaces) }
})

beforeEach(() => {
  vi.mocked(drawnIndoorFaces).mockClear()
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const STORY_WALLS: SurfaceRef = { kind: 'story-walls', floorId: 'ground' }

/** The plan of the partitioned house, with the walls of the west room in the paint finish. */
function mountWithWestRoomFinished(floor: Floor = partitionedFloor()) {
  const plan = mountCladPlan(houseProject(floor))
  plan.paint(wallsOfRoomAt(plan.session.getProject(), WEST_POINT), FINISHES.paint)
  return plan
}

const IMAGE_IN_STONE = tiledImageTreatment(
  { scope: 'pack:starter@1.0.0', contentHash: 'hash-room' },
  { tint: colorFromHex('#7d766c') },
)

describe('the strips of the walls of a room on the plan', () => {
  it('run along every wall of that room, on its side only', () => {
    const plan = mountWithWestRoomFinished()

    expect(plan.finishesAt(STRIPS)).toEqual(onStretches(onWestRoom('paint')))
    expect(plan.finishesAt(OUTSIDE)).toEqual({
      outsideSouth: [],
      outsideNorth: [],
      outsideWest: [],
      outsideEast: [],
    })
  })

  it('end at the partition on a wall that runs past it', () => {
    const plan = mountWithWestRoomFinished()

    expect(plan.finishesAt({ before: { x: 3800, y: MID }, past: { x: 4200, y: MID } })).toEqual({
      before: ['paint'],
      past: [],
    })
  })

  it('stop at the jambs of a door', () => {
    const door = createOpening({
      type: 'single-swing-door',
      hostWallId: 'south',
      position: 2000,
      width: 900,
      height: 2000,
    })
    const plan = mountWithWestRoomFinished(partitionedFloor({ openings: [door] }))

    const jambs = {
      westOfDoor: { x: 1500, y: MID },
      inWestJamb: { x: 1600, y: MID },
      inEastJamb: { x: 2400, y: MID },
      eastOfDoor: { x: 2500, y: MID },
    }
    expect(plan.finishesAt(jambs)).toEqual({
      westOfDoor: ['paint'],
      inWestJamb: [],
      inEastJamb: [],
      eastOfDoor: ['paint'],
    })
  })

  it('run along the room side of each facet of a bay, and not across its mouth', () => {
    const bay = southBay({ facets: [{}, {}, {}] })
    const plan = mountCladPlan(houseProject(houseFloor([bay])))

    plan.paint(wallsOfRoomAt(plan.session.getProject(), WEST_POINT), FINISHES.paint)

    expect(plan.finishesAt(besideEachFacet(MID))).toEqual({
      westFacet: ['paint'],
      frontFacet: ['paint'],
      eastFacet: ['paint'],
    })
    expect(plan.finishesAt(besideEachFacet(-MID))).toEqual({
      westFacet: [],
      frontFacet: [],
      eastFacet: [],
    })
    const mouth = {
      westOfMouth: { x: 1500, y: MID },
      roomSideOfMouth: { x: 4000, y: MID },
      inMouth: { x: 4000, y: 0 },
      baySideOfMouth: { x: 4000, y: -MID },
      eastOfMouth: { x: 6500, y: MID },
    }
    expect(plan.finishesAt(mouth)).toEqual({
      westOfMouth: ['paint'],
      roomSideOfMouth: [],
      inMouth: [],
      baySideOfMouth: [],
      eastOfMouth: ['paint'],
    })
  })

  it('give way to a whole side, and take the first color of a pattern and the tint of an image', () => {
    const plan = mountCladPlan(houseProject(partitionedFloor()))
    const project = () => plan.session.getProject()
    plan.paint(wallsOfRoomAt(project(), WEST_POINT), FINISHES.pattern)
    plan.paint(wallsOfRoomAt(project(), EAST_POINT), IMAGE_IN_STONE)
    plan.paint({ kind: 'wall-face', wallId: 'south', side: 'left' }, FINISHES.paint)

    expect(plan.finishesAt(STRIPS)).toEqual(
      onStretches({
        ...onWestRoom('pattern'),
        ...onEastRoom('stone'),
        westSouth: 'paint',
        eastSouth: 'paint',
      }),
    )
  })

  it('leave the outer side with the strip of its cladding', () => {
    const plan = mountWithWestRoomFinished()

    plan.paint({ kind: 'story-exterior', floorId: 'ground' }, FINISHES.stucco)

    expect(plan.finishesAt(STRIPS)).toEqual(onStretches(onWestRoom('paint')))
    expect(plan.finishesAt(OUTSIDE)).toEqual({
      outsideSouth: ['stucco'],
      outsideNorth: ['stucco'],
      outsideWest: ['stucco'],
      outsideEast: ['stucco'],
    })
  })

  it('change at once with each paint change and its undo', () => {
    const plan = mountWithWestRoomFinished()

    plan.paint(STORY_WALLS, FINISHES.stucco)

    expect(plan.finishesAt(STRIPS)).toEqual(
      onStretches({ ...onWestRoom('paint'), ...onEastRoom('stucco') }),
    )

    plan.undo()

    expect(plan.finishesAt(STRIPS)).toEqual(onStretches(onWestRoom('paint')))

    plan.undo()

    expect(plan.finishesAt(STRIPS)).toEqual(onStretches({}))
  })

  it('follow a pan of the plan without a new search for the faces of the rooms', () => {
    const plan = mountWithWestRoomFinished()
    const searches = vi.mocked(drawnIndoorFaces).mock.calls.length
    expect(searches).toBeGreaterThan(0)
    const origin = plan.clientOf({ x: 0, y: 0 })

    plan.holdSpace()
    plan.dragFromTo({ x: 1000, y: 1000 }, { x: 2000, y: 1500 })
    plan.releaseSpace()

    expect(plan.clientOf({ x: 0, y: 0 })).not.toEqual(origin)
    expect(plan.finishesAt(STRIPS)).toEqual(onStretches(onWestRoom('paint')))
    expect(drawnIndoorFaces).toHaveBeenCalledTimes(searches)
  })
})

describe('the mark of the active walls on the plan', () => {
  it.each([
    ['with a finish', true],
    ['with no finish yet', false],
  ])('runs along the stretches of the active room %s', (_, finished) => {
    const plan = finished
      ? mountWithWestRoomFinished()
      : mountCladPlan(houseProject(partitionedFloor()))

    plan.activateSurface(wallsOfRoomAt(plan.session.getProject(), WEST_POINT))

    expect(plan.markedAt(MARKS)).toEqual(WEST_STRETCHES)
    expect(plan.finishesAt(STRIPS)).toEqual(onStretches(finished ? onWestRoom('paint') : {}))
    expect(plan.accentLines()).toEqual([])
  })

  it('stays on the active room when its first finish, and the undo of it, rename the room', () => {
    const plan = mountCladPlan(houseProject(partitionedFloor()))
    const westWallsNow = () => wallsOfRoomAt(plan.session.getProject(), WEST_POINT)
    const unfinished = westWallsNow()
    plan.activateSurface(unfinished)

    plan.paint(unfinished, FINISHES.paint)

    expect(westWallsNow()).not.toEqual(unfinished)
    expect(plan.markedAt(MARKS)).toEqual(WEST_STRETCHES)
    expect(plan.activeSurface()).toEqual(westWallsNow())

    plan.undo()

    expect(plan.markedAt(MARKS)).toEqual(WEST_STRETCHES)
    expect(plan.activeSurface()).toEqual(unfinished)
  })

  it('runs along every stretch toward a room for the walls of the story, of that story only', () => {
    const upper = houseFloor([], { id: UPPER_FLOOR_ID, elevation: STOREY_MM, walls: [] })
    const plan = mountCladPlan(houseProject(partitionedFloor(), upper))

    plan.activateSurface(STORY_WALLS)

    expect(plan.markedAt(MARKS)).toEqual(STRIP_NAMES)
    expect(plan.markedAt(OUTSIDE_MARKS)).toEqual([])
    expect(plan.accentLines()).toEqual([])

    plan.activateSurface({ kind: 'story-walls', floorId: UPPER_FLOOR_ID })

    expect(plan.markedAt(MARKS)).toEqual([])
  })
})
