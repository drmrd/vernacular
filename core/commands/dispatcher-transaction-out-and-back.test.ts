import { describe, expect, it } from 'vitest'
import { renameProject } from './handlers/project-commands'
import { moveWallEndpoint } from './handlers/wall-commands'
import {
  FIXTURE_IDS,
  MAIN_WALL_LENGTH_MM,
  createExtensionsFixture,
} from './testing/extensions-fixture'
import { projectDispatcher } from './testing/sample-results'

const WALL_END = { x: MAIN_WALL_LENGTH_MM, y: 0 }
const DRAGGED_AWAY = { x: MAIN_WALL_LENGTH_MM + 500, y: 0 }

function moveEndTo(to: { x: number; y: number }) {
  return moveWallEndpoint(FIXTURE_IDS.groundFloor, FIXTURE_IDS.mainWall, 'end', to)
}

function draggedOutAndBack() {
  const project = createExtensionsFixture()
  const dispatcher = projectDispatcher(project)
  const transaction = dispatcher.begin('Move the end of the wall')
  transaction.dispatch(moveEndTo(DRAGGED_AWAY))
  transaction.replace([moveEndTo(WALL_END)])
  return { project, dispatcher, transaction }
}

describe('a transaction whose last step puts every element back as it was at the start', () => {
  it('commits as unchanged and adds no undo step', () => {
    const { dispatcher, transaction } = draggedOutAndBack()

    const outcome = transaction.commit()

    expect(outcome).toEqual({ status: 'unchanged' })
    expect(dispatcher.history()).toHaveLength(0)
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('keeps the redo stack that an undo before it left', () => {
    const project = createExtensionsFixture()
    const dispatcher = projectDispatcher(project)
    dispatcher.dispatch(renameProject('A house to undo'))
    dispatcher.undo()
    const transaction = dispatcher.begin('Move the end of the wall')
    transaction.dispatch(moveEndTo(DRAGGED_AWAY))
    transaction.replace([moveEndTo(WALL_END)])

    transaction.commit()

    expect(dispatcher.canRedo()).toBe(true)
  })
})
