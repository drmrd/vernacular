import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import {
  RECTANGLE_TOOLS,
  ROOF_RECTANGLE,
  setCorners,
  withInputs,
} from './corner-tools-test-support'
import { axisRectangle, liveRegionText } from './roof/roof-tool-plan-test-support'
import { planNotice } from './roof/roof-tool-test-support'

// Open ground south of the invented house, where nothing snaps.
const FIRST: Point = { x: 2000, y: -4000 }
const OPPOSITE: Point = { x: 5000, y: -6000 }

describe('a second corner on the first one, which spans nothing', () => {
  it.each(withInputs([ROOF_RECTANGLE]))(
    'set by $inputLabel with $label keeps the first corner, so the next one draws from it',
    async ({ mount, ...input }) => {
      const mounted = await mount()

      await setCorners(mounted, input, [FIRST, FIRST, OPPOSITE])

      expect(mounted.drawn()).toEqual([axisRectangle(FIRST, OPPOSITE)])
    },
  )
})

describe('a second corner that is refused', () => {
  it.each(withInputs(RECTANGLE_TOOLS))(
    'when set by $inputLabel with $label says why and draws nothing',
    async ({ mount, refusal, ...input }) => {
      const { drawnFirst = [], first, refused, sentence } = refusal
      const mounted = await mount()
      const corners = [...drawnFirst, first, refused]

      await setCorners(mounted, input, corners)

      expect(planNotice()).toBe(sentence)
      expect(liveRegionText()).toBe(sentence)
      expect(mounted.dispatched()).toHaveLength(drawnFirst.length / 2)
    },
  )

  it.each(withInputs([ROOF_RECTANGLE]))(
    'when set by $inputLabel with $label keeps the first corner, so the next one draws from it',
    async ({ mount, refusal, ...input }) => {
      const { drawnFirst = [], first, refused, accepted, sentence } = refusal
      const mounted = await mount()
      await setCorners(mounted, input, [...drawnFirst, first, refused])
      expect(planNotice()).toBe(sentence)

      await setCorners(mounted, input, [accepted])

      expect(mounted.drawn().at(-1)).toEqual(axisRectangle(first, accepted))
      expect(planNotice()).toBeNull()
    },
  )
})
