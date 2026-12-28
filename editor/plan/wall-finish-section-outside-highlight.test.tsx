import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { OutdoorExtent, SurfaceRef } from '../../core'
import { outdoorWall } from './outdoor-wall-test-support'
import {
  FLOOR_ID,
  OUTSIDE_LEFT,
  OUTSIDE_RIGHT,
  STORY,
  WHOLE_LEFT,
  WHOLE_RIGHT,
  option,
  scopeOption,
  wallOnACladStory,
  pressedNames,
  previewedNames,
} from './wall-finish-section-outside-fixtures-test-support'
import { renderOutsideSection } from './wall-finish-section-outside-test-support'

afterEach(cleanup)

type Extents = [OutdoorExtent, OutdoorExtent]

describe('the plan highlight of a wall with an outdoor face', () => {
  it('is the region for Outside, on mount and under the pointer', async () => {
    const user = userEvent.setup()
    const { surfaces } = renderOutsideSection({ outdoor: wallOnACladStory('none', 'whole') })
    expect(surfaces.getHighlightedSurface()).toEqual(OUTSIDE_RIGHT)

    await user.hover(option('A'))
    expect(surfaces.getHighlightedSurface()).toEqual(WHOLE_LEFT)

    await user.hover(option('Outside'))
    expect(surfaces.getHighlightedSurface()).toEqual(OUTSIDE_RIGHT)
  })

  it.each<[string, SurfaceRef]>([
    ['Outside A', OUTSIDE_LEFT],
    ['Outside B', OUTSIDE_RIGHT],
  ])('is the region of its side while %s is pressed from the keyboard', async (name, region) => {
    const user = userEvent.setup()
    const { surfaces } = renderOutsideSection({ outdoor: wallOnACladStory('whole', 'whole') })

    act(() => option(name).focus())
    await user.keyboard('{Enter}')

    expect(pressedNames()).toEqual([name])
    expect(surfaces.getHighlightedSurface()).toEqual(region)
  })

  it('is the region of the side it holds while the story is active', async () => {
    const user = userEvent.setup()
    const outdoor = wallOnACladStory('whole', 'whole')
    const { surfaces } = renderOutsideSection({ outdoor, active: STORY })
    expect(surfaces.getHighlightedSurface()).toEqual(OUTSIDE_LEFT)

    await user.click(option('Outside B'))
    await user.click(scopeOption('This story'))

    expect(surfaces.getActiveSurface()).toEqual(STORY)
    expect(surfaces.getHighlightedSurface()).toEqual(OUTSIDE_RIGHT)
  })

  it('is the region on a story with no cladding yet, where Outside writes the story', async () => {
    const user = userEvent.setup()
    const outdoor = outdoorWall({ floorId: FLOOR_ID })
    const { surfaces } = renderOutsideSection({ outdoor })
    expect(surfaces.getHighlightedSurface()).toEqual(OUTSIDE_RIGHT)

    await user.click(option('Outside'))

    expect(surfaces.getActiveSurface()).toEqual(STORY)
    expect(surfaces.getHighlightedSurface()).toEqual(OUTSIDE_RIGHT)
  })

  it('outlines the chip under the pointer, and none when that chip is the shown one', async () => {
    const user = userEvent.setup()
    const outdoor = wallOnACladStory('none', 'part')
    const { surfaces } = renderOutsideSection({ outdoor, active: WHOLE_LEFT })
    await user.hover(option('A'))
    expect(previewedNames()).toEqual([])

    await user.hover(option('B'))
    expect(previewedNames()).toEqual(['B'])
    expect(surfaces.getHighlightedSurface()).toEqual(WHOLE_RIGHT)

    await user.unhover(screen.getByRole('group', { name: 'Wall face' }))
    expect(previewedNames()).toEqual([])

    await user.click(option('B'))
    await user.hover(option('Outside'))
    expect(previewedNames()).toEqual(['Outside'])
  })
})

interface PreviewCase {
  extents: Extents
  active: SurfaceRef | null
  what: string
  highlighted: SurfaceRef
  previewed: string[]
}

describe('the chip that a highlight from the plan previews', () => {
  it.each<PreviewCase>([
    {
      extents: ['none', 'whole'],
      active: WHOLE_LEFT,
      what: 'the region of a side it does not show',
      highlighted: OUTSIDE_RIGHT,
      previewed: ['Outside'],
    },
    {
      extents: ['whole', 'whole'],
      active: null,
      what: 'the other face of a garden wall',
      highlighted: OUTSIDE_RIGHT,
      previewed: ['Outside B'],
    },
    {
      extents: ['part', 'part'],
      active: WHOLE_LEFT,
      what: 'the region of the side whose letter it shows',
      highlighted: OUTSIDE_LEFT,
      previewed: ['Outside A'],
    },
    {
      extents: ['part', 'none'],
      active: null,
      what: 'a whole side',
      highlighted: WHOLE_RIGHT,
      previewed: ['B'],
    },
    {
      extents: ['part', 'part'],
      active: null,
      what: 'the whole of the side whose Outside it shows',
      highlighted: WHOLE_LEFT,
      previewed: ['A'],
    },
    {
      extents: ['part', 'part'],
      active: null,
      what: 'a whole side that has an Outside option too',
      highlighted: WHOLE_RIGHT,
      previewed: ['B'],
    },
    {
      extents: ['none', 'whole'],
      active: null,
      what: 'the region it shows',
      highlighted: OUTSIDE_RIGHT,
      previewed: [],
    },
    {
      extents: ['part', 'part'],
      active: WHOLE_LEFT,
      what: 'the side it shows',
      highlighted: WHOLE_LEFT,
      previewed: [],
    },
  ])(
    'on sides outdoors $extents, for $what, is $previewed',
    ({ extents, active, highlighted, previewed }) => {
      const { surfaces } = renderOutsideSection({ outdoor: wallOnACladStory(...extents), active })

      act(() => surfaces.highlight(highlighted))

      expect(previewedNames()).toEqual(previewed)
    },
  )
})
