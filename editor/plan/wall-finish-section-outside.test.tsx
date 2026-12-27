import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  exteriorRegionRef,
  surfaceKey,
  type OutdoorExtent,
  type ProjectCommand,
  type SurfaceRef,
} from '../../core'
import { DISTINCT_COLORS } from '../paint/cladding-values-fixtures-test-support'
import {
  OUTSIDE_LEFT,
  OUTSIDE_RIGHT,
  WHOLE_LEFT,
  WHOLE_RIGHT,
  option,
  optionNames,
  wallOnACladStory,
  pressedNames,
  previewedNames,
} from './wall-finish-section-outside-fixtures-test-support'
import { renderOutsideSection } from './wall-finish-section-outside-test-support'

afterEach(cleanup)

const OUTSIDE_LINE =
  'Outside is the face in the weather. A letter stands for a whole side of the wall.'
const BOTH_LINE = 'Outside A and Outside B are the two faces of the wall, both in the weather.'
const CHIP = DISTINCT_COLORS[0]!.name

const OTHER_WHOLE: SurfaceRef = { kind: 'wall-face', wallId: 'w2', side: 'right' }
const OTHER_OUTSIDE = exteriorRegionRef('w2', 'right')

type Extents = [OutdoorExtent, OutdoorExtent]

interface SwitchCase {
  extents: Extents
  names: string[]
  line: string | RegExp
}

describe('the options of the "Wall face" switch', () => {
  it.each<SwitchCase>([
    { extents: ['none', 'none'], names: ['A', 'B'], line: /two paintable faces/i },
    { extents: ['none', 'whole'], names: ['Outside', 'A'], line: OUTSIDE_LINE },
    { extents: ['none', 'part'], names: ['Outside', 'A', 'B'], line: OUTSIDE_LINE },
    { extents: ['whole', 'whole'], names: ['Outside A', 'Outside B'], line: BOTH_LINE },
    { extents: ['part', 'whole'], names: ['Outside A', 'Outside B', 'A'], line: OUTSIDE_LINE },
    { extents: ['whole', 'part'], names: ['Outside A', 'Outside B', 'B'], line: OUTSIDE_LINE },
    { extents: ['part', 'part'], names: ['Outside A', 'Outside B', 'A', 'B'], line: OUTSIDE_LINE },
    { extents: ['whole', 'none'], names: ['Outside', 'B'], line: OUTSIDE_LINE },
    { extents: ['part', 'none'], names: ['Outside', 'A', 'B'], line: OUTSIDE_LINE },
  ])('for sides outdoors $extents are $names', ({ extents, names, line }) => {
    renderOutsideSection({ outdoor: wallOnACladStory(...extents) })

    expect(optionNames()).toEqual(names)
    expect(screen.getByText(line)).toBeInTheDocument()
  })
})

interface ShownCase {
  extents: Extents
  /** What is active before the section shows. */
  what: string
  active: SurfaceRef | null
  pressed: string
  written: SurfaceRef
}

describe('the shown option and the surface that its controls write', () => {
  it.each<ShownCase>([
    {
      extents: ['none', 'whole'],
      what: 'nothing',
      active: null,
      pressed: 'Outside',
      written: OUTSIDE_RIGHT,
    },
    {
      extents: ['none', 'whole'],
      what: 'a side of another wall',
      active: OTHER_WHOLE,
      pressed: 'Outside',
      written: OUTSIDE_RIGHT,
    },
    {
      extents: ['whole', 'whole'],
      what: 'nothing',
      active: null,
      pressed: 'Outside A',
      written: OUTSIDE_LEFT,
    },
    {
      extents: ['part', 'whole'],
      what: 'the face of another wall',
      active: OTHER_OUTSIDE,
      pressed: 'Outside A',
      written: OUTSIDE_LEFT,
    },
    {
      extents: ['whole', 'none'],
      what: 'nothing',
      active: null,
      pressed: 'Outside',
      written: OUTSIDE_LEFT,
    },
    {
      extents: ['none', 'whole'],
      what: 'its outdoor face',
      active: OUTSIDE_RIGHT,
      pressed: 'Outside',
      written: OUTSIDE_RIGHT,
    },
    {
      extents: ['none', 'whole'],
      what: 'its whole left side',
      active: WHOLE_LEFT,
      pressed: 'A',
      written: WHOLE_LEFT,
    },
    {
      extents: ['part', 'part'],
      what: 'its whole right side',
      active: WHOLE_RIGHT,
      pressed: 'B',
      written: WHOLE_RIGHT,
    },
    {
      extents: ['part', 'part'],
      what: 'its left outdoor face',
      active: OUTSIDE_LEFT,
      pressed: 'Outside A',
      written: OUTSIDE_LEFT,
    },
  ])(
    'on sides outdoors $extents with $what active, is $pressed',
    async ({ extents, active, pressed, written }) => {
      const user = userEvent.setup()
      const { surfaces, dispatch } = renderOutsideSection({
        outdoor: wallOnACladStory(...extents),
        active,
      })

      expect(pressedNames()).toEqual([pressed])
      expect(surfaces.getActiveSurface()).toEqual(active)

      await user.click(screen.getByRole('button', { name: CHIP }))

      const command = dispatch.mock.calls[0]?.[0] as ProjectCommand<'paint/assign'>
      expect(command.params.key).toBe(surfaceKey(written))
    },
  )

  it.each<[string, SurfaceRef]>([
    ['Outside A', OUTSIDE_LEFT],
    ['Outside B', OUTSIDE_RIGHT],
    ['A', WHOLE_LEFT],
    ['B', WHOLE_RIGHT],
  ])('makes the surface of %s active on a click', async (name, surface) => {
    const user = userEvent.setup()
    const { surfaces } = renderOutsideSection({ outdoor: wallOnACladStory('part', 'part') })

    await user.click(option(name))

    expect(surfaces.getActiveSurface()).toEqual(surface)
    expect(pressedNames()).toEqual([name])
  })
})

