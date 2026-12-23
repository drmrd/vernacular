import { act, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { clockwiseForm } from '../../../core/porch/porch-samples-test-support'
import { liveRegionText } from '../roof/roof-tool-plan-test-support'
import { FAR_EDGE_HANDLE, sortedCorners } from './porch-handles-test-support'
import {
  focusHandle,
  frontPorchCorners,
  handleButton,
  holdOnHandle,
  narrowFrontPorch,
  pressOnHandle,
  releaseOnHandle,
  sizeSentence,
  sizeSentenceOf,
} from './porch-handle-keys-test-support'
import { frontPorch, mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const SOUTH_EDGE = 'South edge'
const EAST_EDGE = 'East edge'
const SOUTH_EAST_CORNER = 'Southeast corner'
const STEP_MM = 100
const SHIFT_STEP_MM = 1000

describe('an arrow key on the proxy of a porch handle', () => {
  it('moves that edge 100 mm and names the new size', async () => {
    const { storedPorch } = mountSelectedPorch()

    await pressOnHandle(SOUTH_EDGE, 'ArrowDown')

    const farEdge = -2500 - STEP_MM
    expect(sortedCorners(storedPorch()!)).toEqual(frontPorchCorners({ farEdge }))
    expect(liveRegionText()).toBe(sizeSentence({ farEdge }))
    expect(liveRegionText()).toBe('Porch 6.00 m by 2.50 m')
  })

  it('moves it 1000 mm with Shift', async () => {
    const { storedPorch } = mountSelectedPorch()

    await pressOnHandle(SOUTH_EDGE, 'ArrowDown', true)

    const farEdge = -2500 - SHIFT_STEP_MM
    expect(sortedCorners(storedPorch()!)).toEqual(frontPorchCorners({ farEdge }))
    expect(liveRegionText()).toBe('Porch 6.00 m by 3.40 m')
  })

  it('moves the two edges that meet at a corner handle', async () => {
    const { storedPorch } = mountSelectedPorch()

    await pressOnHandle(SOUTH_EAST_CORNER, 'ArrowRight')

    expect(sortedCorners(storedPorch()!)).toEqual(frontPorchCorners({ east: 7000 + STEP_MM }))
    expect(liveRegionText()).toBe('Porch 6.10 m by 2.40 m')
  })

  it('is claimed, so the porch is not also moved as a whole', async () => {
    const { dispatched, storedPorch } = mountSelectedPorch()

    await pressOnHandle(EAST_EDGE, 'ArrowRight')

    expect(dispatched().map((command) => command.type)).not.toContain('elements/translate')
    expect(dispatched()).toHaveLength(1)
    expect(sortedCorners(storedPorch()!)).toEqual(frontPorchCorners({ east: 7000 + STEP_MM }))
  })

  it('is one undo step, and the undo keeps the porch selected', async () => {
    const { session, storedPorch, selection, porch } = mountSelectedPorch()
    const before = structuredClone(storedPorch()!)

    await pressOnHandle(SOUTH_EDGE, 'ArrowDown')
    act(() => void session.undo())

    expect(storedPorch()).toEqual(before)
    expect(session.canUndo()).toBe(false)
    expect(selection.getSelectedElements().map((element) => element.id)).toEqual([porch.id])
  })
})

describe('the size that an arrow key on a handle names in an imperial project', () => {
  it('is in feet and inches, as the lengths of the app are', async () => {
    mountSelectedPorch(undefined, { units: 'imperial' })

    await pressOnHandle(SOUTH_EDGE, 'ArrowDown')

    expect(liveRegionText()).toBe(sizeSentence({ farEdge: -2500 - STEP_MM, units: 'imperial' }))
    expect(liveRegionText()).toMatch(/^Porch \d+'.* by \d+'/)
    expect(liveRegionText()).not.toContain('mm')
  })
})

describe('the size that an arrow key on a handle names for a porch that is deeper than it is wide', () => {
  it('puts the side across the plan first, though it is the shorter one', async () => {
    mountSelectedPorch(narrowFrontPorch())

    await pressOnHandle(SOUTH_EDGE, 'ArrowDown')

    expect(liveRegionText()).toBe(sizeSentenceOf(2400, 6100))
    expect(liveRegionText()).toBe('Porch 2.40 m by 6.10 m')
  })
})

describe('a held arrow key on the proxy of a porch handle', () => {
  it('moves the edge on every repeat and is one undo step', () => {
    const { session, storedPorch } = mountSelectedPorch()
    const before = structuredClone(storedPorch()!)
    const presses = 4

    holdOnHandle(SOUTH_EDGE, 'ArrowDown', presses)
    releaseOnHandle(SOUTH_EDGE, 'ArrowDown')

    const farEdge = -2500 - presses * STEP_MM
    expect(sortedCorners(storedPorch()!)).toEqual(frontPorchCorners({ farEdge }))
    expect(liveRegionText()).toBe(sizeSentence({ farEdge }))
    act(() => void session.undo())
    expect(storedPorch()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })

  it('leaves the keyboard focus on the proxy that moved', () => {
    mountSelectedPorch()

    holdOnHandle(SOUTH_EDGE, 'ArrowDown', 3)

    expect(handleButton(SOUTH_EDGE)).toHaveFocus()
  })

  it('makes two undo steps when two handles are moved in two runs', () => {
    const { session, storedPorch } = mountSelectedPorch()
    const before = structuredClone(storedPorch()!)
    holdOnHandle(SOUTH_EDGE, 'ArrowDown', 3)
    releaseOnHandle(SOUTH_EDGE, 'ArrowDown')
    const afterSouthRun = structuredClone(storedPorch()!)

    holdOnHandle(EAST_EDGE, 'ArrowRight', 2)
    releaseOnHandle(EAST_EDGE, 'ArrowRight')
    expect(sortedCorners(storedPorch()!)).toEqual(
      frontPorchCorners({ farEdge: -2800, east: 7000 + 2 * STEP_MM }),
    )
    act(() => void session.undo())
    expect(storedPorch()).toEqual(afterSouthRun)
    act(() => void session.undo())

    expect(storedPorch()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })
})

describe('an arrow key on a handle that would leave the porch no room for its columns', () => {
  it('keeps the size and says the rule in place of a size', async () => {
    const { storedPorch } = mountSelectedPorch()
    await pressOnHandle(SOUTH_EDGE, 'ArrowUp', true)
    const at1400Deep = frontPorchCorners({ farEdge: -1500 })
    expect(sortedCorners(storedPorch()!)).toEqual(at1400Deep)

    await pressOnHandle(SOUTH_EDGE, 'ArrowUp', true)

    expect(sortedCorners(storedPorch()!)).toEqual(at1400Deep)
    expect(liveRegionText()).toBe(
      'The column line must keep every porch edge at least one pier width long',
    )
  })
})

describe('an arrow key on a handle that would turn the porch inside out', () => {
  it('keeps the size and names no size that is false', async () => {
    const { storedPorch } = mountSelectedPorch()
    await pressOnHandle(SOUTH_EDGE, 'ArrowUp', true)
    const stepsTo900Deep = 5
    holdOnHandle(SOUTH_EDGE, 'ArrowUp', stepsTo900Deep)
    releaseOnHandle(SOUTH_EDGE, 'ArrowUp')
    const before = sortedCorners(storedPorch()!)
    expect(before).toEqual(frontPorchCorners({ farEdge: -1000 }))

    await pressOnHandle(SOUTH_EDGE, 'ArrowUp', true)

    expect(sortedCorners(storedPorch()!)).toEqual(before)
    const [southWest, , , northEast] = before
    const stored = sizeSentenceOf(northEast!.x - southWest!.x, northEast!.y - southWest!.y)
    expect(liveRegionText()).toContain(stored)
    expect(liveRegionText().replace(stored, '')).not.toContain(' by ')
  })
})

describe('a focused corner button of a porch that is stored clockwise', () => {
  it('keeps its corner over two arrow presses', async () => {
    const { storedPorch } = mountSelectedPorch(clockwiseForm(frontPorch()))
    focusHandle(SOUTH_EAST_CORNER)

    await userEvent.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(handleButton(SOUTH_EAST_CORNER))
    await userEvent.keyboard('{ArrowRight}')

    expect(sortedCorners(storedPorch()!)).toEqual(frontPorchCorners({ east: 7000 + 2 * STEP_MM }))
    expect(liveRegionText()).toBe(sizeSentence({ east: 7000 + 2 * STEP_MM }))
  })
})

describe('an arrow run on a handle right after a drag', () => {
  it('is its own undo step, apart from the drag', async () => {
    const { session, storedPorch, turnSnappingOff, pressDown, dragTo, release } =
      mountSelectedPorch()
    const before = structuredClone(storedPorch()!)
    const draggedTo = { x: FAR_EDGE_HANDLE.x, y: FAR_EDGE_HANDLE.y - 300 }
    turnSnappingOff()
    pressDown(FAR_EDGE_HANDLE)
    dragTo(draggedTo)
    release(draggedTo)
    const afterTheDrag = structuredClone(storedPorch()!)

    await pressOnHandle(SOUTH_EDGE, 'ArrowDown')
    expect(storedPorch()).not.toEqual(afterTheDrag)
    act(() => void session.undo())

    expect(storedPorch()).toEqual(afterTheDrag)
    act(() => void session.undo())
    expect(storedPorch()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })
})
