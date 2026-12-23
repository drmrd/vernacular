import { configure } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flightGhostPrisms } from '../../../core'
import { planLiveRegion, sceneLiveRegion } from './porch-steps-changed-while-armed-test-support'
import { mountPorchWithGround } from './porch-steps-ghost-test-support'
import {
  ghostAt,
  pressOnAddSteps,
  readySentence,
  startingPoint,
} from './porch-steps-keyboard-test-support'
import { sceneGhost } from './porch-steps-scene-aim-test-support'
import { switchToView } from './porch-steps-test-support'
import { porchStepsReadyInSceneSentence } from './porch-tool-messages'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas } = await import('./porch-steps-scene-pane-test-support')
  return withStubbedSceneCanvas(await importOriginal<typeof import('../../../bridge')>())
})

// Strict Mode runs each effect twice on mount, so the second run must not take the first one for a
// placement that goes on, which shows and says nothing new.
beforeEach(() => configure({ reactStrictMode: true }))
afterEach(() => configure({ reactStrictMode: false }))

describe('"Add steps" armed from the keyboard in Strict Mode', () => {
  it('shows the first ghost on the plan and says that it is ready', async () => {
    const mounted = mountPorchWithGround()

    await pressOnAddSteps('{Enter}')

    const start = startingPoint(mounted)
    mounted.expectGhostToShow(mounted.drawnAt(start))
    expect(planLiveRegion()).toHaveTextContent(readySentence(ghostAt(mounted, start).name))
  })

  it('shows the first ghost in the 3D-only view and says that it is ready', async () => {
    const mounted = mountPorchWithGround(undefined, { scenePane: true })
    await switchToView('preview')

    await pressOnAddSteps('{Enter}')

    const start = startingPoint(mounted)
    const candidate = mounted.candidateAt(start)
    if (candidate === undefined) throw new Error('The porch has no open side with room')
    const prisms = flightGhostPrisms(candidate, mounted.context())
    expect(sceneGhost(mounted)).toMatchObject({ prisms, snapped: true })
    expect(sceneLiveRegion()).toHaveTextContent(
      porchStepsReadyInSceneSentence(ghostAt(mounted, start).name),
    )
  })
})
