import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createSurfaceSelectionStore } from '../../../bridge'
import {
  assignSurfacePaint,
  clearSurfacePaint,
  porchFlightSurface,
  solidTreatment,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../../core'
import {
  clockwiseForm,
  porchWithFlightsOnTwoSides,
  porchWithTwoFlightsOnOneSide,
  samplePorch,
} from '../../../core/porch/porch-samples-test-support'
import { chosenSwatches, distinctSwatches } from '../chimney/chimney-inspector-test-support'
import { exactTreatments } from '../roof/roof-finish-section-two-plane-test-support'
import {
  activeStore,
  clearButton,
  expectOneCommand,
  flightButton,
  flightGroup,
  flightLabels,
  partButton,
  pressedFlights,
  pressedParts,
  renderSection,
  swatch,
} from './porch-finish-section-test-support'

afterEach(cleanup)

const QUARTER_TURN_RADIANS = Math.PI / 2
const porch = porchWithFlightsOnTwoSides()
const STEPS: SurfaceRef = { kind: 'porch-part', porchId: porch.id, part: 'steps' }
const COLUMNS: SurfaceRef = { kind: 'porch-part', porchId: porch.id, part: 'columns' }
const FRONT = porchFlightSurface(porch.id, 'front-steps')
const SIDE = porchFlightSurface(porch.id, 'side-steps')
const [STEPS_COLOR, OTHER, OWN_COLOR] = distinctSwatches()
const PAINTED_STEPS: [SurfaceRef, SurfaceTreatment] = [
  STEPS,
  solidTreatment(STEPS_COLOR.color, 'satin'),
]
const PAINTED_SIDE: [SurfaceRef, SurfaceTreatment] = [
  SIDE,
  solidTreatment(OWN_COLOR.color, 'matte'),
]

describe('the flights the Finish section of a porch offers', () => {
  it('are all steps and then each flight, with all steps pressed', () => {
    renderSection({ porch, store: activeStore(STEPS) })

    expect(flightLabels()).toEqual(['All steps', 'South steps', 'East steps'])
    expect(pressedFlights()).toEqual(['All steps'])
  })

  it.each<{ part: string; active: SurfaceRef | undefined; target: SurfaceRef }>([
    { part: 'Deck', active: undefined, target: { kind: 'porch-floor', porchId: porch.id } },
    { part: 'Columns', active: COLUMNS, target: COLUMNS },
  ])('are not offered while $part is chosen, which takes a color', async (row) => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    renderSection({ porch, store: activeStore(row.active), dispatch })

    expect(pressedParts()).toEqual([row.part])
    expect(flightGroup()).not.toBeInTheDocument()
    await user.click(swatch(OTHER))

    expectOneCommand(dispatch, assignSurfacePaint(row.target, OTHER.color, 'matte'))
  })

  it.each([
    {
      order: 'in the stored order, numbered along their side',
      stored: porchWithTwoFlightsOnOneSide(),
      northBearing: 0,
      labels: ['All steps', 'South steps 2', 'South steps 1'],
    },
    {
      order: 'by the north bearing of the site',
      stored: porchWithTwoFlightsOnOneSide(),
      northBearing: QUARTER_TURN_RADIANS,
      labels: ['All steps', 'West steps 2', 'West steps 1'],
    },
    {
      order: 'as the steps list names them on a porch stored clockwise',
      stored: clockwiseForm(porchWithTwoFlightsOnOneSide()),
      northBearing: 0,
      labels: ['All steps', 'South steps 1', 'South steps 2'],
    },
  ])('are named $order', ({ stored, northBearing, labels }) => {
    renderSection({ porch: stored, northBearing, store: activeStore(STEPS) })

    expect(flightLabels()).toEqual(labels)
  })

  it('choose the flight that bears the name on a porch stored clockwise', async () => {
    const user = userEvent.setup()
    const store = activeStore(STEPS)
    renderSection({ porch: clockwiseForm(porchWithTwoFlightsOnOneSide()), store })

    await user.click(flightButton('South steps 1'))

    expect(store.getActiveSurface()).toEqual(porchFlightSurface(porch.id, 'far-steps'))
  })
})

