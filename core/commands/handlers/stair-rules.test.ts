import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor, createStair } from '../../model/factories'
import type { Floor, Project } from '../../model/types'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { addStair } from './stair-commands'

const GROUND = createFloor('Ground', { id: 'ground', elevation: 0 })
const UPPER = createFloor('Upper', { id: 'upper', elevation: 2700 })

function planOf(floors: Floor[]): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = structuredClone(floors)
  return project
}

const stairFrom = (fromFloorId: string, toFloorId: string) =>
  addStair(createStair({ id: 'stair-added', connection: { fromFloorId, toFloorId } }))

describe('adding a stair', () => {
  it.each([
    ['the only floor', [GROUND], stairFrom('ground', 'upper')],
    ['the highest floor', [GROUND, UPPER], stairFrom('upper', 'ground')],
    ['the highest floor, listed first', [UPPER, GROUND], stairFrom('upper', 'ground')],
    ['a floor the project does not have', [GROUND, UPPER], stairFrom('cellar', 'upper')],
  ])('that starts on %s is refused and keeps the project', (_which, floors, command) => {
    const project = planOf(floors)
    const before = structuredClone(project)
    const dispatcher = projectDispatcher(project)

    const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

    expect(rejection.rule).toBe('stair/floor-above')
    expect(rejection.message).toMatch(/floor above/i)
    expect(project).toEqual(before)
    expect(dispatcher.history()).toEqual([])
  })

  it.each([
    ['listed in order', [GROUND, UPPER]],
    ['listed from the top down', [UPPER, GROUND]],
  ])('on a floor with a floor above it is applied, the floors %s', (_order, floors) => {
    const outcome = projectDispatcher(planOf(floors)).dispatch(stairFrom('ground', 'upper'))

    expect(outcome.status).toBe('applied')
  })
})
