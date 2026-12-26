import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { elapse, installFakeClock } from './live-field-test-support'
import { renderLiveLengthField, STORED_MM } from './length-field-live-test-support'
import { LIVE_ENTRY_PAUSE_MS } from './use-live-entry'

installFakeClock()

type Field = ReturnType<typeof renderLiveLengthField>

const ENDINGS = [
  { ending: 'Enter', end: (field: Field) => field.user.keyboard('{Enter}') },
  { ending: 'a blur', end: (field: Field) => field.user.tab() },
]

/** Types a value and lets the pause pass, so that the field has applied it. */
async function applyByPause(field: Field, text: string) {
  await field.retype(text)
  elapse(LIVE_ENTRY_PAUSE_MS)
}

describe.each(ENDINGS)('the end of a live edit of a length field by $ending', ({ end }) => {
  it('applies a value that is still held back, then commits once', async () => {
    const field = renderLiveLengthField()
    await field.retype('1.2')

    await end(field)

    expect(field.sent()).toEqual([1200])
    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)
    expect(field.send.mock.invocationCallOrder[0]).toBeLessThan(
      field.liveEdit.commit.mock.invocationCallOrder[0]!,
    )
    elapse(LIVE_ENTRY_PAUSE_MS)
    expect(field.sent()).toEqual([1200])
  })

  it('commits without sending a value that the pause has already applied', async () => {
    const field = renderLiveLengthField()
    await applyByPause(field, '1.2')

    await end(field)

    expect(field.sent()).toEqual([1200])
    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)
  })
})

describe('a live length field after its edit has ended', () => {
  it('keeps focus on Enter, shows the stored value, and has nothing more to commit', async () => {
    const field = renderLiveLengthField()
    await field.retype('2.50')

    await field.user.keyboard('{Enter}')

    expect(field.input).toHaveFocus()
    expect(field.input).toHaveValue('2.5')
    await field.user.keyboard('{Enter}')
    await field.user.tab()
    expect(field.sent()).toEqual([2500])
    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)
  })

  it('takes more typing as a new edit, with its own commit', async () => {
    const field = renderLiveLengthField()
    await field.retype('1.2{Enter}')

    await field.retype('1.5{Enter}')

    expect(field.sent()).toEqual([1200, 1500])
    expect(field.liveEdit.commit).toHaveBeenCalledTimes(2)
  })

  it('sends a value again in a new edit after the value was changed back elsewhere', async () => {
    const field = renderLiveLengthField()
    await field.retype('1.2{Enter}')
    field.changeElsewhere(STORED_MM)

    await field.retype('1.2')
    elapse(LIVE_ENTRY_PAUSE_MS)

    expect(field.sent()).toEqual([1200, 1200])
  })
})

describe('a live length field whose edit was undone elsewhere', () => {
  it.each(ENDINGS)('does not send the old value again on $ending', async ({ end }) => {
    const field = renderLiveLengthField()
    await applyByPause(field, '1.2')
    expect(field.sent()).toEqual([1200])
    field.changeElsewhere(STORED_MM)

    await end(field)

    expect(field.sent()).toEqual([1200])
    expect(field.current()).toBe(STORED_MM)
  })
})

describe('a press on the unit picker of a live length field', () => {
  it('applies the held-back value, ends the edit, and shows the value in the new unit', async () => {
    const field = renderLiveLengthField()
    await field.retype('1.2')

    await field.user.click(field.unitButton('cm'))

    expect(field.sent()).toEqual([1200])
    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('textbox', { name: 'Width' })).toHaveValue('120')
  })

  it('applies the held-back value and ends the edit at a press beside the buttons', async () => {
    const field = renderLiveLengthField()
    await field.retype('1.2')

    const picker = screen.getByRole('group', { name: 'Width unit' })
    await field.user.pointer({ keys: '[MouseLeft]', target: picker })

    expect(field.sent()).toEqual([1200])
    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)
  })

  it('ends an edit whose value the pause has applied, without sending it again', async () => {
    const field = renderLiveLengthField()
    await applyByPause(field, '1.2')

    await field.user.click(field.unitButton('cm'))
    await field.user.tab()

    expect(field.sent()).toEqual([1200])
    expect(field.liveEdit.commit).toHaveBeenCalledTimes(1)
    expect(field.input).toHaveValue('120')
  })
})
