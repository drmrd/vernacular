import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Bay } from '../../../core'
import {
  houseWithUpperFloor,
  southBay,
  UPPER_FLOOR_ID,
} from '../../../core/bay/bay-house-test-support'
import { renderElementInspector } from '../element-editor-test-support'
import { bayEditor } from './bay-editor'
import { BAY_REF, renderBayInspector, storedBay } from './bay-inspector-test-support'

afterEach(cleanup)

// The sentence is pinned here, as the sentences of the other rules are.
// A bay on an upper floor stands on the bay below it, so the label cannot say only the ground (spec 4).
const STANDING_BELOW_OR_ON_THE_GROUND = 'On the ground or a bay below'
const ORIEL_ON_THE_LOWEST_FLOOR = 'An oriel cannot stand on the lowest floor'

function supportField(): HTMLElement {
  return screen.getByLabelText('Support')
}

/** A bay on the south wall of the upper floor of a house of two stories. */
function renderBayOnTheUpperFloor(overrides: Partial<Bay> = {}) {
  const bay = southBay({ hostWallId: 'upper-south', ...overrides })
  const project = houseWithUpperFloor([bay])
  const { session } = renderElementInspector(bayEditor, {
    project,
    element: BAY_REF,
    activeFloorId: UPPER_FLOOR_ID,
  })
  const stored = () => session.getProject().floors[1]?.bays?.[0]
  return { session, stored, bay }
}

describe('the support field of a bay inspector', () => {
  it('offers a bay standing below or on the ground, and on brackets, and starts on the first for a bay with no support', () => {
    renderBayOnTheUpperFloor()

    expect(
      within(supportField())
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual([STANDING_BELOW_OR_ON_THE_GROUND, 'On brackets'])
    expect(supportField()).toHaveDisplayValue(STANDING_BELOW_OR_ON_THE_GROUND)
  })

  it('shows an oriel as on brackets', () => {
    renderBayOnTheUpperFloor({ support: 'bracket' })

    expect(supportField()).toHaveDisplayValue('On brackets')
  })

  it('stores brackets as the support of a bay on an upper floor, in one undo step', async () => {
    const { session, stored, bay } = renderBayOnTheUpperFloor()

    await userEvent.setup().selectOptions(supportField(), 'On brackets')

    expect(stored()).toEqual({ ...bay, support: 'bracket' })
    session.undo()
    expect(stored()).toEqual(bay)
  })

  it('removes the support of an oriel when the bay is put back on the ground', async () => {
    const { stored } = renderBayOnTheUpperFloor({ support: 'bracket' })

    await userEvent.setup().selectOptions(supportField(), STANDING_BELOW_OR_ON_THE_GROUND)

    expect(stored()).toEqual(southBay({ hostWallId: 'upper-south' }))
  })

  it('refuses brackets on the lowest floor, shows the message of the rule, and leaves the bay', async () => {
    const { session } = renderBayInspector()

    await userEvent.setup().selectOptions(supportField(), 'On brackets')

    expect(screen.getByText(ORIEL_ON_THE_LOWEST_FLOOR)).toBeInTheDocument()
    expect(storedBay(session)).toEqual(southBay())
    expect(session.canUndo()).toBe(false)
  })
})
