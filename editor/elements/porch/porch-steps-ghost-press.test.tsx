import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { addPorchSteps, PORCH_KIND_ID, type Point, type PorchSteps } from '../../../core'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { GROUND_FLOOR_ID, planNotice } from '../roof/roof-tool-test-support'
import { eastOf, mountArmedPorch } from './porch-steps-ghost-test-support'
import { activeToolName, clickAddSteps } from './porch-steps-test-support'
import { EAST_OUT } from './porch-tool-test-support'

const STEPS_ADDED = 'Steps added'
const OPEN_EDGE = 'Place steps on an open edge of the selected porch'
const ADD_STEPS_COMMAND = 'floor/add-porch-steps'
const JUST_OUTSIDE_MM = 20
const BEYOND_EVERY_SIDE: Point = { x: 4000, y: -5000 }
/** Near the east end of the far side, past its flight, where a new flight fills the rest of the edge. */
const NEAR_THE_END_OF_THE_FAR_SIDE: Point = { x: 6400, y: EAST_OUT.y - JUST_OUTSIDE_MM }
const FLUSH_MM = 1

/** The stretch of its edge that a flight covers, measured from the start of the edge. */
function stretchOf(flight: PorchSteps): readonly [number, number] {
  return [flight.position - flight.width / 2, flight.position + flight.width / 2]
}

function overlap(a: PorchSteps, b: PorchSteps): boolean {
  const [aFrom, aTo] = stretchOf(a)
  const [bFrom, bTo] = stretchOf(b)
  return a.edgeId === b.edgeId && aFrom < bTo - FLUSH_MM && bFrom < aTo - FLUSH_MM
}

function flushBeside(a: PorchSteps, b: PorchSteps): boolean {
  const [aFrom, aTo] = stretchOf(a)
  const [bFrom, bTo] = stretchOf(b)
  const touching = Math.abs(aTo - bFrom) <= FLUSH_MM || Math.abs(bTo - aFrom) <= FLUSH_MM
  return a.edgeId === b.edgeId && touching
}

describe('a press while the ghost flight is snapped', () => {
  it('adds the flight that the ghost shows, says so, and returns to Select with the porch selected', async () => {
    const mounted = await mountArmedPorch()
    const point = eastOf(JUST_OUTSIDE_MM)
    const shown = mounted.candidateAt(point)
    if (shown?.kind !== 'snapped') throw new Error('Expected the ghost to snap')

    mounted.moveTo(point)
    mounted.expectGhostToShow(mounted.drawnAt(point))
    mounted.tapAt(point)

    expect(mounted.dispatched().map((command) => command.type)).toEqual([ADD_STEPS_COMMAND])
    const placed = mounted.storedPorch()?.steps.at(-1)
    expect({ ...placed, id: '' }).toEqual({ ...shown.preview.flight, id: '' })
    expect(activeToolName()).toBe('Select')
    expect(liveRegionText()).toBe(STEPS_ADDED)
    expect(mounted.selection.getSelectedElements()).toEqual([
      { kind: PORCH_KIND_ID, id: mounted.porch.id },
    ])
  })

  it('is one undo step', async () => {
    const { moveTo, tapAt, session, storedPorch, porch } = await mountArmedPorch()
    const point = eastOf(JUST_OUTSIDE_MM)

    moveTo(point)
    tapAt(point)
    expect(storedPorch()?.steps).toHaveLength(porch.steps.length + 1)
    act(() => session.undo())

    expect(storedPorch()).toStrictEqual(porch)
  })

  it('adds the flight that the ghost would show for a touch tap with no move before it', async () => {
    const { tapAt, candidateAt, storedPorch } = await mountArmedPorch()
    const point = eastOf(JUST_OUTSIDE_MM)
    const shown = candidateAt(point)
    if (shown?.kind !== 'snapped') throw new Error('Expected the ghost to snap')

    tapAt(point)

    expect({ ...storedPorch()?.steps.at(-1), id: '' }).toEqual({ ...shown.preview.flight, id: '' })
    expect(activeToolName()).toBe('Select')
  })
})

describe('several flights on one open side', () => {
  it('go flush beside each other and then into the next free stretch, one press each', async () => {
    const { pressAt, candidateAt, session, storedPorch, porch } = await mountArmedPorch()
    const seeded = candidateAt(NEAR_THE_END_OF_THE_FAR_SIDE)
    if (seeded?.kind !== 'snapped') throw new Error('Expected the ghost to snap')
    act(() => session.dispatch(addPorchSteps(GROUND_FLOOR_ID, porch.id, seeded.preview.flight)))
    const first = storedPorch()!.steps.at(-1)!

    pressAt(NEAR_THE_END_OF_THE_FAR_SIDE)
    const second = storedPorch()!.steps.at(-1)!
    await clickAddSteps()
    pressAt(NEAR_THE_END_OF_THE_FAR_SIDE)
    const third = storedPorch()!.steps.at(-1)!

    expect(storedPorch()?.steps).toHaveLength(porch.steps.length + 3)
    expect(flushBeside(first, second)).toBe(true)
    expect([first, second, third].map(({ edgeId }) => edgeId)).toEqual([
      porch.steps[0]!.edgeId,
      porch.steps[0]!.edgeId,
      porch.steps[0]!.edgeId,
    ])
    const flights = storedPorch()!.steps
    flights.forEach((flight, at) =>
      flights.slice(at + 1).forEach((other) => expect(overlap(flight, other)).toBe(false)),
    )
  })
})

describe('a press while the ghost flight floats', () => {
  it('adds nothing, says where steps go, and stays armed with the ghost still floating', async () => {
    const { moveTo, tapAt, ghostFloats, dispatched, storedPorch, markedSides, porch } =
      await mountArmedPorch()

    moveTo(BEYOND_EVERY_SIDE)
    tapAt(BEYOND_EVERY_SIDE)

    expect(planNotice()).toBe(OPEN_EDGE)
    expect(dispatched()).toEqual([])
    expect(storedPorch()).toStrictEqual(porch)
    expect(activeToolName()).toBe('Add steps')
    expect(markedSides()).toHaveLength(3)
    expect(ghostFloats()).toBe(true)
  })

  it('snaps again at the next move in reach, and a press there adds the flight', async () => {
    const { moveTo, tapAt, ghostFloats, ghostTreads, dispatched } = await mountArmedPorch()
    moveTo(BEYOND_EVERY_SIDE)
    tapAt(BEYOND_EVERY_SIDE)

    moveTo(eastOf(JUST_OUTSIDE_MM))

    expect(ghostTreads().length).toBeGreaterThan(0)
    expect(ghostFloats()).toBe(false)
    tapAt(eastOf(JUST_OUTSIDE_MM))
    expect(dispatched().map((command) => command.type)).toEqual([ADD_STEPS_COMMAND])
  })
})
