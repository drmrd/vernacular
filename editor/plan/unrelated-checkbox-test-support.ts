import { act, render, screen } from '@testing-library/react'
import { createElement } from 'react'

/**
 * Puts a checkbox of no tool, such as a layer or snap toggle, on the page and the keyboard focus on
 * it. The page does not hold one beside the tool options, so the test adds it.
 */
export function focusUnrelatedCheckbox(): HTMLElement {
  render(
    createElement('label', null, 'Scratch toggle', createElement('input', { type: 'checkbox' })),
  )
  const checkbox = screen.getByRole('checkbox', { name: 'Scratch toggle' })
  act(() => checkbox.focus())
  return checkbox
}
