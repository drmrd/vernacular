import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import { createScenePlacementStore } from '../scene-placement/scene-placement-store'
import { ScenePlacementProvider, useScenePlacementStore } from './scene-placement-context'

function PlacementReadout() {
  const store = useScenePlacementStore()
  if (store === null) {
    return <p>No scene placement store</p>
  }
  return <p>{store.get() === null ? 'No placement held' : 'A placement is held'}</p>
}

function storeHoldingAPlacement() {
  const store = createScenePlacementStore()
  store.set({ ghost: null, onAim: () => {}, onLeave: () => {}, onPlace: () => {} })
  return store
}

const meta: Meta<typeof ScenePlacementProvider> = {
  title: 'Bridge/ScenePlacementProvider',
  component: ScenePlacementProvider,
  tags: ['autodocs'],
  args: { children: <PlacementReadout /> },
}

export default meta

type Story = StoryObj<typeof ScenePlacementProvider>

export const NoPlacementHeld: Story = {
  args: { store: createScenePlacementStore() },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('No placement held')).toBeVisible()
  },
}

export const PlacementHeld: Story = {
  args: { store: storeHoldingAPlacement() },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('A placement is held')).toBeVisible()
  },
}
