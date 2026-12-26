import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PORCH_KIND_ID } from '../../../core'
import { UPPER_FLOOR_ID } from '../roof/roof-tool-test-support'
import { FAR_EDGE_600_OUT, FAR_EDGE_HANDLE } from './porch-handles-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

describe('a porch of the ground floor, selected while the plan shows the upper floor', () => {
  it('is not moved by a drag at the place of its handle', () => {
    const mounted = mountSelectedPorch(undefined, { upperFloor: true })
    mounted.turnSnappingOff()
    mounted.changeActiveFloor(UPPER_FLOOR_ID)
    act(() => mounted.selection.setSelection([{ kind: PORCH_KIND_ID, id: mounted.porch.id }]))
    const before = structuredClone(mounted.storedPorch())

    mounted.pressDown(FAR_EDGE_HANDLE)
    mounted.dragTo(FAR_EDGE_600_OUT)
    mounted.release(FAR_EDGE_600_OUT)

    expect(mounted.storedPorch()).toEqual(before)
    expect(mounted.dispatched()).toEqual([])
  })
})
