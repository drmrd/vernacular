import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { southBay } from '../../../core/bay/bay-house-test-support'
import { renderBayInspector, storedBay } from './bay-inspector-test-support'

afterEach(cleanup)

const LINK = 'Keep side angles equal'

// The left side of a bay on the negative side of its wall is the one at the end of the wall, and
// on the positive side it is the one at the start.
describe('the link of the side angles of a bay inspector', () => {
  it.each([
    { side: 'negative', left: 60, bay: southBay({ endSideAngle: 60 }), linked: { sideAngle: 60 } },
    {
      side: 'positive',
      left: 45,
      bay: southBay({ side: 'positive', endSideAngle: 60 }),
      linked: { side: 'positive', sideAngle: 45 },
    },
  ] as const)(
    'gives both sides the angle of the left side, $left degrees, when it is switched on for a bay on the $side side',
    async ({ bay, linked }) => {
      const { session } = renderBayInspector(bay)

      await userEvent.setup().click(screen.getByLabelText(LINK))

      expect(storedBay(session)).toEqual(southBay(linked))
      expect(screen.getByLabelText(LINK)).toBeChecked()
    },
  )
})
