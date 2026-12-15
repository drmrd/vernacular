import { describe, expect, it } from 'vitest'
import { dispatcherFor, drawPartition, twoLoopsWithOneRecord } from './testing/room-record-fixtures'

describe('Dispatcher with room records', () => {
  it('reverts the walls and the room records of a wall change with one undo', () => {
    const project = twoLoopsWithOneRecord()
    const wallsBefore = project.floors[0]?.walls
    const recordsBefore = project.roomRecords
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(drawPartition())
    expect(project.roomRecords).not.toEqual(recordsBefore)
    dispatcher.undo()

    expect(project.floors[0]?.walls).toBe(wallsBefore)
    expect(project.roomRecords).toEqual(recordsBefore)
    expect(dispatcher.canUndo()).toBe(false)
  })
})
