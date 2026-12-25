import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../bridge'
import {
  assignSurfaceTreatment,
  colorFromHex,
  ownSurfacePaint,
  roomSurfaceKey,
  roomSurfaceRef,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  type SurfaceRef,
} from '../../core'
import { GRASS, newPaintDispatcher } from '../paint/texture-picker-test-support'
import { RoomFinishSection } from './room-finish-section'
import {
  ALL_ROOMS,
  OTHER_PALETTE_COLOR,
  PALETTE_COLOR,
  RECORDED_ROOM,
  SAMPLE_COLOR,
  STORY_CEILING,
  STORY_FLOOR,
} from './room-finish-section-fixtures-test-support'
import { button, hintLines, renderSection } from './room-finish-section-test-support'

afterEach(cleanup)

const ROOM_FLOOR = roomSurfaceRef('room-floor', RECORDED_ROOM)
const ROOM_CEILING = roomSurfaceRef('room-ceiling', RECORDED_ROOM)
const STORY_COLOR = solidTreatment(PALETTE_COLOR.color, 'matte')
const OWN_COLOR = solidTreatment(OTHER_PALETTE_COLOR.color, 'matte')
const STORY_PAINT = { [surfaceKey(STORY_FLOOR)]: STORY_COLOR }
const OWN_FLOOR_PAINT = { [roomSurfaceKey('room-floor', 'r1')]: OWN_COLOR }
const OWN_CEILING_PAINT = { [roomSurfaceKey('room-ceiling', 'r1')]: OWN_COLOR }

const FOLLOWS = 'This room uses the finish of all rooms on this floor.'
const OWN_FLOOR = 'This room has its own floor finish.'
const OWN_CEILING = 'This room has its own ceiling finish.'
const KEPT = 'Rooms with their own finish keep it.'

