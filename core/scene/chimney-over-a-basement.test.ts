import { describe, expect, it } from 'vitest'
import { addChimney } from '../commands/handlers/chimney-commands'
import { translateElements } from '../commands/handlers/element-commands'
import { addFloor } from '../commands/handlers/project-commands'
import { roomTarget, setRoomPurpose } from '../commands/handlers/room-commands'
import { setSiteGradeElevation } from '../commands/handlers/site-commands'
import { addWall } from '../commands/handlers/wall-commands'
import { dispatcherFor } from '../commands/testing/room-record-fixtures'
import { elementRefOf } from '../elements/element-ref-test-support'
import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import { planBasement, planUpperFloor, type PlannedFloor } from '../model/floor-placement'
import type { Chimney, Point, Project, Wall } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { chimneyKind } from './chimney-kind'
import type { ChimneySceneNode } from './chimney-scene-node'
import { nodesOf } from './nodes-of'
import {
  floorWithWalls,
  GROUND,
  projectOf,
  rectangleWalls,
  stackAt,
  wallsAround,
} from './room-cut-test-support'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const GRADE = -600
const SPLIT_LEVEL_ELEVATION = -1200
const TURN_RADIANS = Math.PI / 6
const ORIGIN: Point = { x: 0, y: 0 }
/** Centerlines of walls 114 mm thick whose outer faces bound a house of 10000 by 6000 mm. */
const HOUSE: readonly Point[] = [
  { x: 57, y: 57 },
  { x: 9943, y: 57 },
  { x: 9943, y: 5943 },
  { x: 57, y: 5943 },
]
/** A 610 mm stack here has its west side on the outer face of the east wall. */
const BESIDE_THE_HOUSE: Point = { x: 10305, y: 3000 }
const ASTRIDE_THE_WALL: Point = { x: 10000, y: 3000 }
const INSIDE_THE_HOUSE: Point = { x: 3000, y: 3000 }
/** A 610 mm stack here has its east side on the inner face of the east wall. */
const AGAINST_THE_INNER_FACE: Point = { x: 9581, y: 3000 }

type Foot = [floorId: string | undefined, bottom: number | undefined]

/** Where a stack starts: its first floor, and the height there above that floor. */
function footOf(nodes: readonly ChimneySceneNode[]): Foot {
  return [nodes[0]?.floorId, nodes[0]?.bottom]
}

function houseOf(walls: Wall[] = wallsAround(GROUND, HOUSE)): Project {
  return projectOf([floorWithWalls(GROUND, 0, walls)])
}

/** Commands on the project, and one scene graph deriver that lives through all of them. */
function sessionOn(project: Project, gradeElevation = GRADE) {
  const dispatcher = dispatcherFor(project)
  dispatcher.dispatch(setSiteGradeElevation(gradeElevation))
  const derive = createSceneGraphDeriver()
  const stacks = () => nodesOf(derive(project), chimneyKind)
  return {
    project,
    dispatcher,
    stacks,
    foot: () => footOf(stacks()),
    place: (stack: Chimney) => dispatcher.dispatch(addChimney(stack)),
    /** Adds the planned floor and answers its id. */
    add({ name, ...options }: PlannedFloor): string {
      const before = new Set(project.floors.map((floor) => floor.id))
      dispatcher.dispatch(addFloor(name, options))
      return project.floors.find((floor) => !before.has(floor.id))!.id
    },
  }
}

type Session = ReturnType<typeof sessionOn>

function addBasement(session: Session): string {
  return session.add(planBasement(session.project.floors))
}

/** A house, then a basement under it, then a stack on the ground floor. */
function stackOverABasement(position: Point): Session {
  const session = sessionOn(houseOf())
  addBasement(session)
  session.place(stackAt(position))
  return session
}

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
    const house = HOUSE.map((_corner, index) => elementRefOf(`wall:${GROUND}-${index}`))
    const beside = session.foot()

    session.dispatcher.dispatch(translateElements(house, { x: 1000, y: 0 }))
    const covered = session.foot()
    session.dispatcher.dispatch(translateElements(house, { x: -1000, y: 0 }))

    expect([beside, covered, session.foot()]).toEqual([
      [GROUND, GRADE],
      [GROUND, 0],
      [GROUND, GRADE],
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
