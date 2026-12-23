import { act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { flightGhostPrisms } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import {
  armedOneStepOn,
  deckDropField,
  typeADeckDrop,
  TYPED_DROP_MM,
} from './porch-steps-changed-while-armed-test-support'
import { eastOf, mountArmedPorch, mountPorchWithGround } from './porch-steps-ghost-test-support'
import { pressOnAddSteps } from './porch-steps-keyboard-test-support'
import {
  aimInScene,
  candidateForSceneAim,
  groundAimAt,
  sceneGhost,
} from './porch-steps-scene-aim-test-support'
import { sceneNoticeText } from './porch-steps-scene-pane-test-support'
import { activeToolName, switchToView } from './porch-steps-test-support'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas } = await import('./porch-steps-scene-pane-test-support')
  return withStubbedSceneCanvas(await importOriginal<typeof import('../../../bridge')>())
})

const JUST_OUTSIDE_MM = 20

describe('a measure typed in the inspector while "Add steps" is armed', () => {
  it('keeps the ghost where the arrow keys put it, on the deck as the typed value makes it', async () => {
    const { mounted, moved } = await armedOneStepOn()
    const treadsBefore = mounted.ghostTreads().length

    await typeADeckDrop(mounted)

    expect(mounted.drawnAt(moved).derived.treads.length).toBeLessThan(treadsBefore)
    mounted.expectGhostToShow(mounted.drawnAt(moved))
    expect(activeToolName()).toBe('Add steps')
    expect(deckDropField()).toHaveFocus()
  })

  it('keeps the ghost there when Escape in the field takes the value back', async () => {
    const { mounted, moved } = await armedOneStepOn()
    await typeADeckDrop(mounted)

    await userEvent.keyboard('{Escape}')

    expect(mounted.storedPorch()).toStrictEqual(mounted.porch)
    mounted.expectGhostToShow(mounted.drawnAt(moved))
    expect(activeToolName()).toBe('Add steps')
  })

  it('lets the arrow keys and Enter go on from the ghost, and undoes the flight and then the measure', async () => {
    const { mounted, moved } = await armedOneStepOn()
    await typeADeckDrop(mounted)

    await pressOnAddSteps('{ArrowUp}')
    mounted.expectGhostToShow(mounted.drawnAt({ x: moved.x, y: moved.y + CANDIDATE_STEP_MM }))
    await pressOnAddSteps('{Enter}')

    expect(mounted.current().steps).toHaveLength(mounted.porch.steps.length + 1)
    act(() => void mounted.session.undo())
    expect(mounted.current()).toStrictEqual({ ...mounted.porch, deckDrop: TYPED_DROP_MM })
    act(() => void mounted.session.undo())
    expect(mounted.current()).toStrictEqual(mounted.porch)
  })

  it('keeps the ghost at the pointer after a pointer arm', async () => {
    const mounted = await mountArmedPorch()
    mounted.moveTo(eastOf(JUST_OUTSIDE_MM))

    await typeADeckDrop(mounted)

    mounted.expectGhostToShow(mounted.drawnAt(eastOf(JUST_OUTSIDE_MM)))
  })

  it('keeps the ghost and the notice of the 3D-only view where the last aim put them', async () => {
    const mounted = mountPorchWithGround(undefined, { scenePane: true })
    await switchToView('preview')
    await pressOnAddSteps('{Enter}')
    const notice = sceneNoticeText()
    const aim = groundAimAt(mounted, eastOf(JUST_OUTSIDE_MM))
    aimInScene(mounted, aim)

    await typeADeckDrop(mounted)

    const candidate = candidateForSceneAim(mounted, aim)
    expect(sceneGhost(mounted)).toMatchObject({
      prisms: flightGhostPrisms(candidate, mounted.context()),
      snapped: true,
    })
    expect(sceneNoticeText()).toBe(notice)
  })
})
