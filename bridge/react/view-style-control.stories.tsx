import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent } from 'storybook/test'
import { DEFAULT_ENVIRONMENT_STATE } from '../../core'
import { createEnvironmentSessionStore } from '../environment/environment-session-store'
import { EnvironmentSessionProvider } from './environment-session-provider'
import { ViewStyleControl } from './view-style-control'
import './scene-nav-toolbar.css'

const meta: Meta<typeof ViewStyleControl> = {
  title: 'Bridge/ViewStyleControl',
  component: ViewStyleControl,
  tags: ['autodocs'],
  decorators: [
    (story) => (
      <EnvironmentSessionProvider
        store={createEnvironmentSessionStore({ ...DEFAULT_ENVIRONMENT_STATE, style: 'daylight' })}
      >
        {story()}
      </EnvironmentSessionProvider>
    ),
  ],
}

export default meta

type Story = StoryObj<typeof ViewStyleControl>

export const SwitchToDrafting: Story = {
  play: async ({ canvasElement }) => {
    const group = within(canvasElement).getByRole('group', { name: 'View style' })
    await expect(within(group).getByRole('button', { name: 'Daylight' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await userEvent.click(within(group).getByRole('button', { name: 'Drafting' }))
    await expect(within(group).getByRole('button', { name: 'Drafting' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}
