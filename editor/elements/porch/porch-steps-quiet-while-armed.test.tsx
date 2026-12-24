import { act } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Point } from '../../../core'
import { planNotice } from '../roof/roof-tool-test-support'
import {
  listenTo,
  northOf,
  planLiveRegion,
  sceneLiveRegion,
  typeADeckDrop,
  TYPED_DROP_MM,
} from './porch-steps-changed-while-armed-test-support'
import { eastOf, mountArmedPorch, mountPorchWithGround } from './porch-steps-ghost-test-support'
import {
  ghostAt,
  ghostSentence,
  OUT_OF_REACH_SENTENCE,
  pressOnAddSteps,
  readySentence,
  startingPoint,
} from './porch-steps-keyboard-test-support'
import { aimInScene, groundAimAt } from './porch-steps-scene-aim-test-support'
import { sceneNoticeText } from './porch-steps-scene-pane-test-support'
import { switchToView } from './porch-steps-test-support'
import { porchStepsReadyInSceneSentence } from './porch-tool-messages'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas } = await import('./porch-steps-scene-pane-test-support')
  return withStubbedSceneCanvas(await importOriginal<typeof import('../../../bridge')>())
})

const ARMED_SENTENCE = 'Click an open edge of the porch to add steps'
const OPEN_EDGE = 'Place steps on an open edge of the selected porch'
const JUST_OUTSIDE_MM = 20
const BEYOND_EVERY_SIDE: Point = { x: 4000, y: -5000 }
const SECOND_DROP_MM = 250

type Mounted = ReturnType<typeof mountPorchWithGround>

/** An armed placement, with the sentence it shows, its candidate point, and the region that speaks. */
interface Armed {
  readonly mounted: Mounted
  readonly sentence: string
  readonly candidate: Point
  readonly region: () => Element
}

async function armedIn3dOnlyByAKey(): Promise<Armed> {
  const mounted = mountPorchWithGround(undefined, { scenePane: true })
  await switchToView('preview')
  await pressOnAddSteps('{Enter}')
  const candidate = startingPoint(mounted)
  const sentence = porchStepsReadyInSceneSentence(ghostAt(mounted, candidate).name)
  return { mounted, sentence, candidate, region: sceneLiveRegion }
}

async function refusedIn3dOnly(): Promise<Armed> {
  const armed = await armedIn3dOnlyByAKey()
  aimInScene(armed.mounted, groundAimAt(armed.mounted, BEYOND_EVERY_SIDE))
  await pressOnAddSteps('{Enter}')
  return { ...armed, sentence: OPEN_EDGE, candidate: BEYOND_EVERY_SIDE }
}

async function armedOnThePlanByAKey(): Promise<Armed> {
  const mounted = mountPorchWithGround()
  await pressOnAddSteps('{Enter}')
  const candidate = startingPoint(mounted)
  const sentence = readySentence(ghostAt(mounted, candidate).name)
  return { mounted, sentence, candidate, region: planLiveRegion }
}

async function armedByAPointerThatLeftThePlan(): Promise<Armed> {
  const mounted = await mountArmedPorch()
  const candidate = eastOf(JUST_OUTSIDE_MM)
  mounted.moveTo(candidate)
  mounted.leavePlan()
  return { mounted, sentence: ARMED_SENTENCE, candidate, region: planLiveRegion }
}

async function refusedOnThePlan(): Promise<Armed> {
  const mounted = await mountArmedPorch()
  mounted.pressAt(BEYOND_EVERY_SIDE)
  mounted.leavePlan()
  return { mounted, sentence: OPEN_EDGE, candidate: BEYOND_EVERY_SIDE, region: planLiveRegion }
}

/** What an ArrowUp says from the candidate, over the porch as it is now. */
function sentenceOneStepOn({ mounted, candidate }: Armed): string {
  const next = northOf(candidate)
  if (mounted.candidateAt(next)?.kind !== 'snapped') return OUT_OF_REACH_SENTENCE
  const { name, position } = ghostAt(mounted, next)
  return ghostSentence(name, position)
}

const shownNotice = (): string | null => sceneNoticeText() ?? planNotice()

const WAYS_TO_ARM: readonly (readonly [string, () => Promise<Armed>])[] = [
  ['in the 3D-only view after a key armed it', armedIn3dOnlyByAKey],
  ['in the 3D-only view after a refused Enter', refusedIn3dOnly],
  ['on the plan after a key armed it', armedOnThePlanByAKey],
  ['on the plan after a pointer armed it and left the plan', armedByAPointerThatLeftThePlan],
  ['on the plan after a refused press', refusedOnThePlan],
]

describe('the live region when the porch changes while "Add steps" is armed', () => {
  it.each(WAYS_TO_ARM)(
    'says nothing for two typed values %s, and speaks again at the next arrow key',
    async (_way, arm) => {
      const armed = await arm()
      const { mounted, sentence, region } = armed
      expect(region()).toHaveTextContent(sentence)
      const notice = shownNotice()
      const listener = listenTo(region)

      await typeADeckDrop(mounted, TYPED_DROP_MM)
      await typeADeckDrop(mounted, SECOND_DROP_MM)

      expect(listener.spoken()).toEqual([])
      expect(region()).toHaveTextContent(sentence)
      expect(shownNotice()).toBe(notice)
      await pressOnAddSteps('{ArrowUp}')
      expect(listener.spoken()).toEqual([sentenceOneStepOn(armed)])
    },
  )

  it('says nothing when an undo takes back a measure typed before the placement was armed', async () => {
    const mounted = mountPorchWithGround()
    await typeADeckDrop(mounted)
    await pressOnAddSteps('{Enter}')
    const listener = listenTo(planLiveRegion)

    act(() => void mounted.session.undo())

    expect(mounted.current()).toStrictEqual(mounted.porch)
    expect(listener.spoken()).toEqual([])
  })
})
