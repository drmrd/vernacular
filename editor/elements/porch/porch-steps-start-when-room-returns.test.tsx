import { describe, expect, it, vi } from 'vitest'
import { flightGhostPrisms, type Point } from '../../../core'
import {
  eastwardOf,
  listenTo,
  sceneLiveRegion,
  typeOnTheFarFlight,
  WIDTH_THAT_LEAVES_ROOM_MM,
  WIDTH_THAT_TAKES_THE_ROOM_MM,
} from './porch-steps-changed-while-armed-test-support'
import { mountPorchWithGround } from './porch-steps-ghost-test-support'
import {
  ghostAt,
  ghostSentence,
  pressOnAddSteps,
  startingPoint,
} from './porch-steps-keyboard-test-support'
import { frontPorchWithAFlightOnEveryOpenSide } from './porch-steps-room-test-support'
import { sceneGhost } from './porch-steps-scene-aim-test-support'
import { sceneNoticeText } from './porch-steps-scene-pane-test-support'
import { activeToolName, clickAddSteps, switchToView } from './porch-steps-test-support'
import { porchStepsReadyInSceneSentence } from './porch-tool-messages'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas } = await import('./porch-steps-scene-pane-test-support')
  return withStubbedSceneCanvas(await importOriginal<typeof import('../../../bridge')>())
})

const LATER_WIDTH_MM = 1400

type Mounted = ReturnType<typeof mountPorchWithGround>

const WAYS_TO_ARM: readonly (readonly [string, () => Promise<void>])[] = [
  ['a key', () => pressOnAddSteps('{Enter}')],
  ['the pointer', clickAddSteps],
]

/** The 3D-only view with "Add steps" armed in the split view, and the room lost before the switch. */
async function in3dOnlyWithNoRoom(arm: () => Promise<void>): Promise<Mounted> {
  const mounted = mountPorchWithGround(frontPorchWithAFlightOnEveryOpenSide(), { scenePane: true })
  await switchToView('split')
  await arm()
  await typeOnTheFarFlight(mounted, 'width', WIDTH_THAT_TAKES_THE_ROOM_MM)
  await switchToView('preview')
  expect(activeToolName()).toBe('Add steps')
  expect(sceneGhost(mounted)).toBeNull()
  return mounted
}

function expectSceneGhostAt(mounted: Mounted, point: Point): void {
  const candidate = mounted.candidateAt(point)
  if (candidate?.kind !== 'snapped') throw new Error('The ghost does not snap there')
  const prisms = flightGhostPrisms(candidate, mounted.context())
  expect(sceneGhost(mounted)).toMatchObject({ prisms, snapped: true })
}

describe('"Add steps" in the 3D-only view when a typed width gives back the room it had lost', () => {
  it.each(WAYS_TO_ARM)(
    'starts after %s armed it: it says once that the steps are ready, and the keys go on',
    async (_way, arm) => {
      const mounted = await in3dOnlyWithNoRoom(arm)
      const listener = listenTo(sceneLiveRegion)

      await typeOnTheFarFlight(mounted, 'width', WIDTH_THAT_LEAVES_ROOM_MM)

      const start = startingPoint(mounted)
      const ready = porchStepsReadyInSceneSentence(ghostAt(mounted, start).name)
      expect(listener.spoken()).toEqual([ready])
      expect(sceneNoticeText()).toBeNull()
      expectSceneGhostAt(mounted, start)

      await typeOnTheFarFlight(mounted, 'width', LATER_WIDTH_MM)
      expect(listener.spoken()).toEqual([ready])
      expectSceneGhostAt(mounted, start)

      await pressOnAddSteps('{ArrowRight}')
      const next = ghostAt(mounted, eastwardOf(start))
      expect(listener.spoken()).toEqual([ready, ghostSentence(next.name, next.position)])
      expectSceneGhostAt(mounted, eastwardOf(start))

      const flights = mounted.current().steps.length
      await pressOnAddSteps('{Enter}')
      expect(mounted.current().steps).toHaveLength(flights + 1)
      expect(mounted.current().steps.at(-1)?.position).toBeCloseTo(next.flight.position, 0)
    },
  )
})
