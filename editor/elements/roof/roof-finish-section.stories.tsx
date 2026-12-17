import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../../bridge'
import { builtinRoofingPatterns, getEntry, motifUnitSize, patternTreatment } from '../../../core'
import { GABLE_KINDS, sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { RoofFinishSection } from './roof-finish-section'

const SLATE = getEntry(builtinRoofingPatterns, 'slate')
if (SLATE === undefined) throw new Error('slate is missing from the roofing registry')
const SLATE_SCALE_MM = motifUnitSize(SLATE.motif)
const SLATE_COLORS = SLATE.colors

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
