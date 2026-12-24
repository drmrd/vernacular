import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ActiveToolProvider } from '../tools/active-tool-provider'
import { useToolFeedback, type ToolFeedbackValue } from '../tools/tool-feedback-context'
import { ToolFeedbackProvider } from '../tools/tool-feedback-provider'
import { ViewModeProvider } from '../viewport/view-mode'
import type { ViewMode } from '../viewport/view-mode'
import { ScenePane } from './scene-pane'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'
import { linePath, type WallSceneNode } from '../../core'

// The pane's collaborators in the bridge are stubbed as in the scene pane's own tests: what is under
// test is the status the pane shows for the tool, not the renderer.
vi.mock('../../bridge', () => ({
  // A component export legitimately keeps its PascalCase name in the mock.
  // eslint-disable-next-line @typescript-eslint/naming-convention
  SceneCanvas: () => <div data-testid="live-scene-canvas" />,
  useSceneGraph: () =>
    sceneGraph({
      nodes: [],
      walls: [
        sceneNode<WallSceneNode>({
          id: 'wall:w1',
          kind: 'wall',
          floorId: 'g',
          path: linePath({ x: 0, y: 0 }, { x: 1000, y: 0 }),
          thickness: 100,
        }),
      ],
      rooms: [],
      underlays: [],
      openings: [],
      dimensions: [],
      stairs: [],
      furniture: [],
    }),
  useActiveFloorId: () => 'g',
  detectRenderBackend: () => 'webgpu',
}))

afterEach(cleanup)

const READY = 'South steps 1 ready. Arrow keys move them, Enter adds them.'
const REFUSAL = 'Place steps on an open edge of the selected porch'

let feedbackOfTheTool: ToolFeedbackValue | undefined

function ReadsFeedback() {
  feedbackOfTheTool = useToolFeedback()
  return null
}

function tool(): ToolFeedbackValue {
  if (feedbackOfTheTool === undefined) throw new Error('the feedback reader has not rendered')
  return feedbackOfTheTool
}

function mountPane(mode: ViewMode): void {
  render(
    <ActiveToolProvider>
      <ToolFeedbackProvider>
        <ViewModeProvider initial={mode}>
          <ScenePane />
          <ReadsFeedback />
        </ViewModeProvider>
      </ToolFeedbackProvider>
    </ActiveToolProvider>,
  )
}

function status(): HTMLElement {
  return screen.getByTestId('scene-tool-status')
}

describe('the 3D pane speaks for the armed tool while the plan is hidden', () => {
  it('is a status region', () => {
    mountPane('preview')

    expect(status()).toHaveAttribute('role', 'status')
  })

  it('speaks the announcement of the tool feedback', () => {
    mountPane('preview')

    act(() => tool().show({ announcement: READY }))

    expect(status()).toHaveTextContent(READY)
  })

  it('shows the notice of the tool where the user looks, and speaks it too', () => {
    mountPane('preview')

    act(() => tool().show({ notice: REFUSAL }))

    expect(screen.getByTestId('scene-tool-notice')).toHaveTextContent(REFUSAL)
    expect(status()).toHaveTextContent(REFUSAL)
  })

  it('shows no notice while the tool has none', () => {
    mountPane('preview')

    act(() => tool().show({ announcement: READY }))

    expect(screen.queryByTestId('scene-tool-notice')).toBeNull()
  })

  it('speaks the same sentence again when the tool shows it again', () => {
    mountPane('preview')
    act(() => tool().show({ announcement: READY }))
    const first = status().firstElementChild

    act(() => tool().show({ announcement: READY }))

    expect(status().firstElementChild).not.toBe(first)
    expect(status()).toHaveTextContent(READY)
  })

  it('does not speak a transient sentence again when the ghost moves', () => {
    mountPane('preview')
    act(() => tool().show({ announcement: READY, transient: true }))
    const spoken = status().firstElementChild

    act(() => tool().moveGhost({ shapes: [], prisms: [], snapped: true }))

    expect(status().firstElementChild).toBe(spoken)
  })

  it('leaves the pane failure announcer in place beside the tool status', () => {
    mountPane('preview')

    act(() => tool().show({ announcement: READY }))

    expect(document.querySelector('.scene-pane__announcer')).not.toBeNull()
    expect(status().closest('.scene-pane__announcer')).toBeNull()
  })
})

describe.each<ViewMode>(['plan', 'split'])('in the %s view, where the plan speaks', (mode) => {
  it('has no tool status or notice in the 3D pane, so one region speaks', () => {
    mountPane(mode)

    act(() => tool().show({ announcement: READY, notice: REFUSAL }))

    expect(screen.queryByTestId('scene-tool-status')).toBeNull()
    expect(screen.queryByTestId('scene-tool-notice')).toBeNull()
  })
})
