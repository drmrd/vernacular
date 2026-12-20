import { describe, expect, it } from 'vitest'
import {
  BAY_BACK_WEST,
  KEY_BAY_BACK_WEST,
  OPEN_FIRST,
  OPEN_SECOND,
  OPEN_THIRD,
  mountInCorners,
  moveCandidateTo,
  press,
  setCornerAt,
  setCornersAt,
} from './roof-tool-corners-test-support'
import { inMillimeters } from './roof-tool-plan-test-support'

describe('the outline shown with the Roof tool in Corners', () => {
  it('runs through the corners set with Enter to the candidate, before any arrow key moves it', async () => {
    const mounted = await mountInCorners()

    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND])

    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      inMillimeters([OPEN_FIRST, OPEN_SECOND, OPEN_SECOND]),
    )
  })

  it('runs through the corners left after Backspace to the candidate', async () => {
    const mounted = await mountInCorners()
    await setCornersAt(mounted, [OPEN_FIRST, OPEN_SECOND, OPEN_THIRD])

    await press('Backspace')

    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      inMillimeters([OPEN_FIRST, OPEN_SECOND, OPEN_THIRD]),
    )
  })

  it('ends at the corner the candidate snaps to, not at the candidate itself', async () => {
    const mounted = await mountInCorners()
    await setCornerAt(mounted, OPEN_FIRST)

    await moveCandidateTo(mounted, KEY_BAY_BACK_WEST)

    expect(inMillimeters(mounted.outlineCorners() ?? [])).toEqual(
      inMillimeters([OPEN_FIRST, BAY_BACK_WEST]),
    )
  })
})
