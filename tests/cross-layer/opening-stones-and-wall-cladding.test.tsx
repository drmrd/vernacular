import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import {
  OPENING_NODE_PREFIX,
  openingStoneStatesOfGraph,
  type Opening,
  type Project,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { UPPER_FLOOR_ID, houseProject } from '../../core/bay/bay-house-test-support'
import {
  GROUND,
  cladding,
  paintOf,
  projectOf,
  storyOf,
  windowWith,
} from '../../core/scene/opening-stones-test-support'
import { HOUSE_WALLS } from '../../core/scene/outdoor-faces-test-support'
import { inspect } from '../../editor/elements/wall/wall-inspector-live-test-support'
import { scopeOption } from '../../editor/plan/wall-finish-section-outside-fixtures-test-support'
import {
  objectOf,
  partOf,
  stonesUnder,
} from '../../engine/scene-view/scene-view-opening-stones-test-support'
import { inputOf, viewWith } from '../../engine/scene-view/scene-view-test-support'

// The stone sills and lintels that follow the claddings chosen in the inspector of a wall, in what
// the plan and the opening inspector read and in what the 3D view builds.

afterEach(cleanup)

const STONE = cladding('coursed-stone')
const BRICK = cladding('brick-flemish-bond')
const CLAPBOARD = cladding('clapboard')
const STORY: SurfaceRef = { kind: 'story-exterior', floorId: GROUND }
const UPPER_STORY: SurfaceRef = { kind: 'story-exterior', floorId: UPPER_FLOOR_ID }

const BOTH = ['lintel', 'sill']
const SOUTH = windowWith({ id: 'southWindow' })
const NORTH = windowWith({ id: 'northWindow', hostWallId: 'north' })
const NO_SILL = { kind: 'none' } as const
const THICK_SILL = { kind: 'stone', height: 150 } as const

/** The inspector of the south wall and the 3D view, over one live session. */
function openHouse(project: Project) {
  const { session, paint } = inspect('south', project)
  const view = viewWith()
  const openings = () => session.getProject().floors.flatMap((floor) => floor.openings)

  /** The stone parts of each opening, once the plan and the 3D view agree on them. */
  function stones(): Record<string, unknown[]> {
    const graph = session.getSceneGraph()
    const states = openingStoneStatesOfGraph(graph, paint())
    view.update(inputOf(graph, { paint: paint() }))
    const read = openings().map(({ id }) => {
      const stated = states.get(`${OPENING_NODE_PREFIX}${id}`)?.stones ?? []
      return [id, stated.map(({ part }) => part).sort()] as const
    })
    const built = openings().map(
      ({ id }) => [id, stonesUnder(objectOf(view.root, id)).map(partOf).sort()] as const,
    )
    expect(built).toEqual(read)
    return Object.fromEntries(read)
  }

  return { session, stones, openings, undo: () => act(() => void session.undo()) }
}

const choose = async (name: string) => userEvent.setup().click(screen.getByRole('radio', { name }))
const press = async (name: string) => userEvent.setup().click(screen.getByRole('button', { name }))

describe('the stones of the openings of a story', () => {
  it.each(['Coursed stone', 'Running bond', 'Stack bond'])(
    'come and go with %s on the story, through undo as well',
    async (masonry) => {
      const stored = { ...NORTH, sill: THICK_SILL }
      const { session, stones, openings, undo } = openHouse(
        projectOf({ openings: [SOUTH, stored] }),
      )
      const withoutMasonry = { southWindow: [], northWindow: ['sill'] }
      const underMasonry = { southWindow: BOTH, northWindow: BOTH }
      expect(stones()).toEqual(withoutMasonry)

      await choose(masonry)
      expect(stones()).toEqual(underMasonry)

      await userEvent.setup().click(scopeOption('This story'))
      await choose('Clapboard siding')
      expect(stones()).toEqual(withoutMasonry)

      undo()
      expect(stones()).toEqual(underMasonry)

      undo()
      expect(stones()).toEqual(withoutMasonry)
      expect(session.canUndo()).toBe(false)
      expect(openings()).toEqual([SOUTH, stored])
    },
  )
})

describe('the stones of an opening in a wall with a cladding of its own', () => {
  it.each([
    {
      own: 'Clapboard siding',
      over: 'stone',
      story: STONE,
      before: { southWindow: BOTH, northWindow: BOTH },
      after: { southWindow: [], northWindow: BOTH },
    },
    {
      own: 'Coursed stone',
      over: 'clapboard',
      story: CLAPBOARD,
      before: { southWindow: [], northWindow: [] },
      after: { southWindow: BOTH, northWindow: [] },
    },
    {
      own: 'English bond',
      over: 'clapboard',
      story: CLAPBOARD,
      before: { southWindow: [], northWindow: [] },
      after: { southWindow: BOTH, northWindow: [] },
    },
    {
      own: 'Clapboard siding',
      over: 'brick',
      story: BRICK,
      before: { southWindow: BOTH, northWindow: BOTH },
      after: { southWindow: [], northWindow: BOTH },
    },
  ])(
    'follow $own of the wall over a story in $over until the wall gives it up',
    async ({ own, story, before, after }) => {
      const { stones, undo } = openHouse(
        projectOf({ openings: [SOUTH, NORTH], paint: paintOf([STORY, story]) }),
      )
      expect(stones()).toEqual(before)

      await choose(own)
      expect(stones()).toEqual(after)

      await press("Use the story's cladding")
      expect(stones()).toEqual(before)

      undo()
      expect(stones()).toEqual(after)
    },
  )
})

describe('the stones of an upper story when the cladding goes to every story', () => {
  const upperWindow = (id: string, changes: Partial<Opening>): Opening =>
    windowWith({ id, hostWallId: 'upper-south', ...changes })

  /** A ground story in masonry under a story in clapboard, whose two windows store a sill each. */
  function twoStories(masonry: SurfaceTreatment): Project {
    const upperWalls = HOUSE_WALLS.map((below) => ({ ...below, id: `upper-${below.id}` }))
    const upper = [
      upperWindow('noSill', { position: 1500, sill: NO_SILL }),
      upperWindow('thickSill', { position: 4500, sill: THICK_SILL }),
    ]
    return {
      ...houseProject(storyOf([SOUTH]), storyOf(upper, upperWalls, UPPER_FLOOR_ID)),
      paint: paintOf([STORY, masonry], [UPPER_STORY, CLAPBOARD]),
    }
  }

  it.each([
    ['stone', STONE],
    ['brick', BRICK],
  ])('gain the lintels in %s and keep every stored sill, in one undo step', async (_, masonry) => {
    const project = twoStories(masonry)
    const { session, stones, openings, undo } = openHouse(project)
    const storedOpenings = openings()
    const before = { southWindow: BOTH, noSill: [], thickSill: ['sill'] }
    expect(stones()).toEqual(before)

    await userEvent.setup().click(scopeOption('This story'))
    await press('Apply to every story')

    expect(stones()).toEqual({ southWindow: BOTH, noSill: ['lintel'], thickSill: BOTH })
    expect(session.getProject().paint).toEqual(paintOf([STORY, masonry], [UPPER_STORY, masonry]))
    expect(openings()).toEqual(storedOpenings)

    undo()
    expect(stones()).toEqual(before)
    expect(session.canUndo()).toBe(false)
  })
})
