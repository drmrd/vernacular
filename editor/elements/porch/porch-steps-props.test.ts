import { describe, it, expect, vi } from 'vitest'
import { startingFlightPlace, type Porch } from '../../../core'
import {
  porchWithNoRoomForAFlight,
  porchWithFlightsOnTwoSides,
} from '../../../core/porch/porch-samples-test-support'
import { projectWithPorches } from './porch-inspector-test-support'
import { porchStepsListProps } from './porch-steps-props'

function propsFor(porch: Porch) {
  const project = projectWithPorches([porch])
  const floor = project.floors[0]
  if (floor === undefined) throw new Error('The project has no floor')
  const press = vi.fn()
  const props = porchStepsListProps({
    floor,
    porch,
    units: 'metric',
    site: project.site,
    commit: vi.fn(),
    press,
  })
  return { props, press }
}

describe('porchStepsListProps with no placement to place steps on', () => {
  it('makes no flight available when no open side has room for one', () => {
    const { props } = propsFor(porchWithNoRoomForAFlight())

    expect(props.canAdd).toBe(false)
  })

  it('makes a flight available exactly when the starting place exists', () => {
    const porch = porchWithFlightsOnTwoSides()
    const { props } = propsFor(porch)

    expect(startingFlightPlace(porch)).toBeDefined()
    expect(props.canAdd).toBe(true)
  })

  it('gives the list no arm, so "Add steps" presses nothing', () => {
    const { props, press } = propsFor(porchWithFlightsOnTwoSides())
    expect(props.onArmPlacement).toBeUndefined()
    expect(props.onArmFromKeyboard).toBeUndefined()
    expect(press).not.toHaveBeenCalled()
  })
})
