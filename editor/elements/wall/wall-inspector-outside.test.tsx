import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  addWall,
  colorFromHex,
  exteriorRegionRef,
  solidTreatment,
  surfaceKey,
  type Bay,
  type SurfaceRef,
} from '../../../core'
import {
  HOUSE_FLOOR_ID,
  UPPER_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWalls,
  houseWithUpperFloor,
  southBay,
} from '../../../core/bay/bay-house-test-support'
import { claddingOf } from '../../paint/cladding-values-fixtures-test-support'
import {
  optionNames,
  pressedNames,
} from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { roomWallsBeside } from '../../plan/indoor-wall-test-support'
import { inspect, storyProject, whole } from './wall-inspector-live-test-support'

afterEach(cleanup)

const MAROON = solidTreatment(colorFromHex('#6e2b2b'), 'matte')

describe('the "Wall face" switch of the wall inspector', () => {
  it.each<{ what: string; wallId: string; bays: Bay[]; names: string[] }>([
    { what: 'a house wall', wallId: 'north', bays: [], names: ['Outside', 'A'] },
    { what: 'a garden wall', wallId: 'garden', bays: [], names: ['Outside A', 'Outside B'] },
    { what: 'a partition', wallId: 'partition', bays: [], names: ['A', 'B'] },
    {
      what: 'the host wall of a bay',
      wallId: 'south',
      bays: [southBay()],
      names: ['Outside', 'A', 'B'],
    },
  ])('offers, for $what, the options of its outdoor faces', ({ wallId, bays, names }) => {
    inspect(wallId, storyProject(bays))

    expect(optionNames()).toEqual(names)
  })
})

describe('a cladding chosen in the wall inspector', () => {
  it('goes to the outdoor face alone, and one undo takes it away', async () => {
    const user = userEvent.setup()
    const roomSide = whole('south', 'left')
    // The garden wall's own cladding makes the story a clad one, so a choice goes to the wall.
    const kept = {
      [surfaceKey(roomSide)]: MAROON,
      [surfaceKey(exteriorRegionRef('garden', 'left'))]: claddingOf('stucco'),
    }
    const project = { ...storyProject(), paint: kept }
    const { session, paint } = inspect('south', project)

    await user.click(screen.getByRole('radio', { name: 'Clapboard siding' }))

    expect(paint()).toEqual({
      ...kept,
      [surfaceKey(exteriorRegionRef('south', 'right'))]: claddingOf('clapboard'),
    })
    expect(screen.getByRole('radio', { name: 'Clapboard siding' })).toBeChecked()

    act(() => {
      session.undo()
    })

    expect(paint()).toEqual(kept)
    expect(screen.getByRole('radio', { name: 'Plain color' })).toBeChecked()
    expect(session.canUndo()).toBe(false)
  })

  it('is shown from the story of the wall, on an upper story too', () => {
    const story = (floorId: string): SurfaceRef => ({ kind: 'story-exterior', floorId })
    const paint = {
      [surfaceKey(story(HOUSE_FLOOR_ID))]: claddingOf('stucco'),
      [surfaceKey(story(UPPER_FLOOR_ID))]: claddingOf('clapboard'),
    }

    inspect('upper-south', { ...houseWithUpperFloor(), paint }, UPPER_FLOOR_ID)

    expect(screen.getByRole('radio', { name: 'Clapboard siding' })).toBeChecked()
  })

  it.each([
    { units: 'metric' as const, exposure: '114' },
    { units: 'imperial' as const, exposure: '4.49' },
  ])('shows its exposure in the units of a $units project', ({ units, exposure }) => {
    const project = storyProject()
    const face = surfaceKey(exteriorRegionRef('south', 'right'))

    inspect('south', {
      ...project,
      meta: { ...project.meta, units },
      paint: { [face]: claddingOf('clapboard') },
    })

    expect(screen.getByRole('textbox', { name: 'Exposure' })).toHaveValue(exposure)
  })
})

describe('the wall inspector when the room beside the wall goes and comes back', () => {
  it('moves the active surface to the option that the side has', () => {
    const open = houseWalls().filter((wall) => wall.id !== 'west')
    const clad = surfaceKey({ kind: 'story-exterior', floorId: HOUSE_FLOOR_ID })
    const project = {
      ...houseProject(houseFloor([], { walls: open })),
      paint: { [clad]: claddingOf('stucco') },
    }
    const { session, surfaces } = inspect('south', project)
    act(() => {
      session.dispatch(addWall(HOUSE_FLOOR_ID, { x: 0, y: 6000 }, { x: 0, y: 0 }))
    })
    act(() => surfaces.select(whole('south', 'left')))
    expect(pressedNames()).toEqual(['A'])

    act(() => {
      session.undo()
    })

    expect(pressedNames()).toEqual(['Outside A'])
    expect(surfaces.getActiveSurface()).toEqual(exteriorRegionRef('south', 'left'))

    act(() => {
      session.redo()
    })

    expect(pressedNames()).toEqual(['A'])
    const graph = session.getSceneGraph()
    expect(surfaces.getActiveSurface()).toEqual(
      roomWallsBeside(graph, { wallId: 'south', side: 'left' }, HOUSE_FLOOR_ID),
    )
  })
})
