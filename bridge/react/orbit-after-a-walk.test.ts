import { afterEach, describe, expect, it } from 'vitest'

import { PerspectiveCamera } from '../../engine/testing'
import {
  controlsOn,
  drag,
  expectLevelHorizon,
  FOV_DEGREES,
  releaseControlsAndPanes,
  VIEWPORT,
  walkFrom,
} from './orbit-walk-test-support'
import { stepWalkFrame } from './walk-session'

// The middle of an invented house, and a place in front of it to orbit from.
const HOUSE_MIDDLE = { x: 5000, y: 3000, z: -4000 }
const IN_FRONT = { x: 5000, y: 1600, z: 6000 }
const ORBIT_DRAG = { x: 60, y: -20 }
const WALK_TURN_RAD = 2
const WALK_LOOK_UP_RAD = 0.2
const WALK_FRAMES = 10
const FRAME_SECONDS = 0.1
const ONE_DEGREE_RAD = Math.PI / 180

afterEach(releaseControlsAndPanes)

const lineOfSight = (camera: PerspectiveCamera) => camera.getWorldDirection(camera.position.clone())

/** Orbits around the house, walks forward and turns, and goes back to the orbit camera. */
function backFromAWalk() {
  const { camera, pane, controller } = controlsOn(
    new PerspectiveCamera(FOV_DEGREES, VIEWPORT.aspect),
  )
  camera.position.set(IN_FRONT.x, IN_FRONT.y, IN_FRONT.z)
  controller.setTarget(HOUSE_MIDDLE)
  drag(pane, ORBIT_DRAG)

  controller.setEnabled(false)
  const walk = walkFrom(camera)
  Object.assign(walk.input.current, {
    forward: true,
    yawDelta: WALK_TURN_RAD,
    pitchDelta: WALK_LOOK_UP_RAD,
  })
  for (let frame = 0; frame < WALK_FRAMES; frame += 1) stepWalkFrame(walk, FRAME_SECONDS)
  const walked = { position: camera.position.clone(), sight: lineOfSight(camera) }
  controller.setEnabled(true)
  controller.aimAhead()
  return { camera, pane, walked }
}

describe('the first orbit step after a walk', () => {
  it('moves along the direction of the walk on one wheel step', () => {
    const { camera, pane, walked } = backFromAWalk()

    pane.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, cancelable: true }))

    const travel = camera.position.clone().sub(walked.position)
    expect(travel.length()).toBeGreaterThan(50)
    expect(travel.length()).toBeLessThan(200)
    expect(travel.angleTo(walked.sight)).toBeLessThan(ONE_DEGREE_RAD)
    expect(lineOfSight(camera).angleTo(walked.sight)).toBeLessThan(ONE_DEGREE_RAD)
  })

  it('turns the view by less than a degree on a drag of one pixel, with a level horizon', () => {
    const { camera, pane, walked } = backFromAWalk()

    drag(pane, { x: 1, y: 0 })

    expect(lineOfSight(camera).angleTo(walked.sight)).toBeLessThan(ONE_DEGREE_RAD)
    expectLevelHorizon(camera)
  })
})
