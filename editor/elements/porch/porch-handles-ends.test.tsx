import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { removePorch } from '../../../core'
import { GROUND_FLOOR_ID, UPPER_FLOOR_ID } from '../roof/roof-tool-test-support'
import { FAR_EDGE_600_OUT, FAR_EDGE_HANDLE, sortedCorners } from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'
import { armPorchTool } from './porch-tool-test-support'

afterEach(cleanup)

const FAR_EDGE_900_OUT = { x: 4000, y: -3400 }
/** The middle of the north edge, which lies against the wall. */
const WALL_EDGE_HANDLE = { x: 4000, y: -100 }
const JUST_OFF_THE_WALL = { x: 4000, y: -120 }

/** The errors that a pointer event raises, thrown out of it or reported to the window. */
function errorsRaisedBy(action: () => void): unknown[] {
  const errors: unknown[] = []
  const report = (event: ErrorEvent): void => {
    errors.push(event.error)
    event.preventDefault()
  }
  window.addEventListener('error', report)
  try {
    action()
  } catch (error) {
    errors.push(error)
  } finally {
    window.removeEventListener('error', report)
  }
  return errors
}

/** The front porch with its far edge handle dragged to 3000 deep and held there. */
function mountDraggingTheFarEdge(options?: Parameters<typeof mountSelectedPorch>[1]) {
  const mounted = mountSelectedPorch(undefined, options)
  mounted.turnSnappingOff()
  mounted.pressDown(FAR_EDGE_HANDLE)
  const before = sortedCorners(mounted.storedPorch()!)
  mounted.dragTo(FAR_EDGE_600_OUT)
  return { ...mounted, before, sentSoFar: mounted.dispatched().length }
}

describe('a drag of a porch handle that goes on after the porch is gone or no longer the target', () => {
  it('throws nothing and sends nothing when the porch is deleted during the drag', () => {
    const mounted = mountDraggingTheFarEdge()
    act(() => void mounted.session.dispatch(removePorch(GROUND_FLOOR_ID, mounted.porch.id)))
    const sent = mounted.dispatched().length

    const errors = errorsRaisedBy(() => mounted.dragTo(FAR_EDGE_900_OUT))

    expect(errors).toEqual([])
    expect(mounted.dispatched()).toHaveLength(sent)
  })

  it('throws nothing and sends nothing when undo takes back the porch during the drag', () => {
    const mounted = mountDraggingTheFarEdge({ addedByCommand: true })
    act(() => void mounted.session.undo())
    act(() => void mounted.session.undo())
    expect(mounted.storedPorch()).toBeUndefined()
    const sent = mounted.dispatched().length

    const errors = errorsRaisedBy(() => mounted.dragTo(FAR_EDGE_900_OUT))

    expect(errors).toEqual([])
    expect(mounted.dispatched()).toHaveLength(sent)
  })

  it('takes the drag back, with no undo step, when the active floor changes during it', () => {
    const mounted = mountDraggingTheFarEdge({ upperFloor: true })
    mounted.changeActiveFloor(UPPER_FLOOR_ID)

    mounted.dragTo(FAR_EDGE_900_OUT)
    mounted.release(FAR_EDGE_900_OUT)

    expect(mounted.dispatched()).toHaveLength(mounted.sentSoFar)
    expect(sortedCorners(mounted.storedPorch()!)).toEqual(mounted.before)
    expect(mounted.session.canUndo()).toBe(false)
  })

  it('takes the drag back, with no undo step, when another tool is armed during it', async () => {
    const mounted = mountDraggingTheFarEdge()
    await armPorchTool()

    mounted.dragTo(FAR_EDGE_900_OUT)
    mounted.release(FAR_EDGE_900_OUT)

    expect(mounted.dispatched()).toHaveLength(mounted.sentSoFar)
    expect(sortedCorners(mounted.storedPorch()!)).toEqual(mounted.before)
    expect(mounted.session.canUndo()).toBe(false)
  })
})

describe('a drag of the handle of the edge against the wall', () => {
  it('makes no undo step when the edge snaps back to the wall', () => {
    const mounted = mountSelectedPorch()

    mounted.pressDown(WALL_EDGE_HANDLE)
    mounted.dragTo(JUST_OFF_THE_WALL)
    mounted.release(JUST_OFF_THE_WALL)

    expect(mounted.dispatched()).toEqual([])
    expect(mounted.session.canUndo()).toBe(false)
  })
})
