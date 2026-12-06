import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, within } from 'storybook/test'
import { preferencesForUnits } from '../../core'
import { TextureSwatch } from './texture-swatch'
import { textureItem } from './texture-test-support'
import './library-panel.css'
import './texture-shelf.css'

const PIXEL_IMAGE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#7a9a5a"/></svg>',
  )

const HINT_ID = 'swatch-hint'
const HINT = 'Select a wall, a floor, or a ceiling to apply a texture.'

const meta: Meta<typeof TextureSwatch> = {
  title: 'Editor/Texture Swatch',
  component: TextureSwatch,
  tags: ['autodocs'],
  args: {
    item: textureItem(),
    image: { status: 'ready', url: PIXEL_IMAGE, from: 'thumbnail' },
    units: preferencesForUnits('metric'),
    pressed: false,
    canApply: true,
    onChoose: fn(),
  },
}

export default meta

type Story = StoryObj<typeof TextureSwatch>

export const WithImage: Story = {
  play: async ({ args, canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: /Mown grass/ }))

    await expect(args.onChoose).toHaveBeenCalledWith(args.item)
  },
}

export const NoImage: Story = {
  args: { image: { status: 'none' } },
}

export const Pressed: Story = {
  args: { pressed: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('button', { name: /Mown grass/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  },
}

export const NoSurfaceSelected: Story = {
  args: { canApply: false, hintId: HINT_ID },
  decorators: [
    (story) => (
      <>
        <p id={HINT_ID}>{HINT}</p>
        {story()}
      </>
    ),
  ],
  play: async ({ args, canvasElement }) => {
    const swatch = within(canvasElement).getByRole('button', { name: /Mown grass/ })

    await userEvent.click(swatch)

    await expect(swatch).toHaveAttribute('aria-disabled', 'true')
    await expect(swatch).toHaveAccessibleDescription(expect.stringContaining(HINT))
    await expect(args.onChoose).not.toHaveBeenCalled()
  },
}

/** One cell of the shelf grid, so a long line wraps at the width a swatch really has. */
export const LongText: Story = {
  decorators: [
    (story) => (
      <ul className="library-panel__grid">
        <li className="texture-shelf__cell">{story()}</li>
      </ul>
    ),
  ],
  args: {
    item: textureItem({
      name: 'Hand-painted encaustic cement floor tile in a faded green and cream pattern',
      attribution:
        'Photographed and cleaned up by a long list of volunteers at the regional historic preservation society',
    }),
  },
}
