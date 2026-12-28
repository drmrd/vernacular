import { describe, expect, it } from 'vitest'

import {
  builtinInteriorWallCoverings,
  createOpening,
  deriveSceneGraph,
  exteriorRegionRef,
  getEntry,
  surfaceKey,
  treatmentForPattern,
  type Project,
  type SurfaceRef,
} from '../../core'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../../core/bay/bay-house-test-support'
import {
  EAST_POINT,
  PARTITION,
  WEST_POINT,
  finish,
  finishRoomWalls,
  partitionedHouse,
  wallsWithRooms,
} from './indoor-wall-faces-test-support'
import {
  STORY,
  clicked,
  eastward,
  northward,
  seen,
  southward,
  trianglesOf,
  westward,
  type Look,
} from './outdoor-wall-faces-test-support'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { buildFloorWalls } from './wall-builder'

/** The walls are 150 mm thick. */
const HALF_WALL_MM = 75
const PARTITION_X_MM = 4000
const OVER_THE_HEAD_MM = 2400
const WEST_X_MM = 1000
const EAST_X_MM = 6000

const faceOf = (wallId: string, side: 'left' | 'right'): SurfaceRef => ({
  kind: 'wall-face',
  wallId,
  side,
})

/** The name of the material of a face on that side of a wall that draws the finish of `ref`. */
const drawn = (side: 'left' | 'right', ref: SurfaceRef) =>
  materialNameOf(side === 'left' ? 'interiorFace' : 'exteriorFace', ref)

const southInside = (x: number, height?: number) => southward(x, HALF_WALL_MM, height)
const southOutside = (x: number) => northward(x, -HALF_WALL_MM)
const partitionWest = eastward(PARTITION_X_MM - HALF_WALL_MM, 3000)
const partitionEast = westward(PARTITION_X_MM + HALF_WALL_MM, 3000)

/** The partitioned house with a finish of its own on the walls of each room. */
function twoFinishedRooms(project: Project = partitionedHouse()) {
  const west = finishRoomWalls(project, WEST_POINT)
  const east = finishRoomWalls(project, EAST_POINT)
  return { project, west, east }
}

describe('the walls of two rooms with a finish each', () => {
  it('draw on each stretch of a wall the finish of the room it faces', () => {
    const { project, west, east } = twoFinishedRooms()
    const group = wallsWithRooms(project)
    const material = (look: Look) => seen(group, look).material

    expect(material(southInside(WEST_X_MM))).toBe(drawn('left', west))
    expect(material(southInside(EAST_X_MM))).toBe(drawn('left', east))
    expect(material(partitionWest)).toBe(drawn('left', west))
    expect(material(partitionEast)).toBe(drawn('right', east))
  })

  it('draw the finish of a whole side in place of both, on that side alone', () => {
    const { project, west } = twoFinishedRooms()
    const side = faceOf('south', 'left')
    finish(project, side)

    const group = wallsWithRooms(project)

    expect(seen(group, southInside(WEST_X_MM)).material).toBe(drawn('left', side))
    expect(seen(group, southInside(EAST_X_MM)).material).toBe(drawn('left', side))
    expect(seen(group, westward(HALF_WALL_MM, 3000)).material).toBe(drawn('left', west))
  })

  it.each([
    ['its cladding', [STORY], STORY],
    ['its plain region', [], exteriorRegionRef('south', 'right')],
  ])('keep %s on the outer side', (_, cladding, outer) => {
    const { project, west } = twoFinishedRooms()
    cladding.forEach((ref) => finish(project, ref))

    const group = wallsWithRooms(project)

    expect(seen(group, southOutside(WEST_X_MM)).material).toBe(drawn('right', outer))
    expect(seen(group, southInside(WEST_X_MM)).material).toBe(drawn('left', west))
  })
})

/** The partitioned house with a door west of the partition, a window east of it, and a screen. */
function houseWithOpenings(): Project {
  const door = createOpening({
    type: 'single-swing-door',
    hostWallId: 'south',
    position: 2000,
    width: 900,
    height: 2000,
  })
  const window = createOpening({
    type: 'double-hung-window',
    hostWallId: 'south',
    position: EAST_X_MM,
    width: 1000,
    height: 1000,
    sillHeight: 900,
  })
  const screen = houseWall('screen', { x: 1000, y: 3000 }, { x: 3000, y: 3000 })
  const walls = [...houseWalls(), PARTITION, screen]
  return houseProject(houseFloor([], { walls, openings: [door, window] }))
}

/** A point inside the west room, clear of the screen. */
const BESIDE_THE_SCREEN = { x: 2000, y: 1500 }

function finishedAroundTheOpenings() {
  const project = houseWithOpenings()
  const west = finishRoomWalls(project, BESIDE_THE_SCREEN)
  const east = finishRoomWalls(project, EAST_POINT)
  return { group: wallsWithRooms(project), west, east }
}

