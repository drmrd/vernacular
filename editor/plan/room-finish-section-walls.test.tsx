import { describe, it, expect, afterEach } from 'vitest'
import { screen, cleanup, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  builtinInteriorWallCoverings,
  getEntry,
  roomSurfaceKey,
  roomSurfaceRef,
  solidTreatment,
  treatmentForPattern,
  type SurfaceRef,
} from '../../core'
import { GRASS } from '../paint/texture-picker-test-support'
import {
  ALL_ROOMS,
  PALETTE_COLOR,
  RECORDED_ROOM,
  STORY_CEILING,
  STORY_WALLS,
  UNRECORDED_ROOM,
} from './room-finish-section-fixtures-test-support'
import { button, chosenIn, renderSection } from './room-finish-section-test-support'

afterEach(cleanup)

const ROOM_WALLS = roomSurfaceRef('room-walls', RECORDED_ROOM)
const SOLID = solidTreatment(PALETTE_COLOR.color, 'matte')
const PAPER = treatmentForPattern(getEntry(builtinInteriorWallCoverings, 'striped-wallpaper')!)
const OWN_WALLS_PAINT = { [roomSurfaceKey('room-walls', 'r1')]: SOLID }
const OWN_FLOOR_PAINT = { [roomSurfaceKey('room-floor', 'r1')]: SOLID }

const FOLLOWS = 'This room uses the finish of all rooms on this floor.'
const OWN_WALLS = 'This room has its own wall finish.'
const KEPT = 'Rooms with their own finish keep it.'
const ONE_WALL = 'For one wall, select the wall and choose This wall.'
const RESET = 'Reset them'
const OWN_COUNT = /keeps? (its|their) own finish\.$/

const face = (wallId: string): SurfaceRef => ({ kind: 'wall-face', wallId, side: 'left' })
const OWN_FACES = { room: [face('w1')], story: [face('w1'), face('w2'), face('w3')] }

function surfaceChoices(): (string | null)[] {
  const surface = screen.getByRole('group', { name: 'Surface' })
  return within(surface)
    .getAllByRole('button')
    .map((choice) => choice.textContent)
}

describe('the walls among the surfaces of a room', () => {
  it('stand between the floor and the ceiling', () => {
    renderSection()

    expect(surfaceChoices()).toEqual(['Floor', 'Walls', 'Ceiling'])
  })

  it.each([
    ['a room with a record', RECORDED_ROOM],
    ['a room without a record', UNRECORDED_ROOM],
  ])('are chosen beside "Applies to", which keeps its own choice, for %s', async (_, room) => {
    const user = userEvent.setup()
    const { store } = renderSection({ room })

    await user.click(button('Walls'))
    expect(store.getActiveSurface()).toEqual(roomSurfaceRef('room-walls', room))

    await user.click(button(ALL_ROOMS))
    expect(store.getActiveSurface()).toEqual(STORY_WALLS)
    expect(chosenIn('Surface')).toBe('Walls')

    await user.click(button('Ceiling'))
    expect(store.getActiveSurface()).toEqual(STORY_CEILING)

    await user.click(button('Walls'))
    expect(store.getActiveSurface()).toEqual(STORY_WALLS)
    expect(chosenIn('Applies to')).toBe(ALL_ROOMS)

    await user.click(button('This room'))
    expect(store.getActiveSurface()).toEqual(roomSurfaceRef('room-walls', room))
  })

  it.each<[string, SurfaceRef | undefined]>([
    ['nothing', undefined],
    ['its walls', ROOM_WALLS],
    ['the walls of its story', STORY_WALLS],
  ])('are no choice for a room open to the sky, with %s active', (_, active) => {
    renderSection({ room: { ...RECORDED_ROOM, openToSky: true }, ...(active && { active }) })

    expect(surfaceChoices()).toEqual(['Floor', 'Ceiling'])
    expect(chosenIn('Surface')).toBe('Floor')
  })
})

