import { describe, expect, it } from 'vitest'
import { updateNearWallTransparency, type NearWallTarget } from './near-wall-transparency'
import {
  drawFlagsChanged,
  enrolledDoorRoomTargets,
  enrolledTargetsOf,
  FADED_OPACITY,
  materialStatesOf,
  roomWithWindowGraph,
  versionUnchanged,
  type MaterialState,
} from './near-wall-transparency-test-support'

// The bottom wall runs along world z = 0 and the open air is at positive z. With this
// diagonal, a camera level with the wall stands z / 10000 diagonals from its run.
const SCALE = { diagonal: 10000 }
const cameraOut = (z: number) => ({ x: 2000, y: 1200, z })
const BEYOND_FAR = cameraOut(4000)
const EARLY_ON_RAMP = cameraOut(3200)
const LATE_ON_RAMP = cameraOut(2300)

const fadeFrom = (targets: NearWallTarget[], camera: ReturnType<typeof cameraOut>): void =>
  updateNearWallTransparency(targets, camera, SCALE)

function expectOneNewVersionEach(states: MaterialState[]): void {
  const changed = states.filter(drawFlagsChanged)
  expect(changed.length).toBeGreaterThan(0)
  for (const before of changed) {
    expect(before.material.version).toBe(before.version + 1)
  }
}

describe('the near-wall distance fade marks a material only as a run joins or leaves the fade', () => {
  it('raises each material version by one when a run starts to fade on the ramp', () => {
    const targets = enrolledDoorRoomTargets()
    fadeFrom(targets, BEYOND_FAR)
    const solid = materialStatesOf(targets)

    fadeFrom(targets, EARLY_ON_RAMP)

    expectOneNewVersionEach(solid)
    for (const { material } of solid.filter(drawFlagsChanged)) {
      expect(material.opacity).toBeGreaterThan(FADED_OPACITY)
      expect(material.opacity).toBeLessThan(1)
    }
  })

  it('keeps every version while the camera moves inside the ramp', () => {
    const targets = enrolledDoorRoomTargets()
    const solid = materialStatesOf(targets)
    fadeFrom(targets, EARLY_ON_RAMP)
    const fading = solid.filter(drawFlagsChanged).map((state) => state.material)
    const earlyOpacities = fading.map((material) => material.opacity)
    const early = materialStatesOf(targets)

    fadeFrom(targets, LATE_ON_RAMP)

    expect(fading.length).toBeGreaterThan(0)
    fading.forEach((material, index) => {
      expect(material.opacity).toBeLessThan(earlyOpacities[index]!)
      expect(material.opacity).toBeGreaterThan(FADED_OPACITY)
    })
    expect(early.every(versionUnchanged)).toBe(true)
  })

  it('raises each material version by one again when the run leaves the ramp', () => {
    const targets = enrolledDoorRoomTargets()
    fadeFrom(targets, LATE_ON_RAMP)
    const fading = materialStatesOf(targets)

    fadeFrom(targets, BEYOND_FAR)

    expectOneNewVersionEach(fading)
  })

  it('never changes the version of a window glass pane on the ramp', () => {
    const targets = enrolledTargetsOf(roomWithWindowGraph())
    const solid = materialStatesOf(targets)
    const panes = solid.filter((state) => state.transparent && !state.depthWrite)
    expect(panes.length).toBeGreaterThan(0)

    fadeFrom(targets, EARLY_ON_RAMP)
    expect(solid.some(drawFlagsChanged)).toBe(true)
    expect(panes.every(versionUnchanged)).toBe(true)

    fadeFrom(targets, LATE_ON_RAMP)
    fadeFrom(targets, BEYOND_FAR)
    expect(panes.every(versionUnchanged)).toBe(true)
  })
})
