import { act } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Point } from '../../../core'
import { mountArmedPorch, type MountedPorch } from './porch-steps-ghost-test-support'
import { activeToolName, switchToView } from './porch-steps-test-support'

vi.mock('../../../bridge', async (importOriginal) => {
  const { withStubbedSceneCanvas } = await import('./porch-steps-scene-pane-test-support')
  return withStubbedSceneCanvas(await importOriginal<typeof import('../../../bridge')>())
})

const ORIGIN: Point = { x: 0, y: 0 }
// Open ground, far beyond the reach of every side of the porch.
const FAR_FROM_THE_PORCH: Point = { x: 4000, y: -6000 }
const DRAGGED_TO: Point = { x: 4500, y: -6400 }
const MOUSE = { pointerId: 1 }

/** A primary-button drag over open ground, with how far it went and how far the view moved. */
function dragFarFromThePorch(mounted: MountedPorch) {
  const start = mounted.clientOf(FAR_FROM_THE_PORCH)
  const end = mounted.clientOf(DRAGGED_TO)
  const before = mounted.clientOf(ORIGIN)
  mounted.pressDown(FAR_FROM_THE_PORCH, MOUSE)
  mounted.dragTo(DRAGGED_TO, MOUSE)
  const after = mounted.clientOf(ORIGIN)
  mounted.release(DRAGGED_TO, MOUSE)
  return {
    pointer: { x: end.clientX - start.clientX, y: end.clientY - start.clientY },
    view: { x: after.clientX - before.clientX, y: after.clientY - before.clientY },
  }
}

describe('Space held on the plan after a view switch while "Add steps" is armed', () => {
  it('pans by the drag, adds nothing, and leaves "Add steps" armed', async () => {
    const mounted = await mountArmedPorch(undefined, { scenePane: true })
    await switchToView('preview')
    await switchToView('split')
    // The view toggle keeps the focus, and Space on it would be its own.
    act(() => (document.activeElement as HTMLElement).blur())

    // With the pointer near the porch, Space would place the flight that the ghost shows.
    mounted.moveTo(FAR_FROM_THE_PORCH)
    mounted.holdSpace(document.body)
    const { pointer, view } = dragFarFromThePorch(mounted)
    mounted.releaseSpace(document.body)

    expect(view.x).toBeCloseTo(pointer.x)
    expect(view.y).toBeCloseTo(pointer.y)
    expect(mounted.dispatched()).toEqual([])
    expect(activeToolName()).toBe('Add steps')
  })
})
