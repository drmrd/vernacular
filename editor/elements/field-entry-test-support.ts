// editor/elements/field-entry-test-support.ts
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

/** Clears the field with the label, types the text, and presses Enter. */
export async function typeInto(label: string, text: string): Promise<void> {
  const user = userEvent.setup()
  const input = screen.getByLabelText(label)
  await user.clear(input)
  await user.type(input, `${text}{Enter}`)
}

/** Focuses the field with the label and presses Enter without changing its text. */
export async function pressEnterIn(label: string): Promise<void> {
  const user = userEvent.setup()
  await user.click(screen.getByLabelText(label))
  await user.keyboard('{Enter}')
}
