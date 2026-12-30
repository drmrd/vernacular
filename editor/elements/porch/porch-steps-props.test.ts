import { describe, it, expect, vi } from 'vitest'
import {
  porchContextOf,
  setPorchSteps,
  startingFlightPlace,
  type Chimney,
  type Porch,
} from '../../../core'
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

/** Stands along the whole east side of the sample porch, where its flights would run. */
const CHIMNEY_EAST_OF_THE_PORCH: Chimney = {
  id: 'chimney',
  position: { x: 6305, y: 1200 },
  width: 610,
  depth: 2600,
  rotation: 0,
  baseFloorId: PORCH_FLOOR_ID,
  heightAboveRoof: 900,
}

/** The sample porch whose only open side is the east one. */
function porchOpenToTheEast(): Porch {
  const porch = samplePorch({ steps: [] })
  const outline = porch.outline.map((edge) =>
    edge.id === 'east' ? edge : { ...edge, kind: 'attached' as const },
  )
  return { ...porch, outline }
}

function propsFor(porch: Porch, options: PorchProjectOptions = {}, chimneys: Chimney[] = []) {
  const project = { ...projectWithPorches([porch], options), chimneys }
  const floor = project.floors[0]
  if (floor === undefined) throw new Error('The project has no floor')
  const press = vi.fn()
  const props = porchStepsListProps({
    floor,
    porch,
    units: 'metric',
    site: project.site,
    context: porchContextOf(project, floor),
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

describe('porchStepsListProps when the house takes the last room', () => {
  const WITH_RISERS = { gradeElevation: GRADE_WITH_RISERS_MM }

  it('makes no flight available and says what the house puts beside the steps', () => {
    const { props } = propsFor(porchOpenToTheEast(), WITH_RISERS, [CHIMNEY_EAST_OF_THE_PORCH])

    expect(props.canAdd).toBe(false)
    expect(props.noRoomReason).toBe('No open edge has room for steps beside a chimney')
  })

  it('gives no reason of the house when flights fill every open side', () => {
    const { props } = propsFor(porchWithNoRoomForAFlight(), WITH_RISERS, [
      CHIMNEY_EAST_OF_THE_PORCH,
    ])

    expect(props.canAdd).toBe(false)
    expect(props.noRoomReason).toBeUndefined()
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
