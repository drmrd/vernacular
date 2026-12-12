import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, within } from 'storybook/test'
import { ThemeProvider } from '../design-system'
import { SettingsDialog } from './settings-dialog'

const meta: Meta<typeof SettingsDialog> = {
  title: 'Editor/SettingsDialog',
  component: SettingsDialog,
  tags: ['autodocs'],
  args: {
    open: true,
    onClose: fn(),
  },
  decorators: [
    (story) => (
      // A transform makes this wrapper the containing block for the dialog's fixed
      // backdrop, so the entry shows the dialog on a bounded stage.
      // The theme control in the dialog reads the theme choice, so a ThemeProvider wraps it.
      <ThemeProvider>
        <div style={{ height: '16rem', transform: 'translate(0)' }}>{story()}</div>
      </ThemeProvider>
    ),
  ],
}

export default meta

type Story = StoryObj<typeof SettingsDialog>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByRole('dialog', { name: 'Settings' })).toBeInTheDocument()
    await expect(
      screen.getByRole('checkbox', { name: 'Open the 3D view in drafting' }),
    ).not.toBeChecked()
    const themeGroup = screen.getByRole('group', { name: 'Theme' })
    await expect(
      within(themeGroup).getByRole('button', { name: 'System', pressed: true }),
    ).toBeInTheDocument()
  },
}
