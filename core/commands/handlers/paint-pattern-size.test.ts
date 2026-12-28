import { describe, expect, it } from 'vitest'
import { assignSurfaceTreatment, registerPaintCommands } from './paint-commands'
import { colorFromHex } from '../../color/color'
import { createEmptyProject } from '../../model/factories'
import { patternTreatment, surfaceKey } from '../../model/paint'
import type { Project } from '../../model/types'
import { exteriorRegionRef } from '../../paint/outdoor-face-surfaces'
import { treatmentInPattern } from '../../paint/brick-size'
import type { PatternFinish } from '../../paint/pattern-colors'
import { builtinSurfacePatterns } from '../../registries/surface-patterns'
import { getEntry } from '../../registries/registry'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import { runningBond } from '../testing/brick-bond-fixture'
import { rejectionOfOutcome } from '../testing/outcome-of'

const REF = exteriorRegionRef('wall-1', 'left')
const OTHER = exteriorRegionRef('wall-2', 'left')
const OLD_STONE = '#9a968c'
const NEW_STONE = '#8a3b2e'

function stoneAt(scale: number, stone = OLD_STONE): PatternFinish {
  const colors = [colorFromHex(stone), colorFromHex('#c9c4b6')]
  return { kind: 'pattern', patternId: 'coursed-stone', scale, colors }
}

function slateAt(scale: number): PatternFinish {
  return { ...stoneAt(scale), patternId: 'slate' }
}

function commonBondOver(present: PatternFinish): PatternFinish {
  const commonBond = getEntry(builtinSurfacePatterns, 'brick-common-bond')!
  return treatmentInPattern(commonBond, present) as PatternFinish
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

function expectRefused(project: Project, sent: PatternFinish): void {
  const before = structuredClone(project)
  const dispatcher = dispatcherFor(project)

  const outcome = dispatcher.dispatch(assignSurfaceTreatment(REF, sent))

  const rejection = rejectionOfOutcome(outcome)
  expect(rejection.rule).toBe('length/positive')
  expect(rejection.detail).toEqual({ label: 'Size', valueMm: sent.scale })
  expect(project).toEqual(before)
  expect(dispatcher.history()).toEqual([])
}

function assigned(project: Project, sent: PatternFinish) {
  dispatcherFor(project).dispatch(assignSurfaceTreatment(REF, sent))
  return project.paint?.[surfaceKey(REF)]
}

function assignedEntry(project: Project, scale: number) {
  return assigned(project, stoneAt(scale, NEW_STONE))
}

describe('the size of a pattern that paint/assign takes', () => {
  it.each([0, 0.5, -350, Number.NaN, Number.POSITIVE_INFINITY, 100_001])(
    'is not %s mm',
    (scale) => {
      expectRefused(projectHolding(), stoneAt(scale, NEW_STONE))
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
    expectRefused(projectHolding({ [surfaceKey(REF)]: stoneAt(0) }), stoneAt(-5))
  })

  it('can be a bad size that another surface holds for the same pattern', () => {
    const project = projectHolding({ [surfaceKey(OTHER)]: stoneAt(0) })

    expect(assignedEntry(project, 0)).toEqual(stoneAt(0, NEW_STONE))
  })

  it('cannot be a bad size that another surface holds only for a different pattern', () => {
    const clapboard = patternTreatment('clapboard', 0, [colorFromHex(OLD_STONE)])

    expectRefused(projectHolding({ [surfaceKey(OTHER)]: clapboard }), stoneAt(0))
  })
})

describe.each([0, -5, 0.5])('a bond that is stored at a size of %s mm', (scale) => {
  const held = runningBond({}, scale)

  it.each([
    ['its own entry', REF],
    ['the entry of another surface', OTHER],
  ])('takes another bond at that size, chosen over %s', (_name, surface) => {
    const sent = commonBondOver(held)

    expect(assigned(projectHolding({ [surfaceKey(surface)]: held }), sent)).toEqual(sent)
  })
})

describe('a bad size that no bond holds', () => {
  it('is refused for another bond', () => {
    const project = projectHolding({ [surfaceKey(REF)]: runningBond({}, 0) })

    expectRefused(project, commonBondOver(runningBond({}, -5)))
  })

  it('is refused for a bond when only a slate holds it', () => {
    const project = projectHolding({ [surfaceKey(OTHER)]: slateAt(0) })

    expectRefused(project, runningBond({}, 0))
  })

  it('is refused for a slate when only a bond holds it', () => {
    const project = projectHolding({ [surfaceKey(OTHER)]: runningBond({}, 0) })

    expectRefused(project, slateAt(0))
  })
})
