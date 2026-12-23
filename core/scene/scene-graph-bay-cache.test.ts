import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import { addBay, moveBay, setBay } from '../commands/handlers/bay-commands'
import { roomTarget, setRoomName } from '../commands/handlers/room-commands'
import { addWall } from '../commands/handlers/wall-commands'
import { dispatcherFor } from '../commands/testing/room-record-fixtures'
import type { Floor, Project } from '../model/types'
import { wallNetworkBuildCount } from '../topology/wall-network-memo'
import { deriveSceneGraph, type SceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const PARTS_OF_A_BAY = 3
const DRAWN_WALLS = 4

function withGroundFloor(project: Project, changes: Partial<Floor>): Project {
  const [ground, ...rest] = project.floors
  if (ground === undefined) throw new Error('expected a ground floor')
  return { ...project, floors: [{ ...ground, ...changes }, ...rest] }
}

/** The graph of the house with its bay, after the deriver has drawn the house with no bay. */
function warmDeriver() {
  const derive = createSceneGraphDeriver()
  const project = houseProject(houseFloor())
  derive(project)
  const withBay = withGroundFloor(project, { bays: [southBay()] })
  return { derive, project: withBay }
}

function expectBayAt(graph: SceneGraph, from: number, to: number): void {
  expect(graph.walls).toHaveLength(DRAWN_WALLS + PARTS_OF_A_BAY)
  expect(graph.walls[0]?.openStretches).toEqual([{ from, to }])
}

describe('a warm scene graph deriver after a change to the bays of a floor', () => {
  it('draws a bay that a floor with the same walls did not have before', () => {
    const { derive, project } = warmDeriver()

    const graph = derive(project)

    expectBayAt(graph, 2800, 5200)
    expect(graph).toStrictEqual(deriveSceneGraph(project))
  })

  it('follows a bay that moves along its wall, gets deeper, and leaves', () => {
    const { derive, project } = warmDeriver()
    const before = derive(project)
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(moveBay('ground', 'bay-1', 3000))
    const moved = derive(project)
    expectBayAt(moved, 1800, 4200)
    expect(moved).toStrictEqual(deriveSceneGraph(project))

    dispatcher.dispatch(setBay('ground', 'bay-1', { depth: 900 }))
    const deeper = derive(project)
    expectBayAt(deeper, 1800, 4200)
    expect(deeper.rooms[0]?.area).toBeGreaterThan(moved.rooms[0]?.area ?? Infinity)
    expect(deeper).toStrictEqual(deriveSceneGraph(project))

    const gone = derive(withGroundFloor(project, { bays: [] }))
    expect(gone.walls.map(({ id }) => id)).toEqual(
      before.walls.slice(0, DRAWN_WALLS).map(({ id }) => id),
    )
    expect(gone.walls[0]).not.toHaveProperty('openStretches')
  })

  it('draws the floor as it was when the bay is undone', () => {
    const project = houseProject(houseFloor())
    const derive = createSceneGraphDeriver()
    const plain = derive(project)
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(addBay('ground', southBay()))
    expectBayAt(derive(project), 2800, 5200)
    dispatcher.undo()

    expect(derive(project)).toStrictEqual(plain)
  })
})

describe('what a warm deriver keeps on a floor with a bay', () => {
  it('keeps every wall, opening, and room node when only the dimensions change', () => {
    const { derive, project } = warmDeriver()
    const first = derive(project)
    expectBayAt(first, 2800, 5200)

    const second = derive(withGroundFloor(project, { dimensions: [] }))

    const nodesOf = (graph: SceneGraph) => [...graph.walls, ...graph.openings, ...graph.rooms]
    expect(nodesOf(first)).toHaveLength(DRAWN_WALLS + PARTS_OF_A_BAY + PARTS_OF_A_BAY + 1)
    nodesOf(second).forEach((node, index) => expect(node).toBe(nodesOf(first)[index]))
  })

  it('builds one wall network for a new bay and none to draw the same floor again', () => {
    const { derive, project } = warmDeriver()
    const before = wallNetworkBuildCount()

    expectBayAt(derive(project), 2800, 5200)
    const afterFirst = wallNetworkBuildCount()
    derive(withGroundFloor(project, { openings: [] }))
    deriveSceneGraph(project)

    expect(afterFirst - before).toBe(1)
    expect(wallNetworkBuildCount() - afterFirst).toBe(0)
  })

  it('builds one wall network for a wall command, the new faces of its room record, and the drawing', () => {
    const { derive, project } = warmDeriver()
    const dispatcher = dispatcherFor(project)
    const [room] = derive(project).rooms
    dispatcher.dispatch(setRoomName(roomTarget(room!), 'Parlor'))
    expectBayAt(derive(project), 2800, 5200)
    const before = wallNetworkBuildCount()

    dispatcher.dispatch(addWall('ground', { x: 6500, y: 0 }, { x: 6500, y: 6000 }))
    derive(project)

    expect(project.roomRecords?.[0]?.name).toBe('Parlor')
    expect(wallNetworkBuildCount() - before).toBe(1)
  })
})
