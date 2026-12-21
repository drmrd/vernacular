import { describe, expect, it } from 'vitest'
import { CommandRegistry } from '../commands/command-registry'
import { Dispatcher } from '../commands/dispatcher'
import type { ProjectCommandMap } from '../commands/project-command-map'
import {
  addChimney,
  registerChimneyCommands,
  removeChimney,
  setChimney,
} from '../commands/handlers/chimney-commands'
import { createChimney } from '../model/factories'
import type { Point, Project } from '../model/types'
import { floorWithWalls, projectOf, rectangleWalls, roomAt } from './room-cut-test-support'
import { deriveSceneGraph } from './scene-graph'
import type { RoomSceneNode } from './scene-graph'

const GROUND = 'floor-ground'
const ROOM_SIZE_MM = 4000
const STACK_ID = 'stack'
const STACK_SIZE_MM = 610
const WIDER_STACK_MM = 900
const CENTER: Point = { x: ROOM_SIZE_MM / 2, y: ROOM_SIZE_MM / 2 }
const OUTSIDE_THE_ROOM: Point = { x: 10_000, y: 10_000 }
const INSIDE_THE_ROOM: Point = { x: 500, y: 500 }
const CLEAR_AREA_MM2 = 15_100_996
const AREA_WITH_STACK_MM2 = CLEAR_AREA_MM2 - STACK_SIZE_MM * STACK_SIZE_MM
const AREA_WITH_WIDER_STACK_MM2 = CLEAR_AREA_MM2 - WIDER_STACK_MM * STACK_SIZE_MM

function emptyHouse(): Project {
  const walls = rectangleWalls(GROUND, { x: 0, y: 0 }, { width: ROOM_SIZE_MM, depth: ROOM_SIZE_MM })
  return projectOf([floorWithWalls(GROUND, 0, walls)])
}

function stack() {
  return createChimney({
    id: STACK_ID,
    position: CENTER,
    width: STACK_SIZE_MM,
    depth: STACK_SIZE_MM,
    baseFloorId: GROUND,
  })
}

function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerChimneyCommands(registry)
  return new Dispatcher(project, registry)
}

function roomOf(project: Project): RoomSceneNode {
  return roomAt(deriveSceneGraph(project), GROUND, INSIDE_THE_ROOM)
}

function expectCutWithArea(project: Project, area: number): void {
  const room = roomOf(project)
  expect(room.cut).toBeDefined()
  expect(room.area).toBe(area)
}

function expectUncut(project: Project): void {
  const room = roomOf(project)
  expect('cut' in room).toBe(false)
  expect(room.area).toBe(CLEAR_AREA_MM2)
}

function houseWithStack(): {
  project: Project
  dispatcher: Dispatcher<Project, ProjectCommandMap>
} {
  const project = emptyHouse()
  const dispatcher = dispatcherFor(project)
  dispatcher.dispatch(addChimney(stack()))
  return { project, dispatcher }
}

describe('a room whose chimney stack is edited through commands', () => {
  it('loses area when a stack is added and gets it back when the add is undone', () => {
    const project = emptyHouse()
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(addChimney(stack()))
    expectCutWithArea(project, AREA_WITH_STACK_MM2)

    dispatcher.undo()
    expectUncut(project)
  })

  it('is restored in full by moving the stack out of the room', () => {
    const { project, dispatcher } = houseWithStack()

    dispatcher.dispatch(setChimney(STACK_ID, { position: OUTSIDE_THE_ROOM }))

    expectUncut(project)
  })

  it('is cut again by one undo of the move out of the room', () => {
    const { project, dispatcher } = houseWithStack()
    dispatcher.dispatch(setChimney(STACK_ID, { position: OUTSIDE_THE_ROOM }))

    dispatcher.undo()

    expectCutWithArea(project, AREA_WITH_STACK_MM2)
    expect(dispatcher.canUndo()).toBe(true)
  })

  it('is restored in full by removing the stack and cut again by undoing the removal', () => {
    const { project, dispatcher } = houseWithStack()

    dispatcher.dispatch(removeChimney(STACK_ID))
    expectUncut(project)

    dispatcher.undo()
    expectCutWithArea(project, AREA_WITH_STACK_MM2)
  })

  it('loses exactly the change in footprint when the stack is widened', () => {
    const { project, dispatcher } = houseWithStack()

    dispatcher.dispatch(setChimney(STACK_ID, { width: WIDER_STACK_MM }))

    expectCutWithArea(project, AREA_WITH_WIDER_STACK_MM2)
  })

  it('keeps its room id through every edit of the stack', () => {
    const { project, dispatcher } = houseWithStack()
    const id = roomOf(project).id

    dispatcher.dispatch(setChimney(STACK_ID, { width: WIDER_STACK_MM }))
    dispatcher.dispatch(setChimney(STACK_ID, { position: OUTSIDE_THE_ROOM }))
    dispatcher.dispatch(removeChimney(STACK_ID))

    expect(roomOf(project).id).toBe(id)
  })
})
