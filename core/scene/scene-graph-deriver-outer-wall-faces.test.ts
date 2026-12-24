import { describe, expect, it } from 'vitest'
import {
  houseWithUpperFloor,
  southBay,
  UPPER_FLOOR_ID as BAY_FLOOR_ID,
} from '../bay/bay-house-test-support'
import { roomTarget, setRoomCustomPolygon } from '../commands/handlers/room-commands'
import { projectDispatcher } from '../commands/testing/sample-results'
import { sideAlong } from '../geometry/ring-edges'
import { dot, subtract } from '../geometry/vector'
import type { Point, Project } from '../model/types'
import {
  FACES_OF_ONE_ROOM,
  ONE_ROOM,
  TWO_ROOMS,
  faceRuns,
  houseUnder,
  outerWallFacesOf,
  upperRoomAt,
  upperStory,
  type UpperLine,
} from './outer-wall-faces-test-support'
import { deriveRoomNodesForFloor, deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import { loop } from './sides-over-ceiling-test-support'

const INSIDE_WEST = { x: 1500, y: 1500 }
const INSIDE_EAST = { x: 4500, y: 1500 }

function facesUnderPoint(lines: readonly UpperLine[], point: Point = INSIDE_WEST): string[] {
  return faceRuns(upperRoomAt(deriveSceneGraph(houseUnder(lines)), point))
}

function bayRoom() {
  const project = houseWithUpperFloor([southBay({ hostWallId: 'upper-south' })])
  const room = deriveSceneGraph(project).rooms.find(({ floorId }) => floorId === BAY_FLOOR_ID)
  if (room === undefined) throw new Error('expected a room on the upper floor')
  return room
}

describe('the wall faces that a room node names behind its outer outline', () => {
  it('are the outside face of each wall around the room, out to the outer corners', () => {
    expect(facesUnderPoint(ONE_ROOM)).toEqual(FACES_OF_ONE_ROOM)
  })

  it('name each wall of a long side along its own part, by the way it was drawn', () => {
    const lines: UpperLine[] = [
      [0, 0, 3000, 0],
      [6000, 0, 3000, 0],
      [6000, 0, 6000, 3000],
      [6000, 3000, 0, 3000],
      [0, 3000, 0, 0],
    ]

    expect(facesUnderPoint(lines)).toEqual([
      'upper-0 right: -100,-100 to 3000,-100',
      'upper-1 left: 3000,-100 to 6100,-100',
      'upper-2 right: 6100,-100 to 6100,3100',
      'upper-3 right: -100,3100 to 6100,3100',
      'upper-4 right: -100,-100 to -100,3100',
    ])
  })

  it('stop at the corner of the room on a wall that runs on past it at both ends', () => {
    const lines: UpperLine[] = [
      [-2000, 0, 8000, 0],
      [6000, 0, 6000, 3000],
      [6000, 3000, 0, 3000],
      [0, 3000, 0, 0],
    ]

    expect(facesUnderPoint(lines)).toEqual([
      'upper-0 right: -100,-100 to 6100,-100',
      'upper-1 right: 6100,-100 to 6100,3100',
      'upper-2 right: -100,3100 to 6100,3100',
      'upper-3 right: -100,-100 to -100,3100',
    ])
  })

  it('follow the thickness of each wall out to the corners', () => {
    const lines: UpperLine[] = [
      [0, 0, 3000, 0, 400],
      [3000, 0, 3000, 3000, 200],
      [3000, 3000, 0, 3000, 100],
      [0, 3000, 0, 0, 300],
    ]

    expect(facesUnderPoint(lines)).toEqual([
      'upper-0 right: -150,-200 to 3100,-200',
      'upper-1 right: 3100,-200 to 3100,3050',
      'upper-2 right: -150,3050 to 3100,3050',
      'upper-3 right: -150,-200 to -150,3050',
    ])
  })

  it('name nothing along the step where a thicker wall goes on from a thinner one', () => {
    const lines: UpperLine[] = [
      [0, 0, 3000, 0, 200],
      [3000, 0, 6000, 0, 400],
      [6000, 0, 6000, 3000],
      [6000, 3000, 0, 3000],
      [0, 3000, 0, 0],
    ]

    expect(facesUnderPoint(lines)).toEqual([
      'upper-0 right: -100,-100 to 3000,-100',
      'upper-1 right: 3000,-200 to 6100,-200',
      'upper-2 right: 6100,-200 to 6100,3100',
      'upper-3 right: -100,3100 to 6100,3100',
      'upper-4 right: -100,-100 to -100,3100',
    ])
  })
})

describe('the wall faces behind the outline of a room beside other walls and rooms', () => {
  it('name each part of one wall that a partition splits on the room beside it', () => {
    expect(facesUnderPoint(TWO_ROOMS, INSIDE_WEST)).toEqual([
      'upper-0 right: -100,-100 to 3000,-100',
      'upper-2 right: -100,3100 to 3000,3100',
      'upper-3 right: -100,-100 to -100,3100',
    ])
    expect(facesUnderPoint(TWO_ROOMS, INSIDE_EAST)).toEqual([
      'upper-0 right: 3000,-100 to 6100,-100',
      'upper-1 right: 6100,-100 to 6100,3100',
      'upper-2 right: 3000,3100 to 6100,3100',
    ])
  })

  it('name the outer face of a partition where the room reaches past its neighbor', () => {
    const lines: UpperLine[] = [
      [0, 0, 6000, 0],
      [6000, 0, 6000, 2000],
      [6000, 2000, 3000, 2000],
      [3000, 0, 3000, 4000],
      [3000, 4000, 0, 4000],
      [0, 4000, 0, 0],
    ]

    expect(facesUnderPoint(lines)).toEqual([
      'upper-0 right: -100,-100 to 3000,-100',
      'upper-3 right: 3100,2100 to 3100,4100',
      'upper-4 right: -100,4100 to 3100,4100',
      'upper-5 right: -100,-100 to -100,4100',
    ])
  })

  it('leave out free-standing walls inside the room, beside it, and in line with a side', () => {
    const lines: UpperLine[] = [
      ...ONE_ROOM,
      [1000, 1500, 2000, 1500],
      [-2000, -600, 5000, -600],
      [5000, 0, 7000, 0],
    ]

    expect(facesUnderPoint(lines, { x: 1500, y: 500 })).toEqual(FACES_OF_ONE_ROOM)
  })

  it('name only the walls around the outside of a room that holds another room', () => {
    const lines = [
      ...loop({ x: 0, y: 0 }, { x: 9000, y: 9000 }),
      ...loop({ x: 3000, y: 3000 }, { x: 6000, y: 6000 }),
    ]

    expect(facesUnderPoint(lines)).toEqual([
      'upper-0 right: -100,-100 to 9100,-100',
      'upper-1 right: 9100,-100 to 9100,9100',
      'upper-2 right: -100,9100 to 9100,9100',
      'upper-3 right: -100,-100 to -100,9100',
    ])
  })

  it('name each facet of a bay, and the host wall on both sides of it', () => {
    expect(faceRuns(bayRoom())).toEqual([
      'bay:bay-1:facet:0 right: 2769,-75 to 3369,-675',
      'bay:bay-1:facet:1 right: 3369,-675 to 4631,-675',
      'bay:bay-1:facet:2 right: 4631,-675 to 5231,-75',
      'upper-east right: 8075,-75 to 8075,6075',
      'upper-north right: -75,6075 to 8075,6075',
      'upper-south right: -75,-75 to 2769,-75',
      'upper-south right: 5231,-75 to 8075,-75',
      'upper-west right: -75,-75 to -75,6075',
    ])
  })

  it('run each stretch along one side of the outer outline, the way that side runs', () => {
    const room = bayRoom()
    const faces = outerWallFacesOf(room)

    expect(faces).not.toEqual([])
    for (const face of faces) {
      const side = sideAlong(face, room.outerPolygon ?? [])
      expect(side).toBeDefined()
      expect(dot(subtract(face.to, face.from), subtract(side!.to, side!.from))).toBeGreaterThan(0)
    }
  })
})

/** The house with the east room given a custom outline away from the wall it shares. */
function withCustomEastRoom(project: Project): void {
  const east = upperRoomAt(deriveSceneGraph(project), INSIDE_EAST)
  projectDispatcher(project).dispatch(
    setRoomCustomPolygon(roomTarget(east), [
      { x: 4000, y: 0 },
      { x: 5000, y: 0 },
      { x: 5000, y: 3000 },
      { x: 4000, y: 3000 },
    ]),
  )
}

describe('an outline with no wall face behind it', () => {
  it('names nothing along a side that lies on the center line of a partition', () => {
    const project = houseUnder(TWO_ROOMS)
    const derive = createSceneGraphDeriver()
    derive(project)

    withCustomEastRoom(project)
    const west = upperRoomAt(derive(project), INSIDE_WEST)

    expect(west).not.toHaveProperty('sharedSides')
    expect(faceRuns(west)).toEqual([
      'upper-0 right: -100,-100 to 3000,-100',
      'upper-2 right: -100,3100 to 3000,3100',
      'upper-3 right: -100,-100 to -100,3100',
    ])
  })

  it('has no field for the faces when it is custom, even along the outer wall faces', () => {
    const project = houseUnder(ONE_ROOM)
    const derive = createSceneGraphDeriver()
    const previous = upperRoomAt(derive(project), INSIDE_WEST)
    const outline = previous.outerPolygon ?? []

    projectDispatcher(project).dispatch(setRoomCustomPolygon(roomTarget(previous), outline))
    const next = upperRoomAt(derive(project), INSIDE_WEST)

    expect(faceRuns(previous)).toEqual(FACES_OF_ONE_ROOM)
    expect(next).not.toHaveProperty('outerWallFaces')
  })
})

describe('a room node that needs no wall faces', () => {
  it('has no field for them on the lowest floor', () => {
    const [ground] = deriveSceneGraph(houseUnder(ONE_ROOM)).rooms

    expect(ground).not.toHaveProperty('outerWallFaces')
  })

  it('has no field for them when it is derived from its floor alone', () => {
    const [room] = deriveRoomNodesForFloor(upperStory(ONE_ROOM))

    expect(room).not.toHaveProperty('outerWallFaces')
  })
})
