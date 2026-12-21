import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import {
  inMillimeters,
  liveRegionText,
  nudgeCandidateBy,
  press,
} from '../roof/roof-tool-plan-test-support'
import {
  addArmButton,
  ARM_ADDED,
  ARM_FIRST,
  ARM_SECOND,
  ARMED_SENTENCE,
  JOINED_CORNERS,
} from './porch-arm-tool-test-support'
import { activeToolName, mountSelectedPorch } from './porch-steps-test-support'
import { porchCorners } from './porch-tool-test-support'

type Activation = readonly [string, string]

const ENTER: Activation = ['Enter', '{Enter}']
const SPACE: Activation = ['Space', ' ']
const HELD_PRESSES = 4

// The far edge of the front porch is its longest open edge: 6000 mm from x = 1000 to x = 7000, at
// y = -2500, so its middle is (4000, -2500).
const LONGEST_OPEN_EDGE_MIDDLE = { x: 4000, y: -2500 }

function mountWithAddArmFocused() {
  const mounted = mountSelectedPorch()
  act(() => addArmButton().focus())
  return mounted
}

describe('"Add arm" activated from the keyboard', () => {
  it.each([ENTER, SPACE])(
    'arms the placement when %s presses it, and adds nothing',
    async (_name, keys) => {
      const { dispatched, storedPorch, porch } = mountWithAddArmFocused()

      await userEvent.keyboard(keys)

      expect(activeToolName()).toBe('Add arm')
      expect(liveRegionText()).toBe(ARMED_SENTENCE)
      expect(dispatched()).toEqual([])
      expect(storedPorch()).toStrictEqual(porch)
    },
  )

  it('moves the focus to the plan, onto the option of the selected porch', async () => {
    mountWithAddArmFocused()

    await userEvent.keyboard('{Enter}')

    expect(screen.getByRole('option', { name: /^Porch 1/ })).toHaveFocus()
  })

  it('starts the candidate corner at the middle of the longest open edge of the porch', async () => {
    const { candidate } = mountWithAddArmFocused()

    await userEvent.keyboard('{Enter}')

    expect(inMillimeters([candidate()!])).toEqual([LONGEST_OPEN_EDGE_MIDDLE])
  })

  it('sets the two corners of the arm with the arrow keys and Enter', async () => {
    const { dispatched, storedPorch, session } = mountWithAddArmFocused()
    await userEvent.keyboard('{Enter}')

    await nudgeCandidateBy(
      ARM_FIRST.x - LONGEST_OPEN_EDGE_MIDDLE.x,
      ARM_FIRST.y - LONGEST_OPEN_EDGE_MIDDLE.y,
    )
    await press('Enter')
    await nudgeCandidateBy(ARM_SECOND.x - ARM_FIRST.x, ARM_SECOND.y - ARM_FIRST.y)
    await press('Enter')

    expect(dispatched().map((command) => command.type)).toEqual(['floor/set-porch-outline'])
    expect(inMillimeters(porchCorners(storedPorch()!))).toEqual(inMillimeters([...JOINED_CORNERS]))
    expect(liveRegionText()).toBe(ARM_ADDED)
    expect(activeToolName()).toBe('Select')
    expect(session.canUndo()).toBe(true)
  })
})

/**
 * Holds Enter on the focused "Add arm" as a browser does: the first keydown and then `repeat` ones,
 * with the click that Enter makes on each keydown that no handler prevented.
 */
function holdEnterOnAddArm(presses: number): void {
  const button = addArmButton()
  for (let count = 0; count < presses; count += 1) {
    const unprevented = fireEvent.keyDown(button, { key: 'Enter', repeat: count > 0 })
    if (unprevented) fireEvent.click(button, { detail: 0 })
  }
  fireEvent.keyUp(button, { key: 'Enter' })
}

describe('a held Enter on "Add arm"', () => {
  it('arms the placement once and sets no corner, however long it is held', () => {
    const { dispatched, outlineCorners, candidate } = mountWithAddArmFocused()

    holdEnterOnAddArm(HELD_PRESSES)

    expect(activeToolName()).toBe('Add arm')
    expect(dispatched()).toEqual([])
    expect(outlineCorners()).toBeNull()
    expect(inMillimeters([candidate()!])).toEqual([LONGEST_OPEN_EDGE_MIDDLE])
  })
})
