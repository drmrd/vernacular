import { act } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { ElementRef } from '../../../core'
import {
  CORNER_REMOVED,
  OPEN_FIRST,
  OPEN_SECOND,
  mountInCorners,
  press,
  setCornerAt,
  setCornersAt,
} from './roof-tool-corners-test-support'
import { inMillimeters, liveRegionText } from './roof-tool-plan-test-support'

const SELECTED: ElementRef = { kind: 'wall', id: 'wall-0' }
const HELD_REPEATS = 3

it('removes the last roof corner with Backspace and keeps an element selected since', async () => {
  const mounted = await mountInCorners()
  await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND])
  // A selection made outside the plan, as a click in the view beside it makes one.
  act(() => mounted.selection.select(SELECTED))

  await press('Backspace')

  expect(liveRegionText()).toBe(CORNER_REMOVED)
  expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
    inMillimeters([OPEN_FIRST, OPEN_SECOND]),
  )
  expect(mounted.dispatched()).toEqual([])
  expect(mounted.selection.getSelectedElements()).toEqual([SELECTED])
})

it('keeps an element selected since when Backspace is held past the last roof corner', async () => {
  const mounted = await mountInCorners()
  await setCornerAt(mounted, OPEN_FIRST)
  act(() => mounted.selection.select(SELECTED))

  await press('Backspace')
  await press('Backspace', HELD_REPEATS, { repeat: true })

  expect(mounted.dispatched()).toEqual([])
  expect(mounted.selection.getSelectedElements()).toEqual([SELECTED])
})
