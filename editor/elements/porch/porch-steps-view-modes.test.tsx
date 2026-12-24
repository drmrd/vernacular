import { act, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PORCH_KIND_ID } from '../../../core'
import type { ViewMode } from '../../viewport/view-mode'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { EAST_OUT } from './porch-tool-test-support'
import { porchStepsReadyInSceneSentence } from './porch-tool-messages'
import { ghostAt, startingPoint } from './porch-steps-keyboard-test-support'
import { mountPorchWithGround } from './porch-steps-ghost-test-support'
import { sceneGhost } from './porch-steps-scene-aim-test-support'
import { sceneNoticeText, sceneStatusText } from './porch-steps-scene-pane-test-support'
import {
  activeToolName,
  addStepsButton,
  clickAddSteps,
  mountSelectedPorch,
  switchToView,
} from './porch-steps-test-support'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas } = await import('./porch-steps-scene-pane-test-support')
  return withStubbedSceneCanvas(await importOriginal<typeof import('../../../bridge')>())
})

const ARMED_SENTENCE = 'Click an open edge of the porch to add steps'

describe('"Add steps" pressed with the pointer while the plan shows', () => {
  it.each<ViewMode>(['plan', 'split'])(
    'arms the placement and adds nothing in the %s view',
    async (mode) => {
      const { dispatched, storedPorch, porch } = mountSelectedPorch()
      await switchToView(mode)

      await clickAddSteps()

      expect(activeToolName()).toBe('Add steps')
      expect(liveRegionText()).toBe(ARMED_SENTENCE)
      expect(dispatched()).toEqual([])
      expect(storedPorch()).toStrictEqual(porch)
    },
  )

  it('arms again once the plan is back after the 3D-only view', async () => {
    mountSelectedPorch()
    await switchToView('preview')
    await switchToView('plan')

    await clickAddSteps()

    expect(activeToolName()).toBe('Add steps')
  })
})

describe('a press on an open side while the placement is armed and only the plan shows', () => {
  it('adds one flight under the press and returns to Select', async () => {
    const { pressAt, dispatched, storedPorch, porch } = mountSelectedPorch()
    await switchToView('plan')
    await clickAddSteps()

    pressAt({ x: 2000, y: EAST_OUT.y })

    expect(dispatched().map((command) => command.type)).toEqual(['floor/add-porch-steps'])
    expect(storedPorch()?.steps).toHaveLength(porch.steps.length + 1)
    expect(activeToolName()).toBe('Select')
  })
})

describe('"Add steps" pressed with the pointer in the 3D-only view', () => {
  it('arms the placement with the starting ghost in the 3D pane, and adds nothing', async () => {
    const mounted = mountPorchWithGround(undefined, { scenePane: true })
    await switchToView('preview')

    await clickAddSteps()

    expect(activeToolName()).toBe('Add steps')
    expect(mounted.dispatched()).toEqual([])
    expect(sceneGhost(mounted)).toMatchObject({ snapped: true })
    expect(sceneStatusText()).toBe(
      porchStepsReadyInSceneSentence(ghostAt(mounted, startingPoint(mounted)).name),
    )
    expect(sceneNoticeText()).toBeNull()
    act(() => mounted.session.undo())
    expect(mounted.session.canUndo()).toBe(false)
  })

  it('keeps the porch selected, with its inspector', async () => {
    const { selection, porch } = mountSelectedPorch()
    await switchToView('preview')

    await clickAddSteps()

    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
    expect(addStepsButton()).toBeInTheDocument()
  })
})

describe('changing to the 3D-only view while the placement is armed', () => {
  it('keeps the tool armed with the starting ghost in the 3D pane, the porch selected, and adds nothing', async () => {
    const mounted = mountPorchWithGround(undefined, { scenePane: true })
    await clickAddSteps()
    expect(activeToolName()).toBe('Add steps')

    await switchToView('preview')

    expect(activeToolName()).toBe('Add steps')
    expect(mounted.selection.getSelectedElements()).toEqual([
      { kind: PORCH_KIND_ID, id: mounted.porch.id },
    ])
    expect(screen.getByRole('button', { name: 'Add steps' })).toBeInTheDocument()
    expect(sceneGhost(mounted)).toMatchObject({ snapped: true })
    expect(sceneStatusText()).toBe(
      porchStepsReadyInSceneSentence(ghostAt(mounted, startingPoint(mounted)).name),
    )
    expect(sceneNoticeText()).toBeNull()
    expect(mounted.dispatched()).toEqual([])
    expect(mounted.storedPorch()).toStrictEqual(mounted.porch)
  })

  it('shows the ghost at the pointer on the plan again at the next pointer move, still armed', async () => {
    const mounted = mountPorchWithGround(undefined, { scenePane: true })
    await clickAddSteps()
    await switchToView('preview')

    await switchToView('plan')

    expect(activeToolName()).toBe('Add steps')
    mounted.moveTo({ x: 2000, y: EAST_OUT.y })
    expect(mounted.ghostTreads().length).toBeGreaterThan(0)
  })
})
