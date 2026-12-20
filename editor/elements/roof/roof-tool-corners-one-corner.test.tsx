import { describe, expect, it } from 'vitest'
import { BY_ENTER, BY_PRESS, ROOF_CORNERS, setCorners } from '../corner-tools-test-support'
import { OPEN_FIRST, OPEN_SECOND, TOO_FEW_CORNERS, inOrder } from './roof-tool-corners-test-support'
import { liveRegionText } from './roof-tool-plan-test-support'
import { planNotice } from './roof-tool-test-support'

describe('a second corner on the only one with the Roof tool in Corners', () => {
  it.each([BY_PRESS, BY_ENTER])(
    'tries to close the outline by $inputLabel, so it says three corners are needed and keeps the one',
    async (input) => {
      const mounted = await ROOF_CORNERS.mount()

      await setCorners(mounted, input, [OPEN_FIRST, OPEN_FIRST])

      expect(planNotice()).toBe(TOO_FEW_CORNERS)
      expect(liveRegionText()).toBe(TOO_FEW_CORNERS)
      expect(mounted.dispatched()).toEqual([])
      mounted.moveTo(OPEN_SECOND)
      expect(inOrder(mounted.outlineCorners() ?? [])).toEqual(inOrder([OPEN_FIRST, OPEN_SECOND]))
    },
  )
})
