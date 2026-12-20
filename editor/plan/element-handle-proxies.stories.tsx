import './plan-overlay.css'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import type { ElementHandle } from '../elements/element-handles'
import { ElementHandleProxies } from './element-handle-proxies'
import type { Viewport } from './viewport'

const VIEWPORT: Viewport = { scale: 0.05, offset: { x: 50, y: 30 } }

const WEST = 1000
const EAST = 7000
const NORTH = -100
const SOUTH = -2500
const MIDDLE_X = 4000
const MIDDLE_Y = -1300

/** The eight handles of a porch 6000 by 2400 mm against a wall, as the porch editor names them. */
const HANDLES: readonly ElementHandle[] = [
  { id: 'corner:north-west', point: { x: WEST, y: NORTH }, label: 'Northwest corner' },
  { id: 'corner:north-east', point: { x: EAST, y: NORTH }, label: 'Northeast corner' },
  { id: 'corner:south-east', point: { x: EAST, y: SOUTH }, label: 'Southeast corner' },
  { id: 'corner:south-west', point: { x: WEST, y: SOUTH }, label: 'Southwest corner' },
  { id: 'edge:north', point: { x: MIDDLE_X, y: NORTH }, label: 'North edge' },
  { id: 'edge:east', point: { x: EAST, y: MIDDLE_Y }, label: 'East edge' },
  { id: 'edge:south', point: { x: MIDDLE_X, y: SOUTH }, label: 'South edge' },
  { id: 'edge:west', point: { x: WEST, y: MIDDLE_Y }, label: 'West edge' },
]

const meta: Meta<typeof ElementHandleProxies> = {
  title: 'Editor/ElementHandleProxies',
  component: ElementHandleProxies,
  tags: ['autodocs'],
  args: {
    handles: HANDLES,
    elementLabel: 'Porch 1',
    viewport: VIEWPORT,
    onMove: () => {},
    onEscape: () => {},
  },
  decorators: [
    (story) => (
      <div style={{ position: 'relative', width: 480, height: 220 }}>
        <div className="plan-overlay">{story()}</div>
      </div>
    ),
  ],
}

export default meta

type Story = StoryObj<typeof ElementHandleProxies>

// The keyboard and screen-reader proxies of a selected porch: one button for each of the eight
// handles, named by compass side and the element, in one application element named by the element
// and described by the keys that move them.
export const EightHandles: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const application = screen.getByRole('application', { name: 'Handles of Porch 1' })
    await expect(within(application).getAllByRole('button')).toHaveLength(HANDLES.length)
    for (const button of screen.getAllByRole('button')) {
      await expect(button).toHaveAccessibleDescription('Arrow keys move it, with Shift by more')
    }
    await expect(screen.getAllByRole('button')).toHaveLength(HANDLES.length)
    await expect(screen.getByRole('button', { name: 'South edge of Porch 1' })).toBeInTheDocument()
    await expect(
      screen.getByRole('button', { name: 'Northeast corner of Porch 1' }),
    ).toBeInTheDocument()
  },
}

// The proxy that holds the keyboard focus shows a ring, so a keyboard user sees which handle an
// arrow key will move.
export const FocusedHandle: Story = {
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)

    await userEvent.tab()

    const focused = screen.getAllByRole('button')[0]!
    await expect(focused).toHaveFocus()
    const ring = getComputedStyle(focused)
    await expect(ring.outlineStyle).not.toBe('none')
    await expect(Number.parseFloat(ring.outlineWidth)).toBeGreaterThan(0)
  },
}
