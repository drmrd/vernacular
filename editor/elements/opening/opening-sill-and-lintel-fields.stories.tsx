import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { createOpening, openingStoneChoice } from '../../../core'
import { inEditorSession } from '../editor-session-decorator-test-support'
import { atInspectorPanelWidth } from '../inspector-panel-width-story-support'
import { OpeningSillAndLintelFields } from './opening-sill-and-lintel-fields'

const storyWindow = createOpening({
  id: 'story-window',
  type: 'double-hung-window',
  hostWallId: 'story-wall',
  position: 3000,
  width: 1000,
})

const meta: Meta<typeof OpeningSillAndLintelFields> = {
  title: 'Editor/Elements/OpeningSillAndLintelFields',
  component: OpeningSillAndLintelFields,
  tags: ['autodocs'],
  decorators: [atInspectorPanelWidth, inEditorSession],
  args: {
    floorId: 'story-floor',
    opening: storyWindow,
    units: 'metric',
    state: {
      side: 'right',
      masonry: true,
      choice: openingStoneChoice(storyWindow, true),
      stones: [],
    },
    dispatch: fn(),
  },
}

export default meta

type Story = StoryObj<typeof OpeningSillAndLintelFields>

export const WithAStoneSillAndLintel: Story = {
  name: 'With a stone sill and lintel',
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByLabelText('Sill')).toHaveDisplayValue('Follow the cladding (stone)')
    await expect(screen.getByLabelText('Lintel')).toHaveDisplayValue('Follow the cladding (stone)')
    await expect(screen.getByLabelText('Sill thickness')).toHaveValue('135')
    await expect(screen.getByLabelText('Lintel height')).toHaveValue('203')
  },
}
