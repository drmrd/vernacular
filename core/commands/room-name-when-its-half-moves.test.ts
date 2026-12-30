import { describe, expect, it } from 'vitest'
import { createWall } from '../model/factories'
import type { Project, Wall } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { addWall } from './handlers/wall-commands'
import {
  BLOCK,
  floorOf,
  move,
  namedRecord,
  PARLOR,
  projectOf,
  roomNamedOn,
  STUDY,
  STUDY_LABEL,
  WIDE_L,
  WEST_OF_DIVIDER,
} from './testing/room-name-fixtures'
import {
  closedWalls,
  dispatcherFor,
  GROUND_FLOOR_ID,
  loopFloor,
  rectangleCorners,
  UPPER_FLOOR_ID,
} from './testing/room-record-fixtures'

/** The east part of a room, open to the west, with a step in its far end: five walls. */
const STEPPED_EAST = [
  createWall({ x: 4000, y: 0 }, { x: 8000, y: 0 }, { id: 'bs' }),
  createWall({ x: 8000, y: 0 }, { x: 8000, y: 1500 }, { id: 'b1' }),
  createWall({ x: 8000, y: 1500 }, { x: 9000, y: 1500 }, { id: 'b2' }),
  createWall({ x: 9000, y: 1500 }, { x: 9000, y: 3000 }, { id: 'b3' }),
  createWall({ x: 9000, y: 3000 }, { x: 4000, y: 3000 }, { id: 'bn' }),
]
/** Two walls that meet in a point to the west and close the stepped east part. */
const POINTED_WEST = [
  createWall({ x: 4000, y: 3000 }, { x: 0, y: 1500 }, { id: 'n1' }),
  createWall({ x: 0, y: 1500 }, { x: 4000, y: 0 }, { id: 'n2' }),
]
/** Drawn to the south. Moved north by its own distance, it divides the room at x = 4000. */
const DIVIDING_BLOCK = closedWalls(
  'divider',
  rectangleCorners({ x: 3900, y: -9000 }, { x: 4100, y: -6000 }),
)
const INTO_THE_ROOM = { x: 0, y: 9000 }

/**
 * The walls around the room that shows this name. A wall that ends inside the block is also a face
 * of the slivers there, so a wall alone does not pick out the room.
 */
function wallsAroundName(project: Project, recordId: string): string[] | undefined {
  const records = project.roomRecords ?? []
  const { rooms } = deriveFloorPlanGeometry(project.floors[0]!, { records })
  return rooms.find((room) => room.recordId === recordId)?.faces.map((face) => face.wallId)
}

describe('a named room that walls enclosing something divided', () => {
  it('goes with its half when that half has only two of the walls that the record names', () => {
    const floor = floorOf([...POINTED_WEST, ...STEPPED_EAST, ...DIVIDING_BLOCK])
    const label = { name: 'Study', anchor: { x: 2500, y: 1500 } }
    const project = projectOf(floor, [namedRecord(floor, 'n1', label)])
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(move(DIVIDING_BLOCK, INTO_THE_ROOM))
    dispatcher.dispatch(move([...POINTED_WEST, ...DIVIDING_BLOCK], { x: -14000, y: 0 }))

    expect(project.roomRecords?.[0]?.anchor?.x).toBeCloseTo(-11500)
    expect(project.roomRecords?.[0]?.anchor?.y).toBeCloseTo(1500)
    expect(wallsAroundName(project, 'Study')).toContain('n1')
  })
})

/** The west part and the block that closes it off from the stepped east part. */
const DIVIDED_WEST_HALF = [...WEST_OF_DIVIDER, ...DIVIDING_BLOCK]
/** Takes the west half over the east part and out on its far side. */
const PAST_THE_EAST_PART = 14000

