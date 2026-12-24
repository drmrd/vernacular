import type { Meta, StoryObj } from '@storybook/react-vite'
import { useEffect } from 'react'
import { expect, within } from 'storybook/test'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { useToolFeedback, type ToolFeedback } from '../tools/tool-feedback-context'
import { ToolFeedbackProvider } from '../tools/tool-feedback-provider'
import { ViewModeProvider } from '../viewport/view-mode'
import { SceneToolStatus } from './scene-tool-status'
import './scene-pane.css'

const meta: Meta<typeof SceneToolStatus> = {
  title: 'Editor/SceneToolStatus',
  component: SceneToolStatus,
  tags: ['autodocs'],
}

export default meta

type Story = StoryObj<typeof SceneToolStatus>

/** The armed tool shows its feedback, as it does after a press or a key. */
function ShowsFeedback({ feedback }: { readonly feedback: ToolFeedback }) {
  const { show } = useToolFeedback()
  useEffect(() => {
    show(feedback)
  }, [show, feedback])
  return null
}

function stage(feedback: ToolFeedback) {
  return (
    <ActiveToolProvider>
      <ToolFeedbackProvider>
        <ViewModeProvider initial="preview">
          <div style={{ position: 'relative', height: 160, background: 'var(--color-surface)' }}>
            <SceneToolStatus />
          </div>
          <ShowsFeedback feedback={feedback} />
        </ViewModeProvider>
      </ToolFeedbackProvider>
    </ActiveToolProvider>
  )
}

const REFUSAL: ToolFeedback = { notice: 'Place steps on an open edge of the selected porch' }

// A refusal shows where the user looks in the 3D-only view, and the status region speaks it too.
export const WithANotice: Story = {
  render: () => stage(REFUSAL),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByTestId('scene-tool-notice')).toHaveTextContent(
      'Place steps on an open edge of the selected porch',
    )
    await expect(canvas.getByTestId('scene-tool-status')).toHaveTextContent(
      'Place steps on an open edge of the selected porch',
    )
  },
}
