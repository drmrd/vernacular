import { act, cleanup, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ClipboardProvider } from '../../bridge'
import { WALL_NODE_PREFIX } from '../../core'
import { elementRefOf } from '../../core/elements/element-ref-test-support'
import { mountSelectedPorch, switchToView } from '../elements/porch/porch-steps-test-support'
import {
  pressKey,
  refuseSystemClipboardReads,
  restoreSystemClipboard,
} from './selection-keyboard-test-support'

afterEach(() => {
  cleanup()
  restoreSystemClipboard()
})

function pressCtrl(key: string): void {
  act(() => void pressKey(key, { ctrlKey: true }))
}

/** The invented story of the porch tests under the application's clipboard, with one wall selected. */
function mountWithSelectedWall() {
  const plan = mountSelectedPorch(undefined, { wrapper: ClipboardProvider })
  const walls = () => plan.session.getProject().floors[0]!.walls
  const wallId = walls()[0]!.id
  act(() => plan.selection.setSelection([elementRefOf(`${WALL_NODE_PREFIX}${wallId}`)]))
  return { wallCount: () => walls().length }
}

describe('a copy across a change of view', () => {
  it.each([
    { gesture: 'copy', key: 'c', changeByGesture: 0, changeAfterPaste: 1 },
    { gesture: 'cut', key: 'x', changeByGesture: -1, changeAfterPaste: 0 },
  ])(
    'pastes the wall of a $gesture after the 3D view and back',
    async ({ key, changeByGesture, changeAfterPaste }) => {
      const plan = mountWithSelectedWall()
      const before = plan.wallCount()

      pressCtrl(key)
      expect(plan.wallCount()).toBe(before + changeByGesture)

      await switchToView('preview')
      await switchToView('plan')
      refuseSystemClipboardReads()
      pressCtrl('v')

      await waitFor(() => expect(plan.wallCount()).toBe(before + changeAfterPaste))
    },
  )
})
