import { describe, expect, it } from 'vitest'
import type { Roof } from '../model/roof'
import {
  crossGableRoof,
  mainRoof,
  oneStory,
  placedOf,
  sampleFloor,
} from '../roof/joined-roof-samples-test-support'
import { placedRoofBodies } from '../roof/placed-roof-bodies'
import { othersOf } from '../roof/visible-roof-faces-test-support'
import { roofSceneNode } from './roof-scene-node'

const NORTH_Y_PAST_THE_MAIN_RIDGE_MM = 5000

function gableNodeJoinedWithMain(gable: Roof) {
  const project = oneStory([mainRoof(), gable])
  const placed = placedOf(project, gable.id)
  const joined = { placed, others: othersOf(placedRoofBodies(project), placed) }
  return roofSceneNode(gable, project.floors[0]!, joined)
}

describe('the roof scene node edges above another roof', () => {
  it('lists the north edge of a cross gable that reaches past the main ridge', () => {
    const node = gableNodeJoinedWithMain(crossGableRoof(NORTH_Y_PAST_THE_MAIN_RIDGE_MM))

    expect(node.edgesAboveAnotherRoof).toEqual(['north'])
  })

  it('lists no edge of a cross gable whose walls end on the main roof', () => {
    const node = gableNodeJoinedWithMain(crossGableRoof())

    expect(node.edgesAboveAnotherRoof).toEqual([])
  })

  it('lists no edge of a roof that no other body joins', () => {
    const floor = sampleFloor('ground', 0, { roofs: [mainRoof()] })

    expect(roofSceneNode(mainRoof(), floor).edgesAboveAnotherRoof).toEqual([])
  })
})
