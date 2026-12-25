import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, act, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  ASSIGN_SURFACE_TREATMENT,
  builtinFloorPatterns,
  roomSurfaceKey,
  roomSurfaceRef,
  solidTreatment,
  type AssignSurfaceTreatmentParams,
  type ProjectCommand,
  type RoomSurfaceKind,
  type SurfaceRef,
} from '../../core'
import { GRASS } from '../paint/texture-picker-test-support'
import {
  ALL_ROOMS,
  PALETTE_COLOR,
  RECORDED_ROOM,
  STORY_CEILING,
  STORY_FLOOR,
  UNRECORDED_ROOM,
} from './room-finish-section-fixtures-test-support'
import { button, chosenIn, renderSection } from './room-finish-section-test-support'

afterEach(cleanup)

const OTHER_ROOM = { id: 'room:record:r2', floorId: 'g', recordId: 'r2' }
const UPPER_ROOM = { id: 'room:record:r3', floorId: 'u', recordId: 'r3' }
const MATTE = solidTreatment(PALETTE_COLOR.color, 'matte')
const PATTERN = Object.values(builtinFloorPatterns.entries)[0]!

function paramsOf(command: ProjectCommand | undefined): AssignSurfaceTreatmentParams {
  expect(command?.type).toBe(ASSIGN_SURFACE_TREATMENT)
  return command?.params as AssignSurfaceTreatmentParams
}

