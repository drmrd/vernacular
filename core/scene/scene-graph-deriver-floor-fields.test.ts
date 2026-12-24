import { describe, expect, it } from 'vitest'
import { setFloorCeilingHeight } from '../commands/handlers/project-commands'
import { projectDispatcher } from '../commands/testing/sample-results'
import type { Project } from '../model/types'
import type { SceneGraph } from './scene-graph'
import { deriveSceneGraph, floorIdOf } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'
import { GROUND_FLOOR_ID, UPPER_FLOOR_ID, twoFurnishedFloors } from './two-floor-cache-test-support'

/** A room node also reads the floor below it, for the depth of its floor structure. */
const KINDS_THAT_IGNORE_THE_FLOOR_BELOW = ['wall', 'opening', 'furniture']
const KINDS_THAT_READ_ONLY_THE_ID = ['opening', 'furniture', 'underlay', 'dimension']
const KINDS_THAT_READ_THE_CEILING_HEIGHT = ['wall', 'room']
const EVERY_KIND = [
  'wall',
  'room',
  'opening',
  'furniture',
  'underlay',
  'dimension',
  'roof',
  'porch',
  'chimney',
]
const NEW_CEILING_HEIGHT_MM = 2700
const NEW_ELEVATION_MM = 150
const NEW_NAME = 'Parlor floor'
/** The element ids of a floor start with this prefix. */
const OWNER_PREFIX: Record<string, string> = {
  [GROUND_FLOOR_ID]: 'ground-',
  [UPPER_FLOOR_ID]: 'upper-',
}

interface Graphs {
  readonly next: SceneGraph
  readonly previous: SceneGraph
}

/** The nodes that stand on `floorId`. A stack rises through the floors above its base, so only the one that stands on the floor counts. */
function ownNodes(graph: SceneGraph, kindId: string, floorId: string) {
  const onFloor = (graph.elements[kindId] ?? []).filter((node) => node.floorId === floorId)
  const prefix = OWNER_PREFIX[floorId] ?? ''
  return kindId === 'chimney'
    ? onFloor.filter((node) => node.element.id.startsWith(prefix))
    : onFloor
}

function expectSameNodes(graphs: Graphs, kindId: string, floorId: string) {
  const { next, previous } = graphs
  const before = ownNodes(previous, kindId, floorId)
  const after = ownNodes(next, kindId, floorId)
  expect(before.length).toBeGreaterThan(0)
  expect(after).toHaveLength(before.length)
  after.forEach((node, index) => expect(node).toBe(before[index]))
}

function expectOtherNodes(graphs: Graphs, kindId: string, floorId: string) {
  const { next, previous } = graphs
  const before = ownNodes(previous, kindId, floorId)
  const after = ownNodes(next, kindId, floorId)
  expect(before.length).toBeGreaterThan(0)
  expect(after).toHaveLength(before.length)
  after.forEach((node, index) => expect(node).not.toBe(before[index]))
}

function withGround(project: Project, edit: Partial<Project['floors'][number]>): Project {
  const [ground, ...others] = project.floors
  if (ground === undefined) throw new Error('expected a ground floor in the project')
  return { ...project, floors: [{ ...ground, ...edit }, ...others] }
}

function warm(before: Project, after: Project) {
  const derive = createSceneGraphDeriver()
  const first = derive(before)
  return { first, second: derive(after), derive }
}

function floorNode(graph: SceneGraph, floorId: string) {
  return graph.nodes.find((node) => floorIdOf(node) === floorId)
}

function wallHeights(graph: SceneGraph, floorId: string): number[] {
  return graph.walls.filter((wall) => wall.floorId === floorId).map((wall) => wall.height ?? NaN)
}

