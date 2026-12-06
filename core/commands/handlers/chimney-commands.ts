import { surfaceKey } from '../../model/paint'
import type { Chimney, Floor, Project } from '../../model/types'
import type { Command, CommandHandler } from '../command'
import type { CommandRegistry } from '../command-registry'

export const ADD_CHIMNEY = 'project/add-chimney'
export const REMOVE_CHIMNEY = 'project/remove-chimney'

export interface AddChimneyParams {
  chimney: Chimney
}

export function addChimney(chimney: Chimney): Command<AddChimneyParams> {
  return {
    type: ADD_CHIMNEY,
    params: { chimney },
    description: 'Add chimney',
  }
}

export interface RemoveChimneyParams {
  chimneyId: string
}

export function removeChimney(chimneyId: string): Command<RemoveChimneyParams> {
  return {
    type: REMOVE_CHIMNEY,
    params: { chimneyId },
    description: 'Remove chimney',
  }
}

export function assertValidChimney(chimney: Chimney, floors: readonly Floor[]): void {
  if (!floors.some((floor) => floor.id === chimney.baseFloorId)) {
    throw new Error(`Chimney base floor not found: ${chimney.baseFloorId}`)
  }
  const measures = [
    chimney.width,
    chimney.depth,
    chimney.heightAboveRoof,
    chimney.position.x,
    chimney.position.y,
    chimney.rotation,
  ]
  if (!measures.every(Number.isFinite)) {
    throw new Error('Chimney measures must be finite numbers')
  }
  if (chimney.width <= 0 || chimney.depth <= 0) {
    throw new Error('Chimney width and depth must be greater than zero')
  }
  if (chimney.heightAboveRoof < 0) {
    throw new Error('Chimney height above the roof must not be negative')
  }
}

// Reassigns `chimneys` whole so the inverse-capture proxy records the change.
const addChimneyHandler: CommandHandler<Project, AddChimneyParams> = {
  apply(state, params) {
    const existing = state.chimneys ?? []
    assertValidChimney(params.chimney, state.floors)
    if (existing.some((chimney) => chimney.id === params.chimney.id)) {
      throw new Error(`Chimney id already in use: ${params.chimney.id}`)
    }
    state.chimneys = [...existing, params.chimney]
  },
}

const removeChimneyHandler: CommandHandler<Project, RemoveChimneyParams> = {
  apply(state, params) {
    const remaining = (state.chimneys ?? []).filter((chimney) => chimney.id !== params.chimneyId)
    if (remaining.length === (state.chimneys ?? []).length) {
      return
    }
    if (remaining.length > 0) {
      state.chimneys = remaining
    } else {
      delete state.chimneys
    }
    if (state.paint) {
      const next = { ...state.paint }
      delete next[surfaceKey({ kind: 'chimney', chimneyId: params.chimneyId })]
      state.paint = Object.keys(next).length > 0 ? next : undefined
    }
  },
}

export function registerChimneyCommands(
  registry: CommandRegistry<Project>,
): CommandRegistry<Project> {
  return registry
    .register(ADD_CHIMNEY, addChimneyHandler)
    .register(REMOVE_CHIMNEY, removeChimneyHandler)
}
