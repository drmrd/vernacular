import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { exteriorRegionRef, type SurfaceRef, type SurfaceTreatment } from '../../../core'
import { HOUSE_FLOOR_ID } from '../../../core/bay/bay-house-test-support'
import { claddingOf, paintOf } from '../../paint/cladding-values-fixtures-test-support'
import {
  pressedScope,
  scopeOption,
} from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { inspect, storyProject } from './wall-inspector-live-test-support'

afterEach(cleanup)

const STORY: SurfaceRef = { kind: 'story-exterior', floorId: HOUSE_FLOOR_ID }
const SOUTH = exteriorRegionRef('south', 'right')
const NORTH = exteriorRegionRef('north', 'right')

const inClapboard = (ref: SurfaceRef): [SurfaceRef, SurfaceTreatment] => [
  ref,
  claddingOf('clapboard'),
]

interface TakeOffCase {
  button: string
  clad: SurfaceRef[]
  /** The option of "Applies to" that is pressed first, where the case needs one. */
  chooses?: string
  shown: string
  after: string
}

const CASES: TakeOffCase[] = [
  {
    button: "Use the story's cladding",
    clad: [STORY, SOUTH],
    shown: 'This wall',
    after: 'This wall',
  },
  {
    button: "Remove this wall's cladding",
    clad: [SOUTH],
    chooses: 'This wall',
    shown: 'This wall',
    after: 'This wall',
  },
  {
    button: "Remove this wall's cladding",
    clad: [SOUTH],
    shown: 'This wall',
    after: 'This story',
  },
  {
    button: "Remove the story's cladding",
    clad: [STORY],
    chooses: 'This story',
    shown: 'This story',
    after: 'This story',
  },
  {
    button: "Reset the walls to the story's cladding",
    clad: [STORY, NORTH],
    chooses: 'This story',
    shown: 'This story',
    after: 'This story',
  },
  {
    button: "Remove the walls' own cladding",
    clad: [NORTH],
    chooses: 'This story',
    shown: 'This story',
    after: 'This story',
  },
]

describe('a button of the wall inspector that takes a cladding off', () => {
  it.each(CASES)(
    'moves the focus from $button to $after, with $shown pressed before',
    async ({ button, clad, chooses, shown, after }) => {
      const user = userEvent.setup()
      const paint = paintOf(...clad.map(inClapboard))
      inspect('south', { ...storyProject(), paint })
      if (chooses !== undefined) await user.click(scopeOption(chooses))
      expect(pressedScope()).toEqual([shown])

      act(() => screen.getByRole('button', { name: button }).focus())
      await user.keyboard('{Enter}')

      expect(screen.queryByRole('button', { name: button })).not.toBeInTheDocument()
      expect(pressedScope()).toEqual([after])
      expect(scopeOption(after)).toHaveFocus()
    },
  )
})
