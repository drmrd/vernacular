import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect, useSyncExternalStore } from 'react'
import { expect, within } from 'storybook/test'
import {
  ScenePlacementProvider,
  createScenePlacementStore,
  useScenePlacementStore,
  type ScenePlacementStore,
} from '../../bridge'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { ArmedToolSessionHost } from '../tools/armed-tool-session'
import { createToolRegistry, type ToolEntry } from '../tools/tool-entry'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { ToolFeedbackProvider } from '../tools/tool-feedback-provider'
import { ToolRegistryProvider } from '../tools/tool-registry-context'
import { ScenePlacementLink } from './scene-placement-link'

const meta: Meta<typeof ScenePlacementLink> = {
  title: 'Editor/ScenePlacementLink',
  component: ScenePlacementLink,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof ScenePlacementLink>

const SCENE_TOOL: ToolEntry = {
  id: 'place-example',
  label: 'Place example',
  cursor: 'crosshair',
  useSession: () => ({ scene: { onAim: () => {}, onLeave: () => {}, onPlace: () => {} } }),
}

const PRISM = {
  footprint: [
    { x: 0, y: 0 },
    { x: 1200, y: 0 },
    { x: 1200, y: -280 },
    { x: 0, y: -280 },
  ],
  bottom: 0,
  top: 150,
}

/** The tool shows a ghost of one prism, as a placing tool does once the pointer aims. */
function ShowsAGhost() {
  const { moveGhost } = useToolFeedback()
  useEffect(() => {
    moveGhost({ shapes: [], prisms: [PRISM], snapped: true })
  }, [moveGhost])
  return null
}

function WhatTheStoreHolds() {
  const store = useScenePlacementStore() as ScenePlacementStore
  const held = useSyncExternalStore(store.subscribe, store.get)
  const text =
    held === null
      ? 'nothing held'
      : `handlers held, ghost of ${held.ghost?.prisms.length ?? 0} prism, ${held.ghost?.snapped ? 'snapped' : 'not snapped'}`
  return <p data-testid="what-the-store-holds">{text}</p>
}

function stage(initialTool: string | undefined) {
  const store = createScenePlacementStore()
  return (
    <ToolRegistryProvider registry={createToolRegistry([SCENE_TOOL])}>
      <ActiveToolProvider {...(initialTool === undefined ? {} : { initialTool })}>
        <ToolFeedbackProvider>
          <ArmedToolSessionHost>
            <ScenePlacementProvider store={store}>
              <ScenePlacementLink />
              <ShowsAGhost />
              <WhatTheStoreHolds />
            </ScenePlacementProvider>
          </ArmedToolSessionHost>
        </ToolFeedbackProvider>
      </ActiveToolProvider>
    </ToolRegistryProvider>
  )
}

// While a tool that places in the 3D pane is armed, the store the pane reads holds its handlers and
// the prisms of the ghost it shows.
export const HoldsTheHandlersAndGhostOfTheArmedTool: Story = {
  render: () => stage(SCENE_TOOL.id),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('what-the-store-holds')).toHaveTextContent(
      'handlers held, ghost of 1 prism, snapped',
    )
  },
}

// Under Select the store holds nothing, so the pane takes no pointer.
export const HoldsNothingUnderSelect: Story = {
  render: () => stage(undefined),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByTestId('what-the-store-holds')).toHaveTextContent(
      'nothing held',
    )
  },
}
