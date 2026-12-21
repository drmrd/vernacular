import { screen, within } from '@testing-library/react'
import { expect } from 'vitest'

/**
 * Expects the form buttons to lie in one group with the name, so that assistive tech reads one
 * name for them: each button's nearest group is that group, and no group around it or inside it
 * lacks a name.
 */
export function expectFormButtonsInOneNamedGroup(name: string): void {
  const group = screen.getByRole('group', { name })
  const buttons = within(group).getAllByRole('button')
  for (const button of buttons) expect(button.closest('[role="group"]')).toBe(group)
  const groupsAroundOrInside = screen
    .getAllByRole('group')
    .filter((other) => other !== group && (other.contains(group) || group.contains(other)))
  for (const other of groupsAroundOrInside) expect(other).toHaveAccessibleName(/\S/)
}
