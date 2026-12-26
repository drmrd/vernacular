import { describe, expect, it } from 'vitest'
import {
  addWall,
  renameFloor,
  createEmptyProject,
  createFloor,
  createFurnitureInstance,
  createOpening,
  createWall,
  setFloorCeilingHeight,
  type Floor,
  type Project,
  floorIdOf,
  type SceneGraph,
} from '../../core'
import { createEditorSession } from './editor-session'

const GROUND = 'floor-ground'
const UPPER = 'floor-upper'
const UPPER_ELEVATION_MM = 2800
const NEW_CEILING_HEIGHT_MM = 2700
const ROOM_WIDTH_MM = 4000
const ROOM_DEPTH_MM = 3000

/** A floor with a closed wall loop (so one room), a door on its south wall, and a sofa. */
function furnishedFloor(name: string, id: string, elevation: number): Floor {
  const southWest = { x: 0, y: 0 }
  const southEast = { x: ROOM_WIDTH_MM, y: 0 }
  const northEast = { x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM }
  const northWest = { x: 0, y: ROOM_DEPTH_MM }
  const floor = createFloor(name, {
    id,
    elevation,
    walls: [
      createWall(southWest, southEast, { id: `${id}-south` }),
      createWall(southEast, northEast, { id: `${id}-east` }),
      createWall(northEast, northWest, { id: `${id}-north` }),
      createWall(northWest, southWest, { id: `${id}-west` }),
    ],
  })
  const door = createOpening({
    type: 'single-swing-door',
    hostWallId: `${id}-south`,
    position: 1000,
    width: 800,
    id: `${id}-door`,
  })
  const sofa = createFurnitureInstance({
    id: `${id}-sofa`,
    assetRef: { scope: 'project', contentHash: 'sofac0de' },
    position: { x: 1500, y: 900 },
    footprint: { width: 2000, depth: 900 },
  })
  return { ...floor, openings: [door], furniture: [sofa] }
}

function twoFloorProject(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  project.floors = [
    furnishedFloor('Ground', GROUND, 0),
    furnishedFloor('Upper', UPPER, UPPER_ELEVATION_MM),
  ]
  return project
}

const NODES_OF_A_FLOOR = {
  wall: (graph: SceneGraph, floorId: string) =>
    graph.walls.filter((node) => node.floorId === floorId),
  room: (graph: SceneGraph, floorId: string) =>
    graph.rooms.filter((node) => node.floorId === floorId),
  opening: (graph: SceneGraph, floorId: string) =>
    graph.openings.filter((node) => node.floorId === floorId),
  furniture: (graph: SceneGraph, floorId: string) =>
    graph.furniture.filter((node) => node.floorId === floorId),
}

type NodeKind = keyof typeof NODES_OF_A_FLOOR
const NODE_KINDS = Object.keys(NODES_OF_A_FLOOR) as NodeKind[]

function nodesOn(graph: SceneGraph, kind: NodeKind, floorId: string): readonly object[] {
  return NODES_OF_A_FLOOR[kind](graph, floorId)
}

function expectSameObjects(actual: readonly object[], expected: readonly object[]): void {
  expect(expected.length).toBeGreaterThan(0)
  expect(actual).toHaveLength(expected.length)
  actual.forEach((node, index) => expect(node).toBe(expected[index]))
}

function expectOtherObjects(actual: readonly object[], expected: readonly object[]): void {
  expect(expected.length).toBeGreaterThan(0)
  expect(actual).toHaveLength(expected.length)
  actual.forEach((node, index) => expect(node).not.toBe(expected[index]))
}

/** Furniture reads neither the ceiling height of its floor nor anything else the command changes. */
function expectGroundFurnitureKept(next: SceneGraph, previous: SceneGraph): void {
  expectSameObjects(nodesOn(next, 'furniture', GROUND), nodesOn(previous, 'furniture', GROUND))
}

/** A room reads the ceiling height of its floor, and an opening ends at the top of its wall. */
function expectGroundRoomsAndOpeningsDerivedAgain(next: SceneGraph, previous: SceneGraph): void {
  expectOtherObjects(nodesOn(next, 'room', GROUND), nodesOn(previous, 'room', GROUND))
  expectOtherObjects(nodesOn(next, 'opening', GROUND), nodesOn(previous, 'opening', GROUND))
}

function groundFloorName(graph: SceneGraph): string | undefined {
  return graph.nodes.find((node) => floorIdOf(node) === GROUND)?.name
}

function wallHeights(graph: SceneGraph, floorId: string): Array<number | undefined> {
  return graph.walls.filter((wall) => wall.floorId === floorId).map((wall) => wall.height)
}

