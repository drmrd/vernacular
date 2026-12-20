import { setChimney } from '../../../core'
import type { ElementTurn, ElementTurnRequest } from '../element-editor'
import { angleSentence } from './chimney-tool-messages'
import { rotationAfterTurn } from './chimney-turn-rule'
import { wallsOfFloor } from './floor-walls'

// Sets the turns apart from an angle typed in the inspector, so an undo of R gives the typed angle back.
const TURN_GESTURE = 'turn'

/**
 * Turns a placed stack to the next stop square to the walls around its center on its base floor, as
 * the Chimney tool turns its ghost.
 */
export function turnChimney(request: ElementTurnRequest): ElementTurn | undefined {
  const { element, direction, project } = request
  const chimney = project.chimneys?.find((candidate) => candidate.id === element.id)
  if (chimney === undefined) return undefined
  const walls = wallsOfFloor(project, chimney.baseFloorId)
  const rotation = rotationAfterTurn(walls, chimney, direction)
  return {
    command: setChimney(chimney.id, { rotation }, TURN_GESTURE),
    announcement: angleSentence(rotation),
  }
}
