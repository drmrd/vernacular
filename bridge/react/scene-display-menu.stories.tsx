import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent } from 'storybook/test'
import { DEFAULT_ENVIRONMENT_STATE } from '../../core'
import { createEnvironmentSessionStore } from '../environment/environment-session-store'
import { EnvironmentSessionProvider } from './environment-session-provider'
import { SceneDisplayMenu } from './scene-display-menu'
import { SceneDisplayOptions } from './scene-display-options'
import { ViewStyleControl } from './view-style-control'
import './scene-nav-toolbar.css'

const meta: Meta<typeof SceneDisplayMenu> = {
  title: 'Bridge/SceneDisplayMenu',
  component: SceneDisplayMenu,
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
  args: {
    children: (
      <>
        <SceneDisplayOptions />
        <ViewStyleControl />
      </>
    ),
  },
}

export default meta

type Story = StoryObj<typeof SceneDisplayMenu>

export const Closed: Story = {
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: /Display/ })
    await expect(button).toHaveAttribute('aria-expanded', 'false')
  },
}

export const OpenPanel: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: /Display/ }))
    await expect(canvas.getByRole('button', { name: /Display/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    for (const name of ['Surface edges', 'Aim guide', 'Daylight', 'Drafting']) {
      await expect(canvas.getByRole('button', { name })).toBeVisible()
    }
  },
}
