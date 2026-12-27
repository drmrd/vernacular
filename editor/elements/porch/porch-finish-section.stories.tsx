import type { Decorator, Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { SurfaceSelectionProvider, createSurfaceSelectionStore } from '../../../bridge'
import {
  builtinPalettes,
  createFloor,
  porchFlightSurface,
  porchSceneNode,
  solidTreatment,
  surfaceKey,
  type Porch,
  type SurfaceRef,
} from '../../../core'
import {
  PORCH_GUTTER,
  withPorchGutters,
} from '../../../core/porch/porch-gutter-samples-test-support'
import {
  SAMPLE_PORCH_CONTEXT,
  porchWithFlightsOnTwoSides,
  porchWithoutRailing,
  samplePorch,
  stoop,
} from '../../../core/porch/porch-samples-test-support'
import { PorchFinishSection } from './porch-finish-section'

const FLOOR = createFloor('Ground', { id: 'floor-1', ...SAMPLE_PORCH_CONTEXT.floor })
const COLUMNS: SurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part: 'columns' }
const RAILING: SurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part: 'railing' }
const BASE: SurfaceRef = { kind: 'porch-part', porchId: 'porch-sample', part: 'base' }
const LINING: SurfaceRef = { kind: 'porch-gutter', porchId: 'porch-sample' }
const EAST_FLIGHT = porchFlightSurface('porch-sample', 'side-steps')
const SHOWN_COLOR = Object.values(builtinPalettes.entries)[0]!.colors[0]!

function porchArgs(porch: Porch) {
  const { gradeElevation } = SAMPLE_PORCH_CONTEXT
  return { porch, node: porchSceneNode(porch, { floor: FLOOR, gradeElevation }) }
}

// The surface selection starts on the given surface of the sample porch.
function chosen(surface: SurfaceRef): Decorator {
  return (story) => {
    const store = createSurfaceSelectionStore()
    store.select(surface)
    return <SurfaceSelectionProvider store={store}>{story()}</SurfaceSelectionProvider>
  }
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

    await expect(within(group).getAllByRole('button')).toHaveLength(9)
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

    await expect(within(group).getAllByRole('button')).toHaveLength(4)
  },
}

export const MasonryStoop: Story = {
  args: porchArgs({ ...stoop(), deckMaterial: 'masonry' }),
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
        ? solidTreatment(SHOWN_COLOR.color, 'satin')
        : undefined,
  },
  decorators: [chosen(COLUMNS)],
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)

    await expect(screen.getByRole('radio', { name: 'Satin' })).toBeChecked()
  },
}

export const PaintedTrimOnTheBase: Story = {
  args: {
    treatmentFor: (ref) =>
      ref.kind === 'porch-part' && ref.part === 'trim'
        ? solidTreatment(SHOWN_COLOR.color, 'satin')
        : undefined,
  },
  decorators: [chosen(BASE)],
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const parts = screen.getByRole('group', { name: 'Applies to' })

    await expect(within(parts).getByRole('button', { name: 'Base' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getByRole('radio', { name: 'Satin' })).toBeChecked()
  },
}

export const GutterLining: Story = {
  args: porchArgs(withPorchGutters(samplePorch(), { south: PORCH_GUTTER })),
  decorators: [chosen(LINING)],
  play: async ({ canvasElement }) => {
    const parts = within(canvasElement).getByRole('group', { name: 'Applies to' })

    await expect(within(parts).getByRole('button', { name: 'Gutter lining' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}

export const OneFlight: Story = {
  args: {
    ...porchArgs(porchWithFlightsOnTwoSides()),
    treatmentFor: (ref) =>
      surfaceKey(ref) === surfaceKey(EAST_FLIGHT)
        ? solidTreatment(SHOWN_COLOR.color, 'satin')
        : undefined,
  },
  decorators: [chosen(EAST_FLIGHT)],
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const parts = screen.getByRole('group', { name: 'Applies to' })
    const flights = screen.getByRole('group', { name: 'Flight' })

    await expect(within(parts).getByRole('button', { name: 'Steps' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(within(flights).getByRole('button', { name: 'East steps' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getByRole('button', { name: 'Same as the steps' })).toBeVisible()
  },
}

export const ChosenPartNotDrawn: Story = {
  args: porchArgs(porchWithoutRailing()),
  decorators: [chosen(RAILING)],
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)

    await expect(
      screen.getByText('The part you chose is not drawn now. Choose another one.'),
    ).toBeVisible()
  },
}
