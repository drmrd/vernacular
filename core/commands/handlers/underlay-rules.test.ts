import { describe, expect, it } from 'vitest'
import type { AssetReference } from '../../model/asset-reference'
import { createEmptyProject, createFloor, createUnderlay } from '../../model/factories'
import type { Project, Underlay, UnderlayPlacement } from '../../model/types'
import type { ProjectCommand } from '../project-command-map'
import { rejectionOfOutcome } from '../testing/outcome-of'
import { projectDispatcher } from '../testing/sample-results'
import {
  calibrateUnderlay,
  moveUnderlay,
  setUnderlayOpacity,
  setUnderlayVisibility,
} from './underlay-commands'

const FLOOR = 'ground'
const IMAGE: AssetReference = { scope: 'project', contentHash: 'deadbeef' }

function underlay(millimetersPerPixel = 1): Underlay {
  const created = createUnderlay({ image: IMAGE, width: 1024, height: 768 })
  return { ...created, id: 'scan', placement: { ...created.placement, millimetersPerPixel } }
}

function planWith(stored: Underlay = underlay()): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [{ ...createFloor('Ground', { id: FLOOR }), underlays: [stored] }]
  return project
}

const scaledBy = (millimetersPerPixel: number) => {
  const placement: UnderlayPlacement = { ...underlay().placement, millimetersPerPixel }
  return calibrateUnderlay(FLOOR, 'scan', placement)
}

function expectRefused(command: ProjectCommand, rule: string, about: RegExp): void {
  const project = planWith()
  const before = structuredClone(project)
  const dispatcher = projectDispatcher(project)

  const rejection = rejectionOfOutcome(dispatcher.dispatch(command))

  expect(rejection.rule).toBe(rule)
  expect(rejection.message).toMatch(about)
  expect(project).toEqual(before)
  expect(dispatcher.history()).toEqual([])
}

function statusOf(project: Project, command: ProjectCommand): string {
  return projectDispatcher(project).dispatch(command).status
}

describe('calibrating an underlay', () => {
  it.each([0, -2, Number.NaN, Number.POSITIVE_INFINITY])(
    'to a scale of %s is refused and keeps the project',
    (scale) => {
      expectRefused(scaledBy(scale), 'underlay/calibration', /scale/i)
    },
  )

  it('to a positive scale is applied', () => {
    expect(statusOf(planWith(), scaledBy(2.5))).toBe('applied')
  })

  it.each([
    ['can move', moveUnderlay(FLOOR, 'scan', { x: 100, y: 0 })],
    ['can be hidden', setUnderlayVisibility(FLOOR, 'scan', false)],
    ['can be calibrated again', scaledBy(2)],
  ])('an underlay stored with no scale %s', (_edit, command) => {
    expect(statusOf(planWith(underlay(0)), command)).toBe('applied')
  })
})

describe('setting the opacity of an underlay', () => {
  it.each([-0.1, 1.1, Number.NaN, Number.POSITIVE_INFINITY])(
    'to %s is refused and keeps the project',
    (opacity) => {
      expectRefused(setUnderlayOpacity(FLOOR, 'scan', opacity), 'underlay/opacity', /opacity/i)
    },
  )

  it.each([0, 1])('to %s is applied', (opacity) => {
    const halfShown = planWith({ ...underlay(), opacity: 0.5 })

    expect(statusOf(halfShown, setUnderlayOpacity(FLOOR, 'scan', opacity))).toBe('applied')
  })
})