interface MovedCase {
  from: string
  active: SurfaceRef
  /** Null for a wall with no outdoor face, which gets no `outdoor` prop. */
  extents: Extents | null
  pressed: string
  next: SurfaceRef
}

describe('an active surface that has no option now', () => {
  it.each<MovedCase>([
    {
      from: 'whole right side',
      active: WHOLE_RIGHT,
      extents: ['none', 'whole'],
      pressed: 'Outside',
      next: OUTSIDE_RIGHT,
    },
    {
      from: 'whole left side',
      active: WHOLE_LEFT,
      extents: ['whole', 'whole'],
      pressed: 'Outside A',
      next: OUTSIDE_LEFT,
    },
    {
      from: 'whole right side',
      active: WHOLE_RIGHT,
      extents: ['whole', 'whole'],
      pressed: 'Outside B',
      next: OUTSIDE_RIGHT,
    },
    {
      from: 'right outdoor face',
      active: OUTSIDE_RIGHT,
      extents: ['whole', 'none'],
      pressed: 'B',
      next: WHOLE_RIGHT,
    },
    {
      from: 'left outdoor face',
      active: OUTSIDE_LEFT,
      extents: null,
      pressed: 'A',
      next: WHOLE_LEFT,
    },
    {
      from: 'right outdoor face',
      active: OUTSIDE_RIGHT,
      extents: null,
      pressed: 'B',
      next: WHOLE_RIGHT,
    },
  ])(
    'moves from the $from to $pressed with sides outdoors $extents',
    ({ active, extents, pressed, next }) => {
      const outdoor = extents === null ? {} : { outdoor: wallOnACladStory(...extents) }

      const { surfaces } = renderOutsideSection({ ...outdoor, active })

      expect(pressedNames()).toEqual([pressed])
      expect(surfaces.getActiveSurface()).toEqual(next)
    },
  )
})

interface PreviewCase {
  extents: Extents
  active: SurfaceRef | null
  highlighted: SurfaceRef
  previewed: string
}

describe('the plan highlight of a wall with an outdoor face', () => {
  it('is the whole side for Outside, on mount and under the pointer', async () => {
    const user = userEvent.setup()
    const { surfaces } = renderOutsideSection({ outdoor: wallOnACladStory('none', 'whole') })
    expect(surfaces.getHighlightedSurface()).toEqual(WHOLE_RIGHT)

    await user.hover(option('A'))
    expect(surfaces.getHighlightedSurface()).toEqual(WHOLE_LEFT)

    await user.hover(option('Outside'))
    expect(surfaces.getHighlightedSurface()).toEqual(WHOLE_RIGHT)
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

  it.each<PreviewCase>([
    { extents: ['whole', 'whole'], active: null, highlighted: WHOLE_RIGHT, previewed: 'Outside B' },
    {
      extents: ['part', 'whole'],
      active: WHOLE_LEFT,
      highlighted: WHOLE_RIGHT,
      previewed: 'Outside B',
    },
    { extents: ['part', 'none'], active: null, highlighted: WHOLE_RIGHT, previewed: 'B' },
  ])(
    'from the plan, on sides outdoors $extents, previews $previewed',
    ({ extents, active, highlighted, previewed }) => {
      const { surfaces } = renderOutsideSection({ outdoor: wallOnACladStory(...extents), active })

      act(() => surfaces.highlight(highlighted))

      expect(previewedNames()).toEqual([previewed])
    },
  )
})
