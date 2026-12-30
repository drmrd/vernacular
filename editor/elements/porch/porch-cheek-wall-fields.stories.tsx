import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, within } from 'storybook/test'
import { DEFAULT_PORCH_CHEEK_WALLS, type PorchSteps } from '../../../core'
import { sampleFlight } from '../../../core/porch/porch-samples-test-support'
import { inEditorSession } from '../editor-session-decorator-test-support'
import {
  atInspectorPanelWidth,
  expectPanelNotToScrollSideways,
} from '../inspector-panel-width-story-support'
import { PorchCheekWallFields } from './porch-cheek-wall-fields'

const RISER_HEIGHT_MM = 187.5
const FLIGHT_POSITION_MM = 3000
const STONE_FLIGHT: PorchSteps = {
  ...sampleFlight('front-steps', 'south', FLIGHT_POSITION_MM),
  material: 'stone',
}

const meta: Meta<typeof PorchCheekWallFields> = {
  title: 'Editor/Elements/PorchCheekWallFields',
  component: PorchCheekWallFields,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth, inEditorSession],
  args: {
    porchId: 'porch-sample',
    flight: STONE_FLIGHT,
    units: 'metric',
    riserHeight: RISER_HEIGHT_MM,
    onCommitFlight: fn(),
    onPressFlight: fn(),
  },
}

export default meta

type Story = StoryObj<typeof PorchCheekWallFields>

export const NoCheekWalls: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('checkbox', { name: 'Cheek walls' })).not.toBeChecked()
    await expect(screen.queryByLabelText('Cheek wall height')).not.toBeInTheDocument()
  },
}

export const SlopedCheekWalls: Story = {
  args: { flight: { ...STONE_FLIGHT, cheekWalls: DEFAULT_PORCH_CHEEK_WALLS } },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('checkbox', { name: 'Cheek walls' })).toBeChecked()
    await expect(screen.getByRole('button', { name: 'Sloped' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getByLabelText('Cheek wall height')).toBeVisible()
    await expect(screen.getByLabelText('Cheek wall thickness')).toBeVisible()
    await document.fonts.ready
    await expectPanelNotToScrollSideways(canvasElement)
  },
}

/** Stored walls that are higher than one riser and thicker than a quarter of the flight. */
export const WallsDrawnSmallerThanStored: Story = {
  args: {
    flight: { ...STONE_FLIGHT, cheekWalls: { top: 'level', height: 400, thickness: 400 } },
  },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Level' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(screen.getByText('A level wall stands no higher than the deck')).toBeVisible()
    await expect(
      screen.getByText('Each wall takes at most a quarter of the width of the steps'),
    ).toBeVisible()
    await document.fonts.ready
    await expectPanelNotToScrollSideways(canvasElement)
  },
}
