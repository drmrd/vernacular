import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { finishRegionRef, surfaceKey, type FinishRegion } from '../../core'
import { bandPart } from '../../core/scene/finish-region-covers-test-support'
import { topOfColor } from '../../engine/testing'
import { BAND_HEX, BAND_PAINT } from './finish-region-scene-test-support'
import { SceneHarnessView } from './scene-harness-view'
import { harness, resetHarness } from './scene-harness-view-test-support'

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

const WAINSCOT: FinishRegion = {
  id: 'wainscot',
  scope: { kind: 'room', roomRecordId: 'left-room' },
  parts: [bandPart()],
}
const PAINT = { [surfaceKey(finishRegionRef(WAINSCOT))]: BAND_PAINT }

beforeEach(resetHarness)

afterEach(cleanup)

describe('the harness with finish regions', () => {
  it('draws the regions it is given on the walls of its scene', () => {
    render(
      <SceneHarnessView scene="adjacent-rooms-finishes" paint={PAINT} finishRegions={[WAINSCOT]} />,
    )

    const root = harness.drawnRoot as Parameters<typeof topOfColor>[0]
    expect(topOfColor(root, BAND_HEX)).toBe(900)
  })
})