describe('the pickers for the walls of a room', () => {
  it.each([
    ['this room', ROOM_WALLS],
    ['all rooms on this floor', STORY_WALLS],
  ])('list every wall covering and "Plain color" for %s', async (_, active) => {
    renderSection({ active })

    const coverings = screen.getByRole('group', { name: 'Wall covering' })
    const names = Object.values(builtinInteriorWallCoverings.entries).map((entry) => entry.name)
    expect(within(coverings).getAllByRole('radio')).toHaveLength(names.length + 1)
    for (const name of ['Plain color', ...names]) {
      expect(within(coverings).getByRole('radio', { name })).toBeInTheDocument()
    }
    expect(await screen.findByRole('radio', { name: GRASS.name })).toBeInTheDocument()
  })

  it.each([
    ['a plain color', SOLID, 1],
    ['a wallpaper', PAPER, 0],
  ])('offer a sheen for a plain color only, here over %s', (_, treatment, sheens) => {
    renderSection({
      active: ROOM_WALLS,
      paint: { [roomSurfaceKey('room-walls', 'r1')]: treatment },
    })

    expect(screen.getByRole('group', { name: 'Wall covering' })).toBeInTheDocument()
    expect(screen.queryAllByRole('group', { name: 'Finish' })).toHaveLength(sheens)
  })
})

describe('the lines of text for the walls of a room', () => {
  it.each<[string, Parameters<typeof renderSection>[0], string]>([
    ['a room with its own wall finish', { paint: OWN_WALLS_PAINT, active: ROOM_WALLS }, OWN_WALLS],
    ['a room with its own floor only', { paint: OWN_FLOOR_PAINT, active: ROOM_WALLS }, FOLLOWS],
    ['all rooms on this floor', { active: STORY_WALLS }, KEPT],
  ])('say what holds for %s', (_, options, text) => {
    renderSection(options)

    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it('tell how to finish one wall, for the walls alone', async () => {
    const user = userEvent.setup()
    renderSection()
    expect(screen.queryByText(ONE_WALL)).not.toBeInTheDocument()

    await user.click(button('Walls'))
    expect(screen.getByText(ONE_WALL)).toBeInTheDocument()

    await user.click(button(ALL_ROOMS))
    expect(screen.getByText(ONE_WALL)).toBeInTheDocument()

    await user.click(button('Ceiling'))
    expect(screen.queryByText(ONE_WALL)).not.toBeInTheDocument()
  })
})

describe('the wall faces that keep their own finish', () => {
  it.each<{ active: SurfaceRef; line: string; faces: SurfaceRef[] }>([
    { active: ROOM_WALLS, line: '1 wall face keeps its own finish.', faces: OWN_FACES.room },
    { active: STORY_WALLS, line: '3 wall faces keep their own finish.', faces: OWN_FACES.story },
  ])('are counted as "$line" and reset together', async ({ active, line, faces }) => {
    const user = userEvent.setup()
    const { resetWallFaces } = renderSection({ active, ownFaces: OWN_FACES })

    expect(screen.getByText(line).closest('[role="status"]')).not.toBeNull()

    await user.click(button(RESET))

    expect(resetWallFaces).toHaveBeenCalledExactlyOnceWith(faces)
  })

  it.each(['Floor', 'Ceiling'])('are not counted on the %s', async (surface) => {
    const user = userEvent.setup()
    renderSection({ active: ROOM_WALLS, ownFaces: OWN_FACES })
    expect(button(RESET)).toBeInTheDocument()

    await user.click(button(surface))

    expect(screen.queryByText(OWN_COUNT)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: RESET })).not.toBeInTheDocument()
  })

  it('are not mentioned when there are none', () => {
    renderSection({ active: ROOM_WALLS })

    expect(chosenIn('Surface')).toBe('Walls')
    expect(screen.queryByText(OWN_COUNT)).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: RESET })).not.toBeInTheDocument()
  })
})
