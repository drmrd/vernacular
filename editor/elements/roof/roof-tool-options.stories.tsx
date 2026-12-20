import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn, within, expect } from 'storybook/test'
import { createEditorSession } from '../../../session/testing'
import { RoofToolOptions } from './roof-tool-options'
import { projectWithGroundFloor, withGroundFloorSession } from './roof-tool-options-story-support'
import { RoofToolShapeContext } from './roof-tool-shape-context'

const meta: Meta<typeof RoofToolOptions> = {
  title: 'Editor/Elements/RoofToolOptions',
  component: RoofToolOptions,
  tags: ['autodocs'],
  decorators: [withGroundFloorSession(createEditorSession(projectWithGroundFloor()))],
}

export default meta

type Story = StoryObj<typeof RoofToolOptions>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('button', { name: 'Cover this story' })).toBeEnabled()
  },
}

export const CornersChosen: Story = {
  decorators: [
    (story) => (
      <RoofToolShapeContext.Provider value={{ shape: 'corners', setShape: fn() }}>
        {story()}
      </RoofToolShapeContext.Provider>
    ),
  ],
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('radio', { name: 'Corners' })).toBeChecked()
    await expect(screen.getByRole('radio', { name: 'Rectangle' })).not.toBeChecked()
  },
}
