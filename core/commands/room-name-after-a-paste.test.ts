import { describe, expect, it } from 'vitest'
import { sampleBoxBay } from '../bay/bay-test-support'
import { buildClipboardSnapshot, instantiateClipboard } from '../clipboard/clipboard'
import { elementRefOf } from '../elements/element-ref-test-support'
import { pointInPolygon } from '../geometry/polygon'
import type { Floor, Point, Project } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { rebindRoomRecords } from '../topology/room-records-rebind'
import type { PlanRoom } from '../topology/wall-face-records'
import { translateElements } from './handlers/element-commands'
import { pasteEntities, rotateEntities } from './handlers/transform-commands'
import { addWall } from './handlers/wall-commands'
import {
  closedWalls,
  dispatcherFor,
  GROUND_FLOOR_ID,
  loopFloor,
  PARLOR_RECORD_ID,
  recordOfLoopRoom,
  rectangleCorners,
  sideLessRecordOn,
  twoLoopsWithoutRecords,
} from './testing/room-record-fixtures'

/** The middle of the 4000 by 3000 mm room of a loop floor. */
const MIDDLE: Point = { x: 2000, y: 1500 }
const BESIDE: Point = { x: 300, y: 300 }
/** A copy pasted here has its south and north walls along those of the original. */
const ALONG: Point = { x: 300, y: 0 }
const DIAGONALLY_ACROSS: Point = { x: 2500, y: 2000 }
/** 8000 mm from the middle of the room. */
const PIVOT: Point = { x: 10000, y: 1500 }
const ORIGINAL_MOVE: Point = { x: -5000, y: 0 }
const COPY_MOVE: Point = { x: 9000, y: 0 }
const STEPPED_DISTANCE = 6000

type Which = 'original' | 'copy'

/** A room named Parlor, then a copy of its walls, and their bays, pasted at `offset`. */
function parlorWithACopy(offset: Point, floor: Floor = loopFloor(GROUND_FLOOR_ID)) {
  const record = { ...recordOfLoopRoom(loopFloor(GROUND_FLOOR_ID)), anchor: MIDDLE, name: 'Parlor' }
  const project: Project = { ...twoLoopsWithoutRecords(), floors: [floor], roomRecords: [record] }
  const dispatcher = dispatcherFor(project)
  const original = floor.walls.map((wall) => wall.id)
  let minted = 0
  const snapshot = buildClipboardSnapshot(floor, original)
  const entities = instantiateClipboard(snapshot, offset, () => `copy-${String((minted += 1))}`)
  dispatcher.dispatch(pasteEntities(GROUND_FLOOR_ID, entities))
  const walls = { original, copy: entities.walls.map((wall) => wall.id) }
  return { project, dispatcher, walls }
}

type Session = ReturnType<typeof parlorWithACopy>
type Step = Parameters<Session['dispatcher']['dispatch']>[0]

function move({ walls }: Session, which: Which, delta: Point): Step {
  const refs = walls[which].map((id) => elementRefOf(`wall:${id}`))
  return translateElements(refs, delta)
}

/** Runs the last step, and checks that one undo and one redo give back the documents around it. */
function lastStep({ project, dispatcher }: Session, step: Step): void {
  const before = structuredClone(project)
  dispatcher.dispatch(step)
  const after = structuredClone(project)
  dispatcher.undo()
  expect(project).toEqual(before)
  dispatcher.redo()
  expect(project).toEqual(after)
}

/** The names on the rooms of each set of walls, and whether Parlor still has its room. */
function namesAfter({ project, walls }: Session) {
  const records = project.roomRecords ?? []
  const { rooms } = deriveFloorPlanGeometry(project.floors[0]!, { records })
  const roomsOn = (ids: readonly string[]): PlanRoom[] =>
    rooms.filter((room) => room.faces.some((face) => ids.includes(face.wallId)))
  const namesOn = (ids: readonly string[]) =>
    roomsOn(ids).map((room) => records.find((record) => record.id === room.recordId)?.name)
  const [originalRoom] = roomsOn(walls.original)
  const anchor = records[0]?.anchor
  return {
    original: namesOn(walls.original),
    copy: namesOn(walls.copy),
    unbound: records.filter((record) => rooms.every((room) => room.recordId !== record.id)),
    anchorInTheOriginal:
      anchor !== undefined &&
      originalRoom !== undefined &&
      pointInPolygon(anchor, originalRoom.outerPolygon),
  }
}

