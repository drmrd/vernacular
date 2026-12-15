import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Floor, Point, Project, RoomRecord } from '../model/types'
import { deriveFloorPlanGeometry } from './floor-plan-geometry'
import { roomAnchor } from './room-records'
import { anchorUnanchoredRecords, rebindRoomRecords } from './room-records-rebind'
import type { PlanRoom } from './wall-face-records'

const WIDTH_MM = 4000
const DEPTH_MM = 3000
const ROOM_CENTER: Point = { x: WIDTH_MM / 2, y: DEPTH_MM / 2 }
const FAR_FROM_EVERY_ROOM: Point = { x: -50000, y: -50000 }

const southWest: Point = { x: 0, y: 0 }
const southEast: Point = { x: WIDTH_MM, y: 0 }
const northEast: Point = { x: WIDTH_MM, y: DEPTH_MM }
const northWest: Point = { x: 0, y: DEPTH_MM }
const eastMiddle: Point = { x: WIDTH_MM, y: DEPTH_MM / 2 }
const OFF_CENTER_INSIDE_ROOM: Point = { x: 600, y: 700 }

interface LoopShape {
  readonly depth: number
  readonly thickness: number
}

/** A closed loop of four walls, one room. */
function wholeLoopFloor(floorId: string): Floor {
  return createFloor(floorId, {
    id: floorId,
    walls: [
      createWall(southWest, southEast, { id: `${floorId}-south` }),
      createWall(southEast, northEast, { id: `${floorId}-east` }),
      createWall(northEast, northWest, { id: `${floorId}-north` }),
      createWall(northWest, southWest, { id: `${floorId}-west` }),
    ],
  })
}

/** The same room, with the east wall replaced by two walls of new ids. */
function splitEastFloor(floorId: string): Floor {
  const whole = wholeLoopFloor(floorId)
  return {
    ...whole,
    walls: [
      whole.walls[0]!,
      createWall(southEast, eastMiddle, { id: `${floorId}-east-lower` }),
      createWall(eastMiddle, northEast, { id: `${floorId}-east-upper` }),
      whole.walls[2]!,
      whole.walls[3]!,
    ],
  }
}

/** The loop of `wholeLoopFloor` with the given depth and wall thickness, under the same wall ids. */
function loopFloor(floorId: string, { depth, thickness }: LoopShape): Floor {
  const north = { x: WIDTH_MM, y: depth }
  const northWestCorner = { x: 0, y: depth }
  return createFloor(floorId, {
    id: floorId,
    walls: [
      createWall(southWest, southEast, { id: `${floorId}-south`, thickness }),
      createWall(southEast, north, { id: `${floorId}-east`, thickness }),
      createWall(north, northWestCorner, { id: `${floorId}-north`, thickness }),
      createWall(northWestCorner, southWest, { id: `${floorId}-west`, thickness }),
    ],
  })
}

function projectOf(floors: readonly Floor[], records: readonly RoomRecord[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, floors: [...floors], roomRecords: records }
}

function onlyRoomOf(floor: Floor): ReturnType<typeof deriveFloorPlanGeometry>['rooms'][number] {
  const [room] = deriveFloorPlanGeometry(floor).rooms
  if (room === undefined) throw new Error(`expected a room on floor ${floor.id}`)
  return room
}

/** A record of the room as the floor was drawn before the edit. */
function recordOfRoom(
  floor: Floor,
  id: string,
  anchor: Point | undefined = ROOM_CENTER,
): RoomRecord {
  return { id, floorId: floor.id, boundary: onlyRoomOf(floor).faces, anchor }
}

function recordsOf(project: Project): readonly RoomRecord[] {
  return project.roomRecords ?? []
}

function faceKeys(faces: readonly { readonly wallId: string; readonly side?: string }[]): string[] {
  return faces.map((face) => `${face.wallId}:${face.side}`).sort()
}

