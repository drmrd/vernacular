import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { PORCH_KIND_ID } from '../../../core'
import type { ViewMode } from '../../viewport/view-mode'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import {
  holdOnAddSteps,
  mountPorchWithGround,
  type HeldKey,
} from './porch-steps-ghost-test-support'
import {
  ghostAt,
  pressOnAddSteps,
  readySentence,
  startingPoint,
} from './porch-steps-keyboard-test-support'
import { activeToolName, addStepsButton, switchToView } from './porch-steps-test-support'

const KEYS: readonly (readonly [string, string])[] = [
  ['Enter', '{Enter}'],
  ['Space', ' '],
]
const HELD_KEYS: readonly (readonly [string, HeldKey])[] = [
  ['Enter', 'Enter'],
  ['Space', ' '],
]
const VIEWS: readonly ViewMode[] = ['plan', 'split']
const HELD_PRESSES = 4

describe('Enter or Space on "Add steps" from Select, with the plan showing', () => {
  it.each(VIEWS.flatMap((mode) => KEYS.map(([key, keys]) => ({ mode, key, keys }))))(
    '$key arms the placement in the $mode view with the ghost at the starting place and adds nothing',
    async ({ mode, keys }) => {
      const mounted = mountPorchWithGround()
      await switchToView(mode)

      await pressOnAddSteps(keys)

      expect(mounted.dispatched()).toEqual([])
      expect(activeToolName()).toBe('Add steps')
      mounted.expectGhostToShow(mounted.drawnAt(startingPoint(mounted)))
      expect(mounted.ghostFloats()).toBe(false)
      expect(mounted.selection.getSelectedElements()).toEqual([
        { kind: PORCH_KIND_ID, id: mounted.porch.id },
      ])
    },
  )

  it('says the name of the flight the ghost shows and the keys that move, add, and cancel', async () => {
    const mounted = mountPorchWithGround()

    await pressOnAddSteps('{Enter}')

    const { name } = ghostAt(mounted, startingPoint(mounted))
    expect(liveRegionText()).toBe(readySentence(name))
  })

  it.each(KEYS)('leaves the focus on "Add steps" after %s arms it', async (_key, keys) => {
    mountPorchWithGround()

    await pressOnAddSteps(keys)

    expect(addStepsButton()).toHaveFocus()
  })

  it.each(HELD_KEYS)('a held %s arms once and adds nothing', (_key, key) => {
    const mounted = mountPorchWithGround()
    act(() => addStepsButton().focus())

    holdOnAddSteps(key, HELD_PRESSES)

    expect(mounted.dispatched()).toEqual([])
    expect(activeToolName()).toBe('Add steps')
    mounted.expectGhostToShow(mounted.drawnAt(startingPoint(mounted)))
  })
})
