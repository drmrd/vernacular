import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Site } from '../../core'
import { SceneHarnessView, type HarnessEnvironment } from './scene-harness-view'
import {
  harness,
  readiness,
  resetHarness,
  runSettleAndReadyFrames,
  settleLighting,
} from './scene-harness-view-test-support'
import { harnessPlacementGhost } from './porch-ghost-harness-fixtures'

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
vi.mock('../../engine', async (importOriginal) =>
  (await import('./scene-harness-view-test-support')).engineWithCountedFrames(
    await importOriginal<typeof import('../../engine')>(),
  ),
)

const GHOST_COLOR = '#c8a25a'
const SITE: Site = {
  latLong: { latitude: 40, longitude: -75 },
  northBearing: 0,
  timezone: 'America/New_York',
}
const REALISTIC: HarnessEnvironment = {
  site: SITE,
  observedAt: { date: '2026-06-21', minutesSinceMidnight: 540 },
  realistic: true,
}

const sceneStandIn = { add: vi.fn(), remove: vi.fn() }

beforeEach(() => {
  resetHarness()
  sceneStandIn.add.mockReset()
  sceneStandIn.remove.mockReset()
  harness.state.scene = sceneStandIn
})

afterEach(cleanup)

interface DrawnObject {
  readonly isMesh?: boolean
  readonly material?: { readonly opacity: number; readonly color: { getHexString(): string } }
  traverse(visit: (object: DrawnObject) => void): void
}

function groupsAdded(): DrawnObject[] {
  return sceneStandIn.add.mock.calls.map(([group]) => group as DrawnObject)
}

function meshesIn(group: DrawnObject | undefined): DrawnObject[] {
  const meshes: DrawnObject[] = []
  group?.traverse((object) => {
    if (object.isMesh === true) meshes.push(object)
  })
  return meshes
}

function firstMeshOf(group: DrawnObject | undefined): NonNullable<DrawnObject['material']> {
  const material = meshesIn(group)[0]?.material
  if (material === undefined) throw new Error('the ghost has no mesh')
  return material
}

describe('SceneHarnessView with a scene that draws a placement ghost', () => {
  it.each(['porch-steps-ghost', 'porch-steps-ghost-floating'] as const)(
    'puts one ghost group on the scene beside the root for %s, with a mesh for each prism',
    (scene) => {
      render(<SceneHarnessView scene={scene} ghostColor={GHOST_COLOR} />)

      const [group, ...others] = groupsAdded()
      expect(others).toEqual([])
      expect(group).toBeDefined()
      expect(group).not.toBe(harness.drawnRoot)
      const prisms = harnessPlacementGhost(scene, GHOST_COLOR)?.prisms ?? []
      expect(prisms.length).toBeGreaterThan(0)
      expect(meshesIn(group)).toHaveLength(prisms.length)
    },
  )

  it('draws the ghost in the color it is handed', () => {
    render(<SceneHarnessView scene="porch-steps-ghost" ghostColor={GHOST_COLOR} />)

    const colors = meshesIn(groupsAdded()[0]).map((mesh) => mesh.material?.color.getHexString())
    expect(new Set(colors)).toEqual(new Set(['c8a25a']))
  })

  it('draws the floating ghost fainter than the snapped one', () => {
    render(<SceneHarnessView scene="porch-steps-ghost" ghostColor={GHOST_COLOR} />)
    const snapped = firstMeshOf(groupsAdded()[0]).opacity
    cleanup()
    sceneStandIn.add.mockReset()

    render(<SceneHarnessView scene="porch-steps-ghost-floating" ghostColor={GHOST_COLOR} />)
    const floating = firstMeshOf(groupsAdded()[0]).opacity

    expect(floating).toBeLessThan(snapped)
  })

  it('has the ghost on the scene before it reports ready, and is ready once it has drawn', async () => {
    render(<SceneHarnessView scene="porch-steps-ghost" ghostColor={GHOST_COLOR} />)

    expect(groupsAdded()).toHaveLength(1)
    expect(readiness()).not.toBe('true')
    await settleLighting()
    runSettleAndReadyFrames()
    expect(readiness()).toBe('true')
    expect(groupsAdded()).toHaveLength(1)
  })

  it('puts the ghost on the scene when the harness draws through the ambient-occlusion pass too', () => {
    render(
      <SceneHarnessView
        scene="porch-steps-ghost"
        ghostColor={GHOST_COLOR}
        environment={REALISTIC}
      />,
    )

    expect(groupsAdded()).toHaveLength(1)
  })

  it('empties the ghost before it takes the group from the scene, when the harness goes away', () => {
    let drawnWhenTaken = -1
    sceneStandIn.remove.mockImplementation((group: DrawnObject) => {
      drawnWhenTaken = meshesIn(group).length
    })
    const { unmount } = render(
      <SceneHarnessView scene="porch-steps-ghost" ghostColor={GHOST_COLOR} />,
    )

    unmount()

    expect(sceneStandIn.remove).toHaveBeenCalledWith(groupsAdded()[0])
    expect(drawnWhenTaken).toBe(0)
  })
})

describe('SceneHarnessView with a scene that draws no placement ghost', () => {
  it.each(['shell', 'porch'] as const)('adds no group to the scene for %s', (scene) => {
    render(<SceneHarnessView scene={scene} ghostColor={GHOST_COLOR} />)

    expect(sceneStandIn.add).not.toHaveBeenCalled()
  })
})
