import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { createChimney, createEmptyProject, createFloor, type Project } from '../../core'
import { boxRoof } from '../../core/commands/testing/box-roof'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { liveRegionText } from '../elements/chimney/chimney-tool-test-support'
import {
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  mountRoofTool,
  planNotice,
} from '../elements/roof/roof-tool-test-support'

afterEach(cleanup)

const CUTS_INTO_A_STACK = 'The chimney would cut into another chimney'
// Far above the eaves of a low roof on the ground floor.
const UPPER_ELEVATION_MM = 10_000

/**
 * An invented plan of two floors with two stacks on one plan spot: one that ends above the low roof
 * of the ground floor, and one that starts on the floor above it.
 */
function planWithStacksOneAboveTheOther(): Project {
  const project = createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const roof = boxRoof('low', { westMm: -2000, southMm: -2000, widthMm: 4000, depthMm: 4000 })
  project.floors = [
    { ...createFloor('Ground', { id: GROUND_FLOOR_ID }), roofs: [roof] },
    createFloor('Upper', { id: UPPER_FLOOR_ID, elevation: UPPER_ELEVATION_MM }),
  ]
  const stack = (id: string, baseFloorId: string) =>
    createChimney({ id, position: { x: 0, y: 0 }, baseFloorId })
  project.chimneys = [stack('below', GROUND_FLOOR_ID), stack('above', UPPER_FLOOR_ID)]
  return project
}

describe('a base floor choice that would set a stack into another', () => {
  it('shows and speaks the sentence of the rule and keeps the base floor', async () => {
    const plan = mountRoofTool({
      project: planWithStacksOneAboveTheOther(),
      activeFloorId: UPPER_FLOOR_ID,
      withInspector: true,
    })
    act(() => plan.selection.setSelection([elementRefOf('chimney:above')]))

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Base floor' }), 'Ground')

    expect(plan.session.getProject().chimneys![1]!.baseFloorId).toBe(UPPER_FLOOR_ID)
    expect(plan.session.canUndo()).toBe(false)
    expect(screen.getByRole('combobox', { name: 'Base floor' })).toHaveValue(UPPER_FLOOR_ID)
    expect(planNotice()).toBe(CUTS_INTO_A_STACK)
    expect(liveRegionText()).toBe(CUTS_INTO_A_STACK)
  })
})
