import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent } from 'storybook/test'
import { DEFAULT_ENVIRONMENT_STATE } from '../../core'
import { createEnvironmentSessionStore } from '../environment/environment-session-store'
import { EnvironmentSessionProvider } from './environment-session-provider'
import { SceneDisplayMenu } from './scene-display-menu'
import { SceneDisplayOptions } from './scene-display-options'
import { ViewStyleControl } from './view-style-control'
import './scene-nav-toolbar.css'

const PANEL_ROOM_PX = 280

const meta: Meta<typeof SceneDisplayMenu> = {
  title: 'Bridge/SceneDisplayMenu',
  component: SceneDisplayMenu,
  tags: ['autodocs'],
  decorators: [
    (story) => (
      <EnvironmentSessionProvider
        store={createEnvironmentSessionStore({ ...DEFAULT_ENVIRONMENT_STATE, style: 'daylight' })}
      >
        {/* The open panel is fixed to the viewport, so it sits outside the story root's box and
            the visual baseline would miss it. A transform makes this wrapper its containing
            block, the height gives the box room to hold the panel, and the end alignment seats the
            button at the right, as in the header, so the leftward-opening panel stays in view. */}
        <div
          style={{
            transform: 'translateZ(0)',
            minHeight: PANEL_ROOM_PX,
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'flex-start',
          }}
        >
          {story()}
        </div>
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
