import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { NEW_PORCH_STEPS_WIDTH_MM, type Point, type PorchSteps } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import {
  eastOf,
  mountArmedPorch,
  mountPorchWithGround,
  ON_THE_SOUTH_SIDE,
} from './porch-steps-ghost-test-support'
import {
  OUT_OF_REACH_SENTENCE,
  ghostAt,
  ghostSentence,
  pressOnAddSteps,
  pressOnThePorchProxy,
  startingPoint,
} from './porch-steps-keyboard-test-support'
import { addStepsButton } from './porch-steps-test-support'
import { EAST_OUT } from './porch-tool-test-support'

const JUST_OUTSIDE_MM = 20
const SOUTH_SIDE_Y = EAST_OUT.y
/** Just short of the south-east corner, outside the south side. */
const NEAR_THE_CORNER: Point = { x: EAST_OUT.x - 100, y: SOUTH_SIDE_Y - JUST_OUTSIDE_MM }
/** Over the south side, just east of the middle of the flight that the front porch holds there. */
const JUST_EAST_OF_THE_FRONT_FLIGHT: Point = { x: 4700, y: SOUTH_SIDE_Y - JUST_OUTSIDE_MM }
const PRESSES_PAST_THE_FLIGHT = 15

const east = (point: Point, steps: number): Point => ({
  x: point.x + steps * CANDIDATE_STEP_MM,
  y: point.y,
})
const north = (point: Point, steps: number): Point => ({
  x: point.x,
  y: point.y + steps * CANDIDATE_STEP_MM,
})

/** The ghost over `point`, which is where the pointer put it, with the arrow keys under the button's focus. */
async function armedOver(point: Point, units?: 'metric' | 'imperial') {
  const mounted = await mountArmedPorch(undefined, units === undefined ? {} : { units })
  mounted.moveTo(point)
  mounted.expectGhostToShow(mounted.drawnAt(point))
  act(() => addStepsButton().focus())
  return mounted
}

async function pressArrow(key: 'Left' | 'Right' | 'Up' | 'Down', times = 1): Promise<void> {
  await userEvent.keyboard(`{Arrow${key}}`.repeat(times))
}

type Armed = Awaited<ReturnType<typeof armedOver>>

const snappedFlight = (mounted: Armed, point: Point): PorchSteps => ghostAt(mounted, point).flight

