import { addChimney } from '../commands/handlers/chimney-commands'
import { translateElements } from '../commands/handlers/element-commands'
import { addFloor } from '../commands/handlers/project-commands'
import { setSiteGradeElevation } from '../commands/handlers/site-commands'
import { dispatcherFor } from '../commands/testing/room-record-fixtures'
import { elementRefOf } from '../elements/element-ref-test-support'
import { planBasement, type PlannedFloor } from '../model/floor-placement'
import type { Chimney, Point, Project, Wall } from '../model/types'
import { chimneyKind } from './chimney-kind'
import type { ChimneySceneNode } from './chimney-scene-node'
import { nodesOf } from './nodes-of'
import { floorWithWalls, GROUND, projectOf, stackAt, wallsAround } from './room-cut-test-support'
import { createSceneGraphDeriver } from './scene-graph-deriver'

export const GRADE = -600
/** Centerlines of walls 114 mm thick whose outer faces bound a house of 10000 by 6000 mm. */
export const HOUSE: readonly Point[] = [
  { x: 57, y: 57 },
  { x: 9943, y: 57 },
  { x: 9943, y: 5943 },
  { x: 57, y: 5943 },
]
/** A 610 mm stack here has its west side on the outer face of the east wall. */
export const BESIDE_THE_HOUSE: Point = { x: 10305, y: 3000 }
export const ASTRIDE_THE_WALL: Point = { x: 10000, y: 3000 }
export const INSIDE_THE_HOUSE: Point = { x: 3000, y: 3000 }
/** A 610 mm stack here has its east side on the inner face of the east wall. */
export const AGAINST_THE_INNER_FACE: Point = { x: 9581, y: 3000 }
/** Inside the house near its west wall, so a move of the house by 1000 mm leaves it outside. */
export const NEAR_THE_WEST_WALL: Point = { x: 600, y: 3000 }

export type Foot = [floorId: string | undefined, bottom: number | undefined]

/** Where a stack starts: its first floor, and the height there above that floor. */
export function footOf(nodes: readonly ChimneySceneNode[]): Foot {
  return [nodes[0]?.floorId, nodes[0]?.bottom]
}

export function houseOf(walls: Wall[] = wallsAround(GROUND, HOUSE)): Project {
  return projectOf([floorWithWalls(GROUND, 0, walls)])
}

/** Commands on the project, and one scene graph deriver that lives through all of them. */
export function sessionOn(project: Project, gradeElevation = GRADE) {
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

export type Session = ReturnType<typeof sessionOn>

export function moveHouse(session: Session, x: number): void {
  const house = HOUSE.map((_corner, index) => elementRefOf(`wall:${GROUND}-${index}`))
  session.dispatcher.dispatch(translateElements(house, { x, y: 0 }))
}

export function addBasement(session: Session): string {
  return session.add(planBasement(session.project.floors))
}

/** A house, then a basement under it, then a stack on the ground floor. */
export function stackOverABasement(position: Point): Session {
  const session = sessionOn(houseOf())
  addBasement(session)
  session.place(stackAt(position))
  return session
}
