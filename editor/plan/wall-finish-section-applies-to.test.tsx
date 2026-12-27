import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CLEAR_SURFACE_PAINT, solidTreatment, surfaceKey, type SurfaceRef } from '../../core'
import {
  DISTINCT_COLORS,
  claddingOf,
  paintOf,
} from '../paint/cladding-values-fixtures-test-support'
import { outdoorWall } from './outdoor-wall-test-support'
import {
  OUTSIDE_RIGHT,
  SAMPLE,
  STORY,
  WHOLE_LEFT,
  WHOLE_RIGHT,
  option,
  pressedNames,
  pressedScope,
  scopeNames,
  scopeOption,
} from './wall-finish-section-outside-fixtures-test-support'
import { renderOutsideSection } from './wall-finish-section-outside-test-support'

afterEach(cleanup)

const CHIP = DISTINCT_COLORS[0]!
const OLD = DISTINCT_COLORS[1]!
const CLAPBOARD = claddingOf('clapboard')
const STUCCO = claddingOf('stucco')
const OLD_COLOR = solidTreatment(OLD.color, 'matte')

const BARE = outdoorWall()
const CLAD = outdoorWall({ story: { hasCladding: true } })
const GARDEN_EXTENTS = { left: 'whole', right: 'whole' } as const
const CLAD_GARDEN = outdoorWall({ extents: GARDEN_EXTENTS, story: { hasCladding: true } })
const BARE_GARDEN = outdoorWall({ extents: GARDEN_EXTENTS })

const LINE = 'This side shows the cladding of its story.'
const USE_STORY = "Use the story's cladding"

const group = (name: string) => screen.getByRole('group', { name })
const scopeGroup = () => screen.queryByRole('group', { name: 'Applies to' })

/** The elements stand in the document in the order given. */
function expectInOrder(elements: Element[]): void {
  const all = Array.from(document.querySelectorAll('*'))
  const places = elements.map((element) => all.indexOf(element))
  expect(places).toEqual([...places].sort((first, second) => first - second))
}

describe('the "Applies to" switch', () => {
  it('is the first control under Outside and offers the story and the wall', () => {
    renderOutsideSection({ outdoor: CLAD })

    expect(scopeNames()).toEqual(['This story', 'This wall'])
    expectInOrder([group('Wall face'), group('Applies to'), group('Cladding')])
  })

  it.each<[string, SurfaceRef]>([
    ['This story', STORY],
    ['This wall', OUTSIDE_RIGHT],
  ])('shows %s for the active surface of that kind', (name, active) => {
    const { surfaces } = renderOutsideSection({ outdoor: CLAD, active })

    expect(pressedScope()).toEqual([name])
    expect(pressedNames()).toEqual(['Outside'])
    expect(surfaces.getActiveSurface()).toEqual(active)
  })

  it.each<[string, SurfaceRef, SurfaceRef]>([
    ['This wall', STORY, OUTSIDE_RIGHT],
    ['This story', OUTSIDE_RIGHT, STORY],
  ])('makes the surface of %s active on a click', async (name, active, next) => {
    const user = userEvent.setup()
    const { surfaces } = renderOutsideSection({ outdoor: CLAD, active })

    await user.click(scopeOption(name))

    expect(surfaces.getActiveSurface()).toEqual(next)
    expect(pressedScope()).toEqual([name])
  })

  it('is absent under a letter', async () => {
    const user = userEvent.setup()
    renderOutsideSection({ outdoor: CLAD })
    expect(scopeGroup()).toBeInTheDocument()

    await user.click(option('A'))

    expect(scopeGroup()).not.toBeInTheDocument()
  })
})

const STORIES = [
  { what: 'a bare story', outdoor: BARE, surface: STORY, scope: 'This story' },
  { what: 'a clad story', outdoor: CLAD, surface: OUTSIDE_RIGHT, scope: 'This wall' },
]

