import type { TurnDirection } from '../../../core'
import { useActiveFloorId, useEditorSession } from '../../../bridge'
import { angleSentence, heldAngleSentence } from './chimney-tool-messages'
import { useChimneyToolRotation } from './chimney-tool-rotation'
import { rotationAfterTurn } from './chimney-turn-rule'
import { floorOrEmpty } from './floor-or-empty'
import type { ChimneyGhost } from './use-chimney-ghost'

/**
 * A function that turns the rotation the tool holds to the next stop square to the walls around the
 * point the ghost follows, and says the new angle and whether a wall overrides it there.
 */
export function useChimneyTurn(ghost: ChimneyGhost): (direction: TurnDirection) => void {
  const session = useEditorSession()
  const floorId = useActiveFloorId()
  const { rotation, setRotation } = useChimneyToolRotation()

  return (direction) => {
    const floor = floorOrEmpty(session.getProject(), floorId)
    const turned = rotationAfterTurn(
      floor,
      { position: ghost.followedPoint(), rotation },
      direction,
    )
    setRotation(turned)
    const sentence = ghost.followedPose().snapped ? heldAngleSentence : angleSentence
    ghost.announce(sentence(turned))
  }
}
