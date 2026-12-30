import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect, userEvent, fn } from 'storybook/test'
import { DEFAULT_METRIC_PREFERENCES } from '../../core'
import { atInspectorContentWidth } from '../elements/inspector-panel-width-story-support'
import { FaceDiagram } from './face-diagram'

// An invented wall with a door and a window, a wainscot along it, and a panel over the window.
const FACE = { widthMm: 4000, heightMm: 2400 }
const DOOR = { fromMm: 300, toMm: 1200, bottomMm: 0, topMm: 2100 }
const WINDOW = { fromMm: 2200, toMm: 3400, bottomMm: 900, topMm: 2000 }
const WAINSCOT = [
  { x: 0, y: 0 },
  { x: 4000, y: 0 },
  { x: 4000, y: 900 },
  { x: 0, y: 900 },
]

const meta: Meta<typeof FaceDiagram> = {
  title: 'Editor/FaceDiagram',
  component: FaceDiagram,
  tags: ['autodocs'],
  decorators: [atInspectorContentWidth],
  args: {
    face: FACE,
    openings: [DOOR, WINDOW],
    others: [WAINSCOT],
    preferences: DEFAULT_METRIC_PREFERENCES,
    onChange: fn(),
  },
}

export default meta

type Story = StoryObj<typeof FaceDiagram>

export const Band: Story = {
  args: { shape: { kind: 'band', bottomMm: 2100, topMm: 2400, fromMm: 0, toMm: 4000 } },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole('slider')).toHaveLength(4)
  },
}

export const Outline: Story = {
  args: {
    shape: {
      kind: 'outline',
      corners: [
        { x: 1400, y: 900 },
        { x: 2000, y: 900 },
        { x: 2000, y: 2400 },
      ],
    },
  },
  play: async ({ args, canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getAllByRole('button')).toHaveLength(6)

    screen.getByRole('button', { name: /^Corner 1 of 3,/ }).focus()
    await userEvent.keyboard('{ArrowRight}')

    await expect(args.onChange).toHaveBeenCalledTimes(1)
  },
}
