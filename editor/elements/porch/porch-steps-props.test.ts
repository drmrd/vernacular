import { describe, it, expect, vi } from 'vitest'
import { addPorchSteps, withNewPorchSteps, type Porch } from '../../../core'
import {
  porchWithFlightOnEveryOpenSide,
  porchWithFlightsOnTwoSides,
} from '../../../core/porch/porch-samples-test-support'
import { PORCH_FLOOR_ID, projectWithPorches } from './porch-inspector-test-support'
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

describe('porchStepsListProps onAdd', () => {
  it('presses nothing when every open side holds a flight', () => {
    const { props, press } = propsFor(porchWithFlightOnEveryOpenSide())
    props.onAdd()
    expect(press).not.toHaveBeenCalled()
  })

  it('presses one addPorchSteps command when a side is open', () => {
    const porch = porchWithFlightsOnTwoSides()
    const newFlight = withNewPorchSteps(porch)?.at(-1)
    if (newFlight === undefined) throw new Error('The porch has no open side')
    const { props, press } = propsFor(porch)
    props.onAdd()
    expect(press).toHaveBeenCalledTimes(1)
    expect(press.mock.calls[0]?.[0]).toEqual(
      addPorchSteps(PORCH_FLOOR_ID, porch.id, { ...newFlight, id: expect.any(String) }),
    )
  })
})
