import { describe, expect, it } from 'vitest'
import { addFloor, registerProjectCommands, removeFloor } from './project-commands'
import { addChimney } from './chimney-commands'
import { colorFromHex } from '../../color/color'
import { createFloor, createWall } from '../../model/factories'
import { patternTreatment, surfaceKey, type SurfaceTreatment } from '../../model/paint'
import type { Project } from '../../model/types'
import { exteriorRegionRef } from '../../paint/outdoor-face-surfaces'
import {
  captureFailure,
  chimneyDispatcher,
  chimneyProject,
  originChimney,
} from '../testing/chimney-fixture'

const NEW_ID = 'floor-new'
const STORY_MM = 3000

const COLORS = [colorFromHex('#d9d2c3'), colorFromHex('#8a8478')]
const CLAPBOARD = patternTreatment('clapboard', 100, COLORS)
const STONE = patternTreatment('coursed-stone', 200, COLORS)
const OWN_STUCCO = patternTreatment('stucco', 50, COLORS)

function floorIdAt(elevation: number): string {
  return `floor-at-${String(elevation)}`
}

function storyKey(floorId: string): string {
  return surfaceKey({ kind: 'story-exterior', floorId })
}

function claddingAt(elevation: number, treatment: SurfaceTreatment) {
  return { [storyKey(floorIdAt(elevation))]: treatment }
}

const WALL_KEY = surfaceKey(exteriorRegionRef('wall-1', 'left'))

/** A project with a story at each elevation, listed in the order given. */
function projectWithStories(elevations: readonly number[], paint?: Project['paint']): Project {
  const project = chimneyProject()
  project.floors = elevations.map((elevation) =>
    createFloor(floorIdAt(elevation), { id: floorIdAt(elevation), elevation }),
  )
  if (paint !== undefined) project.paint = paint
  return project
}

function dispatcherFor(project: Project) {
  return chimneyDispatcher(project, registerProjectCommands)
}

function addStoryAt(project: Project, elevation: number) {
  const dispatcher = dispatcherFor(project)
  dispatcher.dispatch(addFloor('New', { id: NEW_ID, elevation }))
  return dispatcher
}

describe('the cladding of a new story', () => {
  const paint = { ...claddingAt(0, CLAPBOARD), [WALL_KEY]: OWN_STUCCO }

  it('is that of the clad story below, and no cladding of a wall is copied', () => {
    const project = projectWithStories([0], { ...paint })

    addStoryAt(project, STORY_MM)

    expect(project.paint).toEqual({ ...paint, [storyKey(NEW_ID)]: CLAPBOARD })
  })

  it('arrives and leaves with the story in one undo step', () => {
    const project = projectWithStories([0], { ...paint })
    const dispatcher = addStoryAt(project, STORY_MM)

    expect(dispatcher.history()).toHaveLength(1)

    dispatcher.undo()

    expect(project.floors).toHaveLength(1)
    expect(project.paint).toEqual(paint)

    dispatcher.redo()

    expect(project.paint?.[storyKey(NEW_ID)]).toEqual(CLAPBOARD)
  })

  it.each([
    {
      name: 'the one below when a clad story lies below and another above',
      stories: [2 * STORY_MM, 0],
      paint: { ...claddingAt(0, CLAPBOARD), ...claddingAt(2 * STORY_MM, STONE) },
      elevation: STORY_MM,
      expected: CLAPBOARD,
    },
    {
      name: 'the nearest one below, wherever it stands in the list of floors',
      stories: [STORY_MM, 0],
      paint: { ...claddingAt(0, CLAPBOARD), ...claddingAt(STORY_MM, STONE) },
      elevation: 2 * STORY_MM,
      expected: STONE,
    },
    {
      name: 'the nearest one above for a basement',
      stories: [STORY_MM, 0],
      paint: { ...claddingAt(0, CLAPBOARD), ...claddingAt(STORY_MM, STONE) },
      elevation: -STORY_MM,
      expected: CLAPBOARD,
    },
  ])('is $name', ({ stories, paint, elevation, expected }) => {
    const project = projectWithStories(stories, paint)

    addStoryAt(project, elevation)

    expect(project.paint?.[storyKey(NEW_ID)]).toEqual(expected)
  })
})

describe('a new story that takes no cladding', () => {
  it.each([
    {
      name: 'the story below is bare and one farther down is clad',
      stories: [0, STORY_MM],
      paint: claddingAt(0, CLAPBOARD),
      elevation: 2 * STORY_MM,
    },
    {
      name: 'the story below is bare and the one above is clad',
      stories: [0, 2 * STORY_MM],
      paint: claddingAt(2 * STORY_MM, CLAPBOARD),
      elevation: STORY_MM,
    },
    {
      name: 'only a wall has a cladding',
      stories: [0],
      paint: { [WALL_KEY]: OWN_STUCCO },
      elevation: STORY_MM,
    },
  ])('leaves the paint as it was when $name', ({ stories, paint, elevation }) => {
    const project = projectWithStories(stories, { ...paint })

    addStoryAt(project, elevation)

    expect(project.floors).toHaveLength(stories.length + 1)
    expect(project.paint).toEqual(paint)
  })

  it('gets no paint in a plan that has none', () => {
    const project = projectWithStories([0])

    const dispatcher = addStoryAt(project, STORY_MM)

    const patched = dispatcher.history()[0]?.patch.map((slice) => slice.key)
    expect(Object.hasOwn(project, 'paint')).toBe(false)
    expect(patched).toContain('floors')
    expect(patched).not.toContain('paint')
  })
})

describe('the cladding of a deleted story', () => {
  const kept = { ...claddingAt(0, CLAPBOARD), [WALL_KEY]: OWN_STUCCO }
  const paint = { ...kept, ...claddingAt(STORY_MM, STONE) }

  it('goes with it, and the entries of walls and of other stories stay', () => {
    const project = projectWithStories([0, STORY_MM], { ...paint })
    const wallOfThatStory = createWall({ x: 0, y: 0 }, { x: 4000, y: 0 }, { id: 'wall-1' })
    project.floors = project.floors.map((floor) =>
      floor.id === floorIdAt(STORY_MM) ? { ...floor, walls: [wallOfThatStory] } : floor,
    )
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(removeFloor(floorIdAt(STORY_MM)))

    expect(project.paint).toEqual(kept)
    expect(dispatcher.history()).toHaveLength(1)
  })

  it('comes back when the deletion is undone', () => {
    const project = projectWithStories([0, STORY_MM], { ...paint })
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(removeFloor(floorIdAt(STORY_MM)))
    expect(project.paint).toEqual(kept)

    dispatcher.undo()

    expect(project.floors).toHaveLength(2)
    expect(project.paint).toEqual(paint)
  })

  it('leaves no paint when it was the only entry', () => {
    const project = projectWithStories([0, STORY_MM], claddingAt(STORY_MM, STONE))

    dispatcherFor(project).dispatch(removeFloor(floorIdAt(STORY_MM)))

    expect(project.paint).toBeUndefined()
  })

  it('stays when the story cannot be deleted', () => {
    const project = projectWithStories([0, STORY_MM], { ...paint })
    const baseFloorId = floorIdAt(STORY_MM)
    dispatcherFor(project).dispatch(addChimney(originChimney('stack', { baseFloorId })))

    const failure = captureFailure(() => dispatcherFor(project).dispatch(removeFloor(baseFloorId)))

    expect((failure.cause as Error).message).toMatch(/chimney/i)
    expect(project.floors).toHaveLength(2)
    expect(project.paint).toEqual(paint)
  })
})
