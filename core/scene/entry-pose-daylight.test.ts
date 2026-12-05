import { describe, it, expect } from 'vitest'
import { entryPose, shadedSide } from './entry-pose'
import {
  COSINE_DIGITS,
  HOUSE_BOUNDS,
  VIEWPORT,
  difference,
  dot,
  sunToward,
  tableRows,
  worldFront,
  worldSide,
} from './entry-pose-test-support'

describe('entryPose with the light the project opened in', () => {
  it.each(tableRows)(
    'stands outside the front and sees the side face left in shade: $name',
    ({ site, front, light, planLeftCosine }) => {
      const side = shadedSide({ site, front, light })
      const pose = entryPose(HOUSE_BOUNDS, front, side, VIEWPORT)
      const fromTarget = difference(pose.position, pose.target)
      const sun = sunToward(site, front, light)
      // The camera sits toward `side` of the front, so it sees that side's face.
      const seenFace = worldSide(front, side)

      expect(dot(fromTarget, worldFront(front))).toBeGreaterThan(0)
      expect(dot(fromTarget, seenFace)).toBeGreaterThan(0)
      expect(dot(sun, seenFace)).toBeLessThan(0)
      expect(dot(sun, seenFace)).toBeCloseTo(
        side === 'left' ? planLeftCosine : -planLeftCosine,
        COSINE_DIGITS,
      )
    },
  )
})
