import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Bounds3 } from '../../core'
import { groundExtent } from '../../engine'
import { createSelectionStore } from '../selection/selection-store'
import { createSurfaceSelectionStore } from '../selection/surface-selection-store'
import { LiveSceneView } from './live-scene-view'
import { SelectionProvider } from './selection-provider'
import { SurfaceSelectionProvider } from './surface-selection-provider'
import { defer, settle, type Deferred } from './scene-renderer-canvas-test-support'
import { framedSceneEnvironment } from './use-framed-scene-test-support'
import { useGroundTexture } from './use-ground-texture'

interface LightingUpdate {
  bounds: Bounds3 | null
  ground: Bounds3 | null
}

// The daylight provider is a stand-in that records what the scene held at each update, read with
// the engine's own groundExtent, which is what the real provider fits the sun's shadow to.
const collaborators = vi.hoisted(() => ({
  factory: (() => ({})) as () => unknown,
  updates: [] as LightingUpdate[],
  skyReady: undefined as unknown as { promise: Promise<void> },
  groundOf: (() => null) as (scene: object) => unknown,
}))

vi.mock('./use-ground-texture')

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
    loadSceneRendererFactory: () => Promise.resolve(() => collaborators.factory()),
    releaseSceneRenderer: () => Promise.resolve(),
    // Class exports legitimately keep their PascalCase names in the mock.
    // eslint-disable-next-line @typescript-eslint/naming-convention
    SolarLightingProvider: class {
      apply() {}
      update(scene: object, _lighting: unknown, bounds: Bounds3 | null) {
        collaborators.updates.push({
          bounds,
          ground: collaborators.groundOf(scene) as Bounds3 | null,
        })
      }
      dispose() {}
      whenReady() {
        return collaborators.skyReady.promise
      }
    },
  }
})

const CANVAS_SIZE = 64

// The slice of a renderer that the library configures and the live view's frame loop touches.
function standInRenderer(started: Deferred<void>) {
  return {
    domElement: document.createElement('canvas'),
    toneMapping: 0,
    outputColorSpace: 'srgb-linear',
    render: () => {},
    setSize: () => {},
    setPixelRatio: () => {},
    getPixelRatio: () => 1,
    shadowMap: { enabled: false, type: 0 },
    init: () => started.promise,
  }
}

// jsdom has no layout. The library's Canvas configures only once its container measures larger
// than zero, so the observer fires on observe and the container reports a fixed size.
function installLayout(): void {
  class FakeResizeObserver {
    constructor(private readonly callback: () => void) {}
    observe() {
      this.callback()
    }
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: CANVAS_SIZE,
    bottom: CANVAS_SIZE,
    width: CANVAS_SIZE,
    height: CANVAS_SIZE,
    toJSON: () => ({}),
  })
}

describe('the live scene view in daylight while its first frame is held for the sky', () => {
  let started: Deferred<void>
  let sky: Deferred<void>

  beforeEach(() => {
    installLayout()
    started = defer<void>()
    sky = defer<void>()
    collaborators.factory = () => standInRenderer(started)
    collaborators.updates = []
    collaborators.skyReady = sky
    collaborators.groundOf = (scene) => groundExtent(scene as Parameters<typeof groundExtent>[0])
    vi.mocked(useGroundTexture).mockReturnValue({ status: 'loading' })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('fits the sun shadow with the ground present once the held scene root attaches', async () => {
    const { wrapper: Environment } = framedSceneEnvironment({ style: 'daylight' })
    render(
      <Environment>
        <SelectionProvider store={createSelectionStore()}>
          <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
            <LiveSceneView />
          </SurfaceSelectionProvider>
        </SelectionProvider>
      </Environment>,
    )
    await settle(() => started.resolve())
    await vi.waitFor(() => expect(collaborators.updates.length).toBeGreaterThan(0))

    const updatesBeforeRelease = collaborators.updates.length

    await settle(() => sky.resolve())

    const fittedAfterRelease = collaborators.updates
      .slice(updatesBeforeRelease)
      .filter((update) => update.bounds !== null)
    expect(fittedAfterRelease.length).toBeGreaterThan(0)
    expect(fittedAfterRelease.at(-1)?.ground).not.toBeNull()
  })
})
