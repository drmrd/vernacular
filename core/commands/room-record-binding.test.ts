import { describe, expect, it } from 'vitest'
import { elementRefOf } from '../elements/element-ref-test-support'
import { createSceneGraphDeriver, wallNetworkBuildCount } from '../index'
import { createDimension, createWall } from '../model/factories'
import type { Point, Project, RoomRecord } from '../model/types'
import type { CommandHandler } from './command'
import { removeElements } from './handlers/element-commands'
import { renameProject } from './handlers/project-commands'
import { rotateEntities } from './handlers/transform-commands'
import { withRoomRecordBinding } from './room-record-binding'
import {
  dispatcherFor,
  drawPartition,
  GROUND_FLOOR_ID,
  loopFloor,
  PARLOR_RECORD_ID,
  recordOfLoopRoom,
  twoLoopsWithOneRecord,
  twoLoopsWithoutRecords,
  twoLoopsWithSideLessRecords,
  UPPER_FLOOR_ID,
} from './testing/room-record-fixtures'

const ONE_BUILD = 1
const NO_BUILDS = 0
const QUARTER_TURN = Math.PI / 2
const ORIGIN: Point = { x: 0, y: 0 }
const DIMENSION_ID = 'width'
const DIMENSION_END: Point = { x: 4000, y: 0 }
/** The middle of the 4000 by 3000 mm room of a loop floor. */
const MIDDLE: Point = { x: 2000, y: 1500 }
/** Small enough that the middle of the room before the move is still inside it afterward. */
const NUDGE: Point = { x: 500, y: 0 }

/** Two loop floors with a side-less record on each, and one dimension on the ground floor. */
function twoLoopsWithOneDimension(): Project {
  const project = twoLoopsWithSideLessRecords()
  const [ground, ...above] = project.floors
  const width = createDimension({ start: ORIGIN, end: DIMENSION_END, id: DIMENSION_ID })
  return { ...project, floors: [{ ...ground!, dimensions: [width] }, ...above] }
}

/** Moves every wall of the ground floor, and leaves the room records alone. */
const moveGroundWalls: CommandHandler<Project, Point> = {
  apply(state, delta) {
    const moved = (point: Point): Point => ({ x: point.x + delta.x, y: point.y + delta.y })
    state.floors = state.floors.map((floor) => {
      if (floor.id !== GROUND_FLOOR_ID) return floor
      const walls = floor.walls.map((wall) => ({
        ...wall,
        start: moved(wall.start),
        end: moved(wall.end),
      }))
      return { ...floor, walls }
    })
  },
}

/** Moves the walls as above, and writes the room records itself. */
const moveGroundWallsAndNameTheRooms: CommandHandler<Project, Point> = {
  apply(state, delta) {
    moveGroundWalls.apply(state, delta)
    state.roomRecords = (state.roomRecords ?? []).map((record) => ({ ...record, name: 'Parlor' }))
  },
}

/** Moves every wall of the ground floor, and draws a wall away from the room on the upper floor. */
const moveGroundWallsAndDrawUpstairs: CommandHandler<Project, Point> = {
  apply(state, delta) {
    moveGroundWalls.apply(state, delta)
    const apart = createWall({ x: 9000, y: 0 }, { x: 9000, y: 3000 }, { id: 'u-apart' })
    state.floors = state.floors.map((floor) =>
      floor.id === UPPER_FLOOR_ID ? { ...floor, walls: [...floor.walls, apart] } : floor,
    )
  },
}

/** A record of the room on the loop floor of this id, anchored in its middle when `anchor` says so. */
function recordOn(floorId: string, anchor?: Point): RoomRecord {
  const { boundary } = recordOfLoopRoom(loopFloor(GROUND_FLOOR_ID))
  return { id: PARLOR_RECORD_ID, floorId, boundary, ...(anchor !== undefined && { anchor }) }
}

