import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { freeOpenEdgeSegments, type Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import {
  armedOneStepOn,
  northOf,
  typeADeckDrop,
} from './porch-steps-changed-while-armed-test-support'
import { eastOf, mountPorchWithGround, type MountedPorch } from './porch-steps-ghost-test-support'
import { ghostAt, pressOnAddSteps, startingPoint } from './porch-steps-keyboard-test-support'
import { frontPorchWithAFlightOnEveryOpenSide } from './porch-steps-room-test-support'
import { activeToolName, normalizedSides } from './porch-steps-test-support'

const JUST_OUTSIDE_MM = 20
/** The far side is 6 m long, so a flight this wide in its middle leaves no room on either side. */
const WIDTH_THAT_TAKES_THE_ROOM = { text: '4.5', mm: 4500 }
const WIDTH_THAT_LEAVES_ROOM = { text: '1.3', mm: 1300 }

type Mounted = ReturnType<typeof mountPorchWithGround>

const eastwardOf = (point: Point, steps: number): Point => ({
  x: point.x + steps * CANDIDATE_STEP_MM,
  y: point.y,
})

/** The pointer crosses the plan and leaves it, as on its way to a field of the inspector. */
function crossThePlan(mounted: Mounted): Point {
  const last = eastOf(JUST_OUTSIDE_MM)
  mounted.moveTo(last)
  mounted.leavePlan()
  return last
}

/** Types over the width of the flight on the far side and waits until the porch follows. */
async function typeTheFarFlightWidth(
  { storedPorch }: Pick<MountedPorch, 'storedPorch'>,
  { text, mm }: typeof WIDTH_THAT_LEAVES_ROOM,
): Promise<void> {
  const flight = within(screen.getByRole('group', { name: 'South steps' }))
  const field = flight.getByLabelText('Width')
  await userEvent.clear(field)
  await userEvent.type(field, text)
  await waitFor(() => expect(storedPorch()?.steps[0]?.width).toBe(mm))
}

function expectTheMarksOfThePorchAsItIs(mounted: Mounted): void {
  expect(mounted.markedSides()).toEqual(normalizedSides(freeOpenEdgeSegments(mounted.current())))
}

async function expectEnterToAddTheFlightAt(mounted: Mounted, point: Point): Promise<void> {
  const flights = mounted.current().steps.length
  const { edgeId, position } = ghostAt(mounted, point).flight

  await pressOnAddSteps('{Enter}')

  expect(mounted.current().steps).toHaveLength(flights + 1)
  const added = mounted.current().steps.at(-1)
  expect(added?.edgeId).toBe(edgeId)
  expect(added?.position).toBeCloseTo(position, 0)
}

describe('the candidate of "Add steps" when a measure is typed while no ghost shows', () => {
  it('is kept, so the arrow keys and Enter go on from where the pointer left the plan', async () => {
    const { mounted } = await armedOneStepOn()
    const last = crossThePlan(mounted)

    await typeADeckDrop(mounted)

    expect(mounted.ghostTreads()).toEqual([])
    expectTheMarksOfThePorchAsItIs(mounted)
    await pressOnAddSteps('{ArrowUp}')
    mounted.expectGhostToShow(mounted.drawnAt(northOf(last)))
    await expectEnterToAddTheFlightAt(mounted, northOf(last))
  })
})

describe('the candidate of "Add steps" when a typed width takes the last room of the porch', () => {
  it('outlives the ghost, so the placement goes on from it once a later width leaves room', async () => {
    const mounted = mountPorchWithGround(frontPorchWithAFlightOnEveryOpenSide())
    await pressOnAddSteps('{Enter}')
    const start = startingPoint(mounted)
    await pressOnAddSteps('{ArrowRight}')
    mounted.expectGhostToShow(mounted.drawnAt(eastwardOf(start, 1)))

    await typeTheFarFlightWidth(mounted, WIDTH_THAT_TAKES_THE_ROOM)

    expect(mounted.ghostTreads()).toEqual([])
    expect(mounted.markedSides()).toEqual([])
    expect(activeToolName()).toBe('Add steps')

    await typeTheFarFlightWidth(mounted, WIDTH_THAT_LEAVES_ROOM)

    expectTheMarksOfThePorchAsItIs(mounted)
    await pressOnAddSteps('{ArrowRight}')
    const next = eastwardOf(start, 2)
    mounted.expectGhostToShow(mounted.drawnAt(next))
    await expectEnterToAddTheFlightAt(mounted, next)
  })
})
