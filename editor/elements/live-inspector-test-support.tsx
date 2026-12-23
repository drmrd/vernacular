import { screen, within } from '@testing-library/react'
import { expect } from 'vitest'
import type { EditorSession } from '../../bridge'
import { BUILTIN_ELEMENT_KINDS, type ElementRef, type Project } from '../../core'
import { createEditorSession } from '../../session/testing'
import { elapse, typingUser } from '../plan/live-field-test-support'
import { LIVE_ENTRY_PAUSE_MS } from '../plan/use-live-entry'
import { singleSelectedElement } from './selected-element'

/** The scene nodes of the element as the session shows them now. */
export function sceneNodesOf(session: EditorSession, element: ElementRef) {
  const graph = session.getSceneGraph()
  return singleSelectedElement([element], graph, BUILTIN_ELEMENT_KINDS)?.nodes ?? []
}

/** The scene nodes that the element has in the project. */
export function sceneNodesFor(project: Project, element: ElementRef) {
  return sceneNodesOf(createEditorSession(project), element)
}

export function pause(): void {
  elapse(LIVE_ENTRY_PAUSE_MS)
}

export function textField(
  label: string,
  scope: Pick<typeof screen, 'getByLabelText'> = screen,
): HTMLInputElement {
  return scope.getByLabelText<HTMLInputElement>(label)
}

export async function retype(input: HTMLInputElement, text: string): Promise<void> {
  const user = typingUser()
  await user.clear(input)
  await user.type(input, text)
}

/** Replaces the text of the field, then lets the typing rest. */
export async function typeAndPause(input: HTMLInputElement, text: string): Promise<void> {
  await retype(input, text)
  pause()
}

export async function press(key: '{Enter}' | '{Escape}'): Promise<void> {
  await typingUser().keyboard(key)
}

/** Chooses the unit in the picker of the length field with the label. */
export async function chooseUnit(label: string, unit: string): Promise<void> {
  const picker = screen.getByRole('group', { name: `${label} unit` })
  await typingUser().click(within(picker).getByRole('button', { name: unit }))
}

const TWELVE = 12
const TWELVE_HUNDRED = 1200

/** Types 1, 12, and then 1200 into the field, resting after each. */
export async function typeThroughToTwelveHundred(
  input: HTMLInputElement,
  stored: () => number | undefined,
): Promise<void> {
  const user = typingUser()
  await user.clear(input)
  for (const [keys, value] of [
    ['1', 1],
    ['2', TWELVE],
    ['00', TWELVE_HUNDRED],
  ] as const) {
    await user.type(input, keys)
    pause()
    expect(stored()).toBe(value)
  }
}

/** Expects the sentence under the field, marked invalid and announced in the role given. */
export function expectRefusal(
  input: HTMLInputElement,
  sentence: string,
  role: 'status' | 'alert',
): void {
  expect(input).toHaveAccessibleDescription(sentence)
  expect(input).toHaveAttribute('aria-invalid', 'true')
  expect(screen.getByText(sentence)).toHaveAttribute('role', role)
}
