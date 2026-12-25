import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../../bridge'
import {
  builtinPalettes,
  createFloor,
  porchSceneNode,
  solidTreatment,
  type Porch,
  type SurfaceRef,
} from '../../../core'
import {
  SAMPLE_PORCH_CONTEXT,
  samplePorch,
  stoop,
} from '../../../core/porch/porch-samples-test-support'
import { PorchFinishSection } from './porch-finish-section'

const FLOOR = createFloor('Ground', { id: 'floor-1', ...SAMPLE_PORCH_CONTEXT.floor })
const COLUMNS: SurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part: 'columns' }
const COLUMN_COLOR = Object.values(builtinPalettes.entries)[0]!.colors[0]!

function porchArgs(porch: Porch) {
  const { gradeElevation } = SAMPLE_PORCH_CONTEXT
  return { porch, node: porchSceneNode(porch, { floor: FLOOR, gradeElevation }) }
}

// The surface selection starts on the columns of the sample porch.
const columnsChosen: Decorator = (story) => {
  const store = createSurfaceSelectionStore()
  store.select(COLUMNS)
  return <SurfaceSelectionProvider store={store}>{story()}</SurfaceSelectionProvider>
}

const meta: Meta<typeof PorchFinishSection> = {
  title: 'Editor/Elements/PorchFinishSection',
  component: PorchFinishSection,
  tags: ['autodocs'],
  args: { ...porchArgs(samplePorch()), treatmentFor: () => undefined, recent: [], dispatch: fn() },
  decorators: [
    (story) => (
      <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
        {story()}
      </SurfaceSelectionProvider>
    ),
  ],
}

export default meta

type Story = StoryObj<typeof PorchFinishSection>

export const SamplePorch: Story = {
  play: async ({ canvasElement }) => {
    const group = within(canvasElement).getByRole('group', { name: 'Applies to' })

    await expect(within(group).getAllByRole('button')).toHaveLength(8)
    await userEvent.click(within(group).getByRole('button', { name: 'Railing' }))
    await expect(within(group).getByRole('button', { name: 'Railing' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}

export const Stoop: Story = {
  args: porchArgs(stoop()),
  play: async ({ canvasElement }) => {
    const group = within(canvasElement).getByRole('group', { name: 'Applies to' })

    await expect(within(group).getAllByRole('button')).toHaveLength(3)
  },
}

const mansard = samplePorch({
  roof: {
    pitch: 3,
    overhang: 60,
    profile: { breaks: [{ height: 600, pitchAbove: 0.25 }] },
  },
})

export const MansardRoof: Story = {
  args: porchArgs(mansard),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const parts = screen.getByRole('group', { name: 'Applies to' })

    await userEvent.click(within(parts).getByRole('button', { name: 'Roof' }))

    const planes = screen.getByRole('group', { name: 'Roof plane' })
    await expect(within(planes).getAllByRole('button')).toHaveLength(7)
  },
}

export const PaintedColumns: Story = {
  args: {
    treatmentFor: (ref) =>
      ref.kind === 'porch-part' && ref.part === 'columns'
        ? solidTreatment(COLUMN_COLOR.color, 'satin')
        : undefined,
  },
  decorators: [columnsChosen],
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)

    await expect(screen.getByRole('radio', { name: 'Satin' })).toBeChecked()
  },
}
