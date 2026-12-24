import { describe, expect, it } from 'vitest'
import { setFloorCeilingHeight, setFloorElevation } from '../commands/handlers/project-commands'
import { projectDispatcher } from '../commands/testing/sample-results'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Floor, Project } from '../model/types'
import type { RoomSceneNode, SceneGraph } from './scene-graph'
import { deriveSceneGraph } from './scene-graph'
import { createSceneGraphDeriver } from './scene-graph-deriver'

const ROOM_WIDTH = 4000
const ROOM_DEPTH = 3000
const GROUND_CEILING = 2438
const UPPER_ELEVATION = 2800
const ATTIC_ELEVATION = 5600
/** 2800 less the 2438 wall tops of the ground floor. */
const DEPTH = 362
const PLACEHOLDER_DEPTH = 250

function roomFloor(id: string, elevation: number): Floor {
  const corner = [
    { x: 0, y: 0 },
    { x: ROOM_WIDTH, y: 0 },
    { x: ROOM_WIDTH, y: ROOM_DEPTH },
    { x: 0, y: ROOM_DEPTH },
  ] as const
  return createFloor(id, {
    id,
    elevation,
    defaultCeilingHeight: GROUND_CEILING,
    walls: corner.map((start, index) =>
      createWall(start, corner[(index + 1) % corner.length] ?? start, { id: `${id}-${index}` }),
    ),
  })
}

const ground = roomFloor('ground', 0)
const upper = roomFloor('upper', UPPER_ELEVATION)
const attic = roomFloor('attic', ATTIC_ELEVATION)

function houseWith(...floors: Floor[]): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, floors }
}

function roomOf(graph: SceneGraph, floorId: string): RoomSceneNode {
  const room = graph.rooms.find((candidate) => candidate.floorId === floorId)
  if (room === undefined) throw new Error(`expected a room on the ${floorId} floor`)
  return room
}

/** The room of `floorId` before and after the edit, from one deriver that saw both projects. */
function roomAcross(before: Project, after: Project, floorId: string) {
  const derive = createSceneGraphDeriver()
  const previous = roomOf(derive(before), floorId)
  return { previous, next: roomOf(derive(after), floorId) }
}

describe('the floor structure depth on a room node', () => {
  const graph = deriveSceneGraph(houseWith(ground, upper))

  it('reaches down to the wall tops of the floor below', () => {
    expect(roomOf(graph, 'upper')).toHaveProperty('slabThickness', DEPTH)
  })

  it('is absent on the lowest floor', () => {
    expect(roomOf(graph, 'ground')).not.toHaveProperty('slabThickness')
  })

  it('is the placeholder when the gap to the floor below is under the minimum', () => {
    const tall = { ...ground, defaultCeilingHeight: 2780 }

    const room = roomOf(deriveSceneGraph(houseWith(tall, upper)), 'upper')

    expect(room).toHaveProperty('slabThickness', PLACEHOLDER_DEPTH)
  })
})

describe('a warm scene graph deriver after an edit that changes the floor structure depth', () => {
  it.each([
    {
      edit: 'the floor below gets a higher ceiling',
      below: { defaultCeilingHeight: 2600 },
      depth: 200,
    },
    { edit: 'the floor below is raised', below: { elevation: 100 }, depth: 262 },
    { edit: 'the floor itself is raised', own: { elevation: 3000 }, depth: 562 },
  ])('gives the room the new depth when $edit', ({ below, own, depth }) => {
    const edited = houseWith({ ...ground, ...below }, { ...upper, ...own })

    const { next } = roomAcross(houseWith(ground, upper), edited, 'upper')

    expect(next).toHaveProperty('slabThickness', depth)
  })

  it('gives the room a depth when a floor is added below it', () => {
    const { next } = roomAcross(houseWith(upper), houseWith(ground, upper), 'upper')

    expect(next).toHaveProperty('slabThickness', DEPTH)
  })

  it('takes the depth away when the floor below is removed', () => {
    const { previous, next } = roomAcross(houseWith(ground, upper), houseWith(upper), 'upper')

    expect(previous).toHaveProperty('slabThickness', DEPTH)
    expect(next).not.toHaveProperty('slabThickness')
  })

  it('takes the depth away when the floor comes down to the elevation of the floor below', () => {
    const level = houseWith(ground, { ...upper, elevation: ground.elevation })

    const { next } = roomAcross(houseWith(ground, upper), level, 'upper')

    expect(next).not.toHaveProperty('slabThickness')
  })

  it('follows the first of two floors below at one elevation when the list is reordered', () => {
    const annex = { ...roomFloor('annex', ground.elevation), defaultCeilingHeight: 2600 }
    const before = houseWith(ground, annex, upper)

    const { previous, next } = roomAcross(before, houseWith(annex, ground, upper), 'upper')

    expect(previous).toHaveProperty('slabThickness', DEPTH)
    expect(next).toHaveProperty('slabThickness', 200)
  })

  it('tells no depth apart from the placeholder, in both directions', () => {
    const alone = houseWith(upper)
    const crowded = houseWith({ ...ground, defaultCeilingHeight: 2780 }, upper)
    const derive = createSceneGraphDeriver()

    const absent = roomOf(derive(alone), 'upper')
    const placeholder = roomOf(derive(crowded), 'upper')
    const absentAgain = roomOf(derive(alone), 'upper')

    expect(absent).not.toHaveProperty('slabThickness')
    expect(placeholder).toHaveProperty('slabThickness', PLACEHOLDER_DEPTH)
    expect(absentAgain).not.toHaveProperty('slabThickness')
  })

  it.each([
    ['ceiling height', setFloorCeilingHeight('ground', 2600), 200],
    ['elevation', setFloorElevation('ground', 100), 262],
  ])('follows a command on the %s of the floor below, and its undo', (_field, command, depth) => {
    const project = houseWith({ ...ground }, { ...upper })
    const dispatcher = projectDispatcher(project)
    const derive = createSceneGraphDeriver()
    derive(project)

    dispatcher.dispatch(command)
    const edited = roomOf(derive(project), 'upper')
    dispatcher.undo()
    const undone = roomOf(derive(project), 'upper')

    expect(edited).toHaveProperty('slabThickness', depth)
    expect(undone).toHaveProperty('slabThickness', DEPTH)
  })
})

describe('a warm scene graph deriver after an edit that leaves the floor structure depth alone', () => {
  it.each([
    [
      'the ceiling of a floor above changes',
      [ground, upper, { ...attic, defaultCeilingHeight: 3000 }],
    ],
    ['the floor below is renamed', [{ ...ground, name: 'Parlor floor' }, upper, attic]],
    [
      'a wall of the floor below changes',
      [{ ...ground, walls: ground.walls.slice(1) }, upper, attic],
    ],
    ['the floor list is reordered', [attic, upper, ground]],
    [
      'the floor and the floor below are raised together',
      [{ ...ground, elevation: 100 }, { ...upper, elevation: UPPER_ELEVATION + 100 }, attic],
    ],
  ])('keeps the room node, with its depth, when %s', (_edit, floors) => {
    const { previous, next } = roomAcross(
      houseWith(ground, upper, attic),
      houseWith(...floors),
      'upper',
    )

    expect(next).toBe(previous)
    expect(next).toHaveProperty('slabThickness', DEPTH)
  })
})
