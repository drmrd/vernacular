import { cleanup, render } from '@testing-library/react'
import { createElement, type Attributes, type ComponentProps } from 'react'
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest'
import type { CameraPose, ObservationInstant, Site } from '../../core'
import { ADJACENT_ROOMS_CAMERA_POSE } from './adjacent-rooms-fixture'
import {
  SceneHarnessView,
  resolveHarnessCameraPose,
  type HarnessEnvironment,
} from './scene-harness-view'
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

beforeEach(resetHarness)

afterEach(cleanup)

// A well-formed inland east-coast site. The resolver keys on the poses, not on any
// solar math, so the exact coordinates only need to form a valid Site.
const SITE: Site = {
  latLong: { latitude: 40, longitude: -75 },
  northBearing: 0,
  timezone: 'America/New_York',
}

// Any well-formed instant; the resolver never reads it.
const OBSERVED_AT: ObservationInstant = {
  date: '2026-06-21',
  minutesSinceMidnight: 540,
}

// A pose distinct from ADJACENT_ROOMS_CAMERA_POSE so each assertion can tell which
// source the resolver chose: an interior vantage standing inside the room, aimed
// east and slightly down toward the window sill.
const ENVIRONMENT_CAMERA_POSE: CameraPose = {
  position: { x: 1200, y: 1500, z: -1500 },
  target: { x: 4000, y: 900, z: -1500 },
  near: 100,
  far: 20000,
}

const ENVIRONMENT_WITHOUT_POSE: HarnessEnvironment = {
  site: SITE,
  observedAt: OBSERVED_AT,
  realistic: true,
}

const ENVIRONMENT_WITH_POSE: HarnessEnvironment = {
  ...ENVIRONMENT_WITHOUT_POSE,
  cameraPose: ENVIRONMENT_CAMERA_POSE,
}

const EVERY_ROOF_BACK_WALL_Z = -7000

describe('resolveHarnessCameraPose', () => {
  it('prefers the environment camera pose for a geometry with no override', () => {
    expect(resolveHarnessCameraPose('shell', ENVIRONMENT_WITH_POSE)).toBe(ENVIRONMENT_CAMERA_POSE)
  })

  it('prefers the environment camera pose over a geometry override', () => {
    expect(resolveHarnessCameraPose('adjacent-rooms', ENVIRONMENT_WITH_POSE)).toBe(
      ENVIRONMENT_CAMERA_POSE,
    )
  })

  it('falls back to the geometry override when the environment supplies no pose', () => {
    expect(resolveHarnessCameraPose('adjacent-rooms', ENVIRONMENT_WITHOUT_POSE)).toBe(
      ADJACENT_ROOMS_CAMERA_POSE,
    )
  })

  it('looks into the box gutter house from close above the south-east corner of its main roof', () => {
    expect(resolveHarnessCameraPose('box-gutter-house')).toEqual({
      position: { x: 10800, y: 5950, z: 500 },
      target: { x: 10250, y: 5250, z: 150 },
      near: 100,
      far: 40000,
    })
  })

  it('looks at the building with every roof shape from its front and from behind', () => {
    const front = resolveHarnessCameraPose('every-roof-building')
    const rear = resolveHarnessCameraPose('every-roof-building-rear')

    // World z is the negative of plan y, and the front of the building is on plan y = 0.
    expect(front?.position.z).toBeGreaterThan(0)
    expect(rear?.position.z).toBeLessThan(EVERY_ROOF_BACK_WALL_Z)
  })

  it('looks at the far corner of the story joint room from 1600 mm up in the near one', () => {
    expect(resolveHarnessCameraPose('story-joint-interior')).toEqual({
      position: { x: 300, y: 1600, z: -300 },
      target: { x: 5700, y: 1550, z: -3700 },
      near: 100,
      far: 40000,
    })
  })

  it('auto-frames (undefined) with neither an environment pose nor a geometry override', () => {
    expect(resolveHarnessCameraPose('shell', ENVIRONMENT_WITHOUT_POSE)).toBeUndefined()
    expect(resolveHarnessCameraPose('shell')).toBeUndefined()
  })
})

const PAPER = '#fbf7ef'

function harnessView(props: Attributes & ComponentProps<typeof SceneHarnessView>) {
  return createElement(SceneHarnessView, props)
}

// Counts the LineSegments objects of the drawn scene root, the edge overlay's line geometry.
function drawnEdgeLineCount(): number {
  let count = 0
  ;(harness.drawnRoot as { traverse(cb: (object: { type: string }) => void): void }).traverse(
    (object) => {
      if (object.type === 'LineSegments') count += 1
    },
  )
  return count
}

describe('SceneHarnessView look', () => {
  it('draws surface edges when no environment is named, as drafting does', () => {
    render(harnessView({}))

    expect(drawnEdgeLineCount()).toBeGreaterThan(0)
  })

  it('hands the paper backdrop to the lighting when no environment is named', () => {
    render(harnessView({ backdrop: PAPER }))

    expect(harness.lightingProps?.backdrop).toBe(PAPER)
  })

  it('draws drafting for an environment that is not realistic', () => {
    render(
      harnessView({
        backdrop: PAPER,
        environment: { ...ENVIRONMENT_WITHOUT_POSE, realistic: false },
      }),
    )

    expect(drawnEdgeLineCount()).toBeGreaterThan(0)
    expect(harness.lightingProps?.backdrop).toBe(PAPER)
  })

  it('draws no surface edges for a realistic environment', () => {
    render(harnessView({ environment: ENVIRONMENT_WITHOUT_POSE }))

    expect(drawnEdgeLineCount()).toBe(0)
  })
})
