import { act } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { CANDIDATE_STEP_MM } from '../../plan/keyboard-candidate'
import {
  armChimneyTool,
  liveRegionText,
  mountChimneyTool,
  planNotice,
  stackAround,
} from './chimney-tool-test-support'

const CHIMNEY_PLACED = 'Chimney placed'
const OCCUPIED = 'A chimney already stands there'

const ORIGIN: Point = { x: 0, y: 0 }
const FIRST: Point = { x: 2000, y: 3000 }
const INSIDE_FIRST: Point = { x: 2100, y: 3100 }
const SECOND: Point = { x: 4000, y: 3000 }
const THIRD: Point = { x: 6000, y: 2000 }

async function mountArmed() {
  const mounted = mountChimneyTool()
  await armChimneyTool()
  return mounted
}

async function press(key: string, times = 1): Promise<void> {
  for (let count = 0; count < times; count += 1) {
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    })
  }
}

/** Arrow keys from where the candidate shows to `point`, which is a whole number of steps away. */
async function moveCandidateTo(candidate: () => Point | null, point: Point): Promise<void> {
  const from = candidate() ?? ORIGIN
  const across = (point.x - from.x) / CANDIDATE_STEP_MM
  const up = (point.y - from.y) / CANDIDATE_STEP_MM
  await press(across < 0 ? 'ArrowLeft' : 'ArrowRight', Math.abs(across))
  await press(up < 0 ? 'ArrowDown' : 'ArrowUp', Math.abs(up))
}

/** The element that carries the live region's sentence; a repeated sentence replaces it. */
function carrier(): Element | null {
  return document.querySelector('.plan-overlay__live > *')
}

describe('a stack placed with the Chimney tool', () => {
  it('is announced after a press, though the new stack is selected', async () => {
    const { pressAt, chimneys, selection } = await mountArmed()

    pressAt(FIRST)

    expect(chimneys()).toHaveLength(1)
    expect(selection.getSelectedIds().size).toBe(1)
    expect(liveRegionText()).toBe(CHIMNEY_PLACED)
  })

  it('is announced after Enter, though the new stack is selected', async () => {
    const { candidate, chimneys, selection } = await mountArmed()
    await moveCandidateTo(candidate, FIRST)

    await press('Enter')

    expect(chimneys()).toHaveLength(1)
    expect(selection.getSelectedIds().size).toBe(1)
    expect(liveRegionText()).toBe(CHIMNEY_PLACED)
  })

  it('stops being announced at the next pointer move, which returns to the selection text', async () => {
    const { pressAt, moveTo, ghostCorners, candidate } = await mountArmed()
    pressAt(FIRST)
    expect(liveRegionText()).toBe(CHIMNEY_PLACED)
    const candidateBefore = candidate()

    moveTo(THIRD)

    expect(liveRegionText()).toMatch(/^Selected Chimney 1/)
    expect(ghostCorners()).toEqual(stackAround(THIRD))
    expect(candidate()).not.toBeNull()
    expect(candidate()).toEqual(candidateBefore)
  })

  it('is announced again, in a new live region element, when a second stack is placed', async () => {
    const { pressAt, chimneys } = await mountArmed()
    pressAt(FIRST)
    expect(liveRegionText()).toBe(CHIMNEY_PLACED)
    const first = carrier()

    pressAt(SECOND)

    expect(chimneys()).toHaveLength(2)
    expect(liveRegionText()).toBe(CHIMNEY_PLACED)
    expect(carrier()).not.toBe(first)
  })

  it('has its announcement replaced by the candidate sentence at the next arrow key', async () => {
    const { candidate } = await mountArmed()
    await moveCandidateTo(candidate, FIRST)
    await press('Enter')
    expect(liveRegionText()).toBe(CHIMNEY_PLACED)

    await press('ArrowRight')

    expect(liveRegionText()).toBe('Candidate at 2100, 3000')
  })
})

describe('a standing "Chimney placed" with the Chimney tool', () => {
  it('is replaced, in the live region and on the plan, by the notice of a refused press', async () => {
    const { pressAt, chimneys } = await mountArmed()
    pressAt(FIRST)
    expect(liveRegionText()).toBe(CHIMNEY_PLACED)

    pressAt(INSIDE_FIRST)

    expect(chimneys()).toHaveLength(1)
    expect(planNotice()).toBe(OCCUPIED)
    expect(liveRegionText()).toBe(OCCUPIED)
  })

  it('has its replacing notice stand through a pointer move', async () => {
    const { pressAt, moveTo } = await mountArmed()
    pressAt(FIRST)
    pressAt(INSIDE_FIRST)

    moveTo(THIRD)

    expect(planNotice()).toBe(OCCUPIED)
    expect(liveRegionText()).toBe(OCCUPIED)
  })

  it('has its replacing notice replaced by the next placed stack', async () => {
    const { pressAt, moveTo, chimneys } = await mountArmed()
    pressAt(FIRST)
    pressAt(INSIDE_FIRST)
    moveTo(THIRD)

    pressAt(SECOND)

    expect(chimneys()).toHaveLength(2)
    expect(planNotice()).toBeNull()
    expect(liveRegionText()).toBe(CHIMNEY_PLACED)
  })
})
