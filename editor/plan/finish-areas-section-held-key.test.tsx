import { cleanup, fireEvent } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { areaOf, DADO } from './finish-areas-section-fixtures-test-support'
import { renderAreas } from './finish-areas-section-test-support'
import { button } from './room-finish-section-test-support'

afterEach(cleanup)

// Removing a corner or an area gives the focus to a button beside it, which the repeats of a held
// Enter would press as well. The browser presses a button on each keydown that it may act on.
describe('an Enter held down in the list of areas', () => {
  it.each(['Remove Dado', 'Move Dado up', 'Add an area'])('presses "%s" once', (name) => {
    renderAreas({ areas: [areaOf('frieze', 'Picture rail'), DADO] })

    const isFirstLetThrough = fireEvent.keyDown(button(name), { key: 'Enter', repeat: false })
    const isRepeatLetThrough = fireEvent.keyDown(button(name), { key: 'Enter', repeat: true })

    expect(isFirstLetThrough).toBe(true)
    expect(isRepeatLetThrough).toBe(false)
  })

  it('leaves a held arrow to the control that has the focus', () => {
    renderAreas({ areas: [DADO] })

    expect(fireEvent.keyDown(button('Dado'), { key: 'ArrowDown', repeat: true })).toBe(true)
  })
})
