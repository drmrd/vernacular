import { act, fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import type { Point } from '../../../core'
import { liveRegionText, mountArmed, press, stackAround } from './chimney-tool-test-support'

const OPEN_FLOOR: Point = { x: 2000, y: 3000 }

const HELD_KEYS: ReadonlyArray<readonly [string, KeyboardEventInit]> = [
  ['Meta', { metaKey: true }],
  ['Control', { ctrlKey: true }],
  ['Alt', { altKey: true }],
]

const fieldsOfTheTest: HTMLElement[] = []

afterEach(() => {
  fieldsOfTheTest.splice(0).forEach((field) => field.remove())
})

/** Puts an element on the page and moves focus to it, as a user's click or Tab would. */
function focusedElement(tag: 'input' | 'button'): HTMLElement {
  const element = document.createElement(tag)
  document.body.append(element)
  fieldsOfTheTest.push(element)
  act(() => element.focus())
  return element
}

describe('R with the Chimney tool when it is not the tool key', () => {
  it.each(HELD_KEYS)(
    'does nothing while %s is held: the ghost stays unturned and nothing is said',
    async (_name, modifiers) => {
      const { moveTo, pressAt, ghostCorners, chimneys } = await mountArmed()
      moveTo(OPEN_FLOOR)
      const saidBefore = liveRegionText()

      await press('r', 1, modifiers)

      expect(ghostCorners()).toEqual(stackAround(OPEN_FLOOR))
      expect(liveRegionText()).toBe(saidBefore)
      pressAt(OPEN_FLOOR)
      expect(chimneys()).toHaveLength(1)
      expect(chimneys()[0]!.rotation).toBe(0)
    },
  )

  it('does nothing while focus is in a text field: the ghost stays unturned and nothing is said', async () => {
    const { moveTo, pressAt, ghostCorners, chimneys } = await mountArmed()
    moveTo(OPEN_FLOOR)
    const saidBefore = liveRegionText()
    const field = focusedElement('input')

    fireEvent.keyDown(field, { key: 'r', bubbles: true })

    expect(ghostCorners()).toEqual(stackAround(OPEN_FLOOR))
    expect(liveRegionText()).toBe(saidBefore)
    pressAt(OPEN_FLOOR)
    expect(chimneys()[0]!.rotation).toBe(0)
  })
})

describe('the rotation that the Chimney tool holds', () => {
  it('starts at 0 each time the tool is chosen again', async () => {
    const { pressAt, chimneys } = await mountArmed()
    await press('r')
    await userEvent.click(screen.getByRole('radio', { name: 'Select' }))
    await userEvent.click(screen.getByRole('radio', { name: 'Chimney' }))
    act(() => (document.activeElement as HTMLElement).blur())

    pressAt(OPEN_FLOOR)

    expect(chimneys()).toHaveLength(1)
    expect(chimneys()[0]!.rotation).toBe(0)
  })

  it('is told through the same live regions as before, with no new one for R', async () => {
    const { moveTo } = await mountArmed()
    moveTo(OPEN_FLOOR)
    const regionsBefore = document.querySelectorAll('[aria-live], [role="status"]').length

    await press('r')

    expect(document.querySelectorAll('[aria-live], [role="status"]')).toHaveLength(regionsBefore)
  })
})
