import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import { BAY_KIND_ID, type Bay } from '../../../core'
import {
  HOUSE_FLOOR_ID,
  houseFloor,
  houseProject,
  southBay,
} from '../../../core/bay/bay-house-test-support'
import { sampleBoxBay } from '../../../core/bay/bay-test-support'
import { createEditorSession } from '../../../session/testing'
import { inspectorStoryScene } from '../element-inspector-story-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { BayInspector } from './bay-inspector'

function sceneOf(bay: Bay) {
  const session = createEditorSession(houseProject(houseFloor([bay])))
  return inspectorStoryScene(session, { kind: BAY_KIND_ID, id: bay.id }, HOUSE_FLOOR_ID)
}

const CANTED_BAY = sceneOf(southBay())
const BOX_BAY = sceneOf(sampleBoxBay({ side: 'negative' }))

const meta: Meta<typeof BayInspector> = {
  title: 'Editor/Elements/BayInspector',
  component: BayInspector,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth],
}

export default meta

type Story = StoryObj<typeof BayInspector>

export const CantedBay: Story = {
  decorators: CANTED_BAY.decorators,
  args: CANTED_BAY.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Type')).toHaveDisplayValue('Canted bay')
    await expect(screen.getByLabelText('Width')).toHaveValue('2.462')
  },
}

export const BoxBay: Story = {
  decorators: BOX_BAY.decorators,
  args: BOX_BAY.args,
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Type')).toHaveDisplayValue('Box bay')
    await expect(screen.queryByLabelText('Left side angle')).toBeNull()
  },
}
