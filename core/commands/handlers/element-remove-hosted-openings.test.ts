import { describe, expect, it } from 'vitest'
import { removeElements } from './element-commands'
import {
  elementDispatcher,
  elementDocument,
  elementKeysOf,
  ids,
} from './element-commands-test-support'

describe('removing a wall through the shared remove command', () => {
  it('takes the openings hosted on the wall with it, keeps the openings of other walls, and one undo restores the document', () => {
    const project = elementDocument()
    const before = structuredClone(project)
    const dispatcher = elementDispatcher(project)

    dispatcher.dispatch(removeElements([{ kind: 'wall', id: ids.sideWall }]))

    expect(elementKeysOf(project)).not.toContain(`wall:${ids.sideWall}`)
    expect(elementKeysOf(project)).not.toContain(`opening:${ids.sideOpening}`)
    expect(elementKeysOf(project)).toContain(`opening:${ids.mainOpening}`)
    dispatcher.undo()
    expect(project).toEqual(before)
  })

  it('leaves the wall in place when only one of its openings is removed', () => {
    const project = elementDocument()
    const dispatcher = elementDispatcher(project)

    dispatcher.dispatch(removeElements([{ kind: 'opening', id: ids.sideOpening }]))

    expect(elementKeysOf(project)).toContain(`wall:${ids.sideWall}`)
    expect(elementKeysOf(project)).not.toContain(`opening:${ids.sideOpening}`)
  })
})
