import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useFocusTrap } from './use-focus-trap'

afterEach(cleanup)

function Question() {
  const ref = useFocusTrap<HTMLDivElement>()
  return (
    <div ref={ref} role="dialog" aria-label="Question">
      <button type="button">Cancel</button>
      <button type="button">Discard</button>
    </div>
  )
}

function askedQuestion() {
  render(<Question />)
  const first = screen.getByRole('button', { name: 'Cancel' })
  expect(first).toHaveFocus()
  return first
}

// The trap answers Tab in the same key handler as the held Enter.
describe('Tab in a focus trap', () => {
  it('goes from the last button to the first', () => {
    const first = askedQuestion()
    const last = screen.getByRole('button', { name: 'Discard' })
    last.focus()

    const isDefaultAllowed = fireEvent.keyDown(last, { key: 'Tab' })

    expect(isDefaultAllowed).toBe(false)
    expect(first).toHaveFocus()
  })

  it('goes from the first button to the last with Shift', () => {
    const first = askedQuestion()

    const isDefaultAllowed = fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })

    expect(isDefaultAllowed).toBe(false)
    expect(screen.getByRole('button', { name: 'Discard' })).toHaveFocus()
  })
})

// The Enter that opened a dialog may still be held, and its repeats arrive on the first button.
describe('Enter on the first button of a focus trap', () => {
  it('presses nothing while it is held', () => {
    const first = askedQuestion()

    const isDefaultAllowed = fireEvent.keyDown(first, { key: 'Enter', repeat: true })

    expect(isDefaultAllowed).toBe(false)
  })

  it('keeps its default for a fresh press', () => {
    const first = askedQuestion()

    const isDefaultAllowed = fireEvent.keyDown(first, { key: 'Enter' })

    expect(isDefaultAllowed).toBe(true)
  })
})
