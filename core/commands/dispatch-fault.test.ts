import { describe, expect, it } from 'vitest'
import { setChimney } from './handlers/chimney-commands'
import { projectDispatcher } from './testing/sample-results'
import { schemaFixture } from './testing/schema-fixture'

function thrownBy(run: () => unknown): Error {
  try {
    run()
  } catch (error) {
    if (error instanceof Error) return error
  }
  throw new Error('expected the call to throw an error')
}

describe('a command that fails for a reason that is no rule', () => {
  it('is thrown wrapped, with the original error as its cause, and changes nothing', () => {
    const project = schemaFixture()
    const before = structuredClone(project)
    const dispatcher = projectDispatcher(project)

    const thrown = thrownBy(() =>
      dispatcher.dispatch(setChimney('chimney-nobody-built', { width: 800 })),
    )

    expect(thrown.message).toBe('Command "project/set-chimney" failed and was rolled back')
    expect(thrown.cause).toEqual(new Error('Chimney not found: chimney-nobody-built'))
    expect(project).toEqual(before)
    expect(dispatcher.history()).toEqual([])
  })
})
