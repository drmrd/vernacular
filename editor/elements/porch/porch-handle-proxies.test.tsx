import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { PORCH_KIND_ID } from '../../../core'
import {
  focusHandle,
  HANDLE_SIDES,
  handleButton,
  handleButtons,
  handleName,
} from './porch-handle-keys-test-support'
import { clickAddSteps, mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

function porchProxy(): HTMLElement {
  return screen.getByRole('option', { name: 'Porch 1' })
}

describe('the proxies of the handles of the selected porch', () => {
  it('are eight buttons, named by compass side and the porch', () => {
    mountSelectedPorch()

    const names = handleButtons().map((button) => button.getAttribute('aria-label') ?? '')

    expect([...names].sort()).toEqual(HANDLE_SIDES.map(handleName).sort())
  })

  it('go when the porch is deselected', () => {
    const { selection } = mountSelectedPorch()
    expect(handleButtons()).toHaveLength(HANDLE_SIDES.length)

    act(() => selection.clear())

    expect(handleButtons()).toEqual([])
  })

  it('are not there while the placement of steps is armed', async () => {
    mountSelectedPorch()
    expect(handleButtons()).toHaveLength(HANDLE_SIDES.length)

    await clickAddSteps()

    expect(handleButtons()).toEqual([])
  })
})

describe('the proxies of the handles of the selected porch for a screen reader', () => {
  it('stand in one application element named by the porch, so that the arrow keys reach them', () => {
    mountSelectedPorch()

    const application = screen.getByRole('application', { name: 'Handles of Porch 1' })

    const inside = within(application).getAllByRole('button')
    expect(inside).toEqual(handleButtons())
    expect(inside).toHaveLength(HANDLE_SIDES.length)
  })

  it('are described by the keys that move them, on every button', () => {
    mountSelectedPorch()

    const buttons = handleButtons()

    expect(buttons).toHaveLength(HANDLE_SIDES.length)
    for (const button of buttons) {
      expect(button).toHaveAccessibleDescription('Arrow keys move it, with Shift by more')
    }
  })

  it('leave no application element when the porch is deselected', () => {
    const { selection } = mountSelectedPorch()

    act(() => selection.clear())

    expect(screen.queryByRole('application')).not.toBeInTheDocument()
  })
})

function focusedElement(): string {
  const focused = document.activeElement as HTMLElement
  return [focused.tagName, focused.getAttribute('role'), focused.getAttribute('aria-label')].join(
    ' ',
  )
}

/** Where the focus is after the key removes the porch, with the focus first on what `focus` gives. */
async function focusAfterRemoving(key: string, focus: () => void): Promise<string> {
  const { storedPorch } = mountSelectedPorch()
  act(focus)

  await userEvent.keyboard(`{${key}}`)

  expect(storedPorch()).toBeUndefined()
  const focused = focusedElement()
  cleanup()
  return focused
}

describe('Delete and Backspace on the proxy of a handle', () => {
  it.each(['Delete', 'Backspace'])(
    'remove the porch and leave the focus where %s on the proxy of the porch leaves it',
    async (key) => {
      const onThePorch = await focusAfterRemoving(key, () => porchProxy().focus())

      const onAHandle = await focusAfterRemoving(key, () => handleButton('North edge').focus())

      expect(onAHandle).toBe(onThePorch)
    },
  )
})

describe('Escape on the proxy of a handle', () => {
  it('returns the focus to the proxy of the porch, which stays selected', async () => {
    const { selection, porch, dispatched } = mountSelectedPorch()
    focusHandle('North edge')

    await userEvent.keyboard('{Escape}')

    expect(porchProxy()).toHaveFocus()
    expect(selection.getSelectedElements()).toEqual([{ kind: PORCH_KIND_ID, id: porch.id }])
    expect(dispatched()).toEqual([])
  })
})

describe('the tab order around the proxy of a selected porch', () => {
  it('runs from the porch proxy through its eight handles in order, and back', async () => {
    mountSelectedPorch()
    act(() => porchProxy().focus())

    const visited: number[] = []
    for (let step = 0; step < HANDLE_SIDES.length; step += 1) {
      await userEvent.tab()
      visited.push(handleButtons().indexOf(document.activeElement as HTMLElement))
    }

    expect(visited).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    for (let step = 0; step < HANDLE_SIDES.length; step += 1) {
      await userEvent.tab({ shift: true })
    }
    expect(porchProxy()).toHaveFocus()
    expect(handleButton('North edge')).toBeInTheDocument()
  })
})
