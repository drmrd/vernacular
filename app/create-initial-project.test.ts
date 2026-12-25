import { describe, it, expect } from 'vitest'
import { builtinPeriods, getEntry, resolvePeriod, UNSET_PERIOD } from '../core'
import { createInitialProject } from './create-initial-project'

describe('createInitialProject', () => {
  it('starts a project with no period set, as an entry of the period registry', () => {
    const { meta } = createInitialProject()

    expect(meta.period).toBe(UNSET_PERIOD)
    expect(getEntry(builtinPeriods, meta.period)).toBeDefined()
  })

  it('gives its one floor no period of its own, so that no period applies to it', () => {
    const project = createInitialProject()
    const [floor, ...others] = project.floors
    if (floor === undefined) throw new Error('expected a new project to have a floor')

    expect(others).toEqual([])
    expect(floor).not.toHaveProperty('periodOverride')
    expect(resolvePeriod(project, floor.id)).toBe(UNSET_PERIOD)
  })
})
