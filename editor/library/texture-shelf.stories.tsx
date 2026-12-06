import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, within } from 'storybook/test'
import { preferencesForUnits } from '../../core'
import { TextureShelf } from './texture-shelf'
import { sampleTextures } from './texture-test-support'

const meta: Meta<typeof TextureShelf> = {
  title: 'Editor/Texture Shelf',
  component: TextureShelf,
  tags: ['autodocs'],
  args: {
    listing: { status: 'ready', items: sampleTextures() },
    units: preferencesForUnits('metric'),
    activeTexture: null,
    canApply: true,
    onChoose: fn(),
  },
}

export default meta

type Story = StoryObj<typeof TextureShelf>

export const Success: Story = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole('button')).toHaveLength(4)
  },
}

export const Empty: Story = {
  args: { listing: { status: 'ready', items: [] } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('No textures in the installed packs'),
    ).toBeInTheDocument()
  },
}

export const Error: Story = {
  args: { listing: { status: 'failed' } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByText('Textures could not be loaded'),
    ).toBeInTheDocument()
  },
}

export const NoSurfaceSelected: Story = {
  args: { canApply: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      canvas.getByText('Select a wall, a floor, or a ceiling to apply a texture.'),
    ).toBeInTheDocument()
    for (const swatch of canvas.getAllByRole('button')) {
      await expect(swatch).toHaveAttribute('aria-disabled', 'true')
    }
  },
}
