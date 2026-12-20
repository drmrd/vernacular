import { describe, expect, it } from 'vitest'
import { changesBetween } from '../commands/changes-between'
import { setFloorCeilingHeight } from '../commands/handlers/project-commands'
import { projectDispatcher } from '../commands/testing/sample-results'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Floor, Project } from '../model/types'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const OLD_CEILING_HEIGHT = 2438
const NEW_CEILING_HEIGHT = 4000
const ROOM_WIDTH = 4000
const ROOM_DEPTH = 3000
const WALL_COUNT = 4

function closedRoomFloor(id: string, ceilingHeight: number): Floor {
  const floor = createFloor('Ground', {
    id,
    walls: [
      createWall({ x: 0, y: 0 }, { x: ROOM_WIDTH, y: 0 }, { id: 'w-south' }),
      createWall({ x: ROOM_WIDTH, y: 0 }, { x: ROOM_WIDTH, y: ROOM_DEPTH }, { id: 'w-east' }),
      createWall({ x: ROOM_WIDTH, y: ROOM_DEPTH }, { x: 0, y: ROOM_DEPTH }, { id: 'w-north' }),
      createWall({ x: 0, y: ROOM_DEPTH }, { x: 0, y: 0 }, { id: 'w-west' }),
    ],
  })
  return { ...floor, defaultCeilingHeight: ceilingHeight }
}

function projectWith(floor: Floor): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = [floor]
  return project
}

/** The next project as the ceiling height command makes it: same walls array, same wall objects. */
function withCeilingHeight(project: Project, ceilingHeight: number): Project {
  const [floor] = project.floors
  if (floor === undefined) throw new Error('expected a floor in the project')
  return { ...project, floors: [{ ...floor, defaultCeilingHeight: ceilingHeight }] }
}

/** The change set that the session hands the deriver after the change from `before` to `after`. */
function changesOf(before: Project, after: Project) {
  return changesBetween(before, after, BUILTIN_ELEMENT_KINDS)
}

describe('a wall node from a warm createSceneGraphDeriver after the ceiling height of its floor changes', () => {
  function warmDeriver(before: Project) {
    const deriver = createSceneGraphDeriver()
    deriver.derive(before)
    return deriver
  }

  function wallHeights(project: Project, deriver: ReturnType<typeof createSceneGraphDeriver>) {
    return deriver.derive(project).walls.map((wall) => wall.height)
  }

  it('has the new ceiling height of its floor', () => {
    const before = projectWith(closedRoomFloor('a', OLD_CEILING_HEIGHT))
    const deriver = warmDeriver(before)
    const after = withCeilingHeight(before, NEW_CEILING_HEIGHT)
    deriver.invalidate(changesOf(before, after))

    expect(wallHeights(after, deriver)).toEqual(Array(WALL_COUNT).fill(NEW_CEILING_HEIGHT))
  })

  it('has the new ceiling height when the change goes through the set ceiling height command', () => {
    const project = projectWith(closedRoomFloor('a', OLD_CEILING_HEIGHT))
    const dispatcher = projectDispatcher(project)
    const deriver = warmDeriver(project)

    const outcome = dispatcher.dispatch(setFloorCeilingHeight('a', NEW_CEILING_HEIGHT))
    if (outcome.status !== 'applied') throw new Error('expected the command to apply')
    deriver.invalidate(outcome.changes)

    expect(wallHeights(project, deriver)).toEqual(Array(WALL_COUNT).fill(NEW_CEILING_HEIGHT))
  })

  it('derives the same scene graph as the pure projection', () => {
    const before = projectWith(closedRoomFloor('a', OLD_CEILING_HEIGHT))
    const deriver = warmDeriver(before)
    const after = withCeilingHeight(before, NEW_CEILING_HEIGHT)
    deriver.invalidate(changesOf(before, after))

    expect(deriver.derive(after)).toEqual(deriveSceneGraph(after))
  })

  it('is cached again under the new ceiling height', () => {
    const before = projectWith(closedRoomFloor('a', OLD_CEILING_HEIGHT))
    const deriver = warmDeriver(before)
    const after = withCeilingHeight(before, NEW_CEILING_HEIGHT)
    deriver.invalidate(changesOf(before, after))

    const first = deriver.derive(after)
    const second = deriver.derive(after)

    first.walls.forEach((wall, index) => expect(second.walls[index]).toBe(wall))
  })

  it('has the old ceiling height again when the floor returns to it', () => {
    const before = projectWith(closedRoomFloor('a', OLD_CEILING_HEIGHT))
    const deriver = warmDeriver(before)
    const raised = withCeilingHeight(before, NEW_CEILING_HEIGHT)
    deriver.invalidate(changesOf(before, raised))
    deriver.derive(raised)

    const restored = withCeilingHeight(raised, OLD_CEILING_HEIGHT)
    deriver.invalidate(changesOf(raised, restored))

    expect(wallHeights(restored, deriver)).toEqual(Array(WALL_COUNT).fill(OLD_CEILING_HEIGHT))
  })
})

describe('a wall node from a warm createSceneGraphDeriver', () => {
  it('is the same object when a new floor object keeps its id and no change set names the floor', () => {
    const before = projectWith(closedRoomFloor('a', OLD_CEILING_HEIGHT))
    const { derive } = createSceneGraphDeriver()
    const first = derive(before)
    const [floor] = before.floors
    if (floor === undefined) throw new Error('expected a floor in the project')
    const renamed: Floor = { ...floor, name: 'Parlor floor' }
    expect(renamed.walls).toBe(floor.walls)

    const second = derive({ ...before, floors: [renamed] })

    expect(second.walls).toHaveLength(WALL_COUNT)
    second.walls.forEach((wall, index) => expect(wall).toBe(first.walls[index]))
  })

  it('has the id of the floor that now holds its wall object', () => {
    const before = projectWith(closedRoomFloor('a', OLD_CEILING_HEIGHT))
    const { derive, invalidate } = createSceneGraphDeriver()
    derive(before)
    const [floor] = before.floors
    if (floor === undefined) throw new Error('expected a floor in the project')
    const after = projectWith({ ...floor, id: 'b' })
    invalidate(changesOf(before, after))

    const moved = derive(after)

    expect(moved.walls).toHaveLength(WALL_COUNT)
    expect(moved.walls.map((wall) => wall.floorId)).toEqual(Array(WALL_COUNT).fill('b'))
  })
})
