import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SceneView } from '../../engine'
import { HARNESS_FIXTURES } from './harness-fixtures'
import type { RendererMemoryCounts } from './renderer-memory-attributes'
import { SceneHarnessView } from './scene-harness-view'
import {
  harness,
  readiness,
  resetHarness,
  runFrame,
  settleLighting,
} from './scene-harness-view-test-support'

const createdViews = vi.hoisted((): SceneView[] => [])

vi.mock('./use-ground-texture', async () =>
  (await import('./scene-harness-view-test-support')).groundTextureModule(),
)
vi.mock('@react-three/fiber', async () =>
  (await import('./scene-harness-view-test-support')).fiberModule(),
)
vi.mock('./scene-renderer-canvas', async () =>
  (await import('./scene-harness-view-test-support')).rendererCanvasModule(),
)
vi.mock('./scene-lighting', async () =>
  (await import('./scene-harness-view-test-support')).lightingModule(),
)
vi.mock('./fit-camera', async () =>
  (await import('./scene-harness-view-test-support')).cameraModule(),
)
vi.mock('../../engine', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../engine')>()
  const counted = (await import('./scene-harness-view-test-support')).engineWithCountedFrames(
    original,
  )
  return {
    ...counted,
    createSceneView: (...args: Parameters<typeof original.createSceneView>) => {
      const view = original.createSceneView(...args)
      vi.spyOn(view, 'update')
      vi.spyOn(view, 'frameDrawn')
      vi.spyOn(view, 'dispose')
      createdViews.push(view)
      return view
    },
  }
})

// The renderer's memory counters, which the stand-in renderer reports from its info.
const memory: RendererMemoryCounts = { geometries: 0, textures: 0 }
const REVISIT = { first: 'shell', other: 'furniture' } as const
// Settle and ready frames for the first fixture, the other fixture, and the return.
const REVISIT_FRAMES = 6

function wrapper(): HTMLElement {
  return screen.getByTestId('scene-harness')
}

function setMemory(geometries: number, textures: number): void {
  memory.geometries = geometries
  memory.textures = textures
}

// Runs frames until the harness reports ready, keeping each frame's two memory attributes.
function framesUntilReady(): Array<{ ready: string | null; after: string | null }> {
  const seen = []
  for (let frame = 0; frame < REVISIT_FRAMES && readiness() !== 'true'; frame += 1) {
    runFrame()
    seen.push({ ready: readiness(), after: wrapper().getAttribute('data-harness-memory-after') })
  }
  return seen
}

beforeEach(() => {
  resetHarness()
  createdViews.length = 0
  setMemory(0, 0)
  Object.assign(harness.info, { memory })
})

afterEach(cleanup)

describe('SceneHarnessView over one scene view', () => {
  it('updates one scene view with the shown fixture and draws its root', () => {
    render(<SceneHarnessView scene="junctions" />)

    expect(createdViews).toHaveLength(1)
    const [view] = createdViews
    expect(view?.update).toHaveBeenCalledWith(
      expect.objectContaining({ graph: HARNESS_FIXTURES.junctions }),
    )
    expect(harness.drawnRoot).toBe(view?.root)
  })

  it('disposes the scene view after the harness unmounts', async () => {
    const { unmount } = render(<SceneHarnessView />)

    unmount()
    await act(async () => Promise.resolve())

    expect(createdViews[0]?.dispose).toHaveBeenCalledOnce()
  })

  it('tells the scene view a ready frame was drawn and reports ready without a revisit', async () => {
    render(<SceneHarnessView />)
    await settleLighting()

    const frames = framesUntilReady()

    expect(frames).toHaveLength(2)
    expect(createdViews[0]?.frameDrawn).toHaveBeenCalledOnce()
    expect(wrapper().hasAttribute('data-harness-memory-first')).toBe(false)
    expect(wrapper().hasAttribute('data-harness-memory-after')).toBe(false)
  })

  it('draws the other fixture and back, recording memory before and after', async () => {
    render(<SceneHarnessView scene={REVISIT.first} revisit={REVISIT} />)
    await settleLighting()
    setMemory(14, 2)
    runFrame()
    runFrame()
    const firstAttribute = wrapper().getAttribute('data-harness-memory-first')
    const readyAtFirst = readiness()
    setMemory(15, 3)

    const frames = framesUntilReady()

    expect(firstAttribute).toBe('14/2')
    expect(readyAtFirst).toBe('false')
    expect(frames).toHaveLength(4)
    expect(createdViews[0]?.update).toHaveBeenCalledWith(
      expect.objectContaining({ graph: HARNESS_FIXTURES.furniture }),
    )
    expect(createdViews[0]?.update).toHaveBeenLastCalledWith(
      expect.objectContaining({ graph: HARNESS_FIXTURES.shell }),
    )
    expect(wrapper().getAttribute('data-harness-memory-after')).toBe('15/3')
    expect(frames.filter(({ ready, after }) => ready === 'true' && after === null)).toEqual([])
    expect(readiness()).toBe('true')
  })
})
