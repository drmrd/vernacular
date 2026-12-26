import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CLEAR_SURFACE_PAINT, solidTreatment } from '../../core'
import {
  ALL_ROOMS,
  PALETTE_COLOR,
  UNRECORDED_ROOM,
  type SectionRoom,
} from './room-finish-section-fixtures-test-support'
import { button, renderSection } from './room-finish-section-test-support'

afterEach(cleanup)

const SAME_AS_ALL_ROOMS = 'Same as all rooms'
const MATTE = solidTreatment(PALETTE_COLOR.color, 'matte')
const FLOOR_KEY = 'room-floor:r1'
const CEILING_KEY = 'room-ceiling:r1'
const STORY_KEY = 'floor:g'
const STORY_CEILING_KEY = 'ceiling:g'
const OWN_FLOOR = { [FLOOR_KEY]: MATTE }
const OWN_FLOOR_AND_CEILING = { [FLOOR_KEY]: MATTE, [CEILING_KEY]: MATTE }
const OWN_AND_STORY_FINISHES = {
  ...OWN_FLOOR_AND_CEILING,
  [STORY_KEY]: MATTE,
  [STORY_CEILING_KEY]: MATTE,
}

function offered(): HTMLElement | null {
  return screen.queryByRole('button', { name: SAME_AS_ALL_ROOMS })
}

describe('RoomFinishSection "Same as all rooms"', () => {
  it.each([
    ['Floor', FLOOR_KEY],
    ['Ceiling', CEILING_KEY],
  ])('clears the finish this room has of its own on its %s', async (surface, key) => {
    const user = userEvent.setup()
    const { dispatch } = renderSection({ paint: OWN_FLOOR_AND_CEILING })
    await user.click(button(surface))

    await user.click(button(SAME_AS_ALL_ROOMS))

    expect(dispatch).toHaveBeenCalledTimes(1)
    const command = dispatch.mock.calls[0]?.[0]
    expect(command?.type).toBe(CLEAR_SURFACE_PAINT)
    expect(command?.params).toStrictEqual({ key, roomRecordId: 'r1' })
  })

  it('is the last control of the section', () => {
    renderSection({ paint: OWN_FLOOR })

    const controls = document.querySelectorAll('button, input, select, textarea')

    expect(controls[controls.length - 1]).toBe(button(SAME_AS_ALL_ROOMS))
  })
})

describe('RoomFinishSection without "Same as all rooms"', () => {
  it.each(['Floor', 'Ceiling'])(
    'offers nothing to clear on the %s of all rooms on the floor',
    async (surface) => {
      const user = userEvent.setup()
      renderSection({ paint: OWN_AND_STORY_FINISHES })
      await user.click(button(surface))

      await user.click(button(ALL_ROOMS))

      expect(offered()).not.toBeInTheDocument()
    },
  )

  it.each<[string, SectionRoom | undefined]>([
    ['with a record', undefined],
    ['without a record', UNRECORDED_ROOM],
  ])('offers nothing to clear for a room %s that follows its story', (_, room) => {
    renderSection({ ...(room && { room }), paint: { [STORY_KEY]: MATTE } })

    expect(offered()).not.toBeInTheDocument()
  })

  it('offers nothing to clear on the ceiling of a room with only a floor finish', async () => {
    const user = userEvent.setup()
    renderSection({ paint: OWN_FLOOR })

    await user.click(button('Ceiling'))

    expect(offered()).not.toBeInTheDocument()
  })
})