describe('a named half that is then moved across the rest of the old room', () => {
  it.each([1000, 7000])('keeps its anchor and its name in steps of %s mm', (step) => {
    const floor = floorOf([...WEST_OF_DIVIDER, ...STEPPED_EAST, ...DIVIDING_BLOCK])
    const label = { name: 'Parlor', anchor: { x: 2000, y: 1500 } }
    const project = projectOf(floor, [namedRecord(floor, 'as', label)])
    const dispatcher = dispatcherFor(project)
    const expectParlorOnItsHalf = () => {
      expect(project.roomRecords?.[0]?.anchor).toEqual({ x: 16000, y: 1500 })
      expect(wallsAroundName(project, 'Parlor')).toContain('as')
    }

    dispatcher.dispatch(move(DIVIDING_BLOCK, INTO_THE_ROOM))
    for (let moved = 0; moved < PAST_THE_EAST_PART; moved += step) {
      dispatcher.dispatch(move(DIVIDED_WEST_HALF, { x: step, y: 0 }))
    }

    expectParlorOnItsHalf()

    dispatcher.dispatch(addWall(GROUND_FLOOR_ID, { x: 60000, y: 0 }, { x: 61000, y: 0 }))

    expectParlorOnItsHalf()
  })
})

describe('a named room that a room with no name has passed partly across', () => {
  it('stays when only one of its walls then moves together with that room', () => {
    const floor = floorOf([...PARLOR, ...STUDY])
    const project = projectOf(floor, [namedRecord(floor, 'study-0', STUDY_LABEL)])
    const dispatcher = dispatcherFor(project)

    for (let step = 0; step < 4; step += 1) dispatcher.dispatch(move(PARLOR, { x: 1500, y: 300 }))
    dispatcher.dispatch(move([...PARLOR, STUDY[0]!], { x: 500, y: 0 }))

    expect(project.roomRecords?.[0]?.anchor).toEqual(STUDY_LABEL.anchor)
  })
})

/** A room that stands far to the west of the L and takes no part in any move. */
const FAR_PARLOR = closedWalls('far', rectangleCorners({ x: -10000, y: 0 }, { x: -6000, y: 3000 }))
const HALF_OF_THE_L: Wall[] = [...WIDE_L.slice(0, 3), ...BLOCK]
const EASTWARD = { x: 14000, y: 0 }
const IN_THE_EAST_ARM = { name: 'Study', anchor: { x: 4500, y: 1500 } }
const AFTER_THE_MOVE = { x: 18500, y: 1500 }

describe('a named room among other records that walls enclosing something divided', () => {
  it('goes with its half when the record of another room comes first', () => {
    const floor = floorOf([...FAR_PARLOR, ...WIDE_L, ...BLOCK])
    const far = namedRecord(floor, 'far-0', { name: 'Parlor', anchor: { x: -8000, y: 1500 } })
    const study = namedRecord(floor, 'l-1', IN_THE_EAST_ARM)
    const project = projectOf(floor, [far, study])
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(move(BLOCK, INTO_THE_ROOM))
    dispatcher.dispatch(move(HALF_OF_THE_L, EASTWARD))

    expect(project.roomRecords?.[1]?.anchor).toEqual(AFTER_THE_MOVE)
    expect(roomNamedOn(project, 'l-1').name).toBe('Study')
  })

  it.each([
    { what: 'when the command moves walls of that floor only', upstairs: [] },
    { what: 'when the command moves walls of both floors', upstairs: loopFloor('u').walls },
  ])('goes with its half on the second floor of the project, $what', ({ upstairs }) => {
    const upper = loopFloor(UPPER_FLOOR_ID)
    const ground = floorOf([...WIDE_L, ...BLOCK])
    const parlor = namedRecord(upper, 'u-south', { name: 'Parlor', anchor: { x: 2000, y: 1500 } })
    const study = namedRecord(ground, 'l-1', IN_THE_EAST_ARM)
    const project = { ...projectOf(ground, [parlor, study]), floors: [upper, ground] }
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(move(BLOCK, INTO_THE_ROOM))
    dispatcher.dispatch(move([...upstairs, ...HALF_OF_THE_L], EASTWARD))

    expect(project.roomRecords?.[1]?.anchor).toEqual(AFTER_THE_MOVE)
    expect(roomNamedOn(project, 'l-1').name).toBe('Study')
    expect(roomNamedOn(project, 'u-south').name).toBe('Parlor')
  })
})
