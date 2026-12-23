import { fireEvent } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { elapse, installFakeClock } from './live-field-test-support'
import { renderLiveLengthField, STORED_MM, STORED_TEXT } from './length-field-live-test-support'
import { LIVE_ENTRY_PAUSE_MS } from './use-live-entry'

installFakeClock()

// Some engines report a key of a composition as key code 229 instead of isComposing.
const COMPOSITION_KEY_CODE = 229

/** A live field that has applied 1.2 m and still has its edit open. */
async function fieldWithOneValueApplied() {
  const field = renderLiveLengthField()
  await field.retype('1.2')
  elapse(LIVE_ENTRY_PAUSE_MS)
  expect(field.sent()).toEqual([1200])
  return field
}

describe('Escape in a live length field with an applied value', () => {
  it('cancels the edit, shows the value from before it, and keeps focus', async () => {
    const field = await fieldWithOneValueApplied()

    await field.user.keyboard('{Escape}')

    expect(field.liveEdit.cancel).toHaveBeenCalledTimes(1)
    expect(field.liveEdit.commit).not.toHaveBeenCalled()
    expect(field.input).toHaveValue(STORED_TEXT)
    expect(field.input).toHaveFocus()
  })

  it('leaves nothing for a blur to send or commit', async () => {
    const field = await fieldWithOneValueApplied()

    await field.user.keyboard('{Escape}')
    await field.user.tab()

    expect(field.sent()).toEqual([1200])
    expect(field.liveEdit.commit).not.toHaveBeenCalled()
    expect(field.current()).toBe(STORED_MM)
  })

  it('takes the same value again when it is typed once more', async () => {
    const field = await fieldWithOneValueApplied()
    await field.user.keyboard('{Escape}')

    await field.retype('1.2')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(field.sent()).toEqual([1200, 1200])
  })
})

describe('Escape in a live length field with a value still held back', () => {
  it('drops that value and shows the stored one', async () => {
    const field = renderLiveLengthField()
    await field.retype('1.2')

    await field.user.keyboard('{Escape}')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(field.sent()).toEqual([])
    expect(field.input).toHaveValue(STORED_TEXT)
    expect(field.input).toHaveFocus()
  })
})

describe('Escape that is not for a live edit', () => {
  it('does nothing in an untouched field, which still applies what is typed next', async () => {
    const field = renderLiveLengthField()

    await field.user.click(field.input)
    await field.user.keyboard('{Escape}')
    expect(field.liveEdit.cancel).not.toHaveBeenCalled()
    expect(field.liveEdit.commit).not.toHaveBeenCalled()
    expect(field.input).toHaveValue(STORED_TEXT)
    await field.retype('1.2')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(field.sent()).toEqual([1200])
  })

  it('does nothing after Enter has committed the edit', async () => {
    const field = renderLiveLengthField()
    await field.retype('1.2{Enter}')
    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)

    await field.user.keyboard('{Escape}')

    expect(field.liveEdit.cancel).not.toHaveBeenCalled()
    expect(field.current()).toBe(1200)
  })

  it.each([
    { mark: 'marked as composing', init: { isComposing: true } },
    { mark: 'with the legacy composition key code', init: { keyCode: COMPOSITION_KEY_CODE } },
  ])('is left to the input method when it is $mark', async ({ init }) => {
    const field = await fieldWithOneValueApplied()

    fireEvent.keyDown(field.input, { key: 'Escape', ...init })

    expect(field.liveEdit.cancel).not.toHaveBeenCalled()
    expect(field.input).toHaveValue('1.2')
  })
})