const PARLOR_ON_THE_ORIGINAL = {
  original: ['Parlor'],
  copy: [undefined],
  unbound: [],
  anchorInTheOriginal: true,
}

describe('a room name after its pasted copy and the original are parted', () => {
  it.each(
    [BESIDE, ALONG, DIAGONALLY_ACROSS].flatMap(({ x, y }) => [
      { x, y, which: 'original' as const, delta: ORIGINAL_MOVE },
      { x, y, which: 'copy' as const, delta: COPY_MOVE },
    ]),
  )(
    'stays on the original when the copy is pasted at ($x, $y) and the $which is moved away',
    ({ x, y, which, delta }) => {
      const session = parlorWithACopy({ x, y })

      lastStep(session, move(session, which, delta))

      expect(namesAfter(session)).toEqual(PARLOR_ON_THE_ORIGINAL)
    },
  )

  it.each([
    ['a quarter turn', Math.PI / 2],
    ['30 degrees', Math.PI / 6],
  ])('stays on the original when the original is turned by %s', (_turn, radians) => {
    const session = parlorWithACopy(BESIDE)

    lastStep(session, rotateEntities(session.walls.original, PIVOT, radians))

    expect(namesAfter(session)).toEqual(PARLOR_ON_THE_ORIGINAL)
  })

  it('stays on the original when the room has a bay that is copied with it', () => {
    const bay = sampleBoxBay({
      hostWallId: `${GROUND_FLOOR_ID}-south`,
      side: 'negative',
      position: MIDDLE.x,
    })
    const session = parlorWithACopy(BESIDE, { ...loopFloor(GROUND_FLOOR_ID), bays: [bay] })

    lastStep(session, move(session, 'original', ORIGINAL_MOVE))

    expect(session.project.floors[0]?.bays).toHaveLength(2)
    expect(namesAfter(session)).toEqual(PARLOR_ON_THE_ORIGINAL)
  })
})

const DIRECTIONS = [
  { direction: 'to the right', unit: { x: 1, y: 0 } },
  { direction: 'up', unit: { x: 0, y: 1 } },
  { direction: 'diagonally', unit: { x: 1, y: 1 } },
]

const STEPPED_MOVES = [BESIDE, ALONG].flatMap(({ x, y }) =>
  (['original', 'copy'] as const).flatMap((which) =>
    [100, 1000].flatMap((length) =>
      DIRECTIONS.map(({ direction, unit }) => ({ x, y, which, length, direction, unit })),
    ),
  ),
)

/** Moves one set of walls 6000 mm along each axis of `unit`, one command for each step. */
function moveInSteps(session: Session, which: Which, step: Point): void {
  const count = STEPPED_DISTANCE / Math.max(step.x, step.y)
  for (let index = 1; index < count; index += 1) {
    session.dispatcher.dispatch(move(session, which, step))
  }
  lastStep(session, move(session, which, step))
}

describe('a room name after its pasted copy and the original are parted in steps', () => {
  it.each(STEPPED_MOVES)(
    'stays on the original, pasted at ($x, $y), with the $which moved $direction by $length mm',
    ({ x, y, which, length, unit }) => {
      const session = parlorWithACopy({ x, y })

      moveInSteps(session, which, { x: unit.x * length, y: unit.y * length })

      expect(namesAfter(session)).toEqual(PARLOR_ON_THE_ORIGINAL)
    },
  )

  it.each([BESIDE, ALONG])(
    'keeps only the faces of the original once another wall is drawn, pasted at ($x, $y)',
    (offset) => {
      const session = parlorWithACopy(offset)
      moveInSteps(session, 'original', { x: 100, y: 0 })

      const newWall = addWall(GROUND_FLOOR_ID, { x: 20000, y: 0 }, { x: 21000, y: 0 })
      session.dispatcher.dispatch(newWall)

      const boundary = session.project.roomRecords?.[0]?.boundary ?? []
      expect(boundary.map((face) => face.wallId).sort()).toEqual([...session.walls.original].sort())
      expect(namesAfter(session)).toEqual(PARLOR_ON_THE_ORIGINAL)
    },
  )
})

