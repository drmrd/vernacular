import { describe, expect, it } from 'vitest'
import { createEmptyProject, createFloor } from '../../model/factories'
import type { Roof } from '../../model/roof'
import type { Project } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { boxRoof, type BoxRoofOptions } from '../testing/box-roof'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import { translateElements } from './element-commands'
import { addRoofs, roofParametersOf, setRoofOutline, setRoofParameters } from './roof-commands'

const FLOOR = 'ground'
const APART_MM = 20_000
// The junction tolerance is a thousandth of a millimeter.
const WITHIN_TOLERANCE_MM = 0.0005
const PAST_TOLERANCE_MM = 0.002

const standing = () => boxRoof('standing')

/** The same box as the standing roof unless the options say otherwise. */
const added = (options: BoxRoofOptions = {}) => boxRoof('added', options)

/** The standing roof's outline, listed from its third corner. */
function startingElsewhere(roof: Roof): Roof {
  return { ...roof, outline: [...roof.outline.slice(2), ...roof.outline.slice(0, 2)] }
}

/** An invented plan of two floors, with these roofs on the ground floor. */
function planWith(roofs: Roof[] = [standing()]): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [
    { ...createFloor('Ground', { id: FLOOR }), roofs },
    createFloor('Upper', { id: 'upper', elevation: 2700 }),
  ]
  return project
}

function expectRefused(project: Project, command: ProjectCommand): void {
  const before = structuredClone(project)
  const dispatcher = projectDispatcher(project)

  const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

  expect(rejection.rule).toBe('roof/distinct-footprint')
  expect(rejection.message).toMatch(/roof/i)
  expect(project).toEqual(before)
  expect(dispatcher.history()).toEqual([])
}

function statusOf(project: Project, command: ProjectCommand): string {
  return projectDispatcher(project).dispatch(command).status
}

describe('adding a roof where one already stands', () => {
  it.each([
    ['with the same outline', added()],
    ['with its outline listed from another corner', startingElsewhere(added())],
    ['with another pitch and overhang', added({ pitch: 1, overhang: 0 })],
    ['with its corners within the length tolerance', added({ westMm: WITHIN_TOLERANCE_MM })],
  ])('%s is refused and keeps the project', (_how, roof) => {
    expectRefused(planWith(), addRoofs(FLOOR, [roof]))
  })

  it.each([
    ['one of them on a standing roof', [added({ westMm: APART_MM }), boxRoof('again')]],
    [
      'two of them on one another',
      [added({ westMm: APART_MM }), boxRoof('again', { westMm: APART_MM })],
    ],
  ])('is refused whole for several roofs, %s', (_which, roofs) => {
    expectRefused(planWith(), addRoofs(FLOOR, roofs))
  })
})

describe('adding a roof with a footprint of its own', () => {
  it.each([
    ['under a wider standing roof', added({ widthMm: 4000, depthMm: 3000 })],
    ['over a narrower standing roof', added({ widthMm: 12_000 })],
    ['with its corners past the length tolerance', added({ westMm: PAST_TOLERANCE_MM })],
  ])('%s is applied', (_where, roof) => {
    expect(statusOf(planWith(), addRoofs(FLOOR, [roof]))).toBe('applied')
  })

  it('on another floor than its twin is applied', () => {
    expect(statusOf(planWith(), addRoofs('upper', [added()]))).toBe('applied')
  })
})

describe('changing where a roof stands', () => {
  const twoRoofs = () => planWith([standing(), added({ westMm: APART_MM })])

  it.each([
    ['its outline', setRoofOutline(FLOOR, 'added', standing().outline)],
    ['a move', translateElements([{ kind: 'roof', id: 'added' }], { x: -APART_MM, y: 0 })],
  ])('by %s onto another roof is refused and keeps the project', (_how, command) => {
    expectRefused(twoRoofs(), command)
  })

  it.each([
    ['both roofs move together', ['standing', 'added'], 500],
    ['one stops short of the other', ['added'], -1000],
  ])('is applied when %s', (_when, ids, x) => {
    const roofs = ids.map((id) => ({ kind: 'roof', id }))

    expect(statusOf(twoRoofs(), translateElements(roofs, { x, y: 0 }))).toBe('applied')
  })
})

describe('two roofs stored in one place', () => {
  const stored = () => planWith([standing(), added()])

  it.each([
    [
      'can have one repitched',
      setRoofParameters(FLOOR, 'added', roofParametersOf({ ...added(), pitch: 1 })),
    ],
    [
      'can be moved apart',
      translateElements([{ kind: 'roof', id: 'added' }], { x: APART_MM, y: 0 }),
    ],
  ])('%s', (_edit, command) => {
    expect(statusOf(stored(), command)).toBe('applied')
  })
})
