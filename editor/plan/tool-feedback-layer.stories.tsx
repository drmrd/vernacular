import './plan-overlay.css'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import { ToolFeedbackContext, type ToolGhost } from '../tools/tool-feedback-context'
import { ToolFeedbackLayer } from './tool-feedback-layer'
import { inertToolFeedbackValue } from './tool-feedback-test-support'
import type { Viewport } from './viewport'

// The plan's y axis points up, so the origin is near the bottom of the frame.
const VIEWPORT: Viewport = { scale: 0.1, offset: { x: 40, y: 290 } }

const feedback = {
  outline: [
    { x: 0, y: 0 },
    { x: 4000, y: 0 },
    { x: 4000, y: 2500 },
    { x: 0, y: 2500 },
  ],
  candidate: { x: 4000, y: 2500 },
}

const meta: Meta<typeof ToolFeedbackLayer> = {
  title: 'Editor/ToolFeedbackLayer',
  component: ToolFeedbackLayer,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof ToolFeedbackLayer>

// A registered tool's outline in progress, with the candidate marker at the corner the
// next key press would set.
export const OutlineAndCandidate: Story = {
  render: () => (
    <ToolFeedbackContext.Provider value={inertToolFeedbackValue(feedback)}>
      <div style={{ position: 'relative', width: 480, height: 320 }}>
        <ToolFeedbackLayer viewport={VIEWPORT} />
      </div>
    </ToolFeedbackContext.Provider>
  ),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getByTestId('plan-tool-outline')).toBeInTheDocument()
    await expect(screen.getByTestId('plan-authoring-candidate')).toBeInTheDocument()
  },
}

const markedFeedback = {
  marks: [
    [
      { x: 4000, y: 0 },
      { x: 4000, y: 2500 },
    ],
    [
      { x: 4000, y: 2500 },
      { x: 0, y: 2500 },
    ],
    [
      { x: 0, y: 2500 },
      { x: 0, y: 0 },
    ],
  ] as const,
}

// The open sides of a porch that a tool marks while it waits for a click: three segments and no
// outline or candidate.
export const MarkedSegments: Story = {
  render: () => (
    <ToolFeedbackContext.Provider value={inertToolFeedbackValue(markedFeedback)}>
      <div style={{ position: 'relative', width: 480, height: 320 }}>
        <ToolFeedbackLayer viewport={VIEWPORT} />
      </div>
    </ToolFeedbackContext.Provider>
  ),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    await expect(screen.getAllByTestId('plan-tool-mark')).toHaveLength(3)
    await expect(screen.queryByTestId('plan-tool-outline')).toBeNull()
  },
}

const TREAD_DEPTH_MM = 280
const FLIGHT_WIDTH_MM = 1200

/** Three treads of a flight going south from the deck edge at this x, and the arrow up to the deck. */
function flightShapes(x: number): ToolGhost['shapes'] {
  const treads = [0, 1, 2].map((tread) => ({
    closed: true,
    points: [
      { x, y: 2500 - TREAD_DEPTH_MM * tread },
      { x: x + FLIGHT_WIDTH_MM, y: 2500 - TREAD_DEPTH_MM * tread },
      { x: x + FLIGHT_WIDTH_MM, y: 2500 - TREAD_DEPTH_MM * (tread + 1) },
      { x, y: 2500 - TREAD_DEPTH_MM * (tread + 1) },
    ],
  }))
  const arrow = {
    closed: false,
    points: [
      { x: x + FLIGHT_WIDTH_MM / 2, y: 2500 - TREAD_DEPTH_MM * 3 },
      { x: x + FLIGHT_WIDTH_MM / 2, y: 2500 },
    ],
  }
  return [...treads, arrow]
}

const SNAPPED_X_MM = 400
const FLOATING_X_MM = 2400

// Two frames with the three open sides marked: a snapped ghost flight of three treads with its
// arrow, and a floating one. The marks stay while the ghost shows.
export const GhostOfAFlight: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 8 }}>
      {[
        { x: SNAPPED_X_MM, snapped: true },
        { x: FLOATING_X_MM, snapped: false },
      ].map(({ x, snapped }) => (
        <ToolFeedbackContext.Provider
          key={x}
          value={inertToolFeedbackValue({
            ...markedFeedback,
            ghost: { shapes: flightShapes(x), prisms: [], snapped },
          })}
        >
          <div style={{ position: 'relative', width: 480, height: 320 }}>
            <ToolFeedbackLayer viewport={VIEWPORT} />
          </div>
        </ToolFeedbackContext.Provider>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const screen = within(canvasElement)
    const polygons = screen.getAllByTestId('plan-tool-ghost')
    await expect(polygons).toHaveLength(6)
    await expect(polygons.filter((polygon) => polygon.dataset.floating === 'true')).toHaveLength(3)
    await expect(screen.getAllByTestId('plan-tool-ghost-line')).toHaveLength(2)
    await expect(screen.getAllByTestId('plan-tool-mark')).toHaveLength(6)
  },
}
