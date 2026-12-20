import type { Meta, StoryObj } from '@storybook/react-vite'
import { userEvent, within, expect } from 'storybook/test'
import { createEditorSession } from '../../../session/testing'
import { RoofToolOptions } from './roof-tool-options'
import { projectWithGroundFloor, withGroundFloorSession } from './roof-tool-options-story-support'
import { RoofToolShapeProvider } from './roof-tool-shape-provider'

const meta: Meta<typeof RoofToolShapeProvider> = {
  title: 'Editor/Elements/RoofToolShapeProvider',
  component: RoofToolShapeProvider,
  tags: ['autodocs'],
  decorators: [withGroundFloorSession(createEditorSession(projectWithGroundFloor()))],
  render: () => (
    <RoofToolShapeProvider>
      <RoofToolOptions />
    </RoofToolShapeProvider>
  ),
}

export default meta

type Story = StoryObj<typeof RoofToolShapeProvider>

export const RectangleUntilCornersAreChosen: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('radio', { name: 'Rectangle' })).toBeChecked()

    await userEvent.click(screen.getByRole('radio', { name: 'Corners' }))

    await expect(screen.getByRole('radio', { name: 'Corners' })).toBeChecked()
  },
}
