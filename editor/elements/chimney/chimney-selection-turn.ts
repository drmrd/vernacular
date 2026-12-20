import { chimneyTurnStops, nextTurnStop, setChimney } from '../../../core'
import type { ElementTurn, ElementTurnRequest } from '../element-editor'
import { angleSentence } from './chimney-tool-messages'

/**
 * Turns a placed stack to the next stop square to the walls around its center on its base floor, as
 * the Chimney tool turns its ghost.
 */
export function turnChimney(request: ElementTurnRequest): ElementTurn | undefined {
  const { element, direction, project } = request
  const chimney = project.chimneys?.find((candidate) => candidate.id === element.id)
  if (chimney === undefined) return undefined
  const walls = project.floors.find((floor) => floor.id === chimney.baseFloorId)?.walls ?? []
  const stops = chimneyTurnStops(walls, chimney.position)
  const rotation = nextTurnStop(chimney.rotation, stops, direction)
  return {
    command: setChimney(chimney.id, { rotation }),
    announcement: angleSentence(rotation),
  }
}
