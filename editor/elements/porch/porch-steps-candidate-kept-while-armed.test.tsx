import { describe, expect, it } from 'vitest'
import { freeOpenEdgeSegments, type Point } from '../../../core'
import {
  armedOneStepOn,
  eastwardOf,
  northOf,
  typeADeckDrop,
  typeOnTheFarFlight,
  WIDTH_THAT_LEAVES_ROOM_MM,
  WIDTH_THAT_TAKES_THE_ROOM_MM,
} from './porch-steps-changed-while-armed-test-support'
import { eastOf, mountPorchWithGround } from './porch-steps-ghost-test-support'
import { ghostAt, pressOnAddSteps, startingPoint } from './porch-steps-keyboard-test-support'
import { frontPorchWithAFlightOnEveryOpenSide } from './porch-steps-room-test-support'
import { activeToolName, normalizedSides } from './porch-steps-test-support'

const JUST_OUTSIDE_MM = 20

type Mounted = ReturnType<typeof mountPorchWithGround>

/** The pointer crosses the plan and leaves it, as on its way to a field of the inspector. */
function crossThePlan(mounted: Mounted): Point {
  const last = eastOf(JUST_OUTSIDE_MM)
  mounted.moveTo(last)
  mounted.leavePlan()
  return last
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
    mounted.expectGhostToShow(mounted.drawnAt(eastwardOf(start)))

    await typeOnTheFarFlight(mounted, 'width', WIDTH_THAT_TAKES_THE_ROOM_MM)

    expect(mounted.ghostTreads()).toEqual([])
    expect(mounted.markedSides()).toEqual([])
    expect(activeToolName()).toBe('Add steps')

    await typeOnTheFarFlight(mounted, 'width', WIDTH_THAT_LEAVES_ROOM_MM)

    expectTheMarksOfThePorchAsItIs(mounted)
    await pressOnAddSteps('{ArrowRight}')
    const next = eastwardOf(start, 2)
    mounted.expectGhostToShow(mounted.drawnAt(next))
    await expectEnterToAddTheFlightAt(mounted, next)
  })
})
