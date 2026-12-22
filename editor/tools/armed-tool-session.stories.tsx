import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { ActiveToolProvider } from './active-tool-provider'
import { ArmedToolSessionHost, useArmedToolSession } from './armed-tool-session'
import { createToolRegistry, type ToolEntry } from './tool-entry'
import { ToolRegistryProvider } from './tool-registry-context'

const meta: Meta<typeof ArmedToolSessionHost> = {
  title: 'Editor/ArmedToolSessionHost',
  component: ArmedToolSessionHost,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof ArmedToolSessionHost>

const SESSION_TOOL: ToolEntry = {
  id: 'place-example',
  label: 'Place example',
  cursor: 'crosshair',
  useSession: () => ({
    plan: { onPointerDown: () => {} },
    scene: { onAim: () => {}, onLeave: () => {}, onPlace: () => {} },
  }),
}

function WhatTheSessionGives() {
  const session = useArmedToolSession()
  return (
    <ul>
      <li data-testid="session-plan">{session?.plan ? 'plan handlers' : 'no plan handlers'}</li>
      <li data-testid="session-scene">{session?.scene ? 'scene handlers' : 'no scene handlers'}</li>
    </ul>
  )
}

// A tool with a session is hosted once above the panes, and what its hook returns reaches the
// plan's pointer chain and the 3D pane's handlers through one hook.
export const HostsTheSessionOfTheArmedTool: Story = {
  render: () => (
    <ToolRegistryProvider registry={createToolRegistry([SESSION_TOOL])}>
      <ActiveToolProvider initialTool="place-example">
        <ArmedToolSessionHost>
          <WhatTheSessionGives />
        </ArmedToolSessionHost>
      </ActiveToolProvider>
    </ToolRegistryProvider>
  ),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByTestId('session-plan')).toHaveTextContent('plan handlers')
    await expect(screen.getByTestId('session-scene')).toHaveTextContent('scene handlers')
  },
}

// Under Select no session is hosted.
export const HostsNothingUnderSelect: Story = {
  render: () => (
    <ToolRegistryProvider registry={createToolRegistry([SESSION_TOOL])}>
      <ActiveToolProvider>
        <ArmedToolSessionHost>
          <WhatTheSessionGives />
        </ArmedToolSessionHost>
      </ActiveToolProvider>
    </ToolRegistryProvider>
  ),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByTestId('session-plan')).toHaveTextContent('no plan handlers')
  },
}
