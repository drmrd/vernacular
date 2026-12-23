import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../../bridge'
import {
  builtinRoofingPatterns,
  colorFromHex,
  getEntry,
  motifUnitSize,
  patternTreatment,
  solidTreatment,
} from '../../../core'
import { gutteredHipRoof } from '../../../core/roof/roof-gutter-samples-test-support'
import { GABLE_KINDS, sampleRoof } from '../../../core/roof/roof-samples-test-support'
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
