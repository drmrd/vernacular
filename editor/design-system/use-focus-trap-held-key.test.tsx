import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useFocusTrap } from './use-focus-trap'
import { pressesAtTheWindow } from './window-keys-test-support'

// The window outlives each test, so no test leaves a key held for the next one.
afterEach(() => {
  fireEvent.keyUp(document.body, { key: 'Enter' })
  fireEvent.keyUp(document.body, { key: 'Escape' })
  cleanup()
})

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

function ClosableQuestion({ onClose }: { onClose: () => void }) {
  const ref = useFocusTrap<HTMLDivElement>()
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label="Question"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
    >
      <button type="button" onClick={onClose}>
        Cancel
      </button>
    </div>
  )
}

function Opener() {
  const [isAsking, setIsAsking] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setIsAsking(true)}>
        Ask
      </button>
      {isAsking && <ClosableQuestion onClose={() => setIsAsking(false)} />}
    </>
  )
}

/** Closes the dialog with a key that is still down afterwards. */
async function closedWithAHeld(key: 'Enter' | 'Escape') {
  const user = userEvent.setup()
  render(<Opener />)
  const opener = screen.getByRole('button', { name: 'Ask' })
  await user.click(opener)
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  await user.keyboard(`{${key}>}`)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(opener).toHaveFocus()
  return { user, opener }
}

// user-event never marks a keydown as a repeat, so the repeats are fired by hand.
const repeatOn = (target: HTMLElement, key: string) =>
  fireEvent.keyDown(target, { key, repeat: true })

const closingKeys = ['Enter', 'Escape'] as const

describe('the key that closed a focus trap, while it is held', () => {
  it('does not press the opener again after Enter on Cancel', async () => {
    const { opener } = await closedWithAHeld('Enter')

    expect([repeatOn(opener, 'Enter'), repeatOn(opener, 'Enter')]).toEqual([false, false])
  })

  it('is not heard at the window after Escape', async () => {
    const { opener } = await closedWithAHeld('Escape')
    const heard = pressesAtTheWindow('Escape')

    repeatOn(opener, 'Escape')
    repeatOn(opener, 'Escape')

    expect(heard).not.toHaveBeenCalled()
  })

  it('holds back the repeats of no other key', async () => {
    const { opener } = await closedWithAHeld('Escape')
    const heard = pressesAtTheWindow('ArrowRight')

    expect(repeatOn(opener, 'ArrowRight')).toBe(true)
    expect(heard).toHaveBeenCalledTimes(1)
  })

  // A dialog can disable the control that has the focus, which leaves the focus on the body.
  it('is not heard at the window after a repeat of an Escape from the body closed it', async () => {
    const user = userEvent.setup()
    render(<Opener />)
    const opener = screen.getByRole('button', { name: 'Ask' })
    await user.click(opener)
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    cancel.blur()
    expect(document.body).toHaveFocus()
    await user.keyboard('{Escape>}')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(cancel).toHaveFocus()
    repeatOn(cancel, 'Escape')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(opener).toHaveFocus()
    const heard = pressesAtTheWindow('Escape')

    repeatOn(opener, 'Escape')

    expect(heard).not.toHaveBeenCalled()
  })

  it.each(closingKeys)('lets %s act again once it is released', async (key) => {
    const { user, opener } = await closedWithAHeld(key)
    const heard = pressesAtTheWindow(key)

    await user.keyboard(`{/${key}}`)

    expect(repeatOn(opener, key)).toBe(true)
    expect(heard).toHaveBeenCalledTimes(1)
  })

  it.each(closingKeys)('lets %s act again at a fresh press without a release', async (key) => {
    const { opener } = await closedWithAHeld(key)
    const heard = pressesAtTheWindow(key)

    expect(fireEvent.keyDown(opener, { key })).toBe(true)
    expect(repeatOn(opener, key)).toBe(true)
    expect(heard).toHaveBeenCalledTimes(2)
  })
})
