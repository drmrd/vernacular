import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor } from '../../model/factories'
import type { Project, UnitSystem } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { addFloor, setFloorCeilingHeight, setFloorElevation } from './project-commands'

const FLOOR = 'ground'
const ABSURD_MM = 1_000_000_000

function planOfOneFloor(units: UnitSystem = 'metric'): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units,
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [createFloor('Ground', { id: FLOOR, elevation: 300 })]
  return project
}

describe('the heights of a floor', () => {
  it.each<[string, ProjectCommand, RegExp]>([
    ['a ceiling height of zero', setFloorCeilingHeight(FLOOR, 0), /height/i],
    ['a negative ceiling height', setFloorCeilingHeight(FLOOR, -2400), /height/i],
    ['a ceiling height that is no number', setFloorCeilingHeight(FLOOR, Number.NaN), /height/i],
    ['an endless ceiling height', setFloorCeilingHeight(FLOOR, Infinity), /height/i],
    ['an absurd ceiling height', setFloorCeilingHeight(FLOOR, ABSURD_MM), /height/i],
    ['an elevation that is no number', setFloorElevation(FLOOR, Number.NaN), /elevation/i],
    ['an endless elevation', setFloorElevation(FLOOR, -Infinity), /elevation/i],
    ['a new floor of no height', addFloor('Attic', { defaultCeilingHeight: 0 }), /height/i],
    [
      'a new floor whose height is no number',
      addFloor('Attic', { defaultCeilingHeight: Number.NaN }),
      /height/i,
    ],
    [
      'a new floor at an endless elevation',
      addFloor('Attic', { elevation: Infinity }),
      /elevation/i,
    ],
  ])('refuse %s and keep the project', (_what, command, about) => {
    const project = planOfOneFloor()
    const before = structuredClone(project)
    const dispatcher = projectDispatcher(project)

    const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

    expect(rejection.rule).toBe('floor/height')
    expect(rejection.message).toMatch(about)
    expect(project).toEqual(before)
    expect(dispatcher.history()).toEqual([])
  })

  it.each<[string, ProjectCommand]>([
    ['a ceiling height of a low cellar', setFloorCeilingHeight(FLOOR, 1800)],
    ['an elevation below the ground', setFloorElevation(FLOOR, -2700)],
    ['an elevation of zero', setFloorElevation(FLOOR, 0)],
    ['a new floor below the ground', addFloor('Cellar', { elevation: -2400 })],
  ])('take %s', (_what, command) => {
    expect(projectDispatcher(planOfOneFloor()).dispatch(command).status).toBe('applied')
  })
})

describe('the sentence of the ceiling height rule', () => {
  it.each<[UnitSystem, string]>([
    ['metric', 'The ceiling height must be above 0 and at most 100.00 m'],
    ['imperial', `The ceiling height must be above 0 and at most 328'1"`],
  ])('gives the greatest height in the unit of a %s project', (units, sentence) => {
    const refusalOf = (command: ProjectCommand) =>
      rejectionOfOutcome(projectDispatcher(planOfOneFloor(units)).dispatch(command)).message

    expect(refusalOf(setFloorCeilingHeight(FLOOR, ABSURD_MM))).toBe(sentence)
    expect(refusalOf(addFloor('Attic', { defaultCeilingHeight: ABSURD_MM }))).toBe(sentence)
  })
})