describe('the surface that Outside stands for', () => {
  it.each(STORIES)('on a click, on $what, is that of $scope', async (row) => {
    const user = userEvent.setup()
    const { surfaces } = renderOutsideSection({ outdoor: row.outdoor, active: WHOLE_LEFT })

    await user.click(option('Outside'))

    expect(surfaces.getActiveSurface()).toEqual(row.surface)
    expect(pressedScope()).toEqual([row.scope])
  })

  it.each(STORIES)('with nothing active, on $what, is written by the controls', async (row) => {
    const user = userEvent.setup()
    const { surfaces, dispatch, entry } = renderOutsideSection({ outdoor: row.outdoor })
    expect(pressedScope()).toEqual([row.scope])
    expect(surfaces.getActiveSurface()).toBeNull()

    await user.click(screen.getByRole('button', { name: CHIP.name }))

    expect(dispatch).toHaveBeenCalledOnce()
    expect(entry(row.surface)).toEqual(solidTreatment(CHIP.color, 'matte'))
  })

  it('is the story when the whole side of a wall on a bare story loses its letter', () => {
    const { surfaces } = renderOutsideSection({ outdoor: BARE, active: WHOLE_RIGHT })

    expect(pressedNames()).toEqual(['Outside'])
    expect(pressedScope()).toEqual(['This story'])
    expect(surfaces.getActiveSurface()).toEqual(STORY)
  })

  it.each(STORIES)('with the story of another floor active, on $what, is $scope', (row) => {
    const active: SurfaceRef = { kind: 'story-exterior', floorId: 'upper' }
    const { surfaces } = renderOutsideSection({ outdoor: row.outdoor, active })

    expect(pressedScope()).toEqual([row.scope])
    expect(surfaces.getActiveSurface()).toEqual(row.surface)
  })

  it('gives way to the whole left side on a wall that has no outdoor face', () => {
    const { surfaces } = renderOutsideSection({ active: STORY })

    expect(pressedNames()).toEqual(['A'])
    expect(surfaces.getActiveSurface()).toEqual(WHOLE_LEFT)
    expect(scopeGroup()).not.toBeInTheDocument()
  })
})

describe('the controls under "This story"', () => {
  it('show and write the cladding of the story and leave that of the wall', async () => {
    const user = userEvent.setup()
    const paint = paintOf([STORY, CLAPBOARD], [OUTSIDE_RIGHT, STUCCO])
    const { entry } = renderOutsideSection({ outdoor: CLAD, active: STORY, paint })
    expect(screen.getByRole('radio', { name: 'Clapboard siding' })).toBeChecked()

    await user.click(screen.getByRole('button', { name: CHIP.name }))

    expect(entry(STORY)).toMatchObject({
      patternId: 'clapboard',
      colors: expect.arrayContaining([CHIP.color]),
    })
    expect(entry(OUTSIDE_RIGHT)).toEqual(STUCCO)
  })

  it('show nothing of the wall for a story with no cladding', async () => {
    const user = userEvent.setup()
    const paint = paintOf([OUTSIDE_RIGHT, STUCCO], [WHOLE_RIGHT, OLD_COLOR])
    const { entry } = renderOutsideSection({ outdoor: CLAD, active: STORY, paint })
    expect(screen.getByRole('radio', { name: 'Plain color' })).toBeChecked()
    expect(screen.getByRole('button', { name: OLD.name })).toHaveAttribute('aria-pressed', 'false')

    await user.click(screen.getByRole('radio', { name: 'Clapboard siding' }))

    expect(entry(STORY)).toEqual(CLAPBOARD)
    expect(entry(OUTSIDE_RIGHT)).toEqual(STUCCO)
    expect(entry(WHOLE_RIGHT)).toEqual(OLD_COLOR)
  })

  it('keep the perceived color of the face of the wall', () => {
    renderOutsideSection({ outdoor: CLAD, active: STORY, sampledOn: OUTSIDE_RIGHT })

    expect(pressedScope()).toEqual(['This story'])
    expect(screen.getByText(SAMPLE.srgbHex)).toBeInTheDocument()
  })
})

