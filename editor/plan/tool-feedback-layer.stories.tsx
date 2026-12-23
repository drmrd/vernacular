import './plan-overlay.css'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { within, expect } from 'storybook/test'
import { ToolFeedbackContext } from '../tools/tool-feedback-context'
import { ToolFeedbackLayer } from './tool-feedback-layer'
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
    <ToolFeedbackContext.Provider
      value={{
        feedback,
        attempt: 1,
        show: () => {},
        showOnce: () => {},
        moveOutline: () => {},
        removeOutline: () => {},
        clear: () => {},
      }}
    >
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
    <ToolFeedbackContext.Provider
      value={{
        feedback: markedFeedback,
        attempt: 1,
        show: () => {},
        showOnce: () => {},
        moveOutline: () => {},
        removeOutline: () => {},
        clear: () => {},
      }}
    >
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
