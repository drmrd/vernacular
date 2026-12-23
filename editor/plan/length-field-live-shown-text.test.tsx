import { describe, expect, it } from 'vitest'
import { elapse, installFakeClock } from './live-field-test-support'
import { REFUSAL_SENTENCE, renderLiveLengthField } from './length-field-live-test-support'
import { LIVE_ENTRY_PAUSE_MS } from './use-live-entry'

installFakeClock()

/** Shows as 0.805 m, which reads back as 805 mm. */
const STORED_FINER_THAN_SHOWN_MM = 804.8
const SHOWN_TEXT = '0.805'
const REFUSED_TEXT = '0.05'

describe('a live length field with the text that it shows for its stored length', () => {
  it('sends nothing when the text is typed again, at the pause or at Enter', async () => {
    const field = renderLiveLengthField(STORED_FINER_THAN_SHOWN_MM)

    await field.retype(SHOWN_TEXT)
    elapse(LIVE_ENTRY_PAUSE_MS)
    expect(field.sent()).toEqual([])
    await field.user.keyboard('{Enter}')

    expect(field.sent()).toEqual([])
    expect(field.current()).toBe(STORED_FINER_THAN_SHOWN_MM)
    expect(field.input).toHaveValue(SHOWN_TEXT)
  })

  it.each([
    { when: 'after a pause', settle: () => elapse(LIVE_ENTRY_PAUSE_MS) },
    { when: 'at Enter', settle: undefined },
  ])('drops the sentence of a refused length and sends nothing $when', async ({ settle }) => {
    const field = renderLiveLengthField(STORED_FINER_THAN_SHOWN_MM)
    await field.retype(REFUSED_TEXT)
    elapse(LIVE_ENTRY_PAUSE_MS)
    expect(field.input).toHaveAccessibleDescription(REFUSAL_SENTENCE)

    await field.retype(SHOWN_TEXT)
    if (settle) settle()
    else await field.user.keyboard('{Enter}')

    expect(field.sent()).toEqual([50])
    expect(field.input).not.toHaveAttribute('aria-invalid')
  })
})
