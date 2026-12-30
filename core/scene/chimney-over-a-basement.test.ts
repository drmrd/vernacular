import { describe, expect, it } from 'vitest'
import { roomTarget, setRoomPurpose } from '../commands/handlers/room-commands'
import { addWall } from '../commands/handlers/wall-commands'
import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import { planUpperFloor } from '../model/floor-placement'
import type { Point, Wall } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { chimneyKind } from './chimney-kind'
import {
  addBasement,
  AGAINST_THE_INNER_FACE,
  ASTRIDE_THE_WALL,
  BESIDE_THE_HOUSE,
  type Foot,
  footOf,
  GRADE,
  HOUSE,
  houseOf,
  INSIDE_THE_HOUSE,
  moveHouse,
  NEAR_THE_WEST_WALL,
  type Session,
  sessionOn,
  stackOverABasement,
} from './chimney-over-a-basement-test-support'
import { nodesOf } from './nodes-of'
import {
  floorWithWalls,
  GROUND,
  rectangleWalls,
  stackAt,
  wallsAround,
} from './room-cut-test-support'
import { deriveSceneGraph } from './scene-graph'

const SPLIT_LEVEL_ELEVATION = -1200
const TURN_RADIANS = Math.PI / 6
const ORIGIN: Point = { x: 0, y: 0 }

describe('a chimney outside the house over a basement', () => {
  it('keeps its foot on the ground when the basement is added, through undo and redo', () => {
    const session = sessionOn(houseOf())
    session.place(stackAt(BESIDE_THE_HOUSE))

    addBasement(session)
    const added = session.foot()
    const oneOff = footOf(nodesOf(deriveSceneGraph(session.project), chimneyKind))
    session.dispatcher.undo()
    const undone = session.foot()
    session.dispatcher.redo()

    const onTheGround: Foot = [GROUND, GRADE]
    expect([added, oneOff, undone, session.foot()]).toEqual(Array(4).fill(onTheGround))
  })

  it('reaches the ground when the basement is drawn before the stack', () => {
    expect(stackOverABasement(BESIDE_THE_HOUSE).foot()).toEqual([GROUND, GRADE])
  })

  it('reaches the ground over two basements', () => {
    const session = stackOverABasement(BESIDE_THE_HOUSE)

    addBasement(session)

    expect(session.foot()).toEqual([GROUND, GRADE])
  })

  it('reaches the ground when it straddles the outer wall', () => {
    expect(stackOverABasement(ASTRIDE_THE_WALL).foot()).toEqual([GROUND, GRADE])
  })

  it('reaches the ground with its side on the outer wall face of a turned house', () => {
    const turn = (point: Point) => rotatePoint(point, ORIGIN, TURN_RADIANS)
    const session = sessionOn(houseOf(wallsAround(GROUND, HOUSE.map(turn))))
    addBasement(session)

    session.place({ ...stackAt(turn(BESIDE_THE_HOUSE)), rotation: TURN_RADIANS })

    expect(session.foot()).toEqual([GROUND, GRADE])
  })
})

describe('a chimney that a basement does not take to the ground', () => {
  it.each([
    ['stands in the middle of the house', INSIDE_THE_HOUSE],
    ['has its side on the inner face of an outer wall', AGAINST_THE_INNER_FACE],
  ])('stays on its floor, with nothing in the basement, when it %s', (_case, position) => {
    const session = stackOverABasement(position)

    expect(session.stacks().map((node) => node.floorId)).toEqual([GROUND])
    expect(session.foot()).toEqual([GROUND, 0])
  })

  it.each<[string, (floorId: string) => boolean]>([
    ['of no floor', () => false],
    ['of the basement only', (floorId) => floorId !== GROUND],
  ])('stays on its floor, inside the house, with the plan geometry %s', (_case, isKnown) => {
    const { project } = stackOverABasement(INSIDE_THE_HOUSE)
    const planGeometry = project.floors
      .filter((floor) => isKnown(floor.id))
      .map((floor) => deriveFloorPlanGeometry(floor))

    const nodes = chimneyKind.createNodeDeriver()(project, { planGeometry })

    expect(footOf(nodes)).toEqual([GROUND, 0])
  })

  it('starts at the basement floor when the basement is its base floor', () => {
    const session = sessionOn(houseOf())
    const basement = addBasement(session)

    session.place({ ...stackAt(BESIDE_THE_HOUSE), baseFloorId: basement })

    expect(session.foot()).toEqual([basement, 0])
  })

  it('stays on its floor over a basement room that reaches out under it', () => {
    const session = sessionOn(houseOf())
    const basement = addBasement(session)
    const corners = [HOUSE[0]!, { x: 11943, y: 57 }, { x: 11943, y: 5943 }, HOUSE[3]!]
    corners.forEach((corner, index) => {
      const next = corners[(index + 1) % corners.length]!
      session.dispatcher.dispatch(addWall(basement, corner, next))
    })

    session.place(stackAt(BESIDE_THE_HOUSE))

    const { rooms } = deriveSceneGraph(session.project)
    expect(rooms.filter((room) => room.floorId === basement)).toHaveLength(1)
    expect(session.foot()).toEqual([GROUND, 0])
  })
})

