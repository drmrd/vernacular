import { describe, expect, it } from 'vitest'
import {
  CORNER_SET,
  OPEN_FIRST,
  OPEN_SECOND,
  OPEN_THIRD,
  ROOF_PLACED,
  mountInCorners,
  press,
  setCornersAt,
  type Mounted,
} from './roof-tool-corners-test-support'
import { inMillimeters, liveRegionText, roofCorners } from './roof-tool-plan-test-support'
import { planNotice } from './roof-tool-test-support'

const NORMAL_ZOOM = 0.08
// The catch radius of the pointer is 600 mm here, far more than a step of the candidate.
const FAR_OUT_ZOOM = 0.02
// The catch radius of the pointer is 30 mm here, less than half a step of the candidate.
const FAR_IN_ZOOM = 0.4
const STEP_MM = 100
// A first corner set by the pointer between two steps of the candidate, 71 mm from the nearest.
const OFF_GRID_FIRST = { x: 10050, y: 1050 }

describe('Enter with the Roof tool in Corners a few steps from the last corner', () => {
  it.each([
    { zoom: NORMAL_ZOOM, steps: 1 },
    { zoom: NORMAL_ZOOM, steps: 3 },
    { zoom: FAR_OUT_ZOOM, steps: 1 },
    { zoom: FAR_OUT_ZOOM, steps: 3 },
  ])(
    'sets a new corner $steps steps away at zoom $zoom, and the next Enter closes the outline',
    async ({ zoom, steps }) => {
      const mounted = await mountInCorners()
      await mounted.zoomTo(zoom)
      await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_THIRD])
      await press('ArrowLeft', steps)

      await press('Enter')

      expect(mounted.roofs()).toEqual([])
      expect(mounted.dispatched()).toEqual([])
      expect(liveRegionText()).toBe(CORNER_SET)
      await press('Enter')
      const fourth = { x: OPEN_THIRD.x - steps * STEP_MM, y: OPEN_THIRD.y }
      expect(mounted.roofs()).toHaveLength(1)
      expect(roofCorners(mounted.roofs()[0]!)).toEqual(
        inMillimeters([OPEN_FIRST, OPEN_SECOND, OPEN_THIRD, fourth]),
      )
    },
  )

  it('sets a new corner with snapping off, as with snapping on', async () => {
    const mounted = await mountInCorners()
    await mounted.zoomTo(FAR_OUT_ZOOM)
    mounted.turnSnappingOff()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_THIRD])
    await press('ArrowLeft', 3)

    await press('Enter')

    expect(mounted.roofs()).toEqual([])
    expect(liveRegionText()).toBe(CORNER_SET)
  })
})

describe('Enter with the Roof tool in Corners zoomed in on corners set by the pointer', () => {
  async function setByPointerWithOffGridFirst(mounted: Mounted): Promise<void> {
    await mounted.zoomTo(FAR_IN_ZOOM)
    mounted.pressAt(OFF_GRID_FIRST)
    mounted.pressAt(OPEN_SECOND)
    mounted.pressAt(OPEN_THIRD)
  }

  it('closes the outline on the step nearest the first corner', async () => {
    const mounted = await mountInCorners()
    await setByPointerWithOffGridFirst(mounted)
    // The candidate stands on the last corner pressed, so the arrow keys walk back from there.
    await press('ArrowLeft', (OPEN_THIRD.x - OPEN_FIRST.x) / STEP_MM)
    await press('ArrowDown', (OPEN_THIRD.y - OPEN_FIRST.y) / STEP_MM)

    await press('Enter')

    expect(mounted.roofs()).toHaveLength(1)
    expect(liveRegionText()).toBe(ROOF_PLACED)
    expect(planNotice()).toBeNull()
  })
})

describe('a held Enter with the Roof tool in Corners', () => {
  it('sets one corner on the first keydown and nothing on its repeats', async () => {
    const mounted = await mountInCorners()
    await press('ArrowRight', OPEN_FIRST.x / STEP_MM)
    await press('ArrowUp', OPEN_FIRST.y / STEP_MM)

    await press('Enter')
    await press('Enter', 3, { repeat: true })

    expect(liveRegionText()).toBe(CORNER_SET)
    expect(planNotice()).toBeNull()
    expect(mounted.roofs()).toEqual([])
    expect(mounted.dispatched()).toEqual([])
  })

  it('does not close the outline it has just given a third corner', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_THIRD])

    await press('Enter', 3, { repeat: true })

    expect(mounted.roofs()).toEqual([])
    expect(mounted.dispatched()).toEqual([])
    await press('Enter')
    expect(roofCorners(mounted.roofs()[0]!)).toEqual(
      inMillimeters([OPEN_FIRST, OPEN_SECOND, OPEN_THIRD]),
    )
  })

  it('places one roof when the Enter that closes the outline is held', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_THIRD])

    await press('Enter')
    await press('Enter', 3, { repeat: true })

    expect(mounted.dispatched().map((command) => command.type)).toEqual(['floor/add-roofs'])
    expect(mounted.roofs()).toHaveLength(1)
    expect(liveRegionText()).toBe(ROOF_PLACED)
    expect(mounted.outlineCorners()).toBeNull()
  })
})
