import { describe, expect, it } from 'vitest'
import { assignSurfaceTreatment, registerPaintCommands } from './paint-commands'
import { colorFromHex } from '../../color/color'
import { createEmptyProject } from '../../model/factories'
import { patternTreatment, surfaceKey } from '../../model/paint'
import type { Project } from '../../model/types'
import { exteriorRegionRef } from '../../paint/outdoor-face-surfaces'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { rejectionOfOutcome } from '../testing/outcome-of'

const REF = exteriorRegionRef('wall-1', 'left')
const OTHER = exteriorRegionRef('wall-2', 'left')
const OLD_STONE = '#9a968c'
const NEW_STONE = '#8a3b2e'

function stoneAt(scale: number, stone = OLD_STONE) {
  const colors = [colorFromHex(stone), colorFromHex('#c9c4b6')]
  return patternTreatment('coursed-stone', scale, colors)
}

function projectHolding(paint: Project['paint'] = {}): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, paint }
}

function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerPaintCommands(registry)
  return new Dispatcher(project, registry)
}

function expectRefused(project: Project, scale: number): void {
  const before = structuredClone(project)
  const dispatcher = dispatcherFor(project)

  const outcome = dispatcher.dispatch(assignSurfaceTreatment(REF, stoneAt(scale, NEW_STONE)))

  const rejection = rejectionOfOutcome(outcome)
  expect(rejection.rule).toBe('length/positive')
  expect(rejection.detail).toEqual({ label: 'Size', valueMm: scale })
  expect(project).toEqual(before)
  expect(dispatcher.history()).toEqual([])
}

function assignedEntry(project: Project, scale: number) {
  dispatcherFor(project).dispatch(assignSurfaceTreatment(REF, stoneAt(scale, NEW_STONE)))
  return project.paint?.[surfaceKey(REF)]
}

describe('the size of a pattern that paint/assign takes', () => {
  it.each([0, 0.5, -350, Number.NaN, Number.POSITIVE_INFINITY, 100_001])(
    'is not %s mm',
    (scale) => {
      expectRefused(projectHolding(), scale)
    },
  )

  it.each([1, 100_000])('can be %s mm', (scale) => {
    expect(assignedEntry(projectHolding(), scale)).toEqual(stoneAt(scale, NEW_STONE))
  })

  it('can stay as bad as the entry already has it, so that an old file takes a new color', () => {
    const project = projectHolding({ [surfaceKey(REF)]: stoneAt(0) })

    expect(assignedEntry(project, 0)).toEqual(stoneAt(0, NEW_STONE))
  })

  it('cannot go from one bad size to another', () => {
    expectRefused(projectHolding({ [surfaceKey(REF)]: stoneAt(0) }), -5)
  })

  it('can be a bad size that another surface holds for the same pattern', () => {
    const project = projectHolding({ [surfaceKey(OTHER)]: stoneAt(0) })

    expect(assignedEntry(project, 0)).toEqual(stoneAt(0, NEW_STONE))
  })

  it('cannot be a bad size that another surface holds only for a different pattern', () => {
    const clapboard = patternTreatment('clapboard', 0, [colorFromHex(OLD_STONE)])

    expectRefused(projectHolding({ [surfaceKey(OTHER)]: clapboard }), 0)
  })
})