describe('the Finish section of a porch with one flight', () => {
  const oneFlight = samplePorch()

  it('offers no flights for steps whose flight has no finish of its own', () => {
    renderSection({ porch: oneFlight, store: activeStore(STEPS) })

    expect(pressedParts()).toEqual(['Steps'])
    expect(flightGroup()).not.toBeInTheDocument()
  })

  it.each([
    {
      when: 'that flight is active',
      active: FRONT,
      painted: [] as [SurfaceRef, SurfaceTreatment][],
      pressed: 'South steps',
    },
    {
      when: 'that flight has a finish of its own and the steps are active',
      active: STEPS,
      painted: [[FRONT, solidTreatment(OWN_COLOR.color, 'matte')]] as [
        SurfaceRef,
        SurfaceTreatment,
      ][],
      pressed: 'All steps',
    },
  ])('offers the flight when $when', ({ active, painted, pressed }) => {
    const treatmentFor = exactTreatments(painted)

    renderSection({ porch: oneFlight, store: activeStore(active), treatmentFor })

    expect(flightLabels()).toEqual(['All steps', 'South steps'])
    expect(pressedFlights()).toEqual([pressed])
  })
})

describe('the flight the Finish section of a porch has chosen', () => {
  it('is the active flight, under Steps', () => {
    renderSection({ porch, store: activeStore(SIDE) })

    expect(pressedParts()).toEqual(['Steps'])
    expect(pressedFlights()).toEqual(['East steps'])
  })

  it('becomes the active surface when it is pressed, with nothing dispatched', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const store = activeStore(STEPS)
    renderSection({ porch, store, dispatch })

    await user.click(flightButton('East steps'))

    expect(store.getActiveSurface()).toEqual(SIDE)
    expect(pressedFlights()).toEqual(['East steps'])
    expect(dispatch).not.toHaveBeenCalled()
  })

  it('takes a color on its own', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    renderSection({ porch, store: createSurfaceSelectionStore(), dispatch })

    await user.click(partButton('Steps'))
    await user.click(flightButton('East steps'))
    await user.click(swatch(OTHER))

    expectOneCommand(dispatch, assignSurfacePaint(SIDE, OTHER.color, 'matte'))
  })

  it('gives way to all steps, which sends a color to the steps', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    renderSection({ porch, store: activeStore(SIDE), dispatch })

    await user.click(flightButton('All steps'))
    await user.click(swatch(OTHER))

    expectOneCommand(dispatch, assignSurfacePaint(STEPS, OTHER.color, 'matte'))
  })
})

describe('the finish of one flight of porch steps', () => {
  it('is that of the steps while it has none of its own, and keeps its sheen', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const treatmentFor = exactTreatments([PAINTED_STEPS])
    renderSection({ porch, store: activeStore(SIDE), dispatch, treatmentFor })
    const sheen = screen.getByRole('group', { name: 'Finish' })

    expect(pressedFlights()).toEqual(['East steps'])
    expect(chosenSwatches()).toEqual([STEPS_COLOR.name])
    expect(within(sheen).getByRole('radio', { name: 'Satin' })).toBeChecked()
    expect(clearButton()).not.toBeInTheDocument()
    await user.click(swatch(OTHER))

    expectOneCommand(dispatch, assignSurfacePaint(SIDE, OTHER.color, 'satin'))
  })

  it('is its own and goes back to the steps with one command', async () => {
    const user = userEvent.setup()
    const dispatch = vi.fn()
    const treatmentFor = exactTreatments([PAINTED_STEPS, PAINTED_SIDE])
    renderSection({ porch, store: activeStore(SIDE), dispatch, treatmentFor })

    expect(chosenSwatches()).toEqual([OWN_COLOR.name])
    await user.click(screen.getByRole('button', { name: 'Same as the steps' }))

    expectOneCommand(dispatch, clearSurfacePaint(SIDE))
  })

  it('offers no way back while all steps is chosen', () => {
    const treatmentFor = exactTreatments([PAINTED_STEPS, PAINTED_SIDE])

    renderSection({ porch, store: activeStore(STEPS), treatmentFor })

    expect(pressedFlights()).toEqual(['All steps'])
    expect(chosenSwatches()).toEqual([STEPS_COLOR.name])
    expect(clearButton()).not.toBeInTheDocument()
  })
})
