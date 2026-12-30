import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
} from '../../bridge'
import {
  colorFromHex,
  createEmptyProject,
  exteriorRegionRef,
  ownSurfacePaint,
  patternTreatment,
  solidTreatment,
  surfaceKey,
  type SurfaceTreatment,
} from '../../core'
import {
  LEFT_POINT,
  PARTITION_WALL_ID,
  twoRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { createEditorSession } from '../../session/testing'
import { claddingOf } from '../paint/cladding-values-fixtures-test-support'
import { coveringOf, indoorWallOf, painted, wallsOfRoomAt } from './indoor-wall-test-support'
import { outdoorWall } from './outdoor-wall-test-support'
import { WallFinishSection } from './wall-finish-section'

const meta: Meta<typeof WallFinishSection> = {
  title: 'Editor/WallFinishSection',
  component: WallFinishSection,
  tags: ['autodocs'],
  decorators: [
    (story) => (
      <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
        {story()}
      </SurfaceSelectionProvider>
    ),
  ],
}

export default meta

type Story = StoryObj<typeof WallFinishSection>

// A store the PlanHighlightedFace story drives in its play step to stand in for a
// plan canvas hover, held at module scope so play and the decorator share the instance.
const highlightStore = createSurfaceSelectionStore()

export const Default: Story = {
  args: {
    wallId: 'w1',
    // No treatment yet, so the color picker seeds at the default matte finish
    // and the finish picker stays hidden until a color is chosen.
    treatmentFor: () => undefined,
    recent: [],
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)

    // Both paintable faces are offered; Face A is active by default.
    const faceA = screen.getByRole('button', { name: 'A' })
    const faceB = screen.getByRole('button', { name: 'B' })
    await expect(faceA).toHaveAttribute('aria-pressed', 'true')
    await expect(faceB).toHaveAttribute('aria-pressed', 'false')

    // Selecting Face B moves the active face to the other side.
    await userEvent.click(faceB)
    await expect(screen.getByRole('button', { name: 'B' })).toHaveAttribute('aria-pressed', 'true')
    await expect(screen.getByRole('button', { name: 'A' })).toHaveAttribute('aria-pressed', 'false')
  },
}

// The reverse finish-chip link: the plan highlights this wall's B face (the store
// driven directly here, standing in for a canvas hover) while Face A stays selected,
// so the B chip wears the preview outline without becoming the pressed selection. The
// highlight is set in play, after mount, so the section's own mount highlight (which
// asserts the selected A face) does not overwrite it.
export const PlanHighlightedFace: Story = {
  args: {
    wallId: 'w1',
    treatmentFor: () => undefined,
    recent: [],
    dispatch: fn(),
  },
  decorators: [
    (story) => (
      <SurfaceSelectionProvider store={highlightStore}>{story()}</SurfaceSelectionProvider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    highlightStore.highlight({ kind: 'wall-face', wallId: 'w1', side: 'right' })
    const faceB = await screen.findByRole('button', { name: 'B' })
    await expect(faceB).toHaveClass('is-preview')
    await expect(faceB).toHaveAttribute('aria-pressed', 'false')
    await expect(screen.getByRole('button', { name: 'A' })).toHaveAttribute('aria-pressed', 'true')
  },
}

// The values of a cladding edit a live session, so the stories of an outdoor wall hold one.
const session = createEditorSession(
  createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  }),
)

const withSession: NonNullable<Story['decorators']> = [
  (story) => <EditorSessionProvider session={session}>{story()}</EditorSessionProvider>,
]

// Stories whose walls count as clad, so that Outside stands for the face of the wall.
const CLAD_STORY = { hasCladding: true }
const HOUSE_WALL = outdoorWall({ story: CLAD_STORY })
const WALL_IN_A_GARDEN = outdoorWall({
  extents: { left: 'whole', right: 'whole' },
  story: CLAD_STORY,
})

const STORY_KEY = surfaceKey({ kind: 'story-exterior', floorId: 'ground' })
const CLAPBOARD = claddingOf('clapboard')

const STONE_FACE_KEY = surfaceKey(exteriorRegionRef('w1', 'right'))
const STONE = patternTreatment('coursed-stone', 200, [
  colorFromHex('#9a948a'),
  colorFromHex('#d8d2c4'),
])

