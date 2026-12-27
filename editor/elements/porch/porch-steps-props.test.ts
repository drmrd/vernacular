import { describe, it, expect, vi } from 'vitest'
import { setPorchSteps, startingFlightPlace, type Porch } from '../../../core'
import {
  porchWithNoRoomForAFlight,
  porchWithFlightsOnTwoSides,
  samplePorch,
} from '../../../core/porch/porch-samples-test-support'
import {
  GRADE_WITH_RISERS_MM,
  PORCH_FLOOR_ID,
  projectWithPorches,
  type PorchProjectOptions,
} from './porch-inspector-test-support'
import { porchStepsListProps } from './porch-steps-props'

function propsFor(porch: Porch, options: PorchProjectOptions = {}) {
  const project = projectWithPorches([porch], options)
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

describe('porchStepsListProps riser height', () => {
  const WITH_RISERS = { gradeElevation: GRADE_WITH_RISERS_MM }

  it('is the height of one riser of the flights', () => {
    const { props } = propsFor(porchWithFlightsOnTwoSides(), WITH_RISERS)

    expect(props.riserHeight).toBe(187.5)
  })

  it('is absent for a porch with no flight', () => {
    const { props } = propsFor(samplePorch({ steps: [] }), WITH_RISERS)

    expect(props.riserHeight).toBeUndefined()
  })
})

describe('porchStepsListProps given a choice in a flight', () => {
  it('presses one "set porch steps" command with the whole list', () => {
    const porch = porchWithFlightsOnTwoSides()
    const { props, press } = propsFor(porch)
    const chosen = porch.steps.map((flight) => ({ ...flight, material: 'masonry' }))

    props.onPressSteps(chosen)

    expect(press).toHaveBeenCalledExactlyOnceWith(setPorchSteps(PORCH_FLOOR_ID, porch.id, chosen))
  })
})