describe('a chimney outside the walls of a house with other floors', () => {
  it.each([
    ['without', false],
    ['with', true],
  ])('stays on its second story %s a basement under the ground floor', (_case, hasBasement) => {
    const session = sessionOn(houseOf(), 0)
    if (hasBasement) addBasement(session)
    const upper = session.add(planUpperFloor(session.project.floors))

    session.place({ ...stackAt(BESIDE_THE_HOUSE), baseFloorId: upper })

    expect(session.foot()).toEqual([upper, 0])
  })

  it('goes down to the lower half of a split level that stands at grade', () => {
    const lowerWalls = rectangleWalls('lower', { x: -5000, y: 57 }, { width: 4886, depth: 5886 })
    const project = houseOf()
    project.floors.push(floorWithWalls('floor-lower', SPLIT_LEVEL_ELEVATION, lowerWalls))
    const session = sessionOn(project, SPLIT_LEVEL_ELEVATION)

    session.place(stackAt(BESIDE_THE_HOUSE))

    expect(session.foot()).toEqual([GROUND, SPLIT_LEVEL_ELEVATION])
  })
})

/** Two walls from the corners of the court to the outer walls, which part the ring around it. */
const SPOKES: Wall[] = [
  createWall({ x: 4000, y: 4000 }, { x: 4000, y: 0 }, { id: 'spoke-south' }),
  createWall({ x: 8000, y: 8000 }, { x: 8000, y: 12000 }, { id: 'spoke-north' }),
]

/** A 4 m room in the middle of a 12 m square, over a basement, with a stack in that room. */
function stackInTheMiddleRoom(spokes: Wall[]): Session {
  const middle = { x: 4000, y: 4000 }
  const walls = [
    ...rectangleWalls('outer', ORIGIN, { width: 12000, depth: 12000 }),
    ...rectangleWalls('court', middle, { width: 4000, depth: 4000 }),
    ...spokes,
  ]
  const session = sessionOn(houseOf(walls))
  addBasement(session)
  session.place(stackAt({ x: 6000, y: 6000 }))
  return session
}

function makeTheMiddleRoomACourtyard({ project, dispatcher }: Session): void {
  const ground = project.floors.find((floor) => floor.id === GROUND)!
  const court = deriveFloorPlanGeometry(ground).rooms.find((room) =>
    room.faces.every((face) => face.wallId.startsWith('court-')),
  )!
  dispatcher.dispatch(setRoomPurpose(roomTarget(court), 'courtyard'))
}

describe('a chimney in a courtyard over a basement', () => {
  it.each([
    ['one ring-shaped room', []],
    ['rooms that share its walls', SPOKES],
  ])(
    'stands on its floor in a closed room inside %s, and on the ground once that is a courtyard',
    (_case, spokes) => {
      const session = stackInTheMiddleRoom(spokes)
      const closed = session.foot()

      makeTheMiddleRoomACourtyard(session)

      expect([closed, session.foot()]).toEqual([
        [GROUND, 0],
        [GROUND, GRADE],
      ])
    },
  )
})

describe('the chimney nodes of one deriver over a basement', () => {
  it('rise to the floor when the house is moved over the stack, and drop when it moves away', () => {
    const session = stackOverABasement(BESIDE_THE_HOUSE)
    const beside = session.foot()

    moveHouse(session, 1000)
    const covered = session.foot()
    moveHouse(session, -1000)

    expect([beside, covered, session.foot()]).toEqual([
      [GROUND, GRADE],
      [GROUND, 0],
      [GROUND, GRADE],
    ])
  })

  it('are new when a wall edit puts one stack inside the house and another outside', () => {
    const session = stackOverABasement(BESIDE_THE_HOUSE)
    session.place({ ...stackAt(NEAR_THE_WEST_WALL), id: 'west-stack' })
    const feet = () => session.stacks().map((node) => [node.element.id, node.bottom])
    const before = feet()

    moveHouse(session, 1000)

    expect([before, feet()]).toEqual([
      [
        ['stack', GRADE],
        ['west-stack', 0],
      ],
      [
        ['stack', 0],
        ['west-stack', GRADE],
      ],
    ])
  })

  it('are kept through a wall edit that leaves the stack outside the house', () => {
    const session = stackOverABasement(BESIDE_THE_HOUSE)
    const before = session.stacks()

    session.dispatcher.dispatch(addWall(GROUND, { x: 2000, y: 57 }, { x: 2000, y: 5943 }))

    expect(session.stacks()).toBe(before)
    expect(footOf(before)).toEqual([GROUND, GRADE])
  })
})