// A wall of a house: its right side is in the weather and its left side is toward a room.
export const OutsideWall: Story = {
  args: {
    wallId: 'w1',
    treatmentFor: () => undefined,
    recent: [],
    dispatch: fn(),
    outdoor: HOUSE_WALL,
  },
  decorators: withSession,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Outside' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getByRole('button', { name: 'A' })).toHaveAttribute('aria-pressed', 'false')
    await expect(screen.getByRole('group', { name: 'Cladding' })).toBeInTheDocument()
  },
}

export const OutsideWallInStone: Story = {
  args: {
    ...OutsideWall.args,
    treatmentFor: (ref) => (surfaceKey(ref) === STONE_FACE_KEY ? STONE : undefined),
  },
  decorators: withSession,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('radio', { name: 'Coursed stone' })).toBeChecked()
    await expect(screen.getByRole('group', { name: 'Mortar' })).toBeInTheDocument()
    await expect(
      screen.getByRole('button', { name: "Remove this wall's cladding" }),
    ).toBeInTheDocument()
  },
}

export const GardenWall: Story = {
  args: { ...OutsideWall.args, outdoor: WALL_IN_A_GARDEN },
  decorators: withSession,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Outside A' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getByRole('button', { name: 'Outside B' })).toBeInTheDocument()
  },
}

// Neither the story nor a wall of it is clad yet, so a first choice goes to the story.
export const OutsideWallOnABareStory: Story = {
  args: { ...OutsideWall.args, outdoor: outdoorWall() },
  decorators: withSession,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'This story' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getByRole('radio', { name: 'Plain color' })).toBeChecked()
  },
}

export const OutsideWallThatShowsItsStory: Story = {
  args: {
    ...OutsideWall.args,
    treatmentFor: (ref) => (surfaceKey(ref) === STORY_KEY ? CLAPBOARD : undefined),
  },
  decorators: withSession,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'This wall' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getByText('This side shows the cladding of its story.')).toBeInTheDocument()
  },
}

export const StoryWithWallsOfTheirOwn: Story = {
  args: {
    ...OutsideWallThatShowsItsStory.args,
    dispatch: fn(),
    outdoor: outdoorWall({
      story: {
        hasCladding: true,
        ownCladdings: 3,
        ownCladdingRefs: ['w1', 'w2', 'w3'].map((wallId) => exteriorRegionRef(wallId, 'right')),
        otherFloorIds: ['upper'],
      },
    }),
  },
  decorators: withSession,
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)
    await userEvent.click(screen.getByRole('button', { name: 'This story' }))
    await expect(screen.getByText('3 walls have their own cladding.')).toBeInTheDocument()
    const names = [
      "Reset the walls to the story's cladding",
      'Apply to every story',
      "Remove the story's cladding",
    ]
    for (const name of names) {
      await userEvent.click(screen.getByRole('button', { name }))
    }
    await expect(args.dispatch).toHaveBeenCalledTimes(3)
  },
}

/** The partition of a house of two rooms, whose left room holds the finish. */
function partitionBeside(finish: SurfaceTreatment): NonNullable<Story['args']> {
  const project = painted(twoRoomProject(), [wallsOfRoomAt(LEFT_POINT), finish])
  return {
    wallId: PARTITION_WALL_ID,
    treatmentFor: (ref) => ownSurfacePaint(project, ref),
    recent: [],
    dispatch: fn(),
    indoor: indoorWallOf(project, PARTITION_WALL_ID),
  }
}

export const WallThatStartsOnItsRoom: Story = {
  args: partitionBeside(coveringOf('beadboard')),
  decorators: withSession,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'All walls of the room' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getByRole('group', { name: 'Wall covering' })).toBeInTheDocument()
  },
}

export const PaperedWall: Story = {
  args: partitionBeside(coveringOf('striped-wallpaper')),
  decorators: withSession,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('radio', { name: 'Striped wallpaper' })).toBeChecked()
    await expect(screen.getByRole('group', { name: 'Pattern color' })).toBeInTheDocument()
    await expect(screen.getByRole('textbox', { name: 'Repeat' })).toBeInTheDocument()
  },
}

export const WallThatFollowsItsRoom: Story = {
  args: partitionBeside(solidTreatment(colorFromHex('#9a948a'), 'matte')),
  decorators: withSession,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await userEvent.click(screen.getByRole('button', { name: 'This wall' }))
    await expect(screen.getByText('This wall shows the finish of its room.')).toBeInTheDocument()
  },
}