describe('RoomFinishSection', () => {
  it('renders Floor and Ceiling chips for the room floor surfaces', () => {
    renderSection()
    expect(screen.getByRole('button', { name: 'Floor' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ceiling' })).toBeInTheDocument()
  })

  it('labels the section "Finish"', () => {
    renderSection()
    const label = screen.getByText('Finish', { selector: '.ds-section-label' })
    expect(label).not.toHaveClass('finish-section__label')
  })

  it('routes the surface chips through the design-system Segmented option vocabulary', () => {
    renderSection()

    expect(screen.getByRole('group', { name: 'Surface' })).toBeInTheDocument()

    const floor = button('Floor')
    const ceiling = button('Ceiling')

    for (const chip of [floor, ceiling]) {
      expect(chip).toHaveClass('ds-segmented__option')
      expect(chip).not.toHaveClass('finish-section__chip')
    }

    expect(floor).toHaveClass('is-active')
    expect(floor).toHaveAttribute('aria-pressed', 'true')
    expect(ceiling).not.toHaveClass('is-active')
  })

  it('switches the active surface when Ceiling is clicked', async () => {
    const user = userEvent.setup()
    renderSection()

    await user.click(button('Ceiling'))

    expect(button('Ceiling')).toHaveClass('is-active')
    expect(button('Ceiling')).toHaveAttribute('aria-pressed', 'true')
    expect(button('Floor')).not.toHaveClass('is-active')
  })
})

describe('RoomFinishSection line of text', () => {
  it.each<[string, Parameters<typeof renderSection>[0], string]>([
    ['a room that follows its story', { paint: STORY_PAINT }, FOLLOWS],
    ['a room with its own floor finish', { paint: OWN_FLOOR_PAINT }, OWN_FLOOR],
    [
      'the ceiling of a room with only its own floor finish',
      { paint: OWN_FLOOR_PAINT, active: ROOM_CEILING },
      FOLLOWS,
    ],
    [
      'a room with its own ceiling finish',
      { paint: OWN_CEILING_PAINT, active: ROOM_CEILING },
      OWN_CEILING,
    ],
    ['all rooms, over a floor', { paint: OWN_FLOOR_PAINT, active: STORY_FLOOR }, KEPT],
    ['all rooms, over a ceiling', { active: STORY_CEILING }, KEPT],
  ])('says what holds for %s', (_, options, text) => {
    renderSection(options)

    expect(hintLines()).toEqual([text])
  })
})

describe('RoomFinishSection chosen color', () => {
  it('shows the color of the story on a room that follows it, and stores nothing on a click', async () => {
    const user = userEvent.setup()
    const { dispatch } = renderSection({ paint: STORY_PAINT })
    expect(button('This room')).toHaveAttribute('aria-pressed', 'true')
    expect(button(PALETTE_COLOR.name)).toHaveAttribute('aria-pressed', 'true')

    await user.click(button(PALETTE_COLOR.name))

    expect(dispatch).not.toHaveBeenCalled()
  })

  it('shows the own color of a room, and that of the story for all rooms', async () => {
    const user = userEvent.setup()
    renderSection({ paint: { ...STORY_PAINT, ...OWN_FLOOR_PAINT } })
    expect(button(OTHER_PALETTE_COLOR.name)).toHaveAttribute('aria-pressed', 'true')

    await user.click(button(ALL_ROOMS))

    expect(button(PALETTE_COLOR.name)).toHaveAttribute('aria-pressed', 'true')
    expect(button(OTHER_PALETTE_COLOR.name)).toHaveAttribute('aria-pressed', 'false')
  })
})

describe('RoomFinishSection pickers', () => {
  it.each([
    ['This room', 'Floor'],
    ['This room', 'Ceiling'],
    [ALL_ROOMS, 'Floor'],
    [ALL_ROOMS, 'Ceiling'],
  ])('offers the textures, and patterns for a floor only, on %s / %s', async (scope, surface) => {
    const user = userEvent.setup()
    renderSection()
    await user.click(button(scope))
    await user.click(button(surface))

    expect(await screen.findByRole('radio', { name: GRASS.name })).toBeInTheDocument()
    expect(screen.queryAllByRole('group', { name: 'Floor pattern' })).toHaveLength(
      surface === 'Floor' ? 1 : 0,
    )
  })
})

describe('RoomFinishSection perceived-color readout', () => {
  it.each<[string, SurfaceRef]>([
    ['Floor', ROOM_FLOOR],
    ['Ceiling', ROOM_CEILING],
  ])("shows under the sampled %s of the room, and not for all rooms'", async (surface, sampled) => {
    const user = userEvent.setup()
    renderSection({ sampled })
    await user.click(button(surface))

    expect(screen.getByText(SAMPLE_COLOR.srgbHex)).toHaveAttribute(
      'data-perceived',
      SAMPLE_COLOR.srgbHex,
    )

    await user.click(button(ALL_ROOMS))

    expect(screen.queryByText('Under this light')).toBeNull()
  })

  it('does not show for the floor when the sample names the ceiling of the room', () => {
    renderSection({ sampled: ROOM_CEILING })

    expect(screen.queryByText('Under this light')).toBeNull()
  })

  it('renders no perceived-color readout when there is no PerceivedColorContext provider', () => {
    // The committed Storybook stories of this section render without a
    // PerceivedColorContext.Provider. If mounting the readout changed what is
    // rendered in that unwrapped case, every one of those story baselines would
    // move the moment the readout landed.
    render(
      <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
        <RoomFinishSection
          room={RECORDED_ROOM}
          treatmentFor={() => undefined}
          ownTreatmentFor={() => undefined}
          recent={[]}
          dispatch={vi.fn()}
        />
      </SurfaceSelectionProvider>,
    )

    expect(document.querySelector('[data-perceived]')).toBeNull()
  })
})

describe('RoomFinishSection color on an image finish', () => {
  it.each<{ surface: SurfaceRef }>([{ surface: STORY_FLOOR }, { surface: STORY_CEILING }])(
    'choosing a color for all rooms on the $surface.kind keeps its image and rotation',
    async ({ surface }) => {
      const user = userEvent.setup()
      const { project, dispatcher } = newPaintDispatcher()
      const rotation = 90
      dispatcher.dispatch(
        assignSurfaceTreatment(
          surface,
          tiledImageTreatment(GRASS.reference, { tint: colorFromHex('#6e2b2b'), rotation }),
        ),
      )
      const store = createSurfaceSelectionStore()
      store.select(surface)
      render(
        <SurfaceSelectionProvider store={store}>
          <RoomFinishSection
            room={RECORDED_ROOM}
            treatmentFor={(ref) => project.paint?.[surfaceKey(ref)]}
            ownTreatmentFor={(ref) => ownSurfacePaint(project, ref)}
            recent={[]}
            dispatch={(command) => dispatcher.dispatch(command)}
          />
        </SurfaceSelectionProvider>,
      )

      await user.click(button(PALETTE_COLOR.name))

      expect(project.paint?.[surfaceKey(surface)]).toEqual(
        tiledImageTreatment(GRASS.reference, { tint: PALETTE_COLOR.color, rotation }),
      )
    },
  )
})
