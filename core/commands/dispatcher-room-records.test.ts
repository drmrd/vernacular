import { describe, expect, it } from 'vitest'
import { BUILTIN_ELEMENT_KINDS } from '../elements/builtin-kinds'
import { Dispatcher, registerAllProjectCommands } from '../index'
import type { Project } from '../model/types'
import { CommandRegistry } from './command-registry'
import { addWall } from './handlers/wall-commands'
import {
  GROUND_FLOOR_ID,
  PARTITION_END,
  PARTITION_START,
  twoLoopsWithOneRecord,
} from './testing/room-record-fixtures'

function dispatcherFor(project: Project): Dispatcher<Project> {
  const registry = registerAllProjectCommands(new CommandRegistry<Project>(), BUILTIN_ELEMENT_KINDS)
  return new Dispatcher(project, registry)
}

describe('Dispatcher with room records', () => {
  it('reverts the walls and the room records of a wall change with one undo', () => {
    const project = twoLoopsWithOneRecord()
    const wallsBefore = project.floors[0]?.walls
    const recordsBefore = project.roomRecords
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(addWall(GROUND_FLOOR_ID, PARTITION_START, PARTITION_END))
    expect(project.roomRecords).not.toEqual(recordsBefore)
    dispatcher.undo()

    expect(project.floors[0]?.walls).toBe(wallsBefore)
    expect(project.roomRecords).toEqual(recordsBefore)
    expect(dispatcher.canUndo()).toBe(false)
  })
})
