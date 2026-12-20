import { describe, expect, it } from 'vitest'
import { Dispatcher } from './dispatcher'
import { createExtensionsFixture } from './testing/extensions-fixture'
import { fullRegistry, sampleOf } from './testing/sample-results'

describe('every registered command', () => {
  it.each(fullRegistry().types())(
    '%s gives equal documents when it is applied to two copies of one document',
    (type) => {
      const first = createExtensionsFixture()
      const second = structuredClone(first)
      const command = sampleOf(type, first)

      new Dispatcher(first, fullRegistry()).dispatch(structuredClone(command))
      new Dispatcher(second, fullRegistry()).dispatch(structuredClone(command))

      expect(second).toEqual(first)
    },
  )

  it.each(fullRegistry().types())('%s leaves its own parameters as they were', (type) => {
    const project = createExtensionsFixture()
    const command = sampleOf(type, project)
    const before = structuredClone(command)

    new Dispatcher(project, fullRegistry()).dispatch(command)

    expect(command).toEqual(before)
  })
})
