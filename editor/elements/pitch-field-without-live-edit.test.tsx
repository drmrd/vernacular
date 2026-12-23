import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import {
  elapse,
  fieldOwner,
  installFakeClock,
  renderOwnedField,
  typingUser,
} from '../plan/live-field-test-support'
import { PitchField } from './pitch-field'

installFakeClock()

const LONG_IDLE_MS = 10_000

describe('a pitch field that is given no live edit', () => {
  it('sends nothing until Enter, however long the typing pauses, and keeps its text on Escape', async () => {
    const owner = fieldOwner<number>(0.5)
    renderOwnedField(owner, (pitch) => (
      <PitchField
        inputId="roof-pitch-sample"
        label="Pitch"
        pitch={pitch}
        units="imperial"
        onCommitPitch={owner.send}
      />
    ))
    const input = screen.getByRole('textbox', { name: 'Pitch' })
    const user = typingUser()

    await user.clear(input)
    await user.type(input, '9')
    elapse(LONG_IDLE_MS)
    await user.keyboard('{Escape}')
    expect(owner.send).not.toHaveBeenCalled()
    expect(input).toHaveValue('9')
    await user.keyboard('{Enter}')

    expect(owner.send).toHaveBeenCalledTimes(1)
    expect(owner.send).toHaveBeenCalledWith(0.75)
  })
})
