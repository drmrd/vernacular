import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import type { Point, Project, Roof, RoofEdgeKind } from '../../../core'
import {
  GROUND_FLOOR_ID,
  at,
  roofOver,
  twoStoryBlock,
} from '../../../core/roof/sides-against-walls-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { RoofWallSides } from './roof-wall-sides'

// The canted bay of the invented two-story block, whose back side runs along the upper wall.
const BAY_CORNERS: readonly Point[] = [at(400, 0), at(1000, -600), at(2200, -600), at(2800, 0)]
// A wing east of the block, taken here as a shed roof that falls away from the block.
const SHED_CORNERS: readonly Point[] = [at(8000, 0), at(12000, 0), at(12000, 4000), at(8000, 4000)]

function roofOfKinds(corners: readonly Point[], kinds: readonly RoofEdgeKind[]): Roof {
  const roof = roofOver(corners)
  return { ...roof, outline: roof.outline.map((edge, index) => ({ ...edge, kind: kinds[index]! })) }
}

function projectWith(roof: Roof): Project {
  const project = twoStoryBlock()
  return {
    ...project,
    floors: project.floors.map((floor) =>
      floor.id === GROUND_FLOOR_ID ? { ...floor, roofs: [roof] } : floor,
    ),
  }
}

const BAY_ROOF = roofOfKinds(BAY_CORNERS, ['eave', 'eave', 'eave', 'abutting'])
const SHED_ROOF = roofOfKinds(SHED_CORNERS, ['eave', 'abutting', 'abutting', 'abutting'])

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
  args: { roof: BAY_ROOF, project: projectWith(BAY_ROOF) },
  play: async ({ canvasElement }) => {
    const group = within(within(canvasElement).getByRole('group', { name: 'Against a wall' }))
    await expect(group.getByRole('checkbox', { name: 'North side' })).toBeChecked()
    await expect(
      group.getAllByRole('checkbox').filter((box) => !(box as HTMLInputElement).checked),
    ).toHaveLength(3)
  },
}

export const OnlyEaveUnavailable: Story = {
  args: { roof: SHED_ROOF, project: projectWith(SHED_ROOF) },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('checkbox', { name: 'South side' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    await expect(screen.getByText('A roof needs at least one eave')).toBeVisible()
  },
}
