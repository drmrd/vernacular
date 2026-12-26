import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../bridge'
import {
  builtinPalettes,
  roomSurfaceRef,
  solidTreatment,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../core'
import { RoomFinishSection } from './room-finish-section'

const ROOM = { id: 'room:record:parlor', floorId: 'ground', recordId: 'parlor' }
const ALL_ROOMS = 'All rooms on this floor'
const [STORY_COLOR, ROOM_COLOR] = Object.values(builtinPalettes.entries)[0]!.colors
const STORY_TREATMENT = solidTreatment(STORY_COLOR!.color, 'matte')
const ROOM_TREATMENT = solidTreatment(ROOM_COLOR!.color, 'matte')

/** Mounts the story with `surface` active, as after a pick of it. */
function selecting(surface: SurfaceRef): Decorator {
  const store = createSurfaceSelectionStore()
  store.select(surface)
  return (story) => <SurfaceSelectionProvider store={store}>{story()}</SurfaceSelectionProvider>
}

/** The lookups of a room with `own` on its floor, on a story with `story` on its floor. */
function floorFinishes({ own, story }: { own?: SurfaceTreatment; story?: SurfaceTreatment }) {
  const ownTreatmentFor = (ref: SurfaceRef) => (ref.kind === 'room-floor' ? own : undefined)
  const treatmentFor = (ref: SurfaceRef) =>
    ref.kind === 'floor' || ref.kind === 'room-floor' ? (ownTreatmentFor(ref) ?? story) : undefined
  return { ownTreatmentFor, treatmentFor }
}

function canvasOf(canvasElement: HTMLElement) {
  const screen = within(canvasElement)
  const button = (name: string) => screen.getByRole('button', { name })
  const expectPressed = (name: string) =>
    expect(button(name)).toHaveAttribute('aria-pressed', 'true')
  return { screen, button, expectPressed }
}

const meta: Meta<typeof RoomFinishSection> = {
  title: 'Editor/RoomFinishSection',
  component: RoomFinishSection,
  tags: ['autodocs'],
  decorators: [
    (story) => (
      <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
        {story()}
      </SurfaceSelectionProvider>
    ),
  ],
  // No finish anywhere by default, so the color picker seeds at the default matte finish
  // and the finish picker stays hidden until a color is chosen.
  args: { room: ROOM, recent: [], dispatch: fn(), ...floorFinishes({}) },
}

export default meta

type Story = StoryObj<typeof RoomFinishSection>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const { button, expectPressed } = canvasOf(canvasElement)
    await expectPressed('This room')
    await expectPressed('Floor')

    await userEvent.click(button('Ceiling'))
    await expectPressed('Ceiling')
    await expectPressed('This room')

    await userEvent.click(button(ALL_ROOMS))
    await expectPressed(ALL_ROOMS)
    await expectPressed('Ceiling')
  },
}

export const RoomWithItsOwnFloorFinish: Story = {
  args: { ...floorFinishes({ own: ROOM_TREATMENT, story: STORY_TREATMENT }), dispatch: fn() },
  play: async ({ canvasElement, args }) => {
    const { screen, button, expectPressed } = canvasOf(canvasElement)
    await expectPressed(ROOM_COLOR!.name)
    await expect(screen.getByText('This room has its own floor finish.')).toBeInTheDocument()

    await userEvent.click(button('Same as all rooms'))
    await expect(args.dispatch).toHaveBeenCalledTimes(1)
  },
}

export const RoomThatFollowsTheStory: Story = {
  args: floorFinishes({ story: STORY_TREATMENT }),
  play: async ({ canvasElement }) => {
    const { screen, expectPressed } = canvasOf(canvasElement)
    await expectPressed(STORY_COLOR!.name)
    await expect(
      screen.getByText('This room uses the finish of all rooms on this floor.'),
    ).toBeInTheDocument()
  },
}

export const AllRooms: Story = {
  decorators: [selecting({ kind: 'floor', floorId: ROOM.floorId })],
  args: floorFinishes({ story: STORY_TREATMENT }),
  play: async ({ canvasElement }) => {
    const { screen, expectPressed } = canvasOf(canvasElement)
    await expectPressed(ALL_ROOMS)
    await expect(screen.getByText('Rooms with their own finish keep it.')).toBeInTheDocument()
  },
}

export const CeilingOfTheRoom: Story = {
  decorators: [selecting(roomSurfaceRef('room-ceiling', ROOM))],
  play: async ({ canvasElement }) => {
    const { expectPressed } = canvasOf(canvasElement)
    await expectPressed('This room')
    await expectPressed('Ceiling')
  },
}