describe('the walls of a room with a door and a window', () => {
  it.each([
    { place: 'above the door', x: 2000, height: 2350, room: 'west' },
    { place: 'below the window', x: EAST_X_MM, height: 450, room: 'east' },
    { place: 'above the window', x: EAST_X_MM, height: OVER_THE_HEAD_MM, room: 'east' },
  ] as const)('draw the finish of the room $place', ({ x, height, room }) => {
    const rooms = finishedAroundTheOpenings()

    const { material } = seen(rooms.group, southInside(x, height))

    expect(material).toBe(drawn('left', rooms[room]))
  })

  it('keep the neutral look on the reveals, the tops, the ends, and the junctions', () => {
    const { group, west } = finishedAroundTheOpenings()

    const names = new Set(trianglesOf(group).map(({ material }) => material))
    const notFaces = [...names].filter((name) => !/^(interior|exterior)Face\|/.test(name))

    expect(names).toContain(drawn('left', west))
    expect(notFaces).toEqual(expect.arrayContaining(['reveal|', 'top|', 'junction|']))
    expect(notFaces.filter((name) => !name.endsWith('|'))).toEqual([])
    expect(seen(group, eastward(1000, 3000)).material).toMatch(/\|$/)
  })
})

const bayHouse = () => houseProject(houseFloor([southBay({ headHeight: 2200 })]))
/** Starts inside the bay, past its front wall, to see the outer face of the band. */
const FROM_THE_BAY: Look = {
  from: { x: 4000, y: -300 },
  toward: { x: 0, y: 1 },
  height: OVER_THE_HEAD_MM,
}

describe('the band over a bay in a finished room', () => {
  it.each([
    ['', []],
    [', also under a story cladding', [STORY]],
  ])('draws the finish of the room on both faces%s', (_, cladding) => {
    const project = bayHouse()
    const room = finishRoomWalls(project, { x: 1000, y: 3000 })
    cladding.forEach((ref) => finish(project, ref))

    const group = wallsWithRooms(project)

    expect(seen(group, FROM_THE_BAY).material).toBe(drawn('right', room))
    expect(seen(group, southInside(4000, OVER_THE_HEAD_MM)).material).toBe(drawn('left', room))
  })
})

const beadboard = treatmentForPattern(getEntry(builtinInteriorWallCoverings, 'beadboard')!)

/** The walls after `paintOn` has stored the pattern, with a tile laid on the surface it names. */
function patterned(paintOn: (project: Project) => SurfaceRef) {
  const project = partitionedHouse()
  const ref = paintOn(project)
  const placement = {
    tileSize: { width: 500, height: 250 },
    rotationDeg: 30,
    floorElevation: 0,
  }
  const materials = new RecordingProvider((_, asked) =>
    asked !== undefined && surfaceKey(asked) === surfaceKey(ref) ? placement : undefined,
  )
  return { ref, group: wallsWithRooms(project, materials) }
}

describe('a patterned covering on the walls of a room', () => {
  it.each([
    ['south', 'left', southInside(EAST_X_MM)],
    ['partition', 'right', partitionEast],
  ] as const)(
    'has on the %s wall the coordinates of the same pattern on the whole side',
    (wallId, side, look) => {
      const room = patterned((project) => finishRoomWalls(project, EAST_POINT, beadboard))
      const whole = patterned((project) => {
        finish(project, faceOf(wallId, side), beadboard)
        return faceOf(wallId, side)
      })

      const onRoom = seen(room.group, look)
      const onSide = seen(whole.group, look)

      expect(onRoom.material).toBe(drawn(side, room.ref))
      expect(onSide.uv, 'coordinates of the side entry').toBeDefined()
      expect(onRoom.uv?.toArray()).toEqual(onSide.uv!.toArray())
    },
  )
})

describe('a click on a face that draws the finish of its room', () => {
  it.each([
    { from: 'the west room', look: southInside(WEST_X_MM), wall: 'south', side: 'left' },
    { from: 'the east room', look: southInside(EAST_X_MM), wall: 'south', side: 'left' },
    { from: 'the east room', look: partitionEast, wall: 'partition', side: 'right' },
  ] as const)('picks the whole side of the $wall wall from $from', ({ from, look, wall, side }) => {
    const rooms = twoFinishedRooms()
    const group = wallsWithRooms(rooms.project)
    const room = from === 'the west room' ? rooms.west : rooms.east

    expect(seen(group, look).material).toBe(drawn(side, room))
    expect(clicked(group, look).surface).toEqual(faceOf(wall, side))
  })

  it('picks the whole side from the room under the band over a bay', () => {
    const project = bayHouse()
    const room = finishRoomWalls(project, { x: 1000, y: 3000 })
    const group = wallsWithRooms(project)
    const look = southInside(4000, OVER_THE_HEAD_MM)

    expect(seen(group, look).material).toBe(drawn('left', room))
    expect(clicked(group, look).surface).toEqual(faceOf('south', 'left'))
  })

  it('picks the whole side while nothing is painted', () => {
    const group = wallsWithRooms(partitionedHouse())

    expect(clicked(group, southInside(EAST_X_MM)).surface).toEqual(faceOf('south', 'left'))
  })
})

describe('walls built with no indoor faces', () => {
  it('draw the whole side on a room face, whatever the finish of the room', () => {
    const { project } = twoFinishedRooms()
    const { walls, openings } = deriveSceneGraph(project)
    const group = buildFloorWalls({
      walls,
      openings,
      materials: new RecordingProvider(),
      outdoor: { faces: [], paint: project.paint },
    })
    group.updateMatrixWorld(true)

    expect(seen(group, southInside(WEST_X_MM)).material).toBe(
      drawn('left', faceOf('south', 'left')),
    )
  })
})
