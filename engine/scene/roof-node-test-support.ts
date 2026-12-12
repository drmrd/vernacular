import { createFloor, roofSceneNode, type RoofSceneNode } from '../../core'
import { GABLE_KINDS, HIP_KINDS, sampleRoof } from '../../core/roof/roof-samples-test-support'

const FLOOR_ID = 'f1'
const CEILING_HEIGHT = 2700

function sampleNodeOf(kinds: typeof HIP_KINDS): RoofSceneNode {
  const floor = createFloor('Ground', {
    id: FLOOR_ID,
    elevation: 0,
    defaultCeilingHeight: CEILING_HEIGHT,
  })
  return roofSceneNode(sampleRoof(kinds), floor)
}

/** The node of the sample hip roof (10 by 6 m, pitch 0.5) on a floor at elevation 0; a new object on every call. */
export function sampleHipRoofNode(): RoofSceneNode {
  return sampleNodeOf(HIP_KINDS)
}

/** The node of the sample gable roof (the short sides are gable ends) on a floor at elevation 0; a new object on every call. */
export function sampleGableRoofNode(): RoofSceneNode {
  return sampleNodeOf(GABLE_KINDS)
}