describe('rebindRoomRecords', () => {
  it('rewrites the faces of a bound record to the faces its room has after a wall edit', () => {
    const record = recordOfRoom(wholeLoopFloor('g'), 'r1')
    const project = projectOf([splitEastFloor('g')], [record])

    const [rebound] = recordsOf(rebindRoomRecords(project, ['g']))

    expect(faceKeys(rebound!.boundary)).toEqual(faceKeys(onlyRoomOf(splitEastFloor('g')).faces))
    expect(rebound!.id).toBe('r1')
  })

  it('keeps the anchor of a record while it is still inside its room', () => {
    const record = recordOfRoom(wholeLoopFloor('g'), 'r1', OFF_CENTER_INSIDE_ROOM)
    const project = projectOf([splitEastFloor('g')], [record])

    const [rebound] = recordsOf(rebindRoomRecords(project, ['g']))

    expect(rebound!.anchor).toBe(record.anchor)
  })

  it('moves the anchor of a record into its room when the anchor left the room', () => {
    const floor = wholeLoopFloor('g')
    const record = recordOfRoom(floor, 'r1', FAR_FROM_EVERY_ROOM)

    const [rebound] = recordsOf(rebindRoomRecords(projectOf([floor], [record]), ['g']))

    expect(pointInPolygon(rebound!.anchor!, onlyRoomOf(floor).clearPolygon)).toBe(true)
  })

  it('leaves a record that found no room equal to what it was', () => {
    const lost: RoomRecord = {
      id: 'lost',
      floorId: 'g',
      boundary: [{ wallId: 'removed', side: 'positive' }],
      anchor: FAR_FROM_EVERY_ROOM,
    }
    const project = projectOf([wholeLoopFloor('g')], [lost])

    expect(recordsOf(rebindRoomRecords(project, ['g']))[0]).toBe(lost)
  })

  it('drops the anchor of a record whose room has no clear interior after a wall edit', () => {
    const record = recordOfRoom(wholeLoopFloor('g'), 'r1')
    const project = projectOf([loopFloor('g', { depth: 100, thickness: 100 })], [record])

    const first = rebindRoomRecords(project, ['g'])

    expect(recordsOf(first)[0]!.anchor).toBeUndefined()
    expect(rebindRoomRecords(first, ['g'])).toBe(first)
  })

  it('changes only the records of the floors it is given', () => {
    const staleGround = recordOfRoom(wholeLoopFloor('g'), 'ground')
    const staleUpper = recordOfRoom(wholeLoopFloor('u'), 'upper')
    const project = projectOf([splitEastFloor('g'), splitEastFloor('u')], [staleGround, staleUpper])

    const [ground, upper] = recordsOf(rebindRoomRecords(project, ['g']))

    expect(faceKeys(ground!.boundary)).toContain('g-east-lower:positive')
    expect(upper).toBe(staleUpper)
  })

  it('gives back the project it was given when every record is current', () => {
    const floor = wholeLoopFloor('g')
    const project = projectOf([floor], [recordOfRoom(floor, 'r1')])

    expect(rebindRoomRecords(project, ['g'])).toBe(project)
  })

  it('gives back the same project on a second rebind of a room with a hole', () => {
    const floor = floorWithFreeStandingLoop('g')
    const unanchored: RoomRecord = { id: 'r1', floorId: 'g', boundary: onlyRoomOf(floor).faces }
    const project = projectOf([floor], [unanchored])

    const first = rebindRoomRecords(project, ['g'])

    expect(rebindRoomRecords(first, ['g'])).toBe(first)
  })
})

describe('anchorUnanchoredRecords', () => {
  function sideLessRecord(floor: Floor, id: string): RoomRecord {
    return {
      id,
      floorId: floor.id,
      boundary: onlyRoomOf(floor).faces.map(({ wallId }) => ({ wallId })),
    }
  }

  it('gives a record that has no anchor the sides of its room faces', () => {
    const floor = wholeLoopFloor('g')
    const project = projectOf([floor], [sideLessRecord(floor, 'r1')])

    const [anchored] = recordsOf(anchorUnanchoredRecords(project, ['g']))

    expect(faceKeys(anchored!.boundary)).toEqual(faceKeys(onlyRoomOf(floor).faces))
  })

  it('gives a record that has no anchor an anchor inside its room', () => {
    const floor = wholeLoopFloor('g')
    const project = projectOf([floor], [sideLessRecord(floor, 'r1')])

    const [anchored] = recordsOf(anchorUnanchoredRecords(project, ['g']))

    expect(pointInPolygon(anchored!.anchor!, onlyRoomOf(floor).clearPolygon)).toBe(true)
  })

  it('leaves a record that already has an anchor equal to what it was', () => {
    const floor = wholeLoopFloor('g')
    const record = recordOfRoom(floor, 'r1', { x: 100, y: 100 })
    const project = projectOf([floor], [record])

    expect(recordsOf(anchorUnanchoredRecords(project, ['g']))).toEqual([record])
  })

  it('gives back the project it was given when every record has an anchor', () => {
    const floor = wholeLoopFloor('g')
    const project = projectOf([floor], [recordOfRoom(floor, 'r1', OFF_CENTER_INSIDE_ROOM)])

    expect(anchorUnanchoredRecords(project, ['g'])).toBe(project)
  })

  it('leaves a record without an anchor when its room has no clear interior', () => {
    const thin = loopFloor('g', { depth: 100, thickness: 100 })
    const project = projectOf(
      [thin],
      [{ id: 'r1', floorId: 'g', boundary: onlyRoomOf(thin).faces }],
    )

    expect(anchorUnanchoredRecords(project, ['g'])).toBe(project)
  })

  it('changes only the records of the floors it is given', () => {
    const ground = wholeLoopFloor('g')
    const upper = wholeLoopFloor('u')
    const unanchoredUpper = sideLessRecord(upper, 'upper')
    const project = projectOf([ground, upper], [sideLessRecord(ground, 'ground'), unanchoredUpper])

    const [anchoredGround, untouchedUpper] = recordsOf(anchorUnanchoredRecords(project, ['g']))

    expect(anchoredGround!.anchor).toBeDefined()
    expect(untouchedUpper).toBe(unanchoredUpper)
  })
})