describe('the scene graph of a session after a ceiling height command', () => {
  it('gives the walls of the floor the new height and leaves the walls of the other floor as they were', () => {
    const session = createEditorSession(twoFloorProject())
    const before = session.getSceneGraph()

    session.dispatch(setFloorCeilingHeight(GROUND, NEW_CEILING_HEIGHT_MM))
    const after = session.getSceneGraph()

    expect(new Set(wallHeights(after, GROUND))).toEqual(new Set([NEW_CEILING_HEIGHT_MM]))
    expectSameObjects(nodesOn(after, 'wall', UPPER), nodesOn(before, 'wall', UPPER))
    expect(wallHeights(after, UPPER)).toEqual(wallHeights(before, UPPER))
  })

  it('keeps the furniture nodes of the floor and derives its room and opening nodes again', () => {
    const session = createEditorSession(twoFloorProject())
    const before = session.getSceneGraph()

    session.dispatch(setFloorCeilingHeight(GROUND, NEW_CEILING_HEIGHT_MM))
    const after = session.getSceneGraph()

    expectGroundFurnitureKept(after, before)
    expectGroundRoomsAndOpeningsDerivedAgain(after, before)
  })

  it('keeps the opening nodes of the other floor', () => {
    const session = createEditorSession(twoFloorProject())
    const before = session.getSceneGraph()

    session.dispatch(setFloorCeilingHeight(GROUND, NEW_CEILING_HEIGHT_MM))
    const after = session.getSceneGraph()

    expectSameObjects(nodesOn(after, 'opening', UPPER), nodesOn(before, 'opening', UPPER))
  })

  it('does the same after an undo and after a redo', () => {
    const session = createEditorSession(twoFloorProject())
    session.dispatch(setFloorCeilingHeight(GROUND, NEW_CEILING_HEIGHT_MM))
    const raised = session.getSceneGraph()

    session.undo()
    const undone = session.getSceneGraph()
    session.redo()
    const redone = session.getSceneGraph()

    expectGroundFurnitureKept(undone, raised)
    expectGroundRoomsAndOpeningsDerivedAgain(undone, raised)
    expectGroundFurnitureKept(redone, undone)
    expectGroundRoomsAndOpeningsDerivedAgain(redone, undone)
  })

  it('gives the old height back after an undo and the new height again after a redo', () => {
    const session = createEditorSession(twoFloorProject())
    const before = session.getSceneGraph()
    session.dispatch(setFloorCeilingHeight(GROUND, NEW_CEILING_HEIGHT_MM))

    session.undo()
    const undone = session.getSceneGraph()
    session.redo()
    const redone = session.getSceneGraph()

    expect(wallHeights(undone, GROUND)).toEqual(wallHeights(before, GROUND))
    expect(new Set(wallHeights(redone, GROUND))).toEqual(new Set([NEW_CEILING_HEIGHT_MM]))
    expectSameObjects(nodesOn(redone, 'wall', UPPER), nodesOn(before, 'wall', UPPER))
  })
})

describe('the scene graph of a session after an edit that adds a wall to one floor', () => {
  it.each(NODE_KINDS)('keeps every %s node of the other floor', (kind) => {
    const session = createEditorSession(twoFloorProject())
    const before = session.getSceneGraph()

    session.dispatch(addWall(GROUND, { x: 5000, y: 0 }, { x: 6000, y: 0 }))
    const after = session.getSceneGraph()

    expectSameObjects(nodesOn(after, kind, UPPER), nodesOn(before, kind, UPPER))
  })

  it('keeps the wall nodes that were already there', () => {
    const session = createEditorSession(twoFloorProject())
    const before = nodesOn(session.getSceneGraph(), 'wall', GROUND)

    session.dispatch(addWall(GROUND, { x: 5000, y: 0 }, { x: 6000, y: 0 }))
    const after = nodesOn(session.getSceneGraph(), 'wall', GROUND)

    expectSameObjects(after.slice(0, before.length), before)
  })
})

describe('the scene graph of a session after a floor is renamed, a field that no node reads', () => {
  it.each(NODE_KINDS)('keeps the %s nodes of both floors', (kind) => {
    const session = createEditorSession(twoFloorProject())
    const before = session.getSceneGraph()

    session.dispatch(renameFloor(GROUND, 'Parlor floor'))
    const after = session.getSceneGraph()

    expectSameObjects(nodesOn(after, kind, GROUND), nodesOn(before, kind, GROUND))
    expectSameObjects(nodesOn(after, kind, UPPER), nodesOn(before, kind, UPPER))
  })

  it.each(NODE_KINDS)('does the same for the %s nodes after an undo and after a redo', (kind) => {
    const session = createEditorSession(twoFloorProject())
    session.dispatch(renameFloor(GROUND, 'Parlor floor'))
    const renamed = session.getSceneGraph()

    session.undo()
    const undone = session.getSceneGraph()
    session.redo()
    const redone = session.getSceneGraph()

    for (const floorId of [GROUND, UPPER]) {
      expectSameObjects(nodesOn(undone, kind, floorId), nodesOn(renamed, kind, floorId))
      expectSameObjects(nodesOn(redone, kind, floorId), nodesOn(undone, kind, floorId))
    }
  })

  it('gives the floor node the name the document has, after the rename, an undo, and a redo', () => {
    const session = createEditorSession(twoFloorProject())

    session.dispatch(renameFloor(GROUND, 'Parlor floor'))
    const renamed = groundFloorName(session.getSceneGraph())
    session.undo()
    const undone = groundFloorName(session.getSceneGraph())
    session.redo()
    const redone = groundFloorName(session.getSceneGraph())

    expect([renamed, undone, redone]).toEqual(['Parlor floor', 'Ground', 'Parlor floor'])
  })
})
