import { describe, expect, it } from 'vitest'
import { removeElements } from './element-commands'
import {
  elementDispatcher,
  elementDocument,
  elementKeysOf,
  ids,
} from './element-commands-test-support'

describe('removing a wall through the shared remove command, with bays', () => {
  it('takes the bay hosted on the wall with it, keeps the bay of the other wall, and one undo restores the document', () => {
    const project = elementDocument()
    const before = structuredClone(project)
    const dispatcher = elementDispatcher(project)
    expect(elementKeysOf(project)).toContain(`bay:${ids.spareBay}`)

    dispatcher.dispatch(removeElements([{ kind: 'wall', id: ids.sideWall }]))

    expect(elementKeysOf(project)).not.toContain(`wall:${ids.sideWall}`)
    expect(elementKeysOf(project)).not.toContain(`bay:${ids.spareBay}`)
    expect(elementKeysOf(project)).toContain(`bay:${ids.mainBay}`)
    dispatcher.undo()
    expect(project).toEqual(before)
  })

  it('takes a bay and an opening of the same wall in one step', () => {
    const project = elementDocument()
    const dispatcher = elementDispatcher(project)

    dispatcher.dispatch(removeElements([{ kind: 'wall', id: ids.mainWall }]))

    expect(elementKeysOf(project)).not.toContain(`opening:${ids.mainOpening}`)
    expect(elementKeysOf(project)).not.toContain(`bay:${ids.mainBay}`)
    expect(dispatcher.canUndo()).toBe(true)
    dispatcher.undo()
    expect(elementKeysOf(project)).toContain(`bay:${ids.mainBay}`)
    expect(elementKeysOf(project)).toContain(`opening:${ids.mainOpening}`)
  })

  it('leaves the wall in place when only its bay is removed', () => {
    const project = elementDocument()
    const dispatcher = elementDispatcher(project)

    dispatcher.dispatch(removeElements([{ kind: 'bay', id: ids.spareBay }]))

    expect(elementKeysOf(project)).toContain(`wall:${ids.sideWall}`)
    expect(elementKeysOf(project)).not.toContain(`bay:${ids.spareBay}`)
    expect(elementKeysOf(project)).toContain(`opening:${ids.sideOpening}`)
  })
})
