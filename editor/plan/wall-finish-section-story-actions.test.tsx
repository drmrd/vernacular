import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  CLEAR_SURFACE_PAINT,
  SET_SURFACE_ENTRIES,
  exteriorRegionRef,
  surfaceKey,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { claddingOf } from '../paint/cladding-values-fixtures-test-support'
import type { OutdoorWall } from './outdoor-wall'
import { outdoorWall } from './outdoor-wall-test-support'
import {
  OUTSIDE_LEFT,
  OUTSIDE_RIGHT,
  STORY,
  WHOLE_RIGHT,
  pressedScope,
  scopeOption,
} from './wall-finish-section-outside-fixtures-test-support'
import { renderOutsideSection } from './wall-finish-section-outside-test-support'

afterEach(cleanup)

const CLAPBOARD = claddingOf('clapboard')
const STUCCO = claddingOf('stucco')
const REMOVE = "Remove the story's cladding"
const APPLY = 'Apply to every story'
const RESET = 'Reset them'
const OWN_SENTENCE = /its own cladding|their own cladding/

const OTHER_WALL = exteriorRegionRef('w2', 'right')
const UPPER_STORY: SurfaceRef = { kind: 'story-exterior', floorId: 'upper' }
const ATTIC_STORY: SurfaceRef = { kind: 'story-exterior', floorId: 'attic' }

const paintOf = (...entries: [SurfaceRef, SurfaceTreatment][]) =>
  Object.fromEntries(entries.map(([ref, treatment]) => [surfaceKey(ref), treatment]))

const query = (name: string) => screen.queryByRole('button', { name })
const button = (name: string) => screen.getByRole('button', { name })

/** The section under "This story", of a wall whose story holds what `story` says. */
function renderStory(story: Partial<OutdoorWall['story']>, paint = paintOf([STORY, CLAPBOARD])) {
  const outdoor = outdoorWall({ story: { hasCladding: true, ...story } })
  return renderOutsideSection({ outdoor, active: STORY, paint })
}

describe('"Remove the story\'s cladding"', () => {
  it('clears the entry of the story', async () => {
    const user = userEvent.setup()
    const { dispatch, entry } = renderStory({})

    await user.click(button(REMOVE))

    expect(dispatch).toHaveBeenCalledOnce()
    expect(dispatch.mock.calls[0]?.[0]).toMatchObject({
      type: CLEAR_SURFACE_PAINT,
      params: { key: surfaceKey(STORY) },
    })
    expect(entry(STORY)).toBeUndefined()
    expect(query(REMOVE)).not.toBeInTheDocument()
  })

  it('is absent for a story with no entry, where "Apply to every story" is disabled', () => {
    renderStory({ otherFloorIds: ['upper'] }, paintOf())

    expect(button(APPLY)).toBeDisabled()
    expect(query(REMOVE)).not.toBeInTheDocument()
  })
})

describe('"Apply to every story"', () => {
  it('copies the entry of the story to each other story in one command', async () => {
    const user = userEvent.setup()
    const { dispatch, entry } = renderStory({ otherFloorIds: ['upper', 'attic'] })

    await user.click(button(APPLY))

    expect(dispatch).toHaveBeenCalledOnce()
    const command = dispatch.mock.calls[0]?.[0] as ProjectCommand<'paint/set-entries'>
    expect(command.type).toBe(SET_SURFACE_ENTRIES)
    expect(command.params.entries).toHaveLength(2)
    expect(command.params.entries).toEqual(
      expect.arrayContaining(
        [UPPER_STORY, ATTIC_STORY].map((story) => ({
          key: surfaceKey(story),
          treatment: CLAPBOARD,
        })),
      ),
    )
    expect(entry(STORY)).toEqual(CLAPBOARD)
  })

  it('is absent in a plan of one story', () => {
    renderStory({ otherFloorIds: [] })

    expect(button(REMOVE)).toBeInTheDocument()
    expect(query(APPLY)).not.toBeInTheDocument()
  })
})

describe('the walls with their own cladding', () => {
  it.each([
    [1, '1 wall has its own cladding.'],
    [3, '3 walls have their own cladding.'],
  ])('are counted, %i of them, beside "Reset them"', (ownCladdings, sentence) => {
    renderStory({ ownCladdings, ownCladdingRefs: [OUTSIDE_RIGHT] })

    expect(screen.getByText(sentence)).toBeInTheDocument()
    expect(button(RESET)).toBeInTheDocument()
  })

  it('are not named when the count is 0, though a face toward a room has one', () => {
    renderStory({ ownCladdings: 0, ownCladdingRefs: [OUTSIDE_LEFT] })

    expect(button(REMOVE)).toBeInTheDocument()
    expect(screen.queryByText(OWN_SENTENCE)).not.toBeInTheDocument()
    expect(query(RESET)).not.toBeInTheDocument()
  })

  it('are all reset in one command, those that are not drawn too', async () => {
    const user = userEvent.setup()
    const ownCladdingRefs = [OUTSIDE_RIGHT, OUTSIDE_LEFT, OTHER_WALL]
    const paint = paintOf(
      [STORY, CLAPBOARD],
      [WHOLE_RIGHT, STUCCO],
      ...ownCladdingRefs.map((ref): [SurfaceRef, SurfaceTreatment] => [ref, STUCCO]),
    )
    const { dispatch, entry } = renderStory({ ownCladdings: 2, ownCladdingRefs }, paint)

    await user.click(button(RESET))

    expect(dispatch).toHaveBeenCalledOnce()
    const command = dispatch.mock.calls[0]?.[0] as ProjectCommand<'paint/set-entries'>
    expect(command.type).toBe(SET_SURFACE_ENTRIES)
    expect(command.params.entries).toEqual(ownCladdingRefs.map((ref) => ({ key: surfaceKey(ref) })))
    expect(ownCladdingRefs.map(entry)).toEqual([undefined, undefined, undefined])
    expect(entry(STORY)).toEqual(CLAPBOARD)
    expect(entry(WHOLE_RIGHT)).toEqual(STUCCO)
  })
})

describe('the story actions', () => {
  it('are offered under "This story" alone', async () => {
    const user = userEvent.setup()
    renderStory({ ownCladdings: 1, ownCladdingRefs: [OTHER_WALL], otherFloorIds: ['upper'] })
    expect(pressedScope()).toEqual(['This story'])
    expect([REMOVE, APPLY, RESET].map((name) => query(name) !== null)).toEqual([true, true, true])

    await user.click(scopeOption('This wall'))

    expect([REMOVE, APPLY, RESET].map(query)).toEqual([null, null, null])
    expect(screen.queryByText(OWN_SENTENCE)).not.toBeInTheDocument()
  })
})
