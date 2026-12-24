import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  addPorchSteps,
  freeOpenEdgeSegments,
  withNewPorchSteps,
  type Point,
  type Porch,
} from '../../../core'
import { liveRegionText, pressEscape } from '../roof/roof-tool-plan-test-support'
import { GROUND_FLOOR_ID, planNotice, UPPER_FLOOR_ID } from '../roof/roof-tool-test-support'
import {
  activeToolName,
  addStepsButton,
  clickAddSteps,
  frontPorch,
  frontPorchWithItsWestSideFull,
  mountSelectedPorch,
  normalizedSides,
  switchToView,
  westSideFlights,
  type MountSelectedPorchOptions,
  type Side,
} from './porch-steps-test-support'
import { ON_THE_SOUTH_SIDE } from './porch-steps-ghost-test-support'
import { EAST_OUT, FRONT_FACE_MM, WEST_ON_FACE } from './porch-tool-test-support'

const ARMED_SENTENCE = 'Click an open edge of the porch to add steps'
const OPEN_EDGE = 'Place steps on an open edge of the selected porch'
const FLIGHT_FLUSH_WITH_THE_START_MM = 600

const NORTH_EAST: Point = { x: EAST_OUT.x, y: FRONT_FACE_MM }
const SOUTH_EAST: Point = EAST_OUT
const SOUTH_WEST: Point = { x: WEST_ON_FACE.x, y: EAST_OUT.y }

/** The three open sides of the front porch: east, the far side with its flight, and west. */
const FRONT_PORCH_OPEN_SIDES: readonly Side[] = [
  [NORTH_EAST, SOUTH_EAST],
  [SOUTH_EAST, SOUTH_WEST],
  [SOUTH_WEST, WEST_ON_FACE],
]

async function mountArmed(porch?: Porch, options?: MountSelectedPorchOptions) {
  const mounted = mountSelectedPorch(porch, options)
  await clickAddSteps()
  expect(activeToolName()).toBe('Add steps')
  return mounted
}

function withAFlightFlushOnItsEastSide(): Porch {
  const porch = frontPorch()
  const east = porch.outline.find((edge, index) => {
    const end = porch.outline[(index + 1) % porch.outline.length]!.start
    return edge.start.x === EAST_OUT.x && end.x === EAST_OUT.x
  })
  const steps = withNewPorchSteps(porch, {
    edgeId: east!.id,
    position: FLIGHT_FLUSH_WITH_THE_START_MM,
  })
  if (steps === undefined) throw new Error('The east side of the front porch has no room')
  return { ...porch, steps }
}

