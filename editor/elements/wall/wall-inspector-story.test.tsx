import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  addWall,
  exteriorRegionRef,
  type Project,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../../core'
import {
  HOUSE_FLOOR_ID,
  UPPER_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWithUpperFloor,
} from '../../../core/bay/bay-house-test-support'
import { GABLE_KINDS, sampleRoof } from '../../../core/roof/roof-samples-test-support'
import {
  DISTINCT_COLORS,
  claddingOf,
  paintOf,
} from '../../paint/cladding-values-fixtures-test-support'
import { installFakeClock, typingUser } from '../../plan/live-field-test-support'
import {
  option,
  optionNames,
  pressedNames,
  pressedScope,
  scopeOption,
} from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { textField, typeAndPause } from '../live-inspector-test-support'
import { inspect, storyProject, whole } from './wall-inspector-live-test-support'
import { roomWallsBeside } from '../../plan/indoor-wall-test-support'

afterEach(cleanup)

const CLAPBOARD = claddingOf('clapboard')
const STUCCO = claddingOf('stucco')

const story = (floorId: string): SurfaceRef => ({ kind: 'story-exterior', floorId })
const STORY = story(HOUSE_FLOOR_ID)
const SOUTH_FACE = exteriorRegionRef('south', 'right')
const NORTH_FACE = exteriorRegionRef('north', 'right')
const GARDEN_FACE = exteriorRegionRef('garden', 'left')

const withPaint = (project: Project, ...entries: [SurfaceRef, SurfaceTreatment][]) => ({
  ...project,
  paint: paintOf(...entries),
})

const press = async (name: string) => userEvent.setup().click(screen.getByRole('button', { name }))

const GABLE_END: SurfaceRef = {
  kind: 'gable-wall',
  roofId: 'roof-sample',
  edgeId: 'east',
  side: 'outside',
}

/** Closes a room against the south side of the garden wall, which is its right side. */
function closeRoomBesideGarden(session: ReturnType<typeof inspect>['session']) {
  act(() => {
    session.dispatch(addWall(HOUSE_FLOOR_ID, { x: 0, y: 9000 }, { x: 0, y: 7000 }))
    session.dispatch(addWall(HOUSE_FLOOR_ID, { x: 0, y: 7000 }, { x: 4000, y: 7000 }))
    session.dispatch(addWall(HOUSE_FLOOR_ID, { x: 4000, y: 7000 }, { x: 4000, y: 9000 }))
  })
}

describe('the first cladding chosen in the wall inspector', () => {
  it('goes to a story that has none', async () => {
    const { paint } = inspect('south', storyProject())
    expect(pressedScope()).toEqual(['This story'])

    await userEvent.setup().click(screen.getByRole('radio', { name: 'Clapboard siding' }))

    expect(paint()).toEqual(paintOf([STORY, CLAPBOARD]))
    expect(screen.getByRole('radio', { name: 'Clapboard siding' })).toBeChecked()
  })

  it.each<{ what: string; project: Project }>([
    {
      what: 'a gable of its roof',
      project: withPaint(houseProject(houseFloor([], { roofs: [sampleRoof(GABLE_KINDS)] })), [
        GABLE_END,
        CLAPBOARD,
      ]),
    },
    { what: 'another wall', project: withPaint(storyProject(), [NORTH_FACE, CLAPBOARD]) },
  ])('goes to the wall on a story clad by $what', ({ project }) => {
    inspect('south', project)

    expect(pressedScope()).toEqual(['This wall'])
  })
})

describe('a wall with a cladding of its own on a clad story', () => {
  it("shows the story's cladding once its own is given up", async () => {
    const project = withPaint(storyProject(), [STORY, CLAPBOARD], [SOUTH_FACE, STUCCO])
    const { paint } = inspect('south', project)

    await press("Use the story's cladding")

    expect(paint()).toEqual(paintOf([STORY, CLAPBOARD]))
    expect(screen.getByRole('radio', { name: 'Clapboard siding' })).toBeChecked()
  })
})

describe('an exposure refused on a wall with a cladding of its own', () => {
  installFakeClock()

  it("gives way to the story's exposure, also when the wall had the same cladding and size", async () => {
    const colors = [DISTINCT_COLORS[0]!.color, DISTINCT_COLORS[1]!.color]
    const own = claddingOf('clapboard', undefined, colors)
    const project = withPaint(storyProject(), [STORY, CLAPBOARD], [SOUTH_FACE, own])
    const { paint } = inspect('south', project)
    await typingUser().click(scopeOption('This wall'))
    await typeAndPause(textField('Exposure'), '0')
    await typingUser().tab()
    expect(textField('Exposure')).toHaveAttribute('aria-invalid', 'true')

    await typingUser().click(screen.getByRole('button', { name: "Use the story's cladding" }))

    expect(paint()).toStrictEqual(paintOf([STORY, CLAPBOARD]))
    expect(textField('Exposure')).toHaveValue('114')
    expect(textField('Exposure')).not.toHaveAttribute('aria-invalid')
  })
})

