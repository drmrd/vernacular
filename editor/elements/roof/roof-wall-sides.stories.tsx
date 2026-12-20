import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { GROUND_FLOOR_ID } from '../../../core/roof/sides-against-walls-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { RoofWallSides } from './roof-wall-sides'
import {
  BAY_CORNERS,
  LAST_EAVE_REASON,
  WING_CORNERS,
  projectWithRoof,
  roofOfKinds,
} from './roof-wall-sides-model-test-support'

// The canted bay of the invented two-story block, whose back side runs along the upper wall.
const BAY_ROOF = roofOfKinds(BAY_CORNERS, ['eave', 'eave', 'eave', 'abutting'])
// A wing east of the block, taken here as a shed roof that falls away from the block.
const SHED_ROOF = roofOfKinds(WING_CORNERS, ['eave', 'abutting', 'abutting', 'abutting'])

const meta: Meta<typeof RoofWallSides> = {
  title: 'Editor/Elements/RoofWallSides',
  component: RoofWallSides,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
  args: { floorId: GROUND_FLOOR_ID, dispatch: fn() },
}

export default meta

type Story = StoryObj<typeof RoofWallSides>

export const BackSideAgainstTheWall: Story = {
  args: { roof: BAY_ROOF, project: projectWithRoof(BAY_ROOF) },
  play: async ({ canvasElement }) => {
    const group = within(within(canvasElement).getByRole('group', { name: 'Against a wall' }))
    await expect(group.getByRole('checkbox', { name: 'North side' })).toBeChecked()
    await expect(
      group.getAllByRole('checkbox').filter((box) => !(box as HTMLInputElement).checked),
    ).toHaveLength(3)
  },
}

export const OnlyEaveUnavailable: Story = {
  args: { roof: SHED_ROOF, project: projectWithRoof(SHED_ROOF) },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('checkbox', { name: 'South side' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await expect(screen.getByText(LAST_EAVE_REASON)).toBeVisible()
  },
}
