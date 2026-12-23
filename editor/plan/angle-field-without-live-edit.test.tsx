import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AngleField } from './angle-field'
import { DEG_TO_RAD } from './angles'
import {
  elapse,
  fieldOwner,
  installFakeClock,
  renderOwnedField,
  typingUser,
} from './live-field-test-support'

installFakeClock()

const LONG_IDLE_MS = 10_000

describe('an angle field that is given no live edit', () => {
  it('sends nothing until Enter, however long the typing pauses, and keeps its text on Escape', async () => {
    const owner = fieldOwner<number>(90 * DEG_TO_RAD)
    renderOwnedField(owner, (rotation) => (
      <AngleField inputId="stair-angle-s1" rotation={rotation} onCommit={owner.send} />
    ))
    const input = screen.getByRole('textbox', { name: 'Angle (deg)' })
    const user = typingUser()

    await user.clear(input)
    await user.type(input, '45')
    elapse(LONG_IDLE_MS)
    await user.keyboard('{Escape}')
    expect(owner.send).not.toHaveBeenCalled()
    expect(input).toHaveValue('45')
    await user.keyboard('{Enter}')

    expect(owner.send).toHaveBeenCalledTimes(1)
    expect(owner.send).toHaveBeenCalledWith(45 * DEG_TO_RAD)
  })
})
