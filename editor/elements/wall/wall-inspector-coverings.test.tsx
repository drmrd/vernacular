import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  builtinCladdingPatterns,
  colorFromHex,
  roomSurfaceKey,
  solidTreatment,
  surfaceKey,
} from '../../../core'
import {
  LEFT_POINT,
  RIGHT_POINT,
  roomNodeAt,
  twoRoomProject,
} from '../../../core/commands/testing/room-finish-fixtures'
import {
  ALL_WALLS,
  COVERING_NAMES,
  THIS_WALL,
  coveringOf,
  coveringOption,
  painted,
  wallsOfRoomAt,
} from '../../plan/indoor-wall-test-support'
import {
  option,
  pressedScope,
  scopeNames,
  scopeOption,
} from '../../plan/wall-finish-section-outside-fixtures-test-support'
import { LEFT_SIDE, RIGHT_SIDE, inspectPartition } from './wall-inspector-coverings-test-support'
import { inspect, storyProject } from './wall-inspector-live-test-support'

afterEach(cleanup)

const CLADDINGS_ONLY = Object.values(builtinCladdingPatterns.entries)
  .map((entry) => entry.name)
  .filter((name) => !COVERING_NAMES.includes(name))

describe('the two faces of an outer wall in the wall inspector', () => {
  it('keep the claddings to the outside and the coverings to the letter', async () => {
    const user = userEvent.setup()
    inspect('west', storyProject())

    expect(scopeNames()).toEqual(['This story', THIS_WALL, 'An area'])
    expect(screen.getByRole('group', { name: 'Cladding' })).toBeInTheDocument()
    expect(screen.queryByRole('radio', { name: 'Striped wallpaper' })).not.toBeInTheDocument()

    await user.click(option('A'))

    expect(scopeNames()).toEqual([ALL_WALLS, THIS_WALL, 'An area'])
    expect(coveringOption('Striped wallpaper')).toBeInTheDocument()
    for (const name of CLADDINGS_ONLY) {
      expect(screen.queryByRole('radio', { name })).not.toBeInTheDocument()
    }
  })
})

describe('a covering chosen for all walls of the room from a wall', () => {
  it('is stored once, with the record of that room, in one undo step', async () => {
    const user = userEvent.setup()
    const { session, paint } = inspectPartition(twoRoomProject())
    await user.click(option('A'))

    await user.click(coveringOption('Subway tile'))

    const recordId = roomNodeAt(session.getProject(), LEFT_POINT).recordId ?? ''
    expect(session.getProject().roomRecords).toHaveLength(1)
    expect(paint()).toEqual({
      [roomSurfaceKey('room-walls', recordId)]: coveringOf('subway-tile'),
    })
    expect(roomNodeAt(session.getProject(), RIGHT_POINT).recordId).toBeUndefined()
    expect(pressedScope()).toEqual([ALL_WALLS])
    expect(coveringOption('Subway tile')).toBeChecked()

    act(() => {
      session.undo()
    })

    expect(paint() ?? {}).toEqual({})
    expect(session.getProject().roomRecords ?? []).toEqual([])
    expect(session.canUndo()).toBe(false)
  })
})

describe('"This wall" in the wall inspector', () => {
  it('takes the next covering for its side alone, and stores nothing before that', async () => {
    const user = userEvent.setup()
    const maroon = solidTreatment(colorFromHex('#6e2b2b'), 'matte')
    const project = painted(
      twoRoomProject(),
      [wallsOfRoomAt(LEFT_POINT), coveringOf('striped-wallpaper')],
      [() => RIGHT_SIDE, maroon],
    )
    const { session, surfaces, paint } = inspectPartition(project)
    await user.click(option('A'))

    await user.click(scopeOption(THIS_WALL))

    expect(surfaces.getActiveSurface()).toEqual(LEFT_SIDE)
    expect(paint()).toEqual(project.paint)
    expect(session.canUndo()).toBe(false)

    await user.click(coveringOption('Beadboard'))

    expect(paint()).toEqual({
      ...project.paint,
      [surfaceKey(LEFT_SIDE)]: expect.objectContaining({ patternId: 'beadboard' }),
    })

    act(() => {
      session.undo()
    })

    expect(paint()).toEqual(project.paint)
    expect(session.canUndo()).toBe(false)
  })
})
