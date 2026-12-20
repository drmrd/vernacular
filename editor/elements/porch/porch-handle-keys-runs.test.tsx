import { act, cleanup } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { sortedCorners } from './porch-handles-test-support'
import {
  frontPorchCorners,
  holdOnHandle,
  pressOnHandle,
  releaseOnHandle,
  repeatOnHandle,
  undoByKey,
} from './porch-handle-keys-test-support'
import { mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const SOUTH_EDGE = 'South edge'
const STEP_MM = 100
const FAR_EDGE_MM = -2500

describe('two separate arrow presses on the same handle', () => {
  it('are two undo steps, the second taken back first', async () => {
    const { session, storedPorch } = mountSelectedPorch()
    const before = structuredClone(storedPorch()!)
    await pressOnHandle(SOUTH_EDGE, 'ArrowDown')
    const afterFirst = structuredClone(storedPorch()!)
    await pressOnHandle(SOUTH_EDGE, 'ArrowDown')
    expect(sortedCorners(storedPorch()!)).toEqual(
      frontPorchCorners({ farEdge: FAR_EDGE_MM - 2 * STEP_MM }),
    )

    act(() => void session.undo())
    expect(storedPorch()).toEqual(afterFirst)
    act(() => void session.undo())

    expect(storedPorch()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })
})

describe('a held arrow key after an undo by key', () => {
  it('goes on from the porch the undo gave back, even to where the key took it before', () => {
    const { session, storedPorch } = mountSelectedPorch()
    const before = structuredClone(storedPorch()!)
    holdOnHandle(SOUTH_EDGE, 'ArrowDown', 1)
    undoByKey()
    expect(storedPorch()).toEqual(before)

    repeatOnHandle(SOUTH_EDGE, 'ArrowDown', 1)
    releaseOnHandle(SOUTH_EDGE, 'ArrowDown')

    expect(sortedCorners(storedPorch()!)).toEqual(
      frontPorchCorners({ farEdge: FAR_EDGE_MM - STEP_MM }),
    )
    act(() => void session.undo())
    expect(storedPorch()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })
})