const HALF_STEP_MM = 1

function ringOf(...corners: readonly (readonly [number, number])[]): Point[] {
  return corners.map(([x, y]) => ({ x, y }))
}

function planRoomOf(outline: Point[], holes: Point[][] = []): PlanRoom {
  return {
    id: 'room:faces:a',
    polygon: outline,
    clearPolygon: outline,
    outerPolygon: outline,
    holes,
    area: 1,
    wallIds: ['a'],
    faces: [{ wallId: 'a', side: 'positive' }],
  }
}

function distanceToSegment(point: Point, start: Point, end: Point): number {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const along = ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy)
  const t = Math.min(1, Math.max(0, along))
  return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy))
}

function distanceToRing(point: Point, ring: readonly Point[]): number {
  return Math.min(
    ...ring.map((start, index) =>
      distanceToSegment(point, start, ring[(index + 1) % ring.length]!),
    ),
  )
}

/** The distance from `point` to the nearest edge of the outline or of any hole. */
function clearanceOf(point: Point, room: PlanRoom): number {
  return Math.min(
    ...[room.clearPolygon, ...(room.holes ?? [])].map((r) => distanceToRing(point, r)),
  )
}

function expectStrictlyInside(room: PlanRoom, found: Point | undefined): Point {
  expect(found).toBeDefined()
  const anchor = found as Point
  expect(pointInPolygon(anchor, room.clearPolygon)).toBe(true)
  for (const hole of room.holes ?? []) expect(pointInPolygon(anchor, hole)).toBe(false)
  expect(clearanceOf(anchor, room)).toBeGreaterThan(HALF_STEP_MM)
  return anchor
}

describe('roomAnchor', () => {
  it('puts the anchor of an L-shaped room off its outline at the reflex corner', () => {
    const room = planRoomOf(
      ringOf([0, 0], [2000, 0], [2000, 1000], [4000, 1000], [4000, 2000], [0, 2000]),
    )

    expectStrictlyInside(room, roomAnchor(room))
  })

  it('puts the anchor of a room outside a hole whose edge lies halfway up the room', () => {
    const hole = ringOf([1500, 1000], [2500, 1000], [2500, 1500], [1500, 1500])
    const room = planRoomOf(ringOf([0, 0], [4000, 0], [4000, 3000], [0, 3000]), [hole])

    expectStrictlyInside(room, roomAnchor(room))
  })

  it('anchors a room at the middle of its widest stretch when a hole splits the middle row', () => {
    const hole = ringOf([500, 1000], [1500, 1000], [1500, 2000], [500, 2000])
    const room = planRoomOf(ringOf([0, 0], [4000, 0], [4000, 3000], [0, 3000]), [hole])

    const anchor = expectStrictlyInside(room, roomAnchor(room))

    expect(anchor.x).toBeCloseTo(2750)
  })

  it('gives no anchor for a room whose clear outline has no height', () => {
    const collapsed = planRoomOf(ringOf([50, 50], [3950, 50], [3950, 50], [50, 50]))

    expect(roomAnchor(collapsed)).toBeUndefined()
  })
})

/** A closed room of four walls around a free-standing loop whose top edge is at mid-height. */
function floorWithFreeStandingLoop(floorId: string): Floor {
  const thickness = 100
  const loopTop = DEPTH_MM / 2
  const loop = [
    { x: 1500, y: 1000 },
    { x: 2500, y: 1000 },
    { x: 2500, y: loopTop },
    { x: 1500, y: loopTop },
  ]
  const walls = [southWest, southEast, northEast, northWest].map((start, index, corners) =>
    createWall(start, corners[(index + 1) % corners.length]!, {
      id: `${floorId}-outer-${index}`,
      thickness,
    }),
  )
  const loopWalls = loop.map((start, index) =>
    createWall(start, loop[(index + 1) % loop.length]!, {
      id: `${floorId}-loop-${index}`,
      thickness,
    }),
  )
  return createFloor(floorId, { id: floorId, walls: [...walls, ...loopWalls] })
}
