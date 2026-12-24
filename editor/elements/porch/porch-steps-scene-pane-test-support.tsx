import { screen } from '@testing-library/react'

/**
 * The bridge with only the renderer replaced: the 3D canvas becomes an empty element and the
 * runtime is said to drive WebGPU, so the scene pane takes its live branch in jsdom. Every store,
 * provider, and hook stays the real one. A test file passes this to `vi.mock` of the bridge.
 */
export function withStubbedSceneCanvas<Bridge extends object>(bridge: Bridge): Bridge {
  return {
    ...bridge,
    // A component export legitimately keeps its PascalCase name in the stand-in.
    // eslint-disable-next-line @typescript-eslint/naming-convention
    SceneCanvas: () => <div data-testid="live-scene-canvas" />,
    detectRenderBackend: () => 'webgpu',
  }
}

/** What the scene pane speaks for the armed tool. */
export function sceneStatusText(): string {
  return screen.getByTestId('scene-tool-status').textContent ?? ''
}

/** What the scene pane shows as the notice of the armed tool, or null when it shows none. */
export function sceneNoticeText(): string | null {
  return screen.queryByTestId('scene-tool-notice')?.textContent ?? null
}