describe('the plan while the placement is armed', () => {
  it('marks the three open sides of the front porch, the side with a flight included', async () => {
    const { markedSides } = await mountArmed()

    expect(markedSides()).toEqual(normalizedSides(FRONT_PORCH_OPEN_SIDES))
    expect(screen.queryByTestId('plan-tool-outline')).toBeNull()
    expect(liveRegionText()).toBe(ARMED_SENTENCE)
  })

  it('leaves out a side whose flights leave no room for another', async () => {
    const full = frontPorchWithItsWestSideFull()
    const { markedSides } = await mountArmed(full)

    expect(markedSides()).toEqual(
      normalizedSides([FRONT_PORCH_OPEN_SIDES[0]!, FRONT_PORCH_OPEN_SIDES[1]!]),
    )
  })

  it.each([
    ['one flight on the far side', frontPorch],
    ['the west side full', frontPorchWithItsWestSideFull],
    ['a flight flush with the start of the east side', withAFlightFlushOnItsEastSide],
  ])('marks the sides that freeOpenEdgeSegments lists (%s)', async (_case, build) => {
    const porch = build()
    const { markedSides } = await mountArmed(porch)

    const listed = normalizedSides(freeOpenEdgeSegments(porch))
    expect(listed.length).toBeGreaterThan(0)
    expect(markedSides()).toEqual(listed)
  })

  it('hides the marks from assistive technology', async () => {
    await mountArmed()

    const [mark] = screen.getAllByTestId('plan-tool-mark')
    expect(mark!.closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('keeps the marks while the pointer moves over the plan', async () => {
    const { moveTo, markedSides } = await mountArmed()

    moveTo({ x: 4000, y: -1300 })
    moveTo({ x: 2000, y: -2480 })

    expect(markedSides()).toEqual(normalizedSides(FRONT_PORCH_OPEN_SIDES))
  })

  it('keeps the marks with the notice when a press lands off every open side', async () => {
    const { pressAt, markedSides } = await mountArmed()

    pressAt({ x: 4000, y: -1300 })

    expect(planNotice()).toBe(OPEN_EDGE)
    expect(markedSides()).toEqual(normalizedSides(FRONT_PORCH_OPEN_SIDES))
  })
})

describe('the marks when the placement ends', () => {
  it('go when a press adds the flight and the tool returns to Select', async () => {
    const { pressAt, markedSides } = await mountArmed()
    expect(markedSides()).toHaveLength(FRONT_PORCH_OPEN_SIDES.length)

    pressAt({ x: 2000, y: EAST_OUT.y - 20 })

    expect(activeToolName()).toBe('Select')
    expect(screen.queryByTestId('plan-tool-mark')).toBeNull()
  })

  it('go when Enter on the armed button adds the flight', async () => {
    const { markedSides, moveTo } = await mountArmed()
    expect(markedSides()).toHaveLength(FRONT_PORCH_OPEN_SIDES.length)
    moveTo(ON_THE_SOUTH_SIDE)
    act(() => addStepsButton().focus())

    await userEvent.keyboard('{Enter}')

    expect(activeToolName()).toBe('Select')
    expect(screen.queryByTestId('plan-tool-mark')).toBeNull()
  })

  it('go when Escape ends the placement', async () => {
    const { markedSides } = await mountArmed()
    expect(markedSides()).toHaveLength(FRONT_PORCH_OPEN_SIDES.length)

    await pressEscape()

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(screen.queryByTestId('plan-tool-mark')).toBeNull()
  })

  it('go when another tool is chosen', async () => {
    const { markedSides } = await mountArmed()
    expect(markedSides()).toHaveLength(FRONT_PORCH_OPEN_SIDES.length)

    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))

    expect(screen.queryByTestId('plan-tool-mark')).toBeNull()
  })

  it('go when the porch goes, as an undo takes it away', async () => {
    const { session, markedSides } = await mountArmed(undefined, { addedByCommand: true })
    expect(markedSides()).toHaveLength(FRONT_PORCH_OPEN_SIDES.length)

    act(() => session.undo())

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(screen.queryByTestId('plan-tool-mark')).toBeNull()
  })

  it('go when another floor becomes the active one', async () => {
    const { changeActiveFloor, markedSides } = await mountArmed(undefined, { upperFloor: true })
    expect(markedSides()).toHaveLength(FRONT_PORCH_OPEN_SIDES.length)

    changeActiveFloor(UPPER_FLOOR_ID)

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expect(screen.queryByTestId('plan-tool-mark')).toBeNull()
  })

  it('go while the 3D-only view hides the plan, and come back with the plan, the tool still armed', async () => {
    const { markedSides } = await mountArmed()
    expect(markedSides()).toHaveLength(FRONT_PORCH_OPEN_SIDES.length)

    await switchToView('preview')
    expect(screen.queryByTestId('plan-tool-mark')).toBeNull()
    await switchToView('plan')

    expect(activeToolName()).toBe('Add steps')
    expect(markedSides()).toHaveLength(FRONT_PORCH_OPEN_SIDES.length)
  })
})

describe('the marks when the porch changes while the placement is armed', () => {
  it('mark the west side again when an undo takes back a flight that filled it', async () => {
    const { session, porch, markedSides } = mountSelectedPorch(undefined, {
      addedByCommand: true,
    })
    const [first, second] = westSideFlights(porch)
    act(() => {
      session.dispatch(addPorchSteps(GROUND_FLOOR_ID, porch.id, first))
      session.dispatch(addPorchSteps(GROUND_FLOOR_ID, porch.id, second))
    })
    await clickAddSteps()
    expect(markedSides()).toEqual(
      normalizedSides([FRONT_PORCH_OPEN_SIDES[0]!, FRONT_PORCH_OPEN_SIDES[1]!]),
    )

    act(() => session.undo())

    expect(activeToolName()).toBe('Add steps')
    expect(markedSides()).toEqual(normalizedSides(FRONT_PORCH_OPEN_SIDES))
  })
})
