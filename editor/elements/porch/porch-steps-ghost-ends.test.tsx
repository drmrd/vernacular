import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { addPorchSteps, type Point } from '../../../core'
import { pressEscape } from '../roof/roof-tool-plan-test-support'
import { GROUND_FLOOR_ID, UPPER_FLOOR_ID } from '../roof/roof-tool-test-support'
import { eastOf, ghostReaders, mountArmedPorch } from './porch-steps-ghost-test-support'
import {
  activeToolName,
  clickAddSteps,
  mountSelectedPorch,
  switchToView,
  westSideFlights,
} from './porch-steps-test-support'

const JUST_OUTSIDE_MM = 20
const BESIDE_THE_WEST_SIDE: Point = { x: 1000 - JUST_OUTSIDE_MM, y: -1300 }
/** The ghost is drawn with no treads when the deck stands at the ground, so the tests let it show only. */
const DECK_AT_THE_GROUND = { groundBelowFloorMm: 0 }

const ghostShapes = (): HTMLElement[] => screen.queryAllByTestId(/^plan-tool-ghost(-line)?$/)
const marks = (): HTMLElement[] => screen.queryAllByTestId('plan-tool-mark')

async function armedWithTheGhostShown(...mountArguments: Parameters<typeof mountArmedPorch>) {
  const mounted = await mountArmedPorch(...mountArguments)
  mounted.moveTo(eastOf(JUST_OUTSIDE_MM))
  expect(ghostShapes().length).toBeGreaterThan(0)
  expect(marks().length).toBeGreaterThan(0)
  return mounted
}

function expectNoGhostAndNoMarks(): void {
  expect(ghostShapes()).toEqual([])
  expect(marks()).toEqual([])
}

describe('the ghost flight when the placement ends', () => {
  it('goes with the marks when a press adds the flight', async () => {
    const { tapAt } = await armedWithTheGhostShown()

    tapAt(eastOf(JUST_OUTSIDE_MM))

    expect(activeToolName()).toBe('Select')
    expectNoGhostAndNoMarks()
  })

  it('goes with the marks on Escape', async () => {
    await armedWithTheGhostShown()

    await pressEscape()

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expectNoGhostAndNoMarks()
  })

  it('goes with the marks when another tool is chosen', async () => {
    await armedWithTheGhostShown()

    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))

    expectNoGhostAndNoMarks()
  })

  it('goes with the marks when an undo removes the porch', async () => {
    const { session } = await armedWithTheGhostShown(undefined, {
      ...DECK_AT_THE_GROUND,
      addedByCommand: true,
    })

    act(() => session.undo())

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expectNoGhostAndNoMarks()
  })

  it('goes with the marks when another floor becomes the active one', async () => {
    const { changeActiveFloor } = await armedWithTheGhostShown(undefined, { upperFloor: true })

    changeActiveFloor(UPPER_FLOOR_ID)

    await waitFor(() => expect(activeToolName()).toBe('Select'))
    expectNoGhostAndNoMarks()
  })

  it('goes with the marks while the 3D-only view hides the plan, and is back at the next pointer move when the plan shows again, still armed', async () => {
    const { moveTo } = await armedWithTheGhostShown()

    await switchToView('preview')
    expectNoGhostAndNoMarks()
    await switchToView('plan')

    expect(activeToolName()).toBe('Add steps')
    expect(marks().length).toBeGreaterThan(0)
    moveTo(eastOf(JUST_OUTSIDE_MM))
    expect(ghostShapes().length).toBeGreaterThan(0)
  })
})

describe('the ghost flight when the porch changes while the placement is armed', () => {
  it('moves into the room that an undo frees on a side at the next pointer move', async () => {
    const mounted = mountSelectedPorch(undefined, { addedByCommand: true })
    const { session, porch } = mounted
    const [first, second] = westSideFlights(porch)
    act(() => {
      session.dispatch(addPorchSteps(GROUND_FLOOR_ID, porch.id, first))
      session.dispatch(addPorchSteps(GROUND_FLOOR_ID, porch.id, second))
    })
    await clickAddSteps()
    const { moveTo, drawnAt, candidateAt, expectGhostToShow, ghostFloats } = ghostReaders(mounted)
    moveTo(BESIDE_THE_WEST_SIDE)
    expect(ghostFloats()).toBe(true)

    act(() => session.undo())
    moveTo(BESIDE_THE_WEST_SIDE)

    expect(activeToolName()).toBe('Add steps')
    expect(candidateAt(BESIDE_THE_WEST_SIDE)?.kind).toBe('snapped')
    expectGhostToShow(drawnAt(BESIDE_THE_WEST_SIDE))
    expect(ghostFloats()).toBe(false)
  })
})
