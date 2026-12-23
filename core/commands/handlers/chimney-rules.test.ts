import { describe, expect, it } from 'vitest'
import { createChimney, createEmptyProject, createFloor } from '../../model/factories'
import type { Chimney, Project } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { boxRoof } from '../testing/box-roof'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { addChimney, setChimney } from './chimney-commands'
import { translateElements } from './element-commands'

const GROUND = 'ground'
const UPPER = 'upper'
// Every stack here is this wide and this deep.
const SIDE_MM = 600
// The junction tolerance is a thousandth of a millimeter.
const WITHIN_TOLERANCE_MM = 0.0005
// Far above the eaves of a low roof on the ground floor.
const UPPER_ELEVATION_MM = 10_000

function stack(id: string, x: number, y = 0): Chimney {
  const position = { x, y }
  return createChimney({ id, position, width: SIDE_MM, depth: SIDE_MM, baseFloorId: GROUND })
}

/** An invented plan of two floors with these stacks. */
function planWith(chimneys: Chimney[] = [stack('standing', 0)]): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [
    createFloor('Ground', { id: GROUND }),
    createFloor('Upper', { id: UPPER, elevation: UPPER_ELEVATION_MM }),
  ]
  project.chimneys = chimneys
  return project
}

function expectRefused(project: Project, command: ProjectCommand): void {
  const before = structuredClone(project)
  const dispatcher = projectDispatcher(project)

  const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

  expect(rejection.rule).toBe('chimney/no-overlap')
  expect(rejection.message).toMatch(/chimney|stack/i)
  expect(project).toEqual(before)
  expect(dispatcher.history()).toEqual([])
}

function statusOf(project: Project, command: ProjectCommand): string {
  return projectDispatcher(project).dispatch(command).status
}

const moveBy = (ids: string[], x: number) =>
  translateElements(
    ids.map((id) => ({ kind: 'chimney', id })),
    { x, y: 0 },
  )

describe('adding a chimney stack', () => {
  it.each([
    ['on a standing one', stack('added', 0)],
    ['that cuts into the side of a standing one', stack('added', SIDE_MM - 1)],
    ['that cuts into the corner of a standing one', stack('added', 500, 500)],
    [
      'that starts on a floor the standing one passes through',
      { ...stack('added', 0), baseFloorId: UPPER },
    ],
  ])('%s is refused and keeps the project', (_where, added) => {
    expectRefused(planWith(), addChimney(added))
  })

  it.each([
    ['whose side touches a standing one', stack('added', SIDE_MM)],
    [
      'that enters a standing one by less than the tolerance',
      stack('added', SIDE_MM - WITHIN_TOLERANCE_MM),
    ],
    ['whose corner touches a standing one', stack('added', SIDE_MM, SIDE_MM)],
    [
      'turned so that only the boxes around the two cross',
      { ...stack('added', 600, 600), rotation: Math.PI / 4 },
    ],
  ])('%s is applied', (_where, added) => {
    expect(statusOf(planWith(), addChimney(added))).toBe('applied')
  })

  it('over a stack that ends below its floor is applied', () => {
    const project = planWith()
    project.floors[0]!.roofs = [
      boxRoof('low', { westMm: -2000, southMm: -2000, widthMm: 4000, depthMm: 4000 }),
    ]

    const status = statusOf(project, addChimney({ ...stack('added', 0), baseFloorId: UPPER }))

    expect(status).toBe('applied')
  })
})

describe('changing a chimney stack', () => {
  // A gap of 100 mm lies between the two.
  const twoStacks = () => planWith([stack('standing', 0), stack('second', 700)])

  it.each([
    ['moving it onto the other', setChimney('second', { position: { x: 100, y: 0 } })],
    ['widening it into the other', setChimney('second', { width: 900 })],
    ['a move onto the other', moveBy(['second'], -700)],
  ])('by %s is refused and keeps the project', (_how, command) => {
    expectRefused(twoStacks(), command)
  })

  it.each([
    ['until the two touch', moveBy(['second'], -100)],
    ['together with the other', moveBy(['standing', 'second'], 100)],
  ])('by a move %s is applied', (_how, command) => {
    expect(statusOf(twoStacks(), command)).toBe('applied')
  })

  it('moves two touching stacks together', () => {
    const touching = planWith([stack('standing', 0), stack('second', SIDE_MM)])

    expect(statusOf(touching, moveBy(['standing', 'second'], 5000))).toBe('applied')
  })
})

describe('two chimney stacks stored on one another', () => {
  it('can be moved apart', () => {
    const stored = planWith([stack('standing', 0), stack('second', 0)])

    expect(statusOf(stored, moveBy(['second'], 2000))).toBe('applied')
  })
})
