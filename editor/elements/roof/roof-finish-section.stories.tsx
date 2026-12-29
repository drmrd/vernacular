import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
} from '../../../bridge'
import {
  DEFAULT_METRIC_PREFERENCES,
  builtinCladdingPatterns,
  builtinInteriorWallCoverings,
  builtinRoofingPatterns,
  colorFromHex,
  createEmptyProject,
  createFloor,
  getEntry,
  motifUnitSize,
  patternTreatment,
  roofSceneNode,
  solidTreatment,
  treatmentForPattern,
  type SurfaceRef,
  type SurfaceTreatment,
} from '../../../core'
import { gutteredHipRoof } from '../../../core/roof/roof-gutter-samples-test-support'
import { GABLE_KINDS, sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { createEditorSession } from '../../../session/testing'
import { RoofFinishSection } from './roof-finish-section'

const SLATE = getEntry(builtinRoofingPatterns, 'slate')
if (SLATE === undefined) throw new Error('slate is missing from the roofing registry')
const SLATE_SCALE_MM = motifUnitSize(SLATE.motif)
const SLATE_COLORS = SLATE.colors

const GUTTERED_ROOF = gutteredHipRoof()
const LINING_FINISH = solidTreatment(colorFromHex('#4b5d57'), 'matte')

// The surface selection starts on the gutter lining of the guttered roof.
const liningChosen: Decorator = (story) => {
  const store = createSurfaceSelectionStore()
  store.select({ kind: 'roof-gutter', roofId: GUTTERED_ROOF.id })
  return <SurfaceSelectionProvider store={store}>{story()}</SurfaceSelectionProvider>
}

const meta: Meta<typeof RoofFinishSection> = {
  title: 'Editor/Elements/RoofFinishSection',
  component: RoofFinishSection,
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

type Story = StoryObj<typeof RoofFinishSection>

export const Default: Story = {
  args: {
    roof: sampleRoof(GABLE_KINDS),
    treatmentFor: () => undefined,
    recent: [],
    dispatch: fn(),
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const group = screen.getByRole('group', { name: 'Applies to' })

    // The whole roof is chosen first; a gable roof offers one plane per eave.
    await expect(within(group).getByRole('button', { name: 'Whole roof' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(within(group).getAllByRole('button')).toHaveLength(3)

    await userEvent.click(within(group).getByRole('button', { name: 'Plane 2' }))
    await expect(within(group).getByRole('button', { name: 'Plane 2' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}

export const PlaneWithItsOwnFinish: Story = {
  args: {
    roof: sampleRoof(GABLE_KINDS),
    treatmentFor: (ref) =>
      ref.kind === 'roof-plane' && ref.edgeId !== undefined
        ? patternTreatment('slate', SLATE_SCALE_MM, SLATE_COLORS)
        : undefined,
    recent: [],
    dispatch: fn(),
  },
  decorators: [
    (story) => {
      const store = createSurfaceSelectionStore()
      store.select({ kind: 'roof-plane', roofId: 'roof-sample', edgeId: 'south' })
      return <SurfaceSelectionProvider store={store}>{story()}</SurfaceSelectionProvider>
    },
  ],
  play: async ({ canvasElement, args }) => {
    const screen = within(canvasElement)

    await userEvent.click(screen.getByRole('button', { name: 'Same as the roof' }))
    await expect(args.dispatch).toHaveBeenCalledTimes(1)
  },
}

export const GutterLiningChosen: Story = {
  args: {
    roof: GUTTERED_ROOF,
    treatmentFor: () => undefined,
    recent: [],
    dispatch: fn(),
  },
  decorators: [liningChosen],
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Gutter lining' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.queryByRole('group', { name: 'Roofing' })).toBeNull()
  },
}

export const GutterLiningWithItsOwnFinish: Story = {
  args: {
    roof: GUTTERED_ROOF,
    treatmentFor: (ref) => (ref.kind === 'roof-gutter' ? LINING_FINISH : undefined),
    recent: [],
    dispatch: fn(),
  },
  decorators: [liningChosen],
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Same as the liner' }))
    await expect(args.dispatch).toHaveBeenCalledTimes(1)
  },
}

const GABLE_ROOF = sampleRoof(GABLE_KINDS)
const GABLE_PARTS = {
  gableWalls: roofSceneNode(GABLE_ROOF, createFloor('Ground', { id: 'ground' })).gableWalls,
  hasTrim: true,
  northBearing: undefined,
  preferences: DEFAULT_METRIC_PREFERENCES,
}
const SIDING = treatmentForPattern(getEntry(builtinCladdingPatterns, 'coursed-stone')!)
const PAPER = treatmentForPattern(getEntry(builtinInteriorWallCoverings, 'striped-wallpaper')!)
const TRIM_PAINT = solidTreatment(colorFromHex('#e8e2d0'), 'satin')

/** Mounts the story with `surface` active, in a session, which the size fields need. */
function choosing(surface: SurfaceRef): Decorator {
  const store = createSurfaceSelectionStore()
  store.select(surface)
  const session = createEditorSession(
    createEmptyProject({
      name: 'Sample plan',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.0.0',
    }),
  )
  return (story) => (
    <EditorSessionProvider session={session}>
      <SurfaceSelectionProvider store={store}>{story()}</SurfaceSelectionProvider>
    </EditorSessionProvider>
  )
}

function gableStory(surface: SurfaceRef, finish: SurfaceTreatment, pressed: string): Story {
  return {
    args: {
      roof: GABLE_ROOF,
      parts: GABLE_PARTS,
      treatmentFor: (ref) => (ref.kind === surface.kind ? finish : undefined),
      recent: [],
      dispatch: fn(),
    },
    decorators: [choosing(surface)],
    play: async ({ canvasElement }) => {
      const group = within(canvasElement).getByRole('group', { name: 'Applies to' })
      await expect(within(group).getByRole('button', { name: pressed })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
    },
  }
}

const eastGable = (side: 'outside' | 'inside'): SurfaceRef => ({
  kind: 'gable-wall',
  roofId: GABLE_ROOF.id,
  edgeId: 'east',
  side,
})

export const GableOutside: Story = gableStory(eastGable('outside'), SIDING, 'East gable')

export const GableInside: Story = gableStory(eastGable('inside'), PAPER, 'East gable')

export const Trim: Story = gableStory(
  { kind: 'roof-trim', roofId: GABLE_ROOF.id },
  TRIM_PAINT,
  'Trim',
)
