import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import { decodeDocument } from '../format/codec/decode-document'
import { encodeDocument } from '../format/codec/encode-document'
import { roomSurfaceKey, solidTreatment, surfaceKey } from '../model/paint'
import type { Point, Project } from '../model/types'
import { resolveSurfacePaint } from '../paint/resolve-surface-paint'
import { deriveSceneGraph } from '../scene/scene-graph'
import { removeElements } from './handlers/element-commands'
import { assignSurfaceTreatment } from './handlers/paint-commands'
import { removeFloor } from './handlers/project-commands'
import { addWall, moveWallEndpoint } from './handlers/wall-commands'
import {
  LEFT_POINT,
  leftRoomSession,
  partitionWallId,
  RIGHT_POINT,
  roomSurfaceAt,
} from './testing/room-finish-fixtures'
import { drawPartition, GROUND_FLOOR_ID } from './testing/room-record-fixtures'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')
const OAK = solidTreatment(colorFromHex('#c8b89a'), 'matte')
const SLATE = solidTreatment(colorFromHex('#5f6b73'), 'matte')
const LINEN = solidTreatment(colorFromHex('#efe8da'), 'matte')
const ROSE = solidTreatment(colorFromHex('#b98282'), 'matte')

const LEFT_OWN = { floor: SAGE, ceiling: OAK }
const STORY = { floor: SLATE, ceiling: LINEN }

/** What the floor and ceiling of the ground floor room at the point show as it is now. */
function shownAt(project: Project, point: Point) {
  return {
    floor: resolveSurfacePaint(project, roomSurfaceAt(project, point)),
    ceiling: resolveSurfacePaint(project, roomSurfaceAt(project, point, 'room-ceiling')),
  }
}

/** Two rooms under a story finish, the left one with a floor and a ceiling finish of its own. */
function leftFinishedRoom() {
  const session = leftRoomSession()
  const { dispatcher, finish } = session
  const story = { floorId: GROUND_FLOOR_ID }
  dispatcher.dispatch(assignSurfaceTreatment({ kind: 'floor', ...story }, SLATE))
  dispatcher.dispatch(assignSurfaceTreatment({ kind: 'ceiling', ...story }, LINEN))
  finish(SAGE)
  finish(OAK, 'room-ceiling')
  return session
}

/** The same, with a floor finish on the right room too, applied after the left one. */
function bothFinishedRooms() {
  const session = leftFinishedRoom()
  const { project, dispatcher } = session
  dispatcher.dispatch(assignSurfaceTreatment(roomSurfaceAt(project, RIGHT_POINT), ROSE))
  return session
}

/** The stored finishes without those of the floor and the ceiling of the ground story. */
function withoutGroundStoryFinishes({ recordIds, paint }: ReturnType<typeof storedFinishes>) {
  const ofStory = (['floor', 'ceiling'] as const).map((kind) =>
    surfaceKey({ kind, floorId: GROUND_FLOOR_ID }),
  )
  const kept = Object.entries(paint ?? {}).filter(([key]) => !ofStory.includes(key))
  return { recordIds, paint: Object.fromEntries(kept) }
}

function storedFinishes({ roomRecords, paint }: Project) {
  return structuredClone({ recordIds: roomRecords?.map(({ id }) => id), paint })
}

function groundRooms(project: Project) {
  return deriveSceneGraph(project).rooms.filter((room) => room.floorId === GROUND_FLOOR_ID)
}

type Session = ReturnType<typeof leftFinishedRoom>

function drawWalls({ dispatcher }: Session, ...walls: [Point, Point][]) {
  for (const [start, end] of walls) {
    const { status } = dispatcher.dispatch(addWall(GROUND_FLOOR_ID, start, end))
    expect(status).toBe('applied')
  }
}

function removeWall({ dispatcher }: Session, id: string) {
  expect(dispatcher.dispatch(removeElements([{ kind: 'wall', id }])).status).toBe('applied')
}

describe('a wall that meets the finished room and leaves it whole', () => {
  it.each<{ edit: string; wall: [Point, Point] }>([
    {
      edit: 'tees into its west wall from outside',
      wall: [
        { x: -900, y: 1200 },
        { x: 0, y: 1200 },
      ],
    },
    {
      edit: 'stands in it as a stub',
      wall: [
        { x: 1000, y: 0 },
        { x: 1000, y: 700 },
      ],
    },
  ])('keeps the finish when a new wall $edit', ({ wall }) => {
    const session = leftFinishedRoom()

    drawWalls(session, wall)

    expect(shownAt(session.project, LEFT_POINT)).toEqual(LEFT_OWN)
    expect(shownAt(session.project, RIGHT_POINT)).toEqual(STORY)
  })
})

