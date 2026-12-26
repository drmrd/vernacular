import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { ElementRef, Floor } from '../../core'
import { samplePorch } from '../../core/porch/porch-samples-test-support'
import { sampleRoof } from '../../core/roof/roof-samples-test-support'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import { LiveSceneView } from './live-scene-view'
import {
  installCanvasLayout,
  outlineLines,
  standInRenderer,
  type DrawnScene,
} from './live-view-outline-test-support'
import { defer, settle } from './scene-renderer-canvas-test-support'
import { SelectionProvider } from './selection-provider'
import { SurfaceSelectionProvider } from './surface-selection-provider'
import { UPPER_ELEVATION_MM, framedSceneEnvironment } from './use-framed-scene-test-support'

const canvas = vi.hoisted(() => ({
  factory: (() => ({})) as () => unknown,
  scene: undefined as unknown,
}))

vi.mock('./use-ground-texture', () => ({ useGroundTexture: () => ({ status: 'failed' }) }))

// The stand-in renderer has no post-processing state to draw the ambient-occlusion pipeline with.
vi.mock('./ambient-occlusion-render-takeover', () => ({
  // A component export legitimately keeps its PascalCase name in the mock.
  // eslint-disable-next-line @typescript-eslint/naming-convention
  AmbientOcclusionRenderTakeover: () => null,
}))

vi.mock('../../engine', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../engine')>()
  return {
    ...original,
    loadSceneRendererFactory: () => Promise.resolve(() => canvas.factory()),
    releaseSceneRenderer: () => Promise.resolve(),
    // Class exports legitimately keep their PascalCase names in the mock.
    // eslint-disable-next-line @typescript-eslint/naming-convention
    SolarLightingProvider: class {
      apply() {}
      // The daylight provider is handed the persistent scene, which holds the outline.
      update(scene: unknown) {
        canvas.scene = scene
      }
      dispose() {}
      whenReady() {
        return Promise.resolve()
      }
    },
  }
})

beforeEach(() => {
  installCanvasLayout()
  canvas.scene = undefined
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** The live view of the whole building, drawing, with the roofs shown and nothing selected. */
async function liveBuildingView(upperStory: Covered['upperStory']) {
  const started = defer<void>()
  canvas.factory = () => standInRenderer(started)
  const environment = framedSceneEnvironment({ upperStory })
  environment.sceneSession.updateSceneSession({ scope: 'building', showRoof: true })
  const selection = createSelectionStore()
  const { wrapper: Environment } = environment
  render(
    <Environment>
      <SelectionProvider store={selection}>
        <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
          <LiveSceneView />
        </SurfaceSelectionProvider>
      </SelectionProvider>
    </Environment>,
  )
  await settle(() => started.resolve())
  await vi.waitFor(() => expect(canvas.scene).toBeDefined())
  return {
    select: (element: ElementRef) => settle(() => selection.select(element)),
    clearSelection: () => settle(() => selection.clear()),
    showRoofs: (showRoof: boolean) =>
      settle(() => environment.sceneSession.updateSceneSession({ showRoof })),
    outline: () => outlineLines(canvas.scene as DrawnScene),
  }
}

/** An element with a cover that the roof toggle hides, and the upper story that holds it. */
interface Covered {
  upperStory: Pick<Floor, 'roofs' | 'porches'>
  element: ElementRef
}

const roof: Covered = {
  upperStory: { roofs: [sampleRoof()] },
  element: { kind: 'roof', id: sampleRoof().id },
}
const porch: Covered = {
  upperStory: { porches: [samplePorch()] },
  element: { kind: 'porch', id: samplePorch().id },
}

/**
 * The view with the outline that the element has while the roofs are shown, and the outline that
 * a selection made while they are hidden draws: none for a roof, the open porch for a porch.
 */
async function referenceOutlines({ upperStory, element }: Covered) {
  const view = await liveBuildingView(upperStory)
  await view.select(element)
  const shown = view.outline()
  await view.clearSelection()
  await view.showRoofs(false)
  await view.select(element)
  const hidden = view.outline()
  await view.clearSelection()
  await view.showRoofs(true)
  return { view, shown, hidden }
}

describe.each([
  { name: 'a roof', target: roof, keepsOutline: false },
  { name: 'a porch with a cover', target: porch, keepsOutline: true },
])('the outline of $name on an upper story', ({ target, keepsOutline }) => {
  it('leaves the cover when the roofs are hidden and has it again when they show', async () => {
    const { view, shown, hidden } = await referenceOutlines(target)
    expect(shown.length).toBeGreaterThan(hidden.length)
    expect(shown.some((line) => line.elevation === UPPER_ELEVATION_MM)).toBe(true)
    expect(hidden.length > 0).toBe(keepsOutline)
    await view.select(target.element)

    await view.showRoofs(false)
    expect(view.outline()).toEqual(hidden)

    await view.showRoofs(true)
    expect(view.outline()).toEqual(shown)
  })

  it('has the cover once the roofs show, when it was selected while they were hidden', async () => {
    const { view, shown } = await referenceOutlines(target)
    await view.showRoofs(false)
    await view.select(target.element)

    await view.showRoofs(true)

    expect(view.outline()).toEqual(shown)
  })
})
