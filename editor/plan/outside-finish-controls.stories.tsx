import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, fn } from 'storybook/test'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
} from '../../bridge'
import {
  createEmptyProject,
  exteriorRegionRef,
  facetWallId,
  surfaceKey,
  type SurfaceRef,
} from '../../core'
import { createEditorSession } from '../../session/testing'
import { claddingOf } from '../paint/cladding-values-fixtures-test-support'
import { outdoorWall } from './outdoor-wall-test-support'
import { OutsideAppliesTo, OutsideFinishControls } from './outside-finish-controls'

// The values of a cladding edit a live session, so the stories hold one.
const session = createEditorSession(
  createEmptyProject({
    name: 'Sample plan',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  }),
)

const meta: Meta<typeof OutsideFinishControls> = {
  title: 'Editor/OutsideFinishControls',
  component: OutsideFinishControls,
  tags: ['autodocs'],
  // The section places the switch above the controls, so the stories do too.
  render: (args) => (
    <>
      <OutsideAppliesTo {...args} onSelectSurface={fn()} />
      <OutsideFinishControls {...args} />
    </>
  ),
  decorators: [
    (story) => (
      <EditorSessionProvider session={session}>
        <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
          <section className="finish-section">{story()}</section>
        </SurfaceSelectionProvider>
      </EditorSessionProvider>
    ),
  ],
}

export default meta

type Story = StoryObj<typeof OutsideFinishControls>

const FACET_ID = facetWallId('b1', 1)
const FACET_REGION = exteriorRegionRef(FACET_ID, 'right')
const STORY_KEY = surfaceKey({ kind: 'story-exterior', floorId: 'ground' })
const CLAPBOARD = claddingOf('clapboard')
const STUCCO = claddingOf('stucco')

const storyInClapboard = (ref: SurfaceRef) =>
  surfaceKey(ref) === STORY_KEY ? CLAPBOARD : undefined

export const FacetThatShowsItsStory: Story = {
  args: {
    part: 'facet',
    face: { wallId: FACET_ID, side: 'right' },
    outdoor: outdoorWall({ story: { hasCladding: true } }),
    surface: FACET_REGION,
    treatmentFor: storyInClapboard,
    recent: [],
    dispatch: fn(),
    takeOff: fn(),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'This facet' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(
      screen.getByText('This facet shows the cladding of its story.'),
    ).toBeInTheDocument()
  },
}

export const FacetWithItsOwnCladding: Story = {
  args: {
    ...FacetThatShowsItsStory.args,
    treatmentFor: (ref) =>
      surfaceKey(ref) === surfaceKey(FACET_REGION) ? STUCCO : storyInClapboard(ref),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'This facet' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getByRole('radio', { name: 'Stucco' })).toBeChecked()
    await expect(
      screen.getByRole('button', { name: "Use the story's cladding" }),
    ).toBeInTheDocument()
  },
}