describe('the arrow keys while "Add steps" is armed with the ghost on a side', () => {
  it('move the ghost 100 mm along the side per press and say where it stands, dispatching nothing', async () => {
    const mounted = await armedOver(ON_THE_SOUTH_SIDE)
    const before = snappedFlight(mounted, ON_THE_SOUTH_SIDE)

    await pressArrow('Right')

    const next = east(ON_THE_SOUTH_SIDE, 1)
    mounted.expectGhostToShow(mounted.drawnAt(next))
    const after = ghostAt(mounted, next)
    expect(Math.abs(after.flight.position - before.position)).toBeCloseTo(CANDIDATE_STEP_MM, 0)
    expect(liveRegionText()).toBe(ghostSentence(after.name, after.position))
    expect(mounted.dispatched()).toEqual([])
  })

  it('say the position in the units of the project', async () => {
    const mounted = await armedOver(ON_THE_SOUTH_SIDE, 'imperial')

    await pressArrow('Right')

    const { name, position } = ghostAt(mounted, east(ON_THE_SOUTH_SIDE, 1), 'imperial')
    expect(liveRegionText()).toBe(ghostSentence(name, position))
  })

  it('put the ghost in the next free stretch beyond a flight on the same side, never over it', async () => {
    const beside = JUST_EAST_OF_THE_FRONT_FLIGHT
    const mounted = await armedOver(beside)
    const existing = mounted.porch.steps[0]!
    const eastOfIt = snappedFlight(mounted, beside)
    expect(eastOfIt.edgeId).toBe(existing.edgeId)

    for (let press = 1; press <= PRESSES_PAST_THE_FLIGHT; press += 1) {
      await pressArrow('Left')
      const point = east(beside, -press)
      mounted.expectGhostToShow(mounted.drawnAt(point))
      const shown = snappedFlight(mounted, point)
      expect(shown.edgeId).toBe(existing.edgeId)
      expect(Math.abs(shown.position - existing.position)).toBeGreaterThanOrEqual(
        NEW_PORCH_STEPS_WIDTH_MM,
      )
    }
    const beyond = snappedFlight(mounted, east(beside, -PRESSES_PAST_THE_FLIGHT))
    expect(Math.sign(beyond.position - existing.position)).not.toBe(
      Math.sign(eastOfIt.position - existing.position),
    )
  })

  it('bring the ghost onto the east side when they carry it past the south-east corner', async () => {
    const mounted = await armedOver(NEAR_THE_CORNER)
    expect(
      mounted.drawnAt(NEAR_THE_CORNER).span.every(({ y }) => Math.abs(y - SOUTH_SIDE_Y) < 1),
    ).toBe(true)

    await pressArrow('Right', 2)
    await pressArrow('Up', 2)

    const point = north(east(NEAR_THE_CORNER, 2), 2)
    mounted.expectGhostToShow(mounted.drawnAt(point))
    expect(mounted.drawnAt(point).span.every(({ x }) => Math.abs(x - EAST_OUT.x) < 1)).toBe(true)
  })

  it('float the ghost out of reach and say so, and snap it again when they bring it back', async () => {
    const mounted = await armedOver(ON_THE_SOUTH_SIDE)
    const presses = Math.ceil(mounted.reachMm() / CANDIDATE_STEP_MM) + 1

    await pressArrow('Down', presses)

    expect(mounted.ghostFloats()).toBe(true)
    expect(liveRegionText()).toBe(OUT_OF_REACH_SENTENCE)
    await pressArrow('Up', presses)
    expect(mounted.ghostFloats()).toBe(false)
    mounted.expectGhostToShow(mounted.drawnAt(ON_THE_SOUTH_SIDE))
    const { name, position } = ghostAt(mounted, ON_THE_SOUTH_SIDE)
    expect(liveRegionText()).toBe(ghostSentence(name, position))
  })

  it('follow the pointer when it moves after them, in silence, and move on from the pointer', async () => {
    const mounted = await armedOver(ON_THE_SOUTH_SIDE)
    await pressArrow('Right', 2)
    const spoken = liveRegionText()
    const pointer = eastOf(JUST_OUTSIDE_MM)

    mounted.moveTo(pointer)

    mounted.expectGhostToShow(mounted.drawnAt(pointer))
    expect(liveRegionText()).toBe(spoken)
    await pressArrow('Up')
    mounted.expectGhostToShow(mounted.drawnAt(north(pointer, 1)))
  })

  it('work with the focus on the porch proxy of the plan', async () => {
    const mounted = await armedOver(ON_THE_SOUTH_SIDE)

    await pressOnThePorchProxy('{ArrowRight}')

    mounted.expectGhostToShow(mounted.drawnAt(east(ON_THE_SOUTH_SIDE, 1)))
    expect(mounted.dispatched()).toEqual([])
  })

  it('leave the ghost where it is when a text field has the focus', async () => {
    const mounted = await armedOver(ON_THE_SOUTH_SIDE)
    const spoken = liveRegionText()
    act(() => screen.getAllByLabelText('Position')[0]!.focus())

    await userEvent.keyboard('{ArrowRight}')

    mounted.expectGhostToShow(mounted.drawnAt(ON_THE_SOUTH_SIDE))
    expect(liveRegionText()).toBe(spoken)
  })
})

describe('the arrow keys after Enter on "Add steps" armed the placement', () => {
  it('move the ghost on from the starting place and say where it stands', async () => {
    const mounted = mountPorchWithGround()
    await pressOnAddSteps('{Enter}')
    const start = startingPoint(mounted)

    await pressArrow('Up')

    const next = north(start, 1)
    expect(mounted.drawnAt(next)).not.toEqual(mounted.drawnAt(start))
    mounted.expectGhostToShow(mounted.drawnAt(next))
    const { name, position } = ghostAt(mounted, next)
    expect(liveRegionText()).toBe(ghostSentence(name, position))
    expect(mounted.dispatched()).toEqual([])
  })
})
