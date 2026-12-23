import { describe, expect, it } from 'vitest'
import { WALL_KIND_ID } from '../scene/wall-kind'
import { createStair } from '../model/factories'
import type { Project } from '../model/types'
import { translateElements } from './handlers/element-commands'
import { renameProject } from './handlers/project-commands'
import { moveStair } from './handlers/stair-commands'
import {
  dispatcherFor,
  drawPartition,
  GROUND_FLOOR_ID,
  twoLoopsWithOneRecord,
  UPPER_FLOOR_ID,
} from './testing/room-record-fixtures'

const STAIR_ID = 'stair'
const STAIR_START = { x: 500, y: 500 }
const DRAG_STOPS = [
  { x: 600, y: 500 },
  { x: 700, y: 600 },
  { x: 800, y: 700 },
]
const STEP_EAST = { x: 250, y: 0 }

/** A drag as the editor runs it: one transaction whose content is replaced at each stop. */
function dragStairThrough(dispatcher: ReturnType<typeof dispatcherFor>): void {
  const drag = dispatcher.begin('Move stair')
  for (const stop of DRAG_STOPS) drag.replace([moveStair(STAIR_ID, stop)])
  drag.commit()
}

/** The south wall of each floor, so one command moves a wall of both. */
const WALLS_ON_BOTH_FLOORS = [GROUND_FLOOR_ID, UPPER_FLOOR_ID].map((floorId) => ({
  kind: WALL_KIND_ID,
  id: `${floorId}-south`,
}))

function projectWithStair(): Project {
  const connection = { fromFloorId: GROUND_FLOOR_ID, toFloorId: UPPER_FLOOR_ID }
  const stair = createStair({ connection, position: STAIR_START, id: STAIR_ID })
  return { ...twoLoopsWithOneRecord(), stairs: [stair] }
}

function stairPosition(project: Project) {
  return project.stairs.find((stair) => stair.id === STAIR_ID)?.position
}

describe('undo and redo of one drag of a stair', () => {
  it('go from the last position to the one before the drag and back, in one step', () => {
    const project = projectWithStair()
    const stairsBefore = project.stairs
    const dispatcher = dispatcherFor(project)
    dragStairThrough(dispatcher)

    dispatcher.undo()

    expect(project.stairs).toBe(stairsBefore)
    expect(dispatcher.canUndo()).toBe(false)

    dispatcher.redo()

    expect(stairPosition(project)).toEqual(DRAG_STOPS.at(-1))
    expect(dispatcher.canRedo()).toBe(false)
  })

  it('keep the step before the drag apart', () => {
    const project = projectWithStair()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(renameProject('Corner house'))
    dragStairThrough(dispatcher)

    dispatcher.undo()

    expect(project.meta.name).toBe('Corner house')
    expect(stairPosition(project)).toEqual(STAIR_START)
  })
})

describe('undo and redo of a command that moves walls of two floors', () => {
  it('put back both floors and then move both again', () => {
    const project = twoLoopsWithOneRecord()
    const before = { ...project }
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(translateElements(WALLS_ON_BOTH_FLOORS, STEP_EAST))
    const after = { ...project }
    expect(after.floors.map((floor, index) => floor === before.floors[index])).toEqual([
      false,
      false,
    ])

    dispatcher.undo()
    expect(project.floors).toBe(before.floors)

    dispatcher.redo()
    expect(project).toEqual(after)
  })
})

describe('undo and redo of a wall command that binds a room record again', () => {
  it('put back the record with the walls and then bind it again', () => {
    const project = twoLoopsWithOneRecord()
    const before = { ...project }
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(drawPartition())
    const after = { ...project }
    expect(after.roomRecords).not.toEqual(before.roomRecords)

    dispatcher.undo()
    expect(project.roomRecords).toBe(before.roomRecords)
    expect(project.floors).toBe(before.floors)

    dispatcher.redo()
    expect(project).toEqual(after)
  })
})
