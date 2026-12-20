import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import {
  liveRegionCarrier,
  RECTANGLE_TOOLS,
  setCorners,
  withInputs,
} from './corner-tools-test-support'
import {
  axisRectangle,
  inMillimeters,
  liveRegionText,
  press,
} from './roof/roof-tool-plan-test-support'
import { planNotice } from './roof/roof-tool-test-support'

// Open ground south of the invented house, where nothing snaps.
const FIRST: Point = { x: 2000, y: -4000 }
const OPPOSITE: Point = { x: 5000, y: -6000 }
// On the front face of the invented house, which lies on y = -100, and one arrow step south of it,
// which still snaps back to the face.
const ON_THE_FACE: Point = { x: 3000, y: -100 }

describe('a second corner on the first one, which spans nothing', () => {
  it.each(withInputs(RECTANGLE_TOOLS))(
    'set by $inputLabel with $label sets nothing and says nothing new',
    async ({ mount, ...input }) => {
      const mounted = await mount()
      await setCorners(mounted, input, [FIRST])
      const said = { text: liveRegionText(), carrier: liveRegionCarrier() }

      await setCorners(mounted, input, [FIRST])

      expect(planNotice()).toBeNull()
      expect(liveRegionText()).toBe(said.text)
      expect(liveRegionCarrier()).toBe(said.carrier)
      expect(mounted.drawn()).toEqual([])
      expect(mounted.dispatched()).toEqual([])
    },
  )

  it.each(withInputs(RECTANGLE_TOOLS))(
    'set by $inputLabel with $label keeps the first corner, so the next one draws from it',
    async ({ mount, ...input }) => {
      const mounted = await mount()

      await setCorners(mounted, input, [FIRST, FIRST, OPPOSITE])

      expect(mounted.drawn()).toEqual([axisRectangle(FIRST, OPPOSITE)])
    },
  )
})

describe('an Enter that spans nothing after an arrow key', () => {
  it.each(RECTANGLE_TOOLS)(
    'leaves the candidate where it was, so the next arrow key leaves the wall face with $label',
    async ({ mount }) => {
      const mounted = await mount()
      mounted.pressAt(ON_THE_FACE)
      await press('ArrowDown')
      expect(liveRegionText()).toBe('Candidate at 3000, -200')

      await press('Enter')

      expect(liveRegionText()).toBe('Candidate at 3000, -200')
      expect(mounted.drawn()).toEqual([])
      await press('ArrowDown')
      expect(liveRegionText()).toBe('Candidate at 3000, -300')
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

  it.each(withInputs(RECTANGLE_TOOLS))(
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

  it.each(withInputs(RECTANGLE_TOOLS))(
    'when set by $inputLabel with $label leaves its outline on the plan, and the arrow keys step from it',
    async ({ mount, refusal, ...input }) => {
      const { drawnFirst = [], first, refused, sentence } = refusal
      const mounted = await mount()

      await setCorners(mounted, input, [...drawnFirst, first, refused])

      expect(planNotice()).toBe(sentence)
      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(axisRectangle(first, refused))
      await press('ArrowDown')
      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
        axisRectangle(first, { x: refused.x, y: refused.y - 100 }),
      )
    },
  )
})
