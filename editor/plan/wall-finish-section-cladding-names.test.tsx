import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  CLEAR_SURFACE_PAINT,
  SET_SURFACE_ENTRIES,
  exteriorRegionRef,
  setSurfaceEntries,
  solidTreatment,
  surfaceKey,
  type ProjectCommand,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import {
  DISTINCT_COLORS,
  claddingOf,
  paintOf,
} from '../paint/cladding-values-fixtures-test-support'
import { outdoorWall } from './outdoor-wall-test-support'
import {
  OUTSIDE_LEFT,
  OUTSIDE_RIGHT,
  STORY,
  WHOLE_RIGHT,
  pressedScope,
} from './wall-finish-section-outside-fixtures-test-support'
import { renderOutsideSection } from './wall-finish-section-outside-test-support'

afterEach(cleanup)

const CLAPBOARD = claddingOf('clapboard')
const STUCCO = claddingOf('stucco')
const OLD = DISTINCT_COLORS[1]!
const OLD_COLOR = solidTreatment(OLD.color, 'matte')

const USE_STORY = "Use the story's cladding"
const REMOVE_WALL = "Remove this wall's cladding"
const RESET_WALLS = "Reset the walls to the story's cladding"
const REMOVE_OWN = "Remove the walls' own cladding"
const EVERY_NAME = ['Reset them', USE_STORY, REMOVE_WALL, RESET_WALLS, REMOVE_OWN]

const OTHER_WALL = exteriorRegionRef('w2', 'right')
const OWN_REFS = [OUTSIDE_RIGHT, OUTSIDE_LEFT, OTHER_WALL]

const query = (name: string) => screen.queryByRole('button', { name })
const button = (name: string) => screen.getByRole('button', { name })
const offered = () => EVERY_NAME.filter((name) => query(name) !== null)

/** The section of a wall on a story that counts as clad, with one wall of its own cladding. */
function renderCladding(active: SurfaceRef, paint: ReturnType<typeof paintOf>) {
  const outdoor = outdoorWall({
    story: { hasCladding: true, ownCladdings: 1, ownCladdingRefs: OWN_REFS },
  })
  return renderOutsideSection({ outdoor, active, paint })
}

const OWN: [SurfaceRef, SurfaceTreatment] = [OUTSIDE_RIGHT, STUCCO]
const OF_STORY: [SurfaceRef, SurfaceTreatment] = [STORY, CLAPBOARD]
const CLAD = paintOf(OF_STORY, OWN)
const BARE = paintOf(OWN)

describe('the button that gives up the own cladding of walls', () => {
  it.each([
    {
      scope: 'This wall',
      story: 'a cladding',
      active: OUTSIDE_RIGHT,
      paint: CLAD,
      name: USE_STORY,
    },
    { scope: 'This wall', story: 'none', active: OUTSIDE_RIGHT, paint: BARE, name: REMOVE_WALL },
    { scope: 'This story', story: 'a cladding', active: STORY, paint: CLAD, name: RESET_WALLS },
    { scope: 'This story', story: 'none', active: STORY, paint: BARE, name: REMOVE_OWN },
  ])('is "$name" under "$scope", where the story has $story', ({ scope, active, paint, name }) => {
    renderCladding(active, paint)

    expect(pressedScope()).toEqual([scope])
    expect(offered()).toEqual([name])
  })
})

describe('"Remove this wall\'s cladding"', () => {
  it.each([
    { what: 'its old whole-side color', paint: paintOf(OWN, [WHOLE_RIGHT, OLD_COLOR]), old: true },
    { what: 'no color', paint: BARE, old: false },
  ])('clears the region and leaves the wall with $what', async ({ paint, old }) => {
    const user = userEvent.setup()
    const { dispatch, entry } = renderCladding(OUTSIDE_RIGHT, paint)

    await user.click(button(REMOVE_WALL))

    expect(dispatch).toHaveBeenCalledOnce()
    expect(dispatch.mock.calls[0]?.[0]).toMatchObject({
      type: CLEAR_SURFACE_PAINT,
      params: { key: surfaceKey(OUTSIDE_RIGHT) },
    })
    expect(entry(OUTSIDE_RIGHT)).toBeUndefined()
    expect(entry(WHOLE_RIGHT)).toEqual(old ? OLD_COLOR : undefined)
    expect(screen.getByRole('radio', { name: 'Plain color' })).toBeChecked()
    expect(button(OLD.name)).toHaveAttribute('aria-pressed', String(old))
  })
})

describe('the name of the button of "This wall"', () => {
  it('follows the entry of the story as it is stored and removed', () => {
    const { session } = renderCladding(OUTSIDE_RIGHT, BARE)
    const store = (treatment?: SurfaceTreatment) =>
      act(() => {
        const change = treatment ? { surface: STORY, treatment } : { surface: STORY }
        session.dispatch(setSurfaceEntries([change], 'Clad the story'))
      })
    expect(offered()).toEqual([REMOVE_WALL])

    store(CLAPBOARD)
    expect(offered()).toEqual([USE_STORY])

    store()
    expect(offered()).toEqual([REMOVE_WALL])
  })
})

describe('"Remove the walls\' own cladding"', () => {
  it('removes the own cladding of every wall of the story in one command', async () => {
    const user = userEvent.setup()
    const own = OWN_REFS.map((ref): [SurfaceRef, SurfaceTreatment] => [ref, STUCCO])
    const paint = paintOf([WHOLE_RIGHT, OLD_COLOR], ...own)
    const { dispatch, entry } = renderCladding(STORY, paint)

    await user.click(button(REMOVE_OWN))

    expect(dispatch).toHaveBeenCalledOnce()
    const command = dispatch.mock.calls[0]?.[0] as ProjectCommand<'paint/set-entries'>
    expect(command.type).toBe(SET_SURFACE_ENTRIES)
    expect(command.params.entries).toEqual(OWN_REFS.map((ref) => ({ key: surfaceKey(ref) })))
    expect(OWN_REFS.map(entry)).toEqual([undefined, undefined, undefined])
    expect(entry(WHOLE_RIGHT)).toEqual(OLD_COLOR)
  })
})
