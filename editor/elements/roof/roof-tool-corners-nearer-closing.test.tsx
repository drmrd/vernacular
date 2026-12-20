import { describe, expect, it } from 'vitest'
import { mountInCorners, pressAll } from './roof-tool-corners-test-support'
import { planNotice } from './roof-tool-test-support'

const TOO_FEW_CORNERS = 'A roof needs at least three corners'
// Open ground east of the house, where nothing snaps.
const FIRST = { x: 10000, y: 1000 }
const LAST = { x: 10000, y: 1200 }
// Within the catch radius of both corners, 110 mm from the first and 90 mm from the last.
const NEAR_BOTH = { x: 10000, y: 1110 }

describe('a press in Corners within the catch radius of both the first and the last corner', () => {
  it('closes the outline on the nearer one, the last corner', async () => {
    const mounted = await mountInCorners()
    pressAll(mounted, [FIRST, LAST])

    mounted.pressAt(NEAR_BOTH)

    expect(planNotice()).toBe(TOO_FEW_CORNERS)
    expect(mounted.candidate()).toEqual(LAST)
  })
})
