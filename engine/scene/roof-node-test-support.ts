import { createFloor, roofSceneNode, type RoofSceneNode } from '../../core'
import { HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'

const FLOOR_ID = 'f1'
const CEILING_HEIGHT = 2700

/** The node of the sample hip roof (10 by 6 m, pitch 0.5) on a floor at elevation 0; a new object on every call. */
export function sampleHipRoofNode(): RoofSceneNode {
  const floor = createFloor('Ground', {
    id: FLOOR_ID,
    elevation: 0,
    defaultCeilingHeight: CEILING_HEIGHT,
  })
  return roofSceneNode(sampleRoof(HIP_KINDS), floor)
}
