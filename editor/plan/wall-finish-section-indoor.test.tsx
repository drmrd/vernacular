import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  colorFromHex,
  describePerceivedShift,
  perceivedShiftLabel,
  solidTreatment,
  surfaceKey,
  type SurfaceRef,
} from '../../core'
import {
  LEFT_POINT,
  PARTITION_WALL_ID,
  RIGHT_POINT,
  roomSurfaceAt,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { expectInOrder } from './document-order-test-support'
import {
  ALL_WALLS,
  COVERING_NAMES,
  THIS_WALL,
  coveringGroup,
  coveringOf,
  coveringOption,
  painted,
  wallsOfRoomAt,
} from './indoor-wall-test-support'
import { renderIndoorSection } from './wall-finish-section-indoor-test-support'
import {
  SAMPLE,
  option,
  pressedScope,
  scopeNames,
  scopeOption,
} from './wall-finish-section-outside-fixtures-test-support'

afterEach(cleanup)

const sideOf = (wallId: string, side: 'left' | 'right'): SurfaceRef => ({
  kind: 'wall-face',
  wallId,
  side,
})
const LEFT_SIDE = sideOf(PARTITION_WALL_ID, 'left')
const appliesToGroup = () => screen.queryByRole('group', { name: 'Applies to' })
const roomWallsAt = (point: typeof LEFT_POINT) =>
  roomSurfaceAt(twoRoomProject(), point, 'room-walls')

describe('a letter of the wall section beside a room', () => {
  it.each(['A', 'B'])(
    'starts, under %s, on all walls of the room, with "Applies to" before the coverings',
    async (letter) => {
      renderIndoorSection()

      await userEvent.setup().click(option(letter))

      expect(scopeNames()).toEqual([ALL_WALLS, THIS_WALL])
      expect(pressedScope()).toEqual([ALL_WALLS])
      expectInOrder([screen.getByRole('group', { name: 'Applies to' }), coveringGroup()])
      for (const name of COVERING_NAMES) {
        expect(coveringOption(name)).toBeInTheDocument()
      }
    },
  )

  it.each([
    { what: 'a section that is handed no stretch', letter: 'A', withoutIndoor: true },
    { what: 'the weather side of an outer wall', letter: 'B', withoutIndoor: false },
  ])('works on the whole side, for $what', async ({ letter, withoutIndoor }) => {
    const user = userEvent.setup()
    const { paint } = renderIndoorSection({ wallId: 'g-west', withoutIndoor })

    await user.click(option(letter))

    expect(appliesToGroup()).not.toBeInTheDocument()

    await user.click(coveringOption('Striped wallpaper'))

    const side = sideOf('g-west', letter === 'A' ? 'left' : 'right')
    expect(Object.keys(paint() ?? {})).toEqual([surfaceKey(side)])
  })
})

describe('the wall section with nothing of this wall active', () => {
  it.each<[string, SurfaceRef | undefined]>([
    ['nothing active', undefined],
    ['a surface of another wall active', sideOf('g-south', 'left')],
  ])('shows all walls of the first room and activates nothing, with %s', (_, active) => {
    const project = painted(twoRoomProject(), [
      wallsOfRoomAt(LEFT_POINT),
      coveringOf('striped-wallpaper'),
    ])

    const { surfaces } = renderIndoorSection({ project, ...(active && { active }) })

    expect(pressedScope()).toEqual([ALL_WALLS])
    expect(coveringOption('Striped wallpaper')).toBeChecked()
    expect(surfaces.getActiveSurface()).toEqual(active ?? null)
  })

  it('activates the walls of the room beside a letter on a click', async () => {
    const { surfaces } = renderIndoorSection()

    await userEvent.setup().click(option('B'))

    expect(surfaces.getActiveSurface()).toEqual(roomWallsAt(RIGHT_POINT))
  })

  it('activates a side with a finish of its own on a click', async () => {
    const project = painted(twoRoomProject(), [() => LEFT_SIDE, coveringOf('beadboard')])
    const { surfaces } = renderIndoorSection({ project })

    await userEvent.setup().click(option('A'))

    expect(surfaces.getActiveSurface()).toEqual(LEFT_SIDE)
    expect(pressedScope()).toEqual([THIS_WALL])
  })
})

describe('"Applies to" by keyboard', () => {
  it('is reached right after "Wall face" and pressed with Enter or Space', async () => {
    const user = userEvent.setup()
    renderIndoorSection()
    act(() => option('B').focus())

    await user.tab()
    expect(scopeOption(ALL_WALLS)).toHaveFocus()
    await user.tab()
    expect(scopeOption(THIS_WALL)).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(pressedScope()).toEqual([THIS_WALL])

    await user.tab({ shift: true })
    await user.keyboard(' ')

    expect(pressedScope()).toEqual([ALL_WALLS])
  })
})

const ROOM_COLOR = colorFromHex('#ffffff')
const SIDE_COLOR = colorFromHex('#101010')
const shiftFrom = (reference: typeof ROOM_COLOR) =>
  perceivedShiftLabel(describePerceivedShift(SAMPLE, reference))

describe('"Under this light" beside a room', () => {
  it('reads the whole side against the color that each option shows', async () => {
    const project = painted(
      twoRoomProject(),
      [wallsOfRoomAt(LEFT_POINT), solidTreatment(ROOM_COLOR, 'matte')],
      [() => LEFT_SIDE, solidTreatment(SIDE_COLOR, 'matte')],
    )
    renderIndoorSection({ project, active: LEFT_SIDE, sampledOn: LEFT_SIDE })
    expect(shiftFrom(SIDE_COLOR)).not.toBe(shiftFrom(ROOM_COLOR))

    expect(pressedScope()).toEqual([THIS_WALL])
    expect(screen.getByText(SAMPLE.srgbHex)).toBeInTheDocument()
    expect(screen.getByText(shiftFrom(SIDE_COLOR))).toBeInTheDocument()

    await userEvent.setup().click(scopeOption(ALL_WALLS))

    expect(screen.getByText(SAMPLE.srgbHex)).toBeInTheDocument()
    expect(screen.getByText(shiftFrom(ROOM_COLOR))).toBeInTheDocument()
  })
})
