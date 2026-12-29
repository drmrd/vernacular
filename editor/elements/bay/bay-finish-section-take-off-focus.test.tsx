import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import type { SurfaceRef, SurfaceTreatment } from '../../../core'
import { claddingOf, paintOf } from '../../paint/cladding-values-fixtures-test-support'
import {
  pressedScope,
  scopeOption,
} from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { RIGHT, STORY, outsideOf, renderSelected } from './bay-finish-section-test-support'

afterEach(cleanup)

const inClapboard = (ref: SurfaceRef): [SurfaceRef, SurfaceTreatment] => [
  ref,
  claddingOf('clapboard'),
]

const CASES = [
  { button: "Use the story's cladding", clad: [STORY, outsideOf(RIGHT)] },
  { button: "Remove this facet's cladding", clad: [outsideOf(RIGHT)] },
]

describe('a button of the bay inspector that takes a cladding off', () => {
  it.each(CASES)('moves the focus from $button to "This facet"', async ({ button, clad }) => {
    const user = userEvent.setup()
    renderSelected(paintOf(...clad.map(inClapboard)))
    expect(pressedScope()).toEqual(['This facet'])

    act(() => screen.getByRole('button', { name: button }).focus())
    await user.keyboard('{Enter}')

    expect(screen.queryByRole('button', { name: button })).not.toBeInTheDocument()
    expect(pressedScope()).toEqual(['This facet'])
    expect(scopeOption('This facet')).toHaveFocus()
  })
})
