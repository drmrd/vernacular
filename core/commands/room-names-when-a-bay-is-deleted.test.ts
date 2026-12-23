import { describe, expect, it } from 'vitest'
import { sampleBoxBay } from '../bay/bay-test-support'
import { pointInPolygon } from '../geometry/polygon'
import type { Bay } from '../model/bay'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Floor, Point, Project } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { addBay, setBay } from './handlers/bay-commands'
import { removeElements } from './handlers/element-commands'
import { roomTarget, setRoomName } from './handlers/room-commands'
import { dispatcherFor } from './testing/room-record-fixtures'

const FLOOR_ID = 'ground'
const PASSAGE_WIDTH_MM = 5000
const PASSAGE_DEPTH_MM = 1200
const HOUSE_DEPTH_MM = 5200
const IN_THE_PASSAGE: Point = { x: 500, y: 600 }
const IN_THE_MAIN_ROOM: Point = { x: 500, y: 3000 }

/**
 * A house 5000 wide with a passage 1200 deep along its south wall and a main room north of the
 * partition. The walls turn left, so the outside of the south wall is on its negative side and
 * the main room is on the positive side of the partition.
 */
function houseWithPassage(bays: readonly Bay[] = []): Project {
  const corner = (x: number, y: number): Point => ({ x, y })
  const wall = (id: string, start: Point, end: Point) =>
    createWall(start, end, { id, thickness: 150 })
  const walls = [
    wall('south', corner(0, 0), corner(PASSAGE_WIDTH_MM, 0)),
    wall('east', corner(PASSAGE_WIDTH_MM, 0), corner(PASSAGE_WIDTH_MM, HOUSE_DEPTH_MM)),
    wall('north', corner(PASSAGE_WIDTH_MM, HOUSE_DEPTH_MM), corner(0, HOUSE_DEPTH_MM)),
    wall('west', corner(0, HOUSE_DEPTH_MM), corner(0, 0)),
    wall('partition', corner(0, PASSAGE_DEPTH_MM), corner(PASSAGE_WIDTH_MM, PASSAGE_DEPTH_MM)),
  ]
  const floor: Floor = {
    ...createFloor('Ground', { id: FLOOR_ID, walls, defaultCeilingHeight: 2700 }),
    ...(bays.length > 0 && { bays: [...bays] }),
  }
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, floors: [floor] }
}

/** A box bay 1800 wide in the middle of a wall of the house. */
function boxBay(hostWallId: string, side: Bay['side'], depth: number): Bay {
  return sampleBoxBay({
    id: 'bay-1',
    hostWallId,
    side,
    position: PASSAGE_WIDTH_MM / 2,
    width: 1800,
    depth,
  })
}

function roomAt(project: Project, point: Point) {
  const [floor] = project.floors
  if (floor === undefined) throw new Error('The project has a floor')
  const { rooms } = deriveFloorPlanGeometry(floor, { records: project.roomRecords })
  const room = rooms.find((candidate) => pointInPolygon(point, candidate.polygon))
  if (room === undefined) throw new Error(`No room holds ${point.x}, ${point.y}`)
  return room
}

function nameAt(project: Project, point: Point): string | undefined {
  const { recordId } = roomAt(project, point)
  return project.roomRecords?.find((record) => record.id === recordId)?.name
}

function namePassage(project: Project): void {
  const target = roomTarget(roomAt(project, IN_THE_PASSAGE))
  dispatcherFor(project).dispatch(setRoomName(target, 'Passage'))
}

function deleteTheBay(project: Project): void {
  dispatcherFor(project).dispatch(removeElements([{ kind: 'bay', id: 'bay-1' }]))
}

describe('a room that was named while a deep bay stood in it', () => {
  it('keeps its name when a bay on its outer wall is made shallower and then deleted', () => {
    const project = houseWithPassage([boxBay('south', 'negative', 1100)])
    namePassage(project)
    dispatcherFor(project).dispatch(setBay(FLOOR_ID, 'bay-1', { depth: 450 }))

    deleteTheBay(project)

    expect(nameAt(project, IN_THE_PASSAGE)).toBe('Passage')
  })

  it('keeps its name and does not give it to the room next door when a bay on the partition is deleted', () => {
    const project = houseWithPassage([boxBay('partition', 'positive', 1300)])
    namePassage(project)

    deleteTheBay(project)

    expect(nameAt(project, IN_THE_PASSAGE)).toBe('Passage')
    expect(nameAt(project, IN_THE_MAIN_ROOM)).toBeUndefined()
  })
})

describe('a room that was named before its bay was added', () => {
  it('keeps its name through the adding and the deleting of a deep bay', () => {
    const project = houseWithPassage()
    namePassage(project)
    dispatcherFor(project).dispatch(addBay(FLOOR_ID, boxBay('south', 'negative', 1100)))

    deleteTheBay(project)

    expect(nameAt(project, IN_THE_PASSAGE)).toBe('Passage')
    expect(nameAt(project, IN_THE_MAIN_ROOM)).toBeUndefined()
  })
})

describe('a room named on a floor with no bay', () => {
  it('is anchored in the middle of its clear outline', () => {
    const project = houseWithPassage()

    namePassage(project)

    expect(project.roomRecords?.map((record) => record.anchor)).toEqual([{ x: 2500, y: 600 }])
  })
})
