import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import { CORNER_TOOLS, RECTANGLE_TOOLS, setCorners, withInputs } from './corner-tools-test-support'
import {
  axisRectangle,
  liveRegionText,
  press,
  pressEnterOnTheWallProxy,
  WALL_SELECTED,
} from './roof/roof-tool-plan-test-support'
import { GROUND_FLOOR_ID, planNotice } from './roof/roof-tool-test-support'

// South of the invented house, whose front face lies on y = -100: two points where nothing snaps,
// and one on the face.
const OPEN_GROUND: Point = { x: 2000, y: -4000 }
const OPEN_OPPOSITE: Point = { x: 5000, y: -6000 }
const ON_THE_FACE: Point = { x: 3000, y: -100 }

describe('a first corner', () => {
  it.each(withInputs(CORNER_TOOLS))(
    'set by $inputLabel with $label is said',
    async ({ mount, cornerSet, ...input }) => {
      const mounted = await mount()

      await setCorners(mounted, input, [OPEN_GROUND])

      expect(liveRegionText()).toBe(cornerSet)
    },
  )

  it.each(withInputs(CORNER_TOOLS))(
    'set by $inputLabel with $label on a wall face is said with the face',
    async ({ mount, cornerSetOnFace, ...input }) => {
      const mounted = await mount()

      await setCorners(mounted, input, [ON_THE_FACE])

      expect(liveRegionText()).toBe(cornerSetOnFace)
    },
  )

  it.each(withInputs(CORNER_TOOLS))(
    'set by $inputLabel with $label while a wall is selected is said',
    async ({ mount, cornerSet, ...input }) => {
      const mounted = await mount()
      await pressEnterOnTheWallProxy()
      expect(liveRegionText()).toBe(WALL_SELECTED)

      await setCorners(mounted, input, [OPEN_GROUND])

      expect(liveRegionText()).toBe(cornerSet)
    },
  )
})

describe('a corner with no active floor', () => {
  it.each(withInputs(CORNER_TOOLS))(
    'set by $inputLabel with $label asks for a floor and sets nothing',
    async ({ mount, noFloor, ...input }) => {
      const mounted = await mount({ activeFloorId: null })

      await setCorners(mounted, input, [OPEN_GROUND])

      expect(planNotice()).toBe(noFloor)
      expect(liveRegionText()).toBe(noFloor)
      await press('ArrowRight')
      expect(mounted.outlineCorners()).toBeNull()
      expect(mounted.dispatched()).toEqual([])
    },
  )

  it.each(withInputs(CORNER_TOOLS))(
    'asked for by $inputLabel with $label stops being asked for once a floor is chosen',
    async ({ mount, noFloor, ...input }) => {
      const mounted = await mount({ activeFloorId: null })
      await setCorners(mounted, input, [OPEN_GROUND])
      expect(planNotice()).toBe(noFloor)

      mounted.changeActiveFloor(GROUND_FLOOR_ID)

      expect(planNotice()).toBeNull()
    },
  )

  it.each(withInputs(RECTANGLE_TOOLS))(
    'asked for by $inputLabel with $label leaves no corner behind for the next two presses',
    async ({ mount, noFloor, ...input }) => {
      const mounted = await mount({ activeFloorId: null })
      await setCorners(mounted, input, [OPEN_GROUND])
      expect(planNotice()).toBe(noFloor)
      mounted.changeActiveFloor(GROUND_FLOOR_ID)

      mounted.pressAt(OPEN_GROUND)
      mounted.pressAt(OPEN_OPPOSITE)

      expect(mounted.drawn()).toEqual([axisRectangle(OPEN_GROUND, OPEN_OPPOSITE)])
    },
  )
})