/** The loop with its south and north walls run on to the east, so that its east wall can move. */
function loopWithLongSides(): Floor {
  const floor = loopFloor(GROUND_FLOOR_ID)
  const walls = floor.walls.map((wall) => {
    if (wall.id.endsWith('-south')) return { ...wall, end: { ...wall.end, x: 6000 } }
    if (wall.id.endsWith('-north')) return { ...wall, start: { ...wall.start, x: 6000 } }
    return wall
  })
  return { ...floor, walls }
}

describe('the anchor of a room name when one wall of its room is moved', () => {
  it('stays at its coordinates when the wall moves outward', () => {
    const floor = loopWithLongSides()
    const record = { ...recordOfLoopRoom(floor), anchor: MIDDLE, name: 'Parlor' }
    const project = { ...twoLoopsWithoutRecords(), floors: [floor], roomRecords: [record] }
    const east = elementRefOf(`wall:${GROUND_FLOOR_ID}-east`)

    dispatcherFor(project).dispatch(translateElements([east], { x: 500, y: 0 }))

    const { rooms } = deriveFloorPlanGeometry(project.floors[0]!, { records: project.roomRecords })
    expect(rooms.map((room) => room.recordId)).toEqual([record.id])
    expect(Math.max(...rooms[0]!.polygon.map((corner) => corner.x))).toBeCloseTo(4500)
    expect(project.roomRecords?.[0]?.anchor).toEqual(MIDDLE)
  })
})

describe('rebinding beside a record whose anchor was carried', () => {
  it('keeps the faces of the carried record and gives its room to no other record', () => {
    const unsided = { ...sideLessRecordOn(GROUND_FLOOR_ID), anchor: MIDDLE }
    const carried = { ...unsided, id: 'carried', name: 'Parlor' }
    const other = { ...unsided, id: 'other', name: 'Study', boundary: unsided.boundary.slice(0, 2) }
    const project = { ...twoLoopsWithoutRecords(), roomRecords: [carried, other] }

    const rebound = rebindRoomRecords(project, [GROUND_FLOOR_ID], new Set([carried.id]))

    expect(rebound).toBe(project)
  })
})

describe('a room record without an anchor, on a room that is moved across another room', () => {
  it('is anchored on its own room before the move, and keeps its own faces', () => {
    const floor = loopFloor(GROUND_FLOOR_ID)
    const corners = rectangleCorners({ x: 6000, y: 300 }, { x: 10000, y: 3300 })
    const walls = [...floor.walls, ...closedWalls('other', corners)]
    const { boundary } = sideLessRecordOn(GROUND_FLOOR_ID)
    const record = { id: PARLOR_RECORD_ID, floorId: floor.id, boundary, name: 'Parlor' }
    const project: Project = {
      ...twoLoopsWithoutRecords(),
      floors: [{ ...floor, walls }],
      roomRecords: [record],
    }
    const dispatcher = dispatcherFor(project)
    const named = floor.walls.map((wall) => elementRefOf(`wall:${wall.id}`))

    dispatcher.dispatch(translateElements(named, { x: 5000, y: 0 }))

    const [moved] = project.roomRecords ?? []
    const ownFaces = recordOfLoopRoom(floor).boundary
    expect(moved?.boundary).toHaveLength(ownFaces.length)
    expect(moved?.boundary).toEqual(expect.arrayContaining([...ownFaces]))
    expect(moved?.anchor).toEqual({ x: 7000, y: 1500 })
    dispatcher.undo()
    expect(project.roomRecords).toEqual([record])
  })
})