describe('a warm scene graph deriver after the ground floor is renamed, with no notice of it', () => {
  const before = twoFurnishedFloors()
  const after = withGround(before, { name: NEW_NAME })

  it.each(EVERY_KIND)('keeps every %s node of both floors', (kindId) => {
    const { first, second } = warm(before, after)

    expectSameNodes({ next: second, previous: first }, kindId, GROUND_FLOOR_ID)
    expectSameNodes({ next: second, previous: first }, kindId, UPPER_FLOOR_ID)
  })

  it('gives the ground floor node the new name', () => {
    const { second } = warm(before, after)

    expect(floorNode(second, GROUND_FLOOR_ID)?.name).toBe(NEW_NAME)
  })

  it('derives the same scene graph as a cold derivation', () => {
    const { second } = warm(before, after)

    expect(second).toEqual(deriveSceneGraph(after))
  })
})

describe('a warm scene graph deriver after the ceiling height of the ground floor changes, with no notice of it', () => {
  const before = twoFurnishedFloors()
  const after = withGround(before, { defaultCeilingHeight: NEW_CEILING_HEIGHT_MM })

  it.each(KINDS_THAT_READ_THE_CEILING_HEIGHT)(
    'derives the %s nodes of the ground floor again, with the new height',
    (kindId) => {
      const { first, second } = warm(before, after)

      expectOtherNodes({ next: second, previous: first }, kindId, GROUND_FLOOR_ID)
    },
  )

  it('gives the wall nodes of the ground floor the new height', () => {
    const { second } = warm(before, after)

    expect(new Set(wallHeights(second, GROUND_FLOOR_ID))).toEqual(new Set([NEW_CEILING_HEIGHT_MM]))
  })

  it.each(KINDS_THAT_READ_ONLY_THE_ID)('keeps the %s nodes of the ground floor', (kindId) => {
    const { first, second } = warm(before, after)

    expectSameNodes({ next: second, previous: first }, kindId, GROUND_FLOOR_ID)
  })

  it.each(KINDS_THAT_IGNORE_THE_FLOOR_BELOW)('keeps the %s nodes of the upper floor', (kindId) => {
    const { first, second } = warm(before, after)

    expectSameNodes({ next: second, previous: first }, kindId, UPPER_FLOOR_ID)
  })

  it('derives the room nodes of the upper floor again, for the new depth under them', () => {
    const { first, second } = warm(before, after)

    expectOtherNodes({ next: second, previous: first }, 'room', UPPER_FLOOR_ID)
  })

  it('derives the same scene graph as a cold derivation', () => {
    const { second } = warm(before, after)

    expect(second).toEqual(deriveSceneGraph(after))
  })
})

describe('a warm scene graph deriver after the elevation of the ground floor changes, with no notice of it', () => {
  const before = twoFurnishedFloors()
  const after = withGround(before, { elevation: NEW_ELEVATION_MM })

  it.each(KINDS_THAT_READ_ONLY_THE_ID.concat(KINDS_THAT_READ_THE_CEILING_HEIGHT))(
    'keeps the %s nodes of the ground floor',
    (kindId) => {
      const { first, second } = warm(before, after)

      expectSameNodes({ next: second, previous: first }, kindId, GROUND_FLOOR_ID)
    },
  )

  it.each(KINDS_THAT_READ_ONLY_THE_ID.concat('wall'))(
    'keeps the %s nodes of the upper floor',
    (kindId) => {
      const { first, second } = warm(before, after)

      expectSameNodes({ next: second, previous: first }, kindId, UPPER_FLOOR_ID)
    },
  )

  it('derives the room nodes of the upper floor again, for the new depth under them', () => {
    const { first, second } = warm(before, after)

    expectOtherNodes({ next: second, previous: first }, 'room', UPPER_FLOOR_ID)
  })

  it('gives the ground floor node the new elevation', () => {
    const { second } = warm(before, after)

    expect(floorNode(second, GROUND_FLOOR_ID)?.elevation).toBe(NEW_ELEVATION_MM)
  })

  it('derives the same scene graph as a cold derivation', () => {
    const { second } = warm(before, after)

    expect(second).toEqual(deriveSceneGraph(after))
  })
})