describe('room record binding in the command layer', () => {
  it('rewrites the faces of a room record inside the command that replaced the walls', () => {
    const project = twoLoopsWithOneRecord()
    const partition = drawPartition()

    dispatcherFor(project).dispatch(partition)

    const [record] = project.roomRecords ?? []
    const partitionId = partition.params.wall.id
    expect(record?.boundary.map((face) => face.wallId)).toContain(partitionId)
  })

  it('leaves the room records the same objects when no command replaced a walls array', () => {
    const project = twoLoopsWithOneRecord()
    const recordsBefore = project.roomRecords
    const buildsBefore = wallNetworkBuildCount()

    dispatcherFor(project).dispatch(renameProject('Renamed house'))

    expect(project.roomRecords).toBe(recordsBefore)
    expect(wallNetworkBuildCount() - buildsBefore).toBe(NO_BUILDS)
  })

  it('builds one wall network for the changed floor across the command and the derivation', () => {
    const project = twoLoopsWithOneRecord()
    const derive = createSceneGraphDeriver()
    derive(project)
    const buildsBefore = wallNetworkBuildCount()
    const partition = drawPartition()

    dispatcherFor(project).dispatch(partition)
    const [record] = project.roomRecords ?? []
    derive(project)

    expect(record?.boundary.map((face) => face.wallId)).toContain(partition.params.wall.id)
    expect(wallNetworkBuildCount() - buildsBefore).toBe(ONE_BUILD)
  })

  it('leaves a stale record untouched when no command replaced a walls array', () => {
    const project = twoLoopsWithSideLessRecords()
    const [groundBefore] = project.roomRecords ?? []

    dispatcherFor(project).dispatch(renameProject('Renamed house'))

    expect(project.roomRecords?.[0]).toBe(groundBefore)
  })

  it('rebinds only the records of the floors whose walls changed', () => {
    const project = twoLoopsWithSideLessRecords()
    const [groundBefore, upperBefore] = project.roomRecords ?? []

    dispatcherFor(project).dispatch(drawPartition())

    expect(project.roomRecords?.[0]).not.toBe(groundBefore)
    expect(project.roomRecords?.[1]).toBe(upperBefore)
  })

  it('rewrites a record none of whose walls changed when a wall of its floor is removed', () => {
    const project = twoLoopsWithSideLessRecords()
    const [ground, ...above] = project.floors
    const apart = createWall({ x: 9000, y: 0 }, { x: 9000, y: 3000 }, { id: 'g-apart' })
    project.floors = [{ ...ground!, walls: [...ground!.walls, apart] }, ...above]

    dispatcherFor(project).dispatch(removeElements([elementRefOf('wall:g-apart')]))

    const sides = project.roomRecords?.[0]?.boundary.map((face) => face.side)
    expect(sides).not.toContain(undefined)
  })

  it('leaves the walls and the room records the same objects when only a dimension is turned', () => {
    const project = twoLoopsWithOneDimension()
    const recordsBefore = project.roomRecords
    const wallsBefore = project.floors[0]!.walls
    const buildsBefore = wallNetworkBuildCount()

    dispatcherFor(project).dispatch(rotateEntities([DIMENSION_ID], ORIGIN, QUARTER_TURN))

    const [ground] = project.floors
    expect(ground!.dimensions[0]!.end.y).toBeCloseTo(DIMENSION_END.x)
    expect(ground!.walls).toBe(wallsBefore)
    expect(project.roomRecords).toBe(recordsBefore)
    expect(wallNetworkBuildCount() - buildsBefore).toBe(NO_BUILDS)
  })
})

describe('room record binding around a handler', () => {
  it.each([
    ['keeps the anchor of an anchored record', MIDDLE, MIDDLE],
    ['anchors in the moved room a record without an anchor', undefined, { x: 2500, y: 1500 }],
  ])('%s that the handler wrote itself as it moved the walls', (_outcome, anchor, expected) => {
    const record = recordOn(GROUND_FLOOR_ID, anchor)
    const project = { ...twoLoopsWithoutRecords(), roomRecords: [record] }

    withRoomRecordBinding(moveGroundWallsAndNameTheRooms).apply(project, NUDGE)

    expect(project.roomRecords[0]).toMatchObject({ name: 'Parlor', anchor: expected })
  })

  it('leaves the room records out of a project that has none when a wall is drawn', () => {
    const project = twoLoopsWithoutRecords()

    dispatcherFor(project).dispatch(drawPartition())

    expect(project.roomRecords).toBeUndefined()
  })

  it('rebinds a still record on one floor though the command carried a room on another', () => {
    const project = twoLoopsWithSideLessRecords()

    withRoomRecordBinding(moveGroundWallsAndDrawUpstairs).apply(project, NUDGE)

    const [ground, upper] = project.roomRecords ?? []
    expect(ground?.anchor).toEqual({ x: 1100, y: 700 })
    expect(upper?.boundary.map((face) => face.side)).not.toContain(undefined)
  })

  it('leaves the anchor of a record on an unedited floor that has the same wall ids', () => {
    const ground = loopFloor(GROUND_FLOOR_ID)
    const record = recordOn(UPPER_FLOOR_ID, MIDDLE)
    const project = {
      ...twoLoopsWithoutRecords(),
      floors: [ground, { ...ground, id: UPPER_FLOOR_ID }],
      roomRecords: [record],
    }

    withRoomRecordBinding(moveGroundWalls).apply(project, NUDGE)

    expect(project.roomRecords).toEqual([record])
  })
})
