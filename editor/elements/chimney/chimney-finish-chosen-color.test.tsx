import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { chosenSwatches, distinctSwatches, renderStack } from './chimney-inspector-test-support'

afterEach(cleanup)

const [CHOSEN] = distinctSwatches()

type User = ReturnType<typeof userEvent.setup>

const PRESSES: [string, (user: User, swatch: HTMLElement) => Promise<void>][] = [
  ['a click', (user, swatch) => user.click(swatch)],
  [
    'the Enter key',
    async (user, swatch) => {
      swatch.focus()
      await user.keyboard('{Enter}')
    },
  ],
  [
    'the Space key',
    async (user, swatch) => {
      swatch.focus()
      await user.keyboard(' ')
    },
  ],
]

describe('the Finish section of a chimney stack, when the color it shows as chosen is pressed again', () => {
  it.each(PRESSES)(
    'changes nothing and makes no undo step with %s, so one undo takes the color off',
    async (_name, press) => {
      const user = userEvent.setup()
      const { session } = renderStack()
      await user.click(screen.getByRole('button', { name: CHOSEN.name }))
      expect(chosenSwatches()).toEqual([CHOSEN.name])
      const stored = session.getProject().paint

      await press(user, screen.getByRole('button', { name: CHOSEN.name }))

      expect(chosenSwatches()).toEqual([CHOSEN.name])
      expect(session.getProject().paint).toBe(stored)
      act(() => session.undo())
      expect(chosenSwatches()).toEqual([])
      expect(session.canUndo()).toBe(false)
    },
  )
})
