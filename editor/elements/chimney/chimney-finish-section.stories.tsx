import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { assignSurfacePaint, builtinPalettes, createChimney, solidTreatment } from '../../../core'
import { ChimneyFinishSection } from './chimney-finish-section'

const CHIMNEY = createChimney({ id: 'c1', position: { x: 2000, y: 1500 }, baseFloorId: 'ground' })
const [FIRST_COLOR, SECOND_COLOR] = Object.values(builtinPalettes.entries)[0]!.colors

const meta: Meta<typeof ChimneyFinishSection> = {
  title: 'Editor/Elements/ChimneyFinishSection',
  component: ChimneyFinishSection,
  tags: ['autodocs'],
  args: { chimney: CHIMNEY, treatment: undefined, dispatch: fn() },
}

export default meta

type Story = StoryObj<typeof ChimneyFinishSection>

export const Default: Story = {
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)
    const chip = screen.getByRole('button', { name: FIRST_COLOR!.name })
    await expect(chip).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(chip)
    await expect(args.dispatch).toHaveBeenCalledWith(
      assignSurfacePaint({ kind: 'chimney', chimneyId: 'c1' }, FIRST_COLOR!.color, 'matte'),
    )
  },
}

export const WithAChosenColor: Story = {
  args: { treatment: solidTreatment(SECOND_COLOR!.color, 'matte') },
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(
      screen.getByRole('button', { name: SECOND_COLOR!.name, pressed: true }),
    ).toBeVisible()
    await expect(screen.getAllByRole('button', { pressed: true })).toHaveLength(1)
  },
}