describe('the story actions of the wall inspector', () => {
  it('apply the cladding to every story as one undo step', async () => {
    const project = withPaint(houseWithUpperFloor(), [STORY, CLAPBOARD])
    const { session, paint } = inspect('south', project)

    await userEvent.setup().click(scopeOption('This story'))
    await press('Apply to every story')

    const everyStory = paintOf([STORY, CLAPBOARD], [story(UPPER_FLOOR_ID), CLAPBOARD])
    expect(paint()).toEqual(everyStory)

    act(() => {
      session.undo()
    })

    expect(paint()).toEqual(paintOf([STORY, CLAPBOARD]))
    expect(session.canUndo()).toBe(false)
  })

  it('leave one undo step when every story is clad a second time', async () => {
    const project = withPaint(houseWithUpperFloor(), [STORY, CLAPBOARD])
    const { session, paint } = inspect('south', project)

    await userEvent.setup().click(scopeOption('This story'))
    await press('Apply to every story')
    await press('Apply to every story')

    act(() => {
      session.undo()
    })

    expect(paint()).toEqual(paintOf([STORY, CLAPBOARD]))
    expect(session.canUndo()).toBe(false)
  })

  it('reset the walls with their own cladding as one undo step', async () => {
    const own: [SurfaceRef, SurfaceTreatment][] = [
      [STORY, CLAPBOARD],
      [SOUTH_FACE, STUCCO],
      [GARDEN_FACE, STUCCO],
    ]
    const { session, paint } = inspect('south', withPaint(storyProject(), ...own))

    await userEvent.setup().click(scopeOption('This story'))
    expect(screen.getByText('2 walls have their own cladding.')).toBeInTheDocument()
    await press("Reset the walls to the story's cladding")

    expect(paint()).toEqual(paintOf([STORY, CLAPBOARD]))

    act(() => {
      session.undo()
    })

    expect(paint()).toEqual(paintOf(...own))
    expect(session.canUndo()).toBe(false)
  })

  it('reset the cladding of a face that has since come to face a room', async () => {
    const own: [SurfaceRef, SurfaceTreatment][] = [
      [NORTH_FACE, CLAPBOARD],
      [GARDEN_FACE, STUCCO],
    ]
    const { session, paint } = inspect('north', withPaint(storyProject(), ...own))
    await userEvent.setup().click(scopeOption('This story'))
    expect(screen.getByText('2 walls have their own cladding.')).toBeInTheDocument()

    act(() => {
      session.dispatch(addWall(HOUSE_FLOOR_ID, { x: 0, y: 9000 }, { x: 0, y: 11000 }))
      session.dispatch(addWall(HOUSE_FLOOR_ID, { x: 0, y: 11000 }, { x: 4000, y: 11000 }))
      session.dispatch(addWall(HOUSE_FLOOR_ID, { x: 4000, y: 11000 }, { x: 4000, y: 9000 }))
    })

    expect(screen.getByText('1 wall has its own cladding.')).toBeInTheDocument()

    await press("Remove the walls' own cladding")

    expect(paint()).toBeUndefined()
  })
})

describe('the wall inspector under "This story" when a room comes and goes outside', () => {
  it('keeps to the side of the wall that it showed', () => {
    const { session, surfaces } = inspect('south', storyProject())
    act(() => surfaces.select(STORY))
    expect(pressedNames()).toEqual(['Outside'])

    act(() => {
      session.dispatch(addWall(HOUSE_FLOOR_ID, { x: 0, y: 0 }, { x: 0, y: -2000 }))
      session.dispatch(addWall(HOUSE_FLOOR_ID, { x: 0, y: -2000 }, { x: 8000, y: -2000 }))
      session.dispatch(addWall(HOUSE_FLOOR_ID, { x: 8000, y: -2000 }, { x: 8000, y: 0 }))
    })

    expect(optionNames()).toEqual(['A', 'B'])
    expect(pressedNames()).toEqual(['B'])
    const graph = session.getSceneGraph()
    expect(surfaces.getActiveSurface()).toEqual(
      roomWallsBeside(graph, { wallId: 'south', side: 'right' }, HOUSE_FLOOR_ID),
    )

    act(() => {
      session.undo()
    })

    expect(pressedNames()).toEqual(['Outside'])
    expect(surfaces.getActiveSurface()).toEqual(STORY)
  })

  it('returns to the chosen side of a wall outdoors on both sides once the room opens', async () => {
    const { session, surfaces } = inspect('garden', storyProject())
    await userEvent.setup().click(option('Outside B'))
    expect(surfaces.getActiveSurface()).toEqual(STORY)

    closeRoomBesideGarden(session)

    expect(pressedNames()).toEqual(['Outside'])

    act(() => {
      session.undo()
    })

    expect(pressedNames()).toEqual(['Outside B'])
  })

  it('moves to the side of a face picked from outside once the room opens', async () => {
    const { session, surfaces } = inspect('garden', storyProject())
    closeRoomBesideGarden(session)
    await userEvent.setup().click(option('Outside'))

    act(() => surfaces.select(whole('garden', 'right')))

    expect(pressedNames()).toEqual(['B'])

    act(() => {
      session.undo()
    })

    expect(surfaces.getActiveSurface()).toEqual(STORY)
    expect(pressedNames()).toEqual(['Outside B'])
  })
})
