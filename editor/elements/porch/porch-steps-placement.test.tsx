import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { openEdgeAt, PORCH_KIND_ID, withNewPorchSteps, type Point, type Porch } from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { planNotice } from '../roof/roof-tool-test-support'
import { flightCenter } from './porch-steps-ghost-test-support'
import {
  activeToolName,
  clickAddSteps,
  frontPorchWithItsWestSideFull,
  mountSelectedPorch,
} from './porch-steps-test-support'
import { EAST_OUT, FRONT_FACE_MM } from './porch-tool-test-support'

const STEPS_ADDED = 'Steps added'
const OPEN_EDGE = 'Place steps on an open edge of the selected porch'
const FLIGHT_WIDTH_MM = 1200
const FAR_FACE_MM = EAST_OUT.y
const OUTSIDE_MM = 20
const CENTER_PRECISION = -1

/** A press 20 mm outside the edge opposite the wall, at x = 2000. */
const BESIDE_FAR_EDGE: Point = { x: 2000, y: FAR_FACE_MM - OUTSIDE_MM }

async function mountArmed(porch?: Porch) {
  const mounted = mountSelectedPorch(porch)
  await clickAddSteps()
  expect(activeToolName()).toBe('Add steps')
  return mounted
}

describe('a press on an open side while the placement is armed', () => {
  it('adds one flight centered under the press, says so, and returns to Select', async () => {
    const { pressAt, dispatched, storedPorch, porch } = await mountArmed()

    pressAt(BESIDE_FAR_EDGE)

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
    const stored = storedPorch()!
    expect(stored.steps).toHaveLength(porch.steps.length + 1)
    const flight = stored.steps.at(-1)!
    expect(flight.width).toBe(FLIGHT_WIDTH_MM)
    const center = flightCenter(stored, flight)
    expect(center.x).toBeCloseTo(BESIDE_FAR_EDGE.x, CENTER_PRECISION)
    expect(center.y).toBeCloseTo(FAR_FACE_MM, CENTER_PRECISION)
    expect(activeToolName()).toBe('Select')
    expect(liveRegionText()).toBe(STEPS_ADDED)
    expect(planNotice()).toBeNull()
  })

  it('is one undo step, and the undo keeps the porch selected', async () => {
    const { pressAt, session, storedPorch, selection, porch } = await mountArmed()

    pressAt(BESIDE_FAR_EDGE)
    expect(storedPorch()?.steps).toHaveLength(porch.steps.length + 1)
    act(() => session.undo())

    expect(storedPorch()).toStrictEqual(porch)
    expect(session.canUndo()).toBe(false)
    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
  })

  it('works for a touch tap, which arrives with no pointer move before it', async () => {
    const { tapAt, dispatched, storedPorch, porch } = await mountArmed()

    tapAt(BESIDE_FAR_EDGE)

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
    expect(storedPorch()?.steps).toHaveLength(porch.steps.length + 1)
    expect(activeToolName()).toBe('Select')
    expect(liveRegionText()).toBe(STEPS_ADDED)
  })
})

describe('a press that no open side of the porch can take', () => {
  const REFUSED: readonly (readonly [string, Point])[] = [
    ['inside the deck', { x: 4000, y: -1300 }],
    ['on the attached side', { x: 4000, y: FRONT_FACE_MM }],
    ['far from the porch', { x: 4000, y: -5000 }],
  ]

  it.each(REFUSED)(
    'changes nothing, says to use an open edge, and keeps the tool armed (%s)',
    async (_where, point) => {
      const { pressAt, dispatched, storedPorch, session, porch } = await mountArmed()

      pressAt(point)

      expect(planNotice()).toBe(OPEN_EDGE)
      expect(dispatched()).toEqual([])
      expect(storedPorch()).toStrictEqual(porch)
      expect(session.canUndo()).toBe(false)
      expect(activeToolName()).toBe('Add steps')
    },
  )

  it('also refuses a touch tap, with the same sentence and the tool still armed', async () => {
    const { tapAt, dispatched, storedPorch, porch } = await mountArmed()

    tapAt({ x: 4000, y: -5000 })

    expect(planNotice()).toBe(OPEN_EDGE)
    expect(dispatched()).toEqual([])
    expect(storedPorch()).toStrictEqual(porch)
    expect(activeToolName()).toBe('Add steps')
  })

  it('includes a side whose flights leave no room for another', async () => {
    const full = frontPorchWithItsWestSideFull()
    const { pressAt, dispatched, storedPorch } = await mountArmed(full)
    const westSide: Point = { x: 1000 - OUTSIDE_MM, y: -1300 }

    pressAt(westSide)

    expect(planNotice()).toBe(OPEN_EDGE)
    expect(dispatched()).toEqual([])
    expect(storedPorch()).toStrictEqual(full)
    expect(activeToolName()).toBe('Add steps')
  })

  it('leaves the tool working, and the next press on an open side clears the notice', async () => {
    const { pressAt, dispatched, storedPorch, porch } = await mountArmed()
    pressAt({ x: 4000, y: -1300 })
    expect(planNotice()).toBe(OPEN_EDGE)

    pressAt(BESIDE_FAR_EDGE)

    expect(planNotice()).toBeNull()
    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
    expect(storedPorch()?.steps).toHaveLength(porch.steps.length + 1)
  })
})

describe('a press near a corner of the porch', () => {
  const NEAR_WEST_SIDE: Point = { x: 1000 - OUTSIDE_MM, y: FAR_FACE_MM + OUTSIDE_MM }
  const NEAR_FAR_SIDE: Point = { x: 1000 + 30, y: FAR_FACE_MM - OUTSIDE_MM }
  const SAME_DISTANCE_TO_BOTH: Point = { x: 1000 - OUTSIDE_MM, y: FAR_FACE_MM - OUTSIDE_MM }

  it.each([
    { which: 'nearer the west side', point: NEAR_WEST_SIDE, on: { axis: 'x', line: 1000 } },
    {
      which: 'nearer the side opposite the wall',
      point: NEAR_FAR_SIDE,
      on: { axis: 'y', line: FAR_FACE_MM },
    },
    { which: 'as near to both sides', point: SAME_DISTANCE_TO_BOTH, on: undefined },
  ] as const)(
    'puts the flight on the side that openEdgeAt finds, $which',
    async ({ point, on }) => {
      const { pressAt, storedPorch, snapRadiusMm, porch } = await mountArmed()
      const found = openEdgeAt(porch, point, snapRadiusMm())
      expect(found).toBeDefined()
      const expected = found && withNewPorchSteps(porch, found)?.at(-1)

      pressAt(point)

      const flight = storedPorch()!.steps.at(-1)!
      expect({ ...flight, id: '' }).toEqual({ ...expected, id: '' })
      if (on !== undefined) {
        expect(flightCenter(storedPorch()!, flight)[on.axis]).toBeCloseTo(on.line, CENTER_PRECISION)
      }
    },
  )
})
