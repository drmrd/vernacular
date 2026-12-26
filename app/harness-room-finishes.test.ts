import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  createEmptyProject,
  pathEnd,
  pathStart,
  resolveSurfacePaint,
  roomSurfaceKey,
  roomSurfaceRef,
  solidTreatment,
  surfaceKey,
  wallHeight,
  type SceneGraph,
} from '../core'
import {
  ADJACENT_ROOMS_FINISHES_CAMERA_POSE,
  buildAdjacentRoomsFinishesFixture,
} from '../bridge/react/adjacent-rooms-fixture'
import { roomsFromLeft } from '../bridge/react/adjacent-rooms-fixture-test-support'
import { HARNESS_FIXTURES } from '../bridge/react/harness-fixtures'
import { resolveHarnessCameraPose } from '../bridge/react/scene-harness-camera-pose'
import { resolveHarnessScene } from './harness-environment'
import { resolveHarnessPaint } from './harness-paint'

const SCENE = 'adjacent-rooms-finishes'
const STORY_FINISH = solidTreatment(colorFromHex('#cc6633'), 'matte')
const ROOM_FINISH = solidTreatment(colorFromHex('#3f6f9f'), 'matte')

function cameraPoseOfTheScene() {
  const scene = resolveHarnessScene(SCENE)
  if (scene === undefined) throw new Error(`the harness knows no ${SCENE} scene`)
  const pose = resolveHarnessCameraPose(scene)
  if (pose === undefined) throw new Error(`the ${SCENE} scene has no camera pose of its own`)
  return pose
}

describe('the harness scene with one finished room', () => {
  it('is named by the scene parameter and draws the adjacent rooms with one finished', () => {
    const scenes = HARNESS_FIXTURES as Record<string, SceneGraph | undefined>

    expect(resolveHarnessScene(SCENE)).toBe(SCENE)
    expect(scenes[SCENE]).toEqual(buildAdjacentRoomsFinishesFixture())
  })

  it('is seen from over the wall tops, looking down at the shared wall', () => {
    const pose = cameraPoseOfTheScene()
    const { walls } = buildAdjacentRoomsFinishesFixture()
    const shared = walls.find((wall) => wall.id === 'wall:shared')
    if (shared === undefined) throw new Error('expected a shared wall')
    const start = pathStart(shared.path)
    const end = pathEnd(shared.path)

    expect(pose).toBe(ADJACENT_ROOMS_FINISHES_CAMERA_POSE)
    expect(pose.position.y).toBeGreaterThan(Math.max(...walls.map(wallHeight)))
    expect(pose.target.y).toBeLessThanOrEqual(wallHeight(shared))
    // World x is plan x and world z is the negative of plan y.
    expect(pose.position.x).toBe(start.x)
    expect(pose.target.x).toBe(start.x)
    expect(-pose.target.z).toBeGreaterThan(Math.min(start.y, end.y))
    expect(-pose.target.z).toBeLessThan(Math.max(start.y, end.y))
  })
})

describe('resolveHarnessPaint for the scene with one finished room', () => {
  it('resolves room-finishes to one finish for the story floor and one for the left room', () => {
    expect(resolveHarnessPaint('room-finishes')).toEqual({
      [surfaceKey({ kind: 'floor', floorId: 'demo' })]: STORY_FINISH,
      [roomSurfaceKey('room-floor', 'left-room')]: ROOM_FINISH,
    })
  })

  it('shows its own floor finish in the left room and that of the story in the right one', () => {
    const rooms = roomsFromLeft(buildAdjacentRoomsFinishesFixture())
    const project = {
      ...createEmptyProject({
        name: 'Room finishes',
        units: 'metric',
        period: 'victorian',
        appVersion: 'harness',
      }),
      paint: resolveHarnessPaint('room-finishes'),
    }

    const shown = rooms.map((room) =>
      resolveSurfacePaint(project, roomSurfaceRef('room-floor', room)),
    )

    expect(shown).toEqual([ROOM_FINISH, STORY_FINISH])
  })
})