describe('the side that "Applies to" works on', () => {
  it('stays the shown one of a garden wall through "This story"', async () => {
    const user = userEvent.setup()
    const active = OUTSIDE_RIGHT
    const { surfaces } = renderOutsideSection({ outdoor: CLAD_GARDEN, active })

    await user.click(scopeOption('This story'))

    expect(surfaces.getActiveSurface()).toEqual(STORY)
    expect(pressedNames()).toEqual(['Outside B'])

    await user.click(scopeOption('This wall'))

    expect(surfaces.getActiveSurface()).toEqual(OUTSIDE_RIGHT)
    expect(pressedNames()).toEqual(['Outside B'])
  })

  it('is that of the option that gave the story, on a bare story', async () => {
    const user = userEvent.setup()
    const { surfaces } = renderOutsideSection({ outdoor: BARE_GARDEN })

    await user.click(option('Outside B'))

    expect(surfaces.getActiveSurface()).toEqual(STORY)
    expect(pressedNames()).toEqual(['Outside B'])

    await user.click(scopeOption('This wall'))

    expect(surfaces.getActiveSurface()).toEqual(OUTSIDE_RIGHT)
  })

  it('is the first one when the story became active from outside', () => {
    renderOutsideSection({ outdoor: CLAD_GARDEN, active: STORY })

    expect(pressedNames()).toEqual(['Outside A'])
    expect(pressedScope()).toEqual(['This story'])
  })
})

interface NoteCase {
  what: string
  paint: ReturnType<typeof paintOf>
  line: boolean
  button: boolean
}

describe('what "This wall" says about the cladding of its story', () => {
  it.each<NoteCase>([
    {
      what: 'a story cladding and none of its own',
      paint: paintOf([STORY, CLAPBOARD]),
      line: true,
      button: false,
    },
    { what: 'neither', paint: paintOf(), line: false, button: false },
    {
      what: 'its own cladding over that of the story',
      paint: paintOf([STORY, CLAPBOARD], [OUTSIDE_RIGHT, STUCCO]),
      line: false,
      button: true,
    },
    {
      what: 'its own cladding on a story with none',
      paint: paintOf([OUTSIDE_RIGHT, STUCCO]),
      line: false,
      button: true,
    },
  ])('fits a wall with $what', ({ paint, line, button }) => {
    renderOutsideSection({ outdoor: CLAD, active: OUTSIDE_RIGHT, paint })

    expect(pressedScope()).toEqual(['This wall'])
    expect(screen.queryByText(LINE) !== null).toBe(line)
    expect(screen.queryByRole('button', { name: USE_STORY }) !== null).toBe(button)
  })

  it("takes the own cladding away with the button, and shows the story's", async () => {
    const user = userEvent.setup()
    const paint = paintOf([STORY, CLAPBOARD], [OUTSIDE_RIGHT, STUCCO])
    const { dispatch, entry } = renderOutsideSection({
      outdoor: CLAD,
      active: OUTSIDE_RIGHT,
      paint,
    })

    await user.click(screen.getByRole('button', { name: USE_STORY }))

    expect(dispatch).toHaveBeenCalledOnce()
    expect(dispatch.mock.calls[0]?.[0]).toMatchObject({
      type: CLEAR_SURFACE_PAINT,
      params: { key: surfaceKey(OUTSIDE_RIGHT) },
    })
    expect(entry(STORY)).toEqual(CLAPBOARD)
    expect(screen.getByRole('radio', { name: 'Clapboard siding' })).toBeChecked()
    expect(screen.getByText(LINE)).toBeInTheDocument()
  })

  it('says neither under "This story"', () => {
    const paint = paintOf([STORY, CLAPBOARD], [OUTSIDE_RIGHT, STUCCO])

    renderOutsideSection({ outdoor: CLAD, active: STORY, paint })

    expect(pressedScope()).toEqual(['This story'])
    expect(screen.queryByText(LINE)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: USE_STORY })).not.toBeInTheDocument()
  })
})
