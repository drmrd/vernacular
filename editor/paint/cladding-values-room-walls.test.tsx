import { describe, expect, it } from 'vitest'
import { act } from '@testing-library/react'
import type { EditorSession } from '../../bridge'
import {
  patternTreatment,
  renameFloor,
  roomSurfaceKey,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { RIGHT_POINT } from '../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { pause, press, textField, typeAndPause } from '../elements/live-inspector-test-support'
import { installFakeClock, typingUser } from '../plan/live-field-test-support'
import { DISTINCT_COLORS, paintOf } from './cladding-values-fixtures-test-support'
import { leaveField, renderRoomWallValues } from './cladding-values-test-support'

installFakeClock()

const STORY: SurfaceRef = { kind: 'story-walls', floorId: GROUND_FLOOR_ID }
const COLORS = [DISTINCT_COLORS[0]!.color, DISTINCT_COLORS[1]!.color]
const STORY_SCALE = 300
const NEW_FLOOR_NAME = 'Main floor'
const PAPER = patternTreatment('striped-wallpaper', STORY_SCALE, COLORS)
const STORY_PAINT = paintOf([STORY, PAPER])

const sized = (scale: number): SurfaceTreatment =>
  patternTreatment('striped-wallpaper', scale, COLORS)

const paintNow = (session: EditorSession) => session.getProject().paint

const recordIds = (session: EditorSession) =>
  (session.getProject().roomRecords ?? []).map(({ id }) => id)

/** The paint of the story, and an entry at the size given for the walls of the one named room. */
function withRoomWalls(session: EditorSession, scale: number) {
  const [recordId = ''] = recordIds(session)
  return { ...STORY_PAINT, [roomSurfaceKey('room-walls', recordId)]: sized(scale) }
}

const repeatField = () => textField('Repeat')

/**
 * Types each key into whatever holds the focus, as a user does, and rests after each, which is long
 * enough for the value so far to be stored.
 */
async function pressWithPauses(keys: string[]): Promise<void> {
  const input = repeatField()
  for (const key of keys) {
    await typingUser().keyboard(key)
    pause()
    expect(input).toHaveFocus()
  }
}

/** Types the keys as `pressWithPauses` does, in place of the value that the field shows. */
async function typeWithPauses(keys: string[]): Promise<void> {
  await typingUser().clear(repeatField())
  await pressWithPauses(keys)
}

describe('a size typed for the walls of a room that shows the paper of its story', () => {
  it('keeps the field in focus and stores every digit for that room alone', async () => {
    const { session } = renderRoomWallValues(STORY_PAINT)

    await typeWithPauses(['1', '2', '0'])

    expect(repeatField()).toHaveValue('120')
    expect(recordIds(session)).toHaveLength(1)
    expect(paintNow(session)).toStrictEqual(withRoomWalls(session, 120))
  })

  it('takes the next digit in the same field after another write has ended the edit', async () => {
    const { session } = renderRoomWallValues(STORY_PAINT)
    await typeWithPauses(['1'])
    const input = repeatField()

    act(() => {
      session.dispatch(renameFloor(GROUND_FLOOR_ID, NEW_FLOOR_NAME))
    })
    await pressWithPauses(['2'])

    expect(session.getProject().floors[0]!.name).toBe(NEW_FLOOR_NAME)
    expect(repeatField()).toBe(input)
    expect(input).toHaveFocus()
    expect(recordIds(session)).toHaveLength(1)
    expect(paintNow(session)).toStrictEqual(withRoomWalls(session, 12))
  })

  it('is one undo step, which takes back the entry and the record of the room', async () => {
    const { session } = renderRoomWallValues(STORY_PAINT)
    await typeWithPauses(['1', '2', '0'])
    await leaveField()

    act(() => {
      session.undo()
    })

    expect(paintNow(session)).toStrictEqual(STORY_PAINT)
    expect(recordIds(session)).toEqual([])
    expect(session.canUndo()).toBe(false)
  })

  it('takes a second size typed after the first is committed', async () => {
    const { session } = renderRoomWallValues(STORY_PAINT)
    await typeWithPauses(['1', '2', '0'])
    await leaveField()

    await typeAndPause(repeatField(), '250')
    await leaveField()

    expect(recordIds(session)).toHaveLength(1)
    expect(paintNow(session)).toStrictEqual(withRoomWalls(session, 250))
  })

  it('takes a size typed after Escape gave up the first', async () => {
    const { session } = renderRoomWallValues(STORY_PAINT)
    await typeWithPauses(['1'])
    await press('{Escape}')
    expect(paintNow(session)).toStrictEqual(STORY_PAINT)
    expect(recordIds(session)).toEqual([])
    expect(repeatField()).toHaveValue('300')

    await typeAndPause(repeatField(), '250')
    await leaveField()

    expect(paintNow(session)).toStrictEqual(withRoomWalls(session, 250))
  })
})

describe('a size refused for the walls of one room', () => {
  it('does not stay in the field of the walls of another room', async () => {
    const { show } = renderRoomWallValues(STORY_PAINT)
    await typeAndPause(repeatField(), '0')
    await leaveField()
    expect(repeatField()).toHaveAttribute('aria-invalid', 'true')

    show(RIGHT_POINT)

    expect(repeatField()).toHaveValue(String(STORY_SCALE))
    expect(repeatField()).not.toHaveAttribute('aria-invalid')
  })
})
