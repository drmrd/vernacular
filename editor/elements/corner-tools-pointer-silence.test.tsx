import { describe, expect, it } from 'vitest'
import type { Point } from '../../core'
import {
  BY_ENTER,
  CORNER_TOOLS,
  liveRegionCarrier,
  setCorners,
  type MountedCornerTool,
} from './corner-tools-test-support'
import { liveRegionText, press } from './roof/roof-tool-plan-test-support'

// South of the invented house, whose front face lies on y = -100: open ground, where nothing
// snaps, and a point 50 mm from the face.
const FIRST: Point = { x: 1000, y: -3000 }
const OPEN_GROUND: Point = { x: 5000, y: -7000 }
const NEAR_THE_FACE: Point = { x: 3000, y: -150 }

function expectPointerMovesToSayNothing({ moveTo }: MountedCornerTool): void {
  const said = { text: liveRegionText(), carrier: liveRegionCarrier() }
  for (const point of [OPEN_GROUND, NEAR_THE_FACE]) {
    moveTo(point)
    expect(liveRegionText()).toBe(said.text)
    expect(liveRegionCarrier()).toBe(said.carrier)
  }
}

describe('a pointer move says nothing in the live region', () => {
  it.each(CORNER_TOOLS)('before any key or corner with $label', async ({ mount }) => {
    expectPointerMovesToSayNothing(await mount())
  })

  it.each(CORNER_TOOLS)(
    'after an arrow key, which alone says the candidate, with $label',
    async ({ mount }) => {
      const mounted = await mount()
      await press('ArrowRight')
      expect(liveRegionText()).toBe('Candidate at 100, 0')

      expectPointerMovesToSayNothing(mounted)
    },
  )

  it.each(CORNER_TOOLS)(
    'after a first corner, whose sentence stands, with $label',
    async ({ mount, cornerSet }) => {
      const mounted = await mount()
      await setCorners(mounted, BY_ENTER, [FIRST])
      expect(liveRegionText()).toBe(cornerSet)

      expectPointerMovesToSayNothing(mounted)
    },
  )
})
