import { describe, expect, it } from 'vitest'
import {
  createFloor,
  placedRoofBodies,
  type PorchSceneNode,
  type RoofSceneNode,
  type SceneGraph,
} from '../../core'
import { HARNESS_FIXTURES } from './harness-fixtures'
import { mansardWrapAroundPorch } from './porch-mansard-harness-fixtures'
import { roomHipRoof } from './roof-harness-fixtures'

// The scenes `porch-mansard` and `porch-mansard-wrap-around`: a porch on the south wall of the
// 6000 by 4000 mm room of the roof fixtures, under the hip roof of that room. The first has a
// mansard roof with a flat deck above a break 600 mm over the plate; the second wraps the south-west
// corner with a break at 450 mm and an upper pitch of 0.25, so its upper planes turn the corner.

const DECK_SCENE_KEY = 'porch-mansard'
const WRAP_SCENE_KEY = 'porch-mansard-wrap-around'
const BREAK_LINES_OF_A_DECKED_PORCH = 3
const PLANES_OF_EACH_TIER_ON_THE_WRAP = 4
const ROOM_WALL_HEIGHT_MM = 2700

function roofOfPorchIn(sceneKey: string): RoofSceneNode {
  const scene = (HARNESS_FIXTURES as Record<string, SceneGraph | undefined>)[sceneKey]
  expect(scene, `the ${sceneKey} scene of HARNESS_FIXTURES`).toBeDefined()
  const [porch] = (scene as SceneGraph).elements.porch as PorchSceneNode[]
  expect(porch?.roof, `the roof of the porch of ${sceneKey}`).toBeDefined()
  return porch?.roof as RoofSceneNode
}

describe('the decked mansard porch of the scene harness', () => {
  it('has one deck plane above its lower planes', () => {
    const planes = roofOfPorchIn(DECK_SCENE_KEY).planes

    expect(planes.filter((plane) => plane.deck === true)).toHaveLength(1)
    expect(planes.filter((plane) => plane.deck !== true)).toHaveLength(3)
  })

  it('has a break line along each side of its deck that is free of the room', () => {
    const lines = roofOfPorchIn(DECK_SCENE_KEY).lines

    expect(lines.filter((line) => line.kind === 'break')).toHaveLength(
      BREAK_LINES_OF_A_DECKED_PORCH,
    )
  })
})

describe('the wrap-around mansard porch of the scene harness', () => {
  it('has four lower planes and four upper planes, one for each side of the outline', () => {
    const planes = roofOfPorchIn(WRAP_SCENE_KEY).planes

    expect(planes.filter((plane) => plane.tier === 1)).toHaveLength(PLANES_OF_EACH_TIER_ON_THE_WRAP)
    expect(planes.filter((plane) => plane.tier === undefined)).toHaveLength(
      PLANES_OF_EACH_TIER_ON_THE_WRAP,
    )
  })

  it('places a roof body that runs on into the hip roof of the room', () => {
    const porch = mansardWrapAroundPorch()
    const floor = {
      ...createFloor('Run-on check', { defaultCeilingHeight: ROOM_WALL_HEIGHT_MM }),
      porches: [porch],
      roofs: [roomHipRoof()],
    }

    const runOns = placedRoofBodies({ floors: [floor] }).filter(
      (placed) => placed.source === porch && 'runOnOf' in placed,
    )

    expect(runOns.length).toBeGreaterThan(0)
  })
})