describe('RoomFinishSection layout', () => {
  it('puts the label, "Applies to", one line of text, "Surface", and the pickers in that order', () => {
    renderSection()

    const appliesTo = screen.getByRole('group', { name: 'Applies to' })
    expect(
      within(appliesTo)
        .getAllByRole('button')
        .map((choice) => choice.textContent),
    ).toEqual(['This room', ALL_ROOMS])
    const inOrder = [
      screen.getByText('Finish', { selector: '.ds-section-label' }),
      appliesTo,
      document.querySelector('.finish-section__hint')!,
      screen.getByRole('group', { name: 'Surface' }),
      screen.getByLabelText('Search colors'),
    ]
    for (const [index, element] of inOrder.slice(1).entries()) {
      expect(inOrder[index]!.compareDocumentPosition(element)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
    }
  })
})

describe('RoomFinishSection reads its choices from the active surface', () => {
  it.each<{ name: string; active?: SurfaceRef; scope: string; surface: string }>([
    { name: 'no surface', scope: 'This room', surface: 'Floor' },
    { name: 'the floor of its story', active: STORY_FLOOR, scope: ALL_ROOMS, surface: 'Floor' },
    {
      name: 'the ceiling of its story',
      active: STORY_CEILING,
      scope: ALL_ROOMS,
      surface: 'Ceiling',
    },
    {
      name: 'its own floor',
      active: roomSurfaceRef('room-floor', RECORDED_ROOM),
      scope: 'This room',
      surface: 'Floor',
    },
    {
      name: 'its own ceiling',
      active: roomSurfaceRef('room-ceiling', RECORDED_ROOM),
      scope: 'This room',
      surface: 'Ceiling',
    },
    {
      name: "another room's floor",
      active: roomSurfaceRef('room-floor', OTHER_ROOM),
      scope: 'This room',
      surface: 'Floor',
    },
    {
      name: "another room's ceiling",
      active: roomSurfaceRef('room-ceiling', OTHER_ROOM),
      scope: 'This room',
      surface: 'Ceiling',
    },
    {
      name: "another story's floor",
      active: { kind: 'floor', floorId: 'u' },
      scope: 'This room',
      surface: 'Floor',
    },
    {
      name: "another story's ceiling",
      active: { kind: 'ceiling', floorId: 'u' },
      scope: 'This room',
      surface: 'Floor',
    },
    {
      name: 'the ceiling of a room on another story',
      active: roomSurfaceRef('room-ceiling', UPPER_ROOM),
      scope: 'This room',
      surface: 'Floor',
    },
    {
      name: 'a wall face',
      active: { kind: 'wall-face', wallId: 'w1', side: 'left' },
      scope: 'This room',
      surface: 'Floor',
    },
  ])('with $name active', ({ active, scope, surface }) => {
    renderSection(active === undefined ? {} : { active })

    expect(chosenIn('Applies to')).toBe(scope)
    expect(chosenIn('Surface')).toBe(surface)
  })

  it('reads them again when the active surface changes', () => {
    const { store } = renderSection()

    act(() => store.select(STORY_CEILING))

    expect(chosenIn('Applies to')).toBe(ALL_ROOMS)
    expect(chosenIn('Surface')).toBe('Ceiling')

    act(() => store.select({ kind: 'wall-face', wallId: 'w1', side: 'left' }))

    expect(chosenIn('Applies to')).toBe('This room')
    expect(chosenIn('Surface')).toBe('Floor')
  })
})

describe('RoomFinishSection switches', () => {
  it.each([
    ['a room with a record', RECORDED_ROOM],
    ['a room without a record', UNRECORDED_ROOM],
  ])('each keep the choice of the other for %s', async (_, room) => {
    const user = userEvent.setup()
    const { store } = renderSection({ room })

    await user.click(button('Ceiling'))
    expect(store.getActiveSurface()).toEqual(roomSurfaceRef('room-ceiling', room))

    await user.click(button(ALL_ROOMS))
    expect(store.getActiveSurface()).toEqual(STORY_CEILING)

    await user.click(button('Floor'))
    expect(store.getActiveSurface()).toEqual(STORY_FLOOR)

    await user.click(button('This room'))
    expect(store.getActiveSurface()).toEqual(roomSurfaceRef('room-floor', room))
  })
})

describe('RoomFinishSection color pick', () => {
  it.each([
    ['Floor', 'room-floor:r1'],
    ['Ceiling', 'room-ceiling:r1'],
  ])('gives this room alone the color on its %s', async (surface, key) => {
    const user = userEvent.setup()
    const { dispatch } = renderSection()
    await user.click(button(surface))

    await user.click(button(PALETTE_COLOR.name))

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(paramsOf(dispatch.mock.calls[0]?.[0])).toEqual({
      key,
      treatment: MATTE,
      room: { roomId: 'room:record:r1', recordId: 'r1' },
    })
  })

  it('names a new record for a room that has none', async () => {
    const user = userEvent.setup()
    const { dispatch } = renderSection({ room: UNRECORDED_ROOM })

    await user.click(button(PALETTE_COLOR.name))

    const params = paramsOf(dispatch.mock.calls[0]?.[0])
    expect(params.room?.roomId).toBe('room:faces:w1')
    expect(params.key).toBe(roomSurfaceKey('room-floor', params.room?.recordId ?? ''))
  })

  it.each([
    ['Floor', 'floor:g'],
    ['Ceiling', 'ceiling:g'],
  ])('gives the whole story the color on its %s, naming no room', async (surface, key) => {
    const user = userEvent.setup()
    const { dispatch } = renderSection()
    await user.click(button(ALL_ROOMS))
    await user.click(button(surface))

    await user.click(button(PALETTE_COLOR.name))

    expect(dispatch).toHaveBeenCalledTimes(1)
    expect(paramsOf(dispatch.mock.calls[0]?.[0])).toStrictEqual({ key, treatment: MATTE })
  })

  it.each([PATTERN.name, GRASS.name])('gives this room alone the choice of %s', async (choice) => {
    const user = userEvent.setup()
    const { dispatch } = renderSection()
    await user.click(button('This room'))

    await user.click(await screen.findByRole('radio', { name: choice }))

    expect(paramsOf(dispatch.mock.calls[0]?.[0]).key).toBe('room-floor:r1')
  })
})

describe('RoomFinishSection when the active surface names the room by an id it no longer has', () => {
  const GONE = { id: 'room:record:gone', floorId: 'g', recordId: 'gone' }

  it.each<[string, RoomSurfaceKind]>([
    ['Floor', 'room-floor'],
    ['Ceiling', 'room-ceiling'],
  ])(
    'gives the color to the %s of the room it shows, which has a record',
    async (surface, kind) => {
      const user = userEvent.setup()
      const active = roomSurfaceRef(kind, UNRECORDED_ROOM)
      const { dispatch } = renderSection({ active })
      expect(chosenIn('Applies to')).toBe('This room')
      expect(chosenIn('Surface')).toBe(surface)

      await user.click(button(PALETTE_COLOR.name))

      expect(paramsOf(dispatch.mock.calls[0]?.[0])).toEqual({
        key: roomSurfaceKey(kind, 'r1'),
        treatment: MATTE,
        room: { roomId: 'room:record:r1', recordId: 'r1' },
      })
    },
  )

  it('gives the color to the room it shows, which has lost its record', async () => {
    const user = userEvent.setup()
    const active = roomSurfaceRef('room-floor', GONE)
    const { dispatch } = renderSection({ room: UNRECORDED_ROOM, active })

    await user.click(button(PALETTE_COLOR.name))

    const params = paramsOf(dispatch.mock.calls[0]?.[0])
    expect(params.room?.roomId).toBe('room:faces:w1')
    expect(params.room?.recordId).not.toBe('gone')
  })
})
