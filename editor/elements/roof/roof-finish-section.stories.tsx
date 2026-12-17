import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../../bridge'
import { GABLE_KINDS, sampleRoof } from '../../../core/roof/roof-samples-test-support'
import { RoofFinishSection } from './roof-finish-section'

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
