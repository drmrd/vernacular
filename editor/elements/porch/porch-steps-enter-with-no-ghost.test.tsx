import { act, fireEvent } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import {
  listenTo,
  planLiveRegion,
  typeOnTheFarFlight,
  WIDTH_THAT_LEAVES_ROOM_MM,
  WIDTH_THAT_TAKES_THE_ROOM_MM,
} from './porch-steps-changed-while-armed-test-support'
import {
  holdOnAddSteps,
  mountArmedPorch,
  mountPorchWithGround,
  ON_THE_SOUTH_SIDE,
  type HeldKey,
} from './porch-steps-ghost-test-support'
import {
  ghostAt,
  ghostSentence,
  pressOnAddSteps,
  startingPoint,
} from './porch-steps-keyboard-test-support'
import { frontPorchWithAFlightOnEveryOpenSide } from './porch-steps-room-test-support'
import { activeToolName } from './porch-steps-test-support'

const HELD_PRESSES = 4
/** Under the place where the pointer left the ghost, so the flight there has to move along. */
const POSITION_UNDER_THE_GHOST_MM = 4800
const HELD_KEYS: readonly (readonly [string, HeldKey])[] = [
  ['Enter', 'Enter'],
  ['Space', ' '],
]

/** An armed placement that shows no ghost and keeps its candidate point. */
interface WithNoGhost {
  readonly mounted: ReturnType<typeof mountPorchWithGround>
  readonly candidate: Point
}

async function afterThePointerLeftThePlan(): Promise<WithNoGhost> {
  const mounted = await mountArmedPorch()
  mounted.moveTo(ON_THE_SOUTH_SIDE)
  mounted.leavePlan()
  return { mounted, candidate: ON_THE_SOUTH_SIDE }
}

async function afterAPositionTypedThen(): Promise<WithNoGhost> {
  const left = await afterThePointerLeftThePlan()
  const before = ghostAt(left.mounted, left.candidate).position
  await typeOnTheFarFlight(left.mounted, 'position', POSITION_UNDER_THE_GHOST_MM)
  expect(ghostAt(left.mounted, left.candidate).position).not.toBe(before)
  return left
}

async function afterLostRoomReturned(): Promise<WithNoGhost> {
  const mounted = mountPorchWithGround(frontPorchWithAFlightOnEveryOpenSide())
  await pressOnAddSteps('{Enter}')
  const candidate = startingPoint(mounted)
  await typeOnTheFarFlight(mounted, 'width', WIDTH_THAT_TAKES_THE_ROOM_MM)
  await typeOnTheFarFlight(mounted, 'width', WIDTH_THAT_LEAVES_ROOM_MM)
  return { mounted, candidate }
}

const WAYS_TO_LOSE_THE_GHOST: readonly (readonly [string, () => Promise<WithNoGhost>])[] = [
  ['once the pointer has left the plan', afterThePointerLeftThePlan],
  ['once a position is typed after the pointer left the plan', afterAPositionTypedThen],
  ['once a typed width took the last room and another gave it back', afterLostRoomReturned],
]

/** Expects the ghost at the candidate, the flights unchanged, and the tool still armed. */
function expectOnlyTheGhostToShow({ mounted, candidate }: WithNoGhost, flights: number): void {
  expect(mounted.current().steps).toHaveLength(flights)
  expect(activeToolName()).toBe('Add steps')
  mounted.expectGhostToShow(mounted.drawnAt(candidate))
}

/** Takes the focus off the control that holds it, as a click on a blank part of the window does. */
function takeTheFocusOffTheControls(): void {
  act(() => (document.activeElement as HTMLElement).blur())
  expect(document.activeElement).toBe(document.body)
}

/** Holds the key with no control focused: the first keydown, then `event.repeat` ones. */
function holdWithNoFocus(key: HeldKey, presses: number): void {
  const init = { key, code: key === ' ' ? 'Space' : key }
  for (let press = 0; press < presses; press += 1) {
    fireEvent.keyDown(document.body, { ...init, repeat: press > 0 })
  }
  fireEvent.keyUp(document.body, init)
}

describe('Enter or Space on the armed "Add steps" while no ghost shows', () => {
  it.each(WAYS_TO_LOSE_THE_GHOST)(
    'shows the ghost and says where it stands %s, and the next Enter adds that flight',
    async (_way, loseTheGhost) => {
      const armed = await loseTheGhost()
      const { mounted, candidate } = armed
      expect(mounted.ghostTreads()).toEqual([])
      const flights = mounted.current().steps.length
      const { flight, name, position } = ghostAt(mounted, candidate)
      const listener = listenTo(planLiveRegion)

      await pressOnAddSteps('{Enter}')

      expectOnlyTheGhostToShow(armed, flights)
      expect(listener.spoken()).toEqual([ghostSentence(name, position)])
      await pressOnAddSteps('{Enter}')
      expect(mounted.current().steps).toHaveLength(flights + 1)
      const added = mounted.current().steps.at(-1)
      expect(added?.edgeId).toBe(flight.edgeId)
      expect(added?.position).toBeCloseTo(flight.position, 0)
    },
  )

  it.each(HELD_KEYS)(
    'adds nothing while %s is held, and adds the flight at the next press',
    async (_name, key) => {
      const armed = await afterThePointerLeftThePlan()
      const flights = armed.mounted.current().steps.length

      holdOnAddSteps(key, HELD_PRESSES)

      expectOnlyTheGhostToShow(armed, flights)
      holdOnAddSteps(key, 1)
      expect(armed.mounted.current().steps).toHaveLength(flights + 1)
    },
  )

  it.each(HELD_KEYS)(
    'adds nothing while %s is held with the focus off "Add steps", and adds the flight at the next press',
    async (_name, key) => {
      const armed = await afterThePointerLeftThePlan()
      const flights = armed.mounted.current().steps.length
      takeTheFocusOffTheControls()

      holdWithNoFocus(key, HELD_PRESSES)

      expectOnlyTheGhostToShow(armed, flights)
      holdWithNoFocus(key, 1)
      expect(armed.mounted.current().steps).toHaveLength(flights + 1)
    },
  )
})
