import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import { CORNER_TOOLS, RECTANGLE_TOOLS, type MountedCornerTool } from './corner-tools-test-support'
import {
  axisRectangle,
  inMillimeters,
  liveRegionText,
  nudgeCandidateBy,
  press,
} from './roof/roof-tool-plan-test-support'

// Open ground south of the invented house, where nothing snaps.
const FIRST: Point = { x: 1000, y: -3000 }
// 100 mm south of the front face, which lies on y = -100, and the point it snaps to at the first
// zoom, where the catch radius is 150 mm. Zoomed in, the radius shrinks below 100 mm.
const STEP_NEAR_THE_FACE: Point = { x: 3000, y: -200 }
const ON_THE_FACE: Point = { x: 3000, y: -100 }
const ZOOMED_IN = 0.5

const CHANGES = [
  { change: 'a zoom in', apply: (mounted: MountedCornerTool) => mounted.zoomTo(ZOOMED_IN) },
  {
    change: 'snapping turned off',
    apply: (mounted: MountedCornerTool) => mounted.turnSnappingOff(),
  },
]

const CASES = CORNER_TOOLS.flatMap((tool) => CHANGES.map((change) => ({ ...tool, ...change })))

async function arrowToTheFaceAfterAFirstCorner(mounted: MountedCornerTool): Promise<void> {
  mounted.pressAt(FIRST)
  await nudgeCandidateBy(STEP_NEAR_THE_FACE.x - FIRST.x, STEP_NEAR_THE_FACE.y - FIRST.y)
}

describe('an Enter after arrow keys snapped the end of the outline to a wall face', () => {
  it.each(CASES)(
    'sets the corner where the outline ends after $change with $label',
    async ({ mount, outlineTo, apply }) => {
      const mounted = await mount()
      await arrowToTheFaceAfterAFirstCorner(mounted)
      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(outlineTo(FIRST, ON_THE_FACE))

      apply(mounted)
      await press('Enter')

      expect(mounted.candidate()).toEqual(ON_THE_FACE)
    },
  )

  it.each(RECTANGLE_TOOLS)(
    'draws to where the outline ends after a zoom in with $label',
    async ({ mount }) => {
      const mounted = await mount()
      await arrowToTheFaceAfterAFirstCorner(mounted)

      mounted.zoomTo(ZOOMED_IN)
      await press('Enter')

      expect(mounted.drawn()).toEqual([axisRectangle(FIRST, ON_THE_FACE)])
    },
  )

  it.each(CORNER_TOOLS)(
    'makes the next arrow key a new input that snaps at the new zoom with $label',
    async ({ mount, outlineTo }) => {
      const mounted = await mount()
      await arrowToTheFaceAfterAFirstCorner(mounted)
      mounted.zoomTo(ZOOMED_IN)

      await press('ArrowRight')

      const stepped = { x: STEP_NEAR_THE_FACE.x + 100, y: STEP_NEAR_THE_FACE.y }
      expect(liveRegionText()).toBe('Candidate at 3100, -200')
      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(outlineTo(FIRST, stepped))
      await press('Enter')
      expect(mounted.candidate()).toEqual(stepped)
    },
  )
})
