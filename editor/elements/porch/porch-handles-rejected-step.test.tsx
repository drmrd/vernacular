import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { EditorSession } from '../../../bridge'
import type { Point, Rejection } from '../../../core'
import { rejectedOutcome } from '../../plan/rejected-outcome-test-support'
import {
  CORNERS_3000_DEEP,
  FAR_EDGE_600_OUT,
  FAR_EDGE_HANDLE,
  sortedCorners,
} from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const REFUSAL: Rejection<'porch/plate-height'> = {
  rule: 'porch/plate-height',
  message: 'The plate height of a porch roof must stay between 0 and 20 m',
  detail: null,
}

/** Refuses the first step of the next drag, in the transaction that the drag opens for its steps. */
function refuseTheNextDragStep(session: EditorSession): void {
  const begin = vi.mocked(session.beginTransaction)
  const open = begin.getMockImplementation()!
  begin.mockImplementationOnce((description) => {
    const transaction = open(description)
    vi.spyOn(transaction, 'replace').mockReturnValueOnce(rejectedOutcome(REFUSAL))
    return transaction
  })
}

const REFUSED_POINT: Point = { x: 4000, y: -3300 }
const FAR_EDGE_900_OUT: Point = { x: 4000, y: -3400 }

describe('a drag of a porch handle whose first step a rule refuses', () => {
  it('is an undo step of its own, so one undo leaves the drag before it in place', () => {
    const mounted = mountSelectedPorch()
    mounted.turnSnappingOff()
    mounted.pressDown(FAR_EDGE_HANDLE)
    mounted.dragTo(FAR_EDGE_600_OUT)
    mounted.release(FAR_EDGE_600_OUT)

    mounted.pressDown(FAR_EDGE_600_OUT)
    refuseTheNextDragStep(mounted.session)
    mounted.dragTo(REFUSED_POINT)
    expect(sortedCorners(mounted.storedPorch()!)).toEqual(CORNERS_3000_DEEP)
    mounted.dragTo(FAR_EDGE_900_OUT)
    mounted.release(FAR_EDGE_900_OUT)
    expect(sortedCorners(mounted.storedPorch()!)[0]!.y).toBe(FAR_EDGE_900_OUT.y)

    act(() => void mounted.session.undo())

    expect(sortedCorners(mounted.storedPorch()!)).toEqual(CORNERS_3000_DEEP)
  })
})
