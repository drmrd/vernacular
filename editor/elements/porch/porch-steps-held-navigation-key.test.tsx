import { act, cleanup, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { addStepsButton, mountSelectedPorch } from './porch-steps-test-support'

afterEach(cleanup)

const NAVIGATION_KEYS = ['Tab', 'ArrowDown', 'PageDown'] as const

describe('a held navigation key on "Add steps"', () => {
  it.each(NAVIGATION_KEYS)('does not stop the browser from acting on each repeat of %s', (key) => {
    mountSelectedPorch()
    const button = addStepsButton()
    act(() => button.focus())

    const firstWentThrough = fireEvent.keyDown(button, { key, repeat: false })
    const repeatWentThrough = fireEvent.keyDown(button, { key, repeat: true })

    expect(firstWentThrough).toBe(true)
    expect(repeatWentThrough).toBe(true)
  })
})
