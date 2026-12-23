import { describe, expect, it } from 'vitest'
import { createDimension, createEmptyProject, createFloor } from '../../model/factories'
import type { Point, Project } from '../../model/types'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { addDimension } from './dimension-commands'

const FLOOR = 'ground'
const START: Point = { x: 1000, y: 1000 }

function emptyPlan(): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR })]
  return project
}

const dimensionTo = (end: Point) => addDimension(FLOOR, createDimension({ start: START, end }))

describe('adding a dimension', () => {
  it.each([
    ['one point to itself', START],
    ['two points within the length tolerance', { x: START.x, y: START.y + 0.0005 }],
  ])('that joins %s is refused and keeps the project', (_which, end) => {
    const project = emptyPlan()
    const before = structuredClone(project)
    const dispatcher = projectDispatcher(project)

    const rejection = rejectionOfOutcome(dispatcher.dispatch(dimensionTo(end)))

    expect(rejection.rule).toBe('dimension/minimum-length')
    expect(rejection.message).toMatch(/dimension/i)
    expect(project).toEqual(before)
    expect(dispatcher.history()).toEqual([])
  })

  it('that joins two different points is applied', () => {
    const outcome = projectDispatcher(emptyPlan()).dispatch(
      dimensionTo({ x: START.x, y: START.y + 0.002 }),
    )

    expect(outcome.status).toBe('applied')
  })
})
