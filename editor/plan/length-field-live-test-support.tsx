import { screen, within } from '@testing-library/react'
import { DEFAULT_METRIC_PREFERENCES, type DispatchOutcome } from '../../core'
import { fieldOwner, renderOwnedField, typingUser } from './live-field-test-support'
import { LengthField } from './length-field'
import { APPLIED_OUTCOME, rejectedOutcome } from './rejected-outcome-test-support'

export const STORED_MM = 900
export const STORED_TEXT = '0.9'
export const REFUSED_MM = 50
export const REFUSAL_SENTENCE = 'Width must be at least 100 mm.'

const answer = (mm: number): DispatchOutcome =>
  mm === REFUSED_MM
    ? rejectedOutcome({
        rule: 'chimney/footprint-measure',
        message: REFUSAL_SENTENCE,
        detail: null,
      })
    : APPLIED_OUTCOME

/** A live metric length field on 900 mm unless told, whose owner refuses a width of 50 mm. */
export function renderLiveLengthField(storedMm = STORED_MM) {
  const owner = fieldOwner<number>(storedMm, answer)
  renderOwnedField(owner, (valueMm) => (
    <LengthField
      inputId="chimney-width"
      label="Width"
      valueMm={valueMm}
      preferences={DEFAULT_METRIC_PREFERENCES}
      onCommitMm={owner.send}
      liveEdit={owner.liveEdit}
    />
  ))
  const input = screen.getByRole<HTMLInputElement>('textbox', { name: 'Width' })
  const user = typingUser()
  const retype = async (text: string) => {
    await user.clear(input)
    await user.type(input, text)
  }
  const unitButton = (unit: string) =>
    within(screen.getByRole('group', { name: 'Width unit' })).getByRole('button', { name: unit })
  const sent = () => owner.send.mock.calls.map(([mm]) => mm)
  return { ...owner, input, user, retype, unitButton, sent }
}
