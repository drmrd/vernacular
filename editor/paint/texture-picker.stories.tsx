import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { colorFromHex, tiledImageTreatment, type SurfaceRef } from '../../core'
import { TexturePicker } from './texture-picker'
import { BRICK, GRASS } from './texture-picker-test-support'

const meta: Meta<typeof TexturePicker> = {
  title: 'Editor/TexturePicker',
  component: TexturePicker,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof TexturePicker>

const SURFACE: SurfaceRef = { kind: 'wall-face', wallId: 'wall-1', side: 'left' }
export const NoImageChosen: Story = {
  args: { surface: SURFACE, treatment: undefined, textures: [BRICK, GRASS], dispatch: fn() },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)

    await userEvent.click(screen.getByRole('radio', { name: 'Red brick' }))

    await expect(args.dispatch).toHaveBeenCalledTimes(1)
  },
}

export const ImageChosen: Story = {
  args: {
    surface: SURFACE,
    treatment: tiledImageTreatment(BRICK.reference, { tint: colorFromHex('#aa5544') }),
    textures: [BRICK, GRASS],
    dispatch: fn(),
  },
}

export const NoTextureInstalled: Story = {
  args: { surface: SURFACE, treatment: undefined, textures: [], dispatch: fn() },
}
