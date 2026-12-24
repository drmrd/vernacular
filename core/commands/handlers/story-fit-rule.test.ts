import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor } from '../../model/factories'
import type { Floor, Project } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { addFloor, setFloorCeilingHeight, setFloorElevation } from './project-commands'

const SENTENCE =
  'The ceiling of a story must leave room for the floor above. Lower the ceiling or make the story taller.'

function floorAt(id: string, elevation: number, defaultCeilingHeight = 2438): Floor {
  return createFloor(id, { id, elevation, defaultCeilingHeight })
}

// A ceiling stays at least 50 mm under the floor above, so under the upper floor the ground
// floor takes a ceiling of 2650, and the upper floor comes down to 2488.
const GROUND = floorAt('ground', 0)
const UPPER = floorAt('upper', 2700)
const BASEMENT = floorAt('basement', -2600, 2400)
/** A second floor at the elevation of the ground floor, as a wing drawn on its own floor. */
const ANNEX = floorAt('annex', 0)
/** An upper floor that a stored file holds 88 mm too low for the ceiling below it. */
const LOW_UPPER = floorAt('upper', 2400)
const ATTIC = floorAt('attic', 5000)

function planOf(floors: readonly Floor[]): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = structuredClone([...floors])
  return project
}

const ceilingOf = setFloorCeilingHeight
const elevationOf = setFloorElevation

function added(elevation: number, defaultCeilingHeight = 2438): ProjectCommand {
  return addFloor('Added', { elevation, defaultCeilingHeight })
}

type Case = [string, readonly Floor[], ProjectCommand]

function expectRefused(floors: readonly Floor[], command: ProjectCommand): void {
  const project = planOf(floors)
  const before = structuredClone(project)
  const dispatcher = projectDispatcher(project)

  const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

  expect(rejection.rule).toBe('floor/story-fit')
  expect(rejection.message).toBe(SENTENCE)
  expect(project).toEqual(before)
  expect(dispatcher.history()).toEqual([])
}

const statusOf = (floors: readonly Floor[], command: ProjectCommand) =>
  projectDispatcher(planOf(floors)).dispatch(command).status

describe('a ceiling may not reach into the floor above', () => {
  it.each<Case>([
    ['a ceiling 49 mm under the floor above', [GROUND, UPPER], ceilingOf('ground', 2651)],
    ['the same with the floors listed top down', [UPPER, GROUND], ceilingOf('ground', 2651)],
    ['a basement ceiling that high', [BASEMENT, GROUND], ceilingOf('basement', 2551)],
    ['a floor brought down on a ceiling', [GROUND, UPPER], elevationOf('upper', 2487)],
    ['a floor raised into the one above', [GROUND, UPPER], elevationOf('ground', 213)],
    ['a floor moved under another and into it', [GROUND, UPPER], elevationOf('upper', -2487)],
    ['a new floor in reach of the ceiling below it', [GROUND, UPPER], added(5187)],
    ['a new floor that reaches into the one above', [GROUND, UPPER], added(-2487)],
    ['a new floor between two floors', [GROUND, UPPER], added(2000)],
    ['a new floor beside another, too tall', [GROUND, UPPER], added(0, 2651)],
  ])('refuses %s and keeps the project', (_what, floors, command) => {
    expectRefused(floors, command)
  })

  it.each<Case>([
    ['a ceiling 50 mm under the floor above', [GROUND, UPPER], ceilingOf('ground', 2650)],
    ['any height on the top floor', [GROUND, UPPER], ceilingOf('upper', 6000)],
    ['a floor 50 mm over the ceiling below', [GROUND, UPPER], elevationOf('upper', 2488)],
    ['a floor raised to 50 mm under the next', [GROUND, UPPER], elevationOf('ground', 212)],
    ['a new floor 50 mm over the top ceiling', [GROUND, UPPER], added(5188)],
    ['a new basement 50 mm under the ground floor', [GROUND, UPPER], added(-2488)],
    ['a floor brought level with another', [GROUND, UPPER], elevationOf('upper', 0)],
    ['a tall ceiling beside a floor at one level', [GROUND, ANNEX], ceilingOf('ground', 5000)],
  ])('takes %s', (_what, floors, command) => {
    expect(statusOf(floors, command)).toBe('applied')
  })
})

describe('a plan whose ceiling already reaches into the floor above', () => {
  it.each<Case>([
    ['a higher ceiling there', [GROUND, LOW_UPPER], ceilingOf('ground', 2439)],
    ['the floor above brought lower', [GROUND, LOW_UPPER], elevationOf('upper', 2399)],
    ['the floor below raised', [GROUND, LOW_UPPER], elevationOf('ground', 1)],
    ['a new floor between the two', [GROUND, LOW_UPPER], added(2000)],
    ['a new floor that breaks another story', [GROUND, LOW_UPPER], added(4800)],
    ['a mend that breaks the next story', [GROUND, LOW_UPPER, ATTIC], elevationOf('upper', 2600)],
  ])('refuses %s', (_what, floors, command) => {
    expectRefused(floors, command)
  })

  it.each<Case>([
    ['a ceiling that reaches less far', [GROUND, LOW_UPPER], ceilingOf('ground', 2420)],
    ['a ceiling that mends it', [GROUND, LOW_UPPER], ceilingOf('ground', 2350)],
    ['the floor above raised part of the way', [GROUND, LOW_UPPER], elevationOf('upper', 2450)],
    ['the floor below lowered part of the way', [GROUND, LOW_UPPER], elevationOf('ground', -10)],
    ['another ceiling', [GROUND, LOW_UPPER], ceilingOf('upper', 3000)],
    ['a new floor clear of the others', [GROUND, LOW_UPPER], added(6000)],
  ])('takes %s', (_what, floors, command) => {
    expect(statusOf(floors, command)).toBe('applied')
  })

  it('does not refuse the ceiling height that the floor already has', () => {
    expect(statusOf([GROUND, LOW_UPPER], ceilingOf('ground', 2438))).toBe('unchanged')
  })
})

// Heights in whole inches, given in millimeters. In the computer's arithmetic their sum misses the
// 50 mm limit by a fraction of a trillionth of a millimeter.
const INCH_GROUND = floorAt('ground', 25.4, 2336.8)
const LOW_CEILING_GROUND = floorAt('ground', 25.4, 2000)
const INCH_UPPER = floorAt('upper', 2412.2)

describe('a ceiling exactly 50 mm under the floor above, in inch values', () => {
  it.each<Case>([
    ['the ceiling that is set', [LOW_CEILING_GROUND, INCH_UPPER], ceilingOf('ground', 2336.8)],
    ['the floor above that is set', [INCH_GROUND, UPPER], elevationOf('upper', 2412.2)],
    ['the floor above that is added', [INCH_GROUND], added(2412.2)],
  ])('takes %s', (_what, floors, command) => {
    expect(statusOf(floors, command)).toBe('applied')
  })

  it('refuses a ceiling a hundredth of a millimeter higher', () => {
    expectRefused([LOW_CEILING_GROUND, INCH_UPPER], ceilingOf('ground', 2336.81))
  })
})