describe('a warm scene graph deriver on the next derivation of an edited floor', () => {
  it('keeps the nodes', () => {
    const before = twoFurnishedFloors()
    const after = withGround(before, { defaultCeilingHeight: NEW_CEILING_HEIGHT_MM })
    const { derive } = warm(before, after)
    const fresh = derive(after)

    const again = derive(after)

    for (const kindId of EVERY_KIND)
      expectSameNodes({ next: again, previous: fresh }, kindId, GROUND_FLOOR_ID)
  })
})

describe('a warm scene graph deriver that follows a floor ceiling height command, with its undo and redo', () => {
  function warmProject() {
    const project = twoFurnishedFloors()
    const dispatcher = projectDispatcher(project)
    const derive = createSceneGraphDeriver()
    const graph = derive(project)
    return { project, dispatcher, derive, graph, oldHeight: wallHeights(graph, GROUND_FLOOR_ID) }
  }

  function expectOnlyTheNodesThatReadTheGroundCeilingRebuilt(
    next: SceneGraph,
    previous: SceneGraph,
  ) {
    for (const kindId of ['wall', 'room']) {
      expectOtherNodes({ next: next, previous: previous }, kindId, GROUND_FLOOR_ID)
    }
    for (const kindId of ['opening', 'furniture']) {
      expectSameNodes({ next: next, previous: previous }, kindId, GROUND_FLOOR_ID)
    }
    for (const kindId of KINDS_THAT_IGNORE_THE_FLOOR_BELOW)
      expectSameNodes({ next: next, previous: previous }, kindId, UPPER_FLOOR_ID)
    expectOtherNodes({ next: next, previous: previous }, 'room', UPPER_FLOOR_ID)
  }

  it('gives the new height to the floor and rebuilds only the nodes that read it', () => {
    const { project, dispatcher, derive, graph } = warmProject()

    dispatcher.dispatch(setFloorCeilingHeight(GROUND_FLOOR_ID, NEW_CEILING_HEIGHT_MM))
    const next = derive(project)

    expect(new Set(wallHeights(next, GROUND_FLOOR_ID))).toEqual(new Set([NEW_CEILING_HEIGHT_MM]))
    expect(wallHeights(next, UPPER_FLOOR_ID)).toEqual(wallHeights(graph, UPPER_FLOOR_ID))
    expectOnlyTheNodesThatReadTheGroundCeilingRebuilt(next, graph)
    expect(next).toEqual(deriveSceneGraph(project))
  })

  it('gives the old height back after an undo', () => {
    const { project, dispatcher, derive, oldHeight } = warmProject()
    dispatcher.dispatch(setFloorCeilingHeight(GROUND_FLOOR_ID, NEW_CEILING_HEIGHT_MM))
    const raised = derive(project)

    dispatcher.undo()
    const next = derive(project)

    expect(wallHeights(next, GROUND_FLOOR_ID)).toEqual(oldHeight)
    expectOnlyTheNodesThatReadTheGroundCeilingRebuilt(next, raised)
    expect(next).toEqual(deriveSceneGraph(project))
  })

  it('gives the new height back after a redo', () => {
    const { project, dispatcher, derive } = warmProject()
    dispatcher.dispatch(setFloorCeilingHeight(GROUND_FLOOR_ID, NEW_CEILING_HEIGHT_MM))
    derive(project)
    dispatcher.undo()
    const undone = derive(project)

    dispatcher.redo()
    const next = derive(project)

    expect(new Set(wallHeights(next, GROUND_FLOOR_ID))).toEqual(new Set([NEW_CEILING_HEIGHT_MM]))
    expectOnlyTheNodesThatReadTheGroundCeilingRebuilt(next, undone)
    expect(next).toEqual(deriveSceneGraph(project))
  })
})