describe('a wall that takes a part out of the finished room', () => {
  it('keeps the finish on the main part and not in a closet in the corner', () => {
    const session = leftFinishedRoom()

    drawWalls(
      session,
      [
        { x: 0, y: 600 },
        { x: 600, y: 600 },
      ],
      [
        { x: 600, y: 600 },
        { x: 600, y: 0 },
      ],
    )

    expect(shownAt(session.project, LEFT_POINT)).toEqual(LEFT_OWN)
    expect(shownAt(session.project, { x: 300, y: 300 })).toEqual(STORY)
  })

  it('keeps the finish on the part that holds the anchor of the room', () => {
    const session = leftFinishedRoom()
    const anchor = session.project.roomRecords?.[0]?.anchor
    if (anchor === undefined) throw new Error('expected a record with an anchor')

    drawWalls(session, [
      { x: 0, y: 1000 },
      { x: 2000, y: 1000 },
    ])

    const [south, north] = [
      { x: 1000, y: 500 },
      { x: 1000, y: 2000 },
    ]
    const [held, other] = anchor.y > 1000 ? [north, south] : [south, north]
    expect(shownAt(session.project, held)).toEqual(LEFT_OWN)
    expect(shownAt(session.project, other)).toEqual(STORY)
  })
})

describe('a wall that is deleted or moved beside the finished room', () => {
  it('stores the finish while the room is open and shows it when the wall is drawn again', () => {
    const session = leftFinishedRoom()
    const stored = storedFinishes(session.project)

    removeWall(session, `${GROUND_FLOOR_ID}-west`)

    const rooms = groundRooms(session.project)
    expect(rooms).toHaveLength(1)
    expect(shownAt(session.project, RIGHT_POINT)).toEqual(STORY)
    expect(storedFinishes(session.project)).toEqual(stored)

    drawWalls(session, [
      { x: 0, y: 3000 },
      { x: 0, y: 0 },
    ])

    expect(shownAt(session.project, LEFT_POINT)).toEqual(LEFT_OWN)
  })

  it('keeps what both rooms show when the wall between them moves', () => {
    const { project, dispatcher } = leftFinishedRoom()
    const partition = partitionWallId(GROUND_FLOOR_ID)

    dispatcher.dispatch(moveWallEndpoint(GROUND_FLOOR_ID, partition, 'start', { x: 2500, y: 0 }))
    dispatcher.dispatch(moveWallEndpoint(GROUND_FLOOR_ID, partition, 'end', { x: 2500, y: 3000 }))

    expect(shownAt(project, { x: 2250, y: 1500 })).toEqual(LEFT_OWN)
    expect(shownAt(project, RIGHT_POINT)).toEqual(STORY)
  })
})

describe('removing the wall between the finished room and its neighbor', () => {
  it('shows the finish over the whole merged room when the neighbor has none', () => {
    const session = leftFinishedRoom()

    removeWall(session, partitionWallId(GROUND_FLOOR_ID))

    expect(groundRooms(session.project)).toHaveLength(1)
    expect(shownAt(session.project, RIGHT_POINT)).toEqual(LEFT_OWN)
  })

  it('shows the left finish and stores both, and one undo gives each room its own again', () => {
    const session = bothFinishedRooms()
    const { project, dispatcher } = session
    const stored = storedFinishes(project)
    expect(stored.recordIds).toHaveLength(2)

    removeWall(session, partitionWallId(GROUND_FLOOR_ID))

    expect(shownAt(project, RIGHT_POINT)).toEqual(LEFT_OWN)
    expect(storedFinishes(project)).toEqual(stored)

    dispatcher.undo()

    expect(shownAt(project, LEFT_POINT)).toEqual(LEFT_OWN)
    expect(shownAt(project, RIGHT_POINT)).toEqual({ floor: ROSE, ceiling: LINEN })
  })

  it('gives each room its own finish again when the wall is drawn again', () => {
    const session = bothFinishedRooms()
    const { project, dispatcher } = session
    removeWall(session, partitionWallId(GROUND_FLOOR_ID))
    expect(shownAt(project, RIGHT_POINT)).toEqual(LEFT_OWN)

    dispatcher.dispatch(drawPartition())

    expect(shownAt(project, LEFT_POINT)).toEqual(LEFT_OWN)
    expect(shownAt(project, RIGHT_POINT)).toEqual({ floor: ROSE, ceiling: LINEN })
  })
})

describe('removing the story of finished rooms', () => {
  it('stores the room finishes in a document that decodes, and one undo shows them again', () => {
    const { project, dispatcher } = bothFinishedRooms()
    const stored = storedFinishes(project)
    const [leftId = ''] = stored.recordIds ?? []

    dispatcher.dispatch(removeFloor(GROUND_FLOOR_ID))

    expect(() => deriveSceneGraph(project)).not.toThrow()
    expect(groundRooms(project)).toEqual([])
    expect(storedFinishes(project)).toEqual(withoutGroundStoryFinishes(stored))
    const decoded = decodeDocument(encodeDocument(project, undefined).bytes)
    if (!decoded.ok) throw new Error(`expected a decode: ${JSON.stringify(decoded.failure)}`)
    expect(decoded.value.project.paint?.[roomSurfaceKey('room-floor', leftId)]).toEqual(SAGE)

    dispatcher.undo()

    expect(shownAt(project, LEFT_POINT)).toEqual(LEFT_OWN)
    expect(shownAt(project, RIGHT_POINT)).toEqual({ floor: ROSE, ceiling: LINEN })
  })
})
