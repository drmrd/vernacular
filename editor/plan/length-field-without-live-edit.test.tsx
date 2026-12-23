import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DEFAULT_METRIC_PREFERENCES } from '../../core'
import {
  elapse,
  fieldOwner,
  installFakeClock,
  renderOwnedField,
  typingUser,
} from './live-field-test-support'
import { LengthField } from './length-field'

installFakeClock()

const LONG_IDLE_MS = 10_000

function setUpWidth() {
  const owner = fieldOwner(900)
  renderOwnedField(owner, (valueMm) => (
    <LengthField
      inputId="opening-width-o1"
      label="Width"
      valueMm={valueMm}
      preferences={DEFAULT_METRIC_PREFERENCES}
      onCommitMm={owner.send}
    />
  ))
  return { owner, input: screen.getByRole('textbox', { name: 'Width' }), user: typingUser() }
}

describe('a length field that is given no live edit', () => {
  it('sends nothing until Enter, however long the typing pauses, and keeps its text on Escape', async () => {
    const { owner, input, user } = setUpWidth()

    await user.clear(input)
    await user.type(input, '1.2')
    elapse(LONG_IDLE_MS)
    await user.keyboard('{Escape}')
    expect(owner.send).not.toHaveBeenCalled()
    expect(input).toHaveValue('1.2')
    await user.keyboard('{Enter}')

    expect(owner.send).toHaveBeenCalledTimes(1)
    expect(owner.send).toHaveBeenCalledWith(1200)
  })

  it('shows a typed length in the unit that is pressed before Enter, and sends nothing', async () => {
    const { owner, input, user } = setUpWidth()

    await user.clear(input)
    await user.type(input, '1.2')
    await user.click(screen.getByRole('button', { name: 'cm' }))

    expect(input).toHaveValue('120')
    expect(owner.send).not.toHaveBeenCalled()
  })
})
