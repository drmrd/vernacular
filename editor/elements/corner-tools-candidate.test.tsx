import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import { ROOF_CORNERS } from './corner-tools-test-support'
import { inMillimeters, liveRegionText, nudgeCandidateBy } from './roof/roof-tool-plan-test-support'

// 50 mm south of the front face of the invented house, which lies on y = -100, and the point it
// snaps to.
const NEAR_THE_FACE: Point = { x: 3000, y: -150 }
const ON_THE_FACE: Point = { x: 3000, y: -100 }

function offset({ x, y }: Point, dx: number, dy: number): Point {
  return { x: x + dx, y: y + dy }
}

describe('a press with no pointer move', () => {
  it.each([ROOF_CORNERS])(
    'near a wall face makes the next arrow key step from the snapped corner with $label',
    async ({ mount, outlineTo }) => {
      const mounted = await mount()
      mounted.tapAt(NEAR_THE_FACE)

      await nudgeCandidateBy(2000, -2000)

      const stepped = offset(ON_THE_FACE, 2000, -2000)
      expect(liveRegionText()).toBe('Candidate at 5000, -2100')
      expect(mounted.candidate()).toEqual(stepped)
      expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(outlineTo(ON_THE_FACE, stepped))
    },
  )
})
