import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { roomSurfaceKey, solidTreatment, surfaceKey } from '../../model/paint'
import type { Project } from '../../model/types'
import { exteriorRegionRef } from '../../paint/outdoor-face-surfaces'
import {
  dispatcherFor,
  GROUND_FLOOR_ID,
  loopFloor,
  PARLOR_RECORD_ID,
  twoLoopsWithOneRecord,
  UPPER_FLOOR_ID,
} from '../testing/room-record-fixtures'
import { removeFloor } from './project-commands'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')

const STORY_KINDS = ['floor', 'ceiling', 'story-walls', 'story-exterior'] as const
const ROOM_KINDS = ['room-floor', 'room-ceiling', 'room-walls'] as const

/** A story whose id begins with the id of the ground floor. */
const LONGER_ID = `${GROUND_FLOOR_ID}2`

const WALL_ID = `${GROUND_FLOOR_ID}-south`

function storyKeys(floorId: string): string[] {
  return STORY_KINDS.map((kind) => surfaceKey({ kind, floorId }))
}

function painted(keys: readonly string[]): NonNullable<Project['paint']> {
  return Object.fromEntries(keys.map((key) => [key, SAGE]))
}

function paintedProject(keys: readonly string[]): Project {
  return { ...twoLoopsWithOneRecord(), paint: painted(keys) }
}

describe('the finishes of a removed story', () => {
  it.each(STORY_KINDS)('include its %s finish and not that of the other story', (kind) => {
    const kept = surfaceKey({ kind, floorId: UPPER_FLOOR_ID })
    const project = paintedProject([surfaceKey({ kind, floorId: GROUND_FLOOR_ID }), kept])

    dispatcherFor(project).dispatch(removeFloor(GROUND_FLOOR_ID))

    expect(project.paint).toEqual(painted([kept]))
  })

  it('leave with the story in one undo step, come back on undo, and leave again on redo', () => {
    const kept = storyKeys(UPPER_FLOOR_ID)
    const project = paintedProject([...storyKeys(GROUND_FLOOR_ID), ...kept])
    const before = structuredClone({ floors: project.floors, paint: project.paint })
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(removeFloor(GROUND_FLOOR_ID))

    expect(dispatcher.history()).toHaveLength(1)
    expect(project.paint).toEqual(painted(kept))

    dispatcher.undo()

    expect({ floors: project.floors, paint: project.paint }).toEqual(before)

    dispatcher.redo()

    expect(project.paint).toEqual(painted(kept))
  })

  it('leave no paint when they were the only entries', () => {
    const project = paintedProject(storyKeys(GROUND_FLOOR_ID))

    dispatcherFor(project).dispatch(removeFloor(GROUND_FLOOR_ID))

    expect(project.paint).toBeUndefined()
  })
})

describe('the finishes that outlast a removed story', () => {
  it('are those of rooms, walls, roofs, chimneys, and a story with a longer id', () => {
    const keys = [
      ...ROOM_KINDS.map((kind) => roomSurfaceKey(kind, PARLOR_RECORD_ID)),
      surfaceKey({ kind: 'wall-face', wallId: WALL_ID, side: 'left' }),
      surfaceKey(exteriorRegionRef(WALL_ID, 'right')),
      surfaceKey({ kind: 'roof-deck', roofId: 'roof' }),
      surfaceKey({ kind: 'chimney', chimneyId: 'stack' }),
      ...storyKeys(LONGER_ID),
    ]
    const project = paintedProject(keys)
    project.floors = [...project.floors, loopFloor(LONGER_ID)]

    dispatcherFor(project).dispatch(removeFloor(GROUND_FLOOR_ID))

    expect(project.floors.map(({ id }) => id)).toEqual([UPPER_FLOOR_ID, LONGER_ID])
    expect(project.paint).toEqual(painted(keys))
  })

  it('stay in the same paint map when the story has none of its own', () => {
    const keys = [...storyKeys(UPPER_FLOOR_ID), surfaceKey(exteriorRegionRef(WALL_ID, 'right'))]
    const project = paintedProject(keys)
    const paint = project.paint

    dispatcherFor(project).dispatch(removeFloor(GROUND_FLOOR_ID))

    expect(project.paint).toBe(paint)
    expect(paint).toEqual(painted(keys))
  })
})
