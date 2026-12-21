import { requireRule } from '../../model/require-rule'
import { surfaceKey, withoutPaintEntry } from '../../model/paint'
import type { Chimney, Floor, Project } from '../../model/types'
import type { CommandHandler, CommandOf, LegacyCoalescing } from '../command'
import type { CommandRegistrar } from '../command-registry'

export const ADD_CHIMNEY = 'project/add-chimney'
export const REMOVE_CHIMNEY = 'project/remove-chimney'
export const SET_CHIMNEY = 'project/set-chimney'

export interface AddChimneyParams {
  chimney: Chimney
}

export function addChimney(chimney: Chimney): CommandOf<ChimneyCommands, typeof ADD_CHIMNEY> {
  return {
    type: ADD_CHIMNEY,
    params: { chimney },
    description: 'Add chimney',
  }
}

export interface RemoveChimneyParams {
  chimneyId: string
}

export function removeChimney(
  chimneyId: string,
): CommandOf<ChimneyCommands, typeof REMOVE_CHIMNEY> {
  return {
    type: REMOVE_CHIMNEY,
    params: { chimneyId },
    description: 'Remove chimney',
  }
}

export type ChimneyChanges = Partial<
  Pick<Chimney, 'position' | 'width' | 'depth' | 'rotation' | 'baseFloorId' | 'heightAboveRoof'>
>

export interface SetChimneyParams {
  chimneyId: string
  changes: ChimneyChanges
  /** Names the user action behind the change. Only changes of one gesture merge into one undo step. */
  gesture?: string
}

function sameKeySet(first: ChimneyChanges, second: ChimneyChanges): boolean {
  const firstKeys = Object.keys(first)
  const secondKeys = Object.keys(second)
  return (
    firstKeys.length === secondKeys.length && firstKeys.every((key) => Object.hasOwn(second, key))
  )
}

export function setChimney(
  chimneyId: string,
  changes: ChimneyChanges,
  gesture?: string,
): CommandOf<ChimneyCommands, typeof SET_CHIMNEY> & LegacyCoalescing {
  return {
    type: SET_CHIMNEY,
    params: { chimneyId, changes, ...(gesture !== undefined && { gesture }) },
    description: 'Change chimney',
    // A drag dispatches many changes of the same fields; merging only with an immediately
    // preceding change of one stack, one field set, and one gesture makes the run a single undo step.
    coalesceWith(previous) {
      if (previous.type !== SET_CHIMNEY) {
        return null
      }
      const earlier = previous.params
      const sameRun = earlier.chimneyId === chimneyId && earlier.gesture === gesture
      if (!sameRun || !sameKeySet(earlier.changes, changes)) {
        return null
      }
      return setChimney(chimneyId, changes, gesture)
    },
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
  requireRule(
    chimney.width > 0 && chimney.depth > 0,
    'chimney/footprint-measure',
    'Chimney width and depth must be greater than zero',
  )
  requireRule(
    chimney.heightAboveRoof >= 0,
    'chimney/height-above-roof',
    'Chimney height above the roof must not be negative',
  )
}

// The inverse-capture proxy records only top-level `set` and `delete`, so both handlers
// replace `chimneys` whole. An emptied list is deleted, not set to `undefined`
// (`exactOptionalPropertyTypes` forbids it), so add then remove leaves the document unchanged.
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
    const existing = state.chimneys ?? []
    const remaining = existing.filter((chimney) => chimney.id !== params.chimneyId)
    if (remaining.length === existing.length) {
      return
    }
    if (remaining.length > 0) {
      state.chimneys = remaining
    } else {
      delete state.chimneys
    }
    const paint = withoutPaintEntry(
      state.paint,
      surfaceKey({ kind: 'chimney', chimneyId: params.chimneyId }),
    )
    if (paint !== state.paint) {
      state.paint = paint
    }
  },
}

const setChimneyHandler: CommandHandler<Project, SetChimneyParams> = {
  apply(state, params) {
    const existing = state.chimneys ?? []
    const current = existing.find((chimney) => chimney.id === params.chimneyId)
    if (current === undefined) {
      throw new Error(`Chimney not found: ${params.chimneyId}`)
    }
    const changed: Chimney = { ...current, ...params.changes }
    assertValidChimney(changed, state.floors)
    state.chimneys = existing.map((chimney) => (chimney === current ? changed : chimney))
  },
}

export interface ChimneyCommands {
  [ADD_CHIMNEY]: AddChimneyParams
  [REMOVE_CHIMNEY]: RemoveChimneyParams
  [SET_CHIMNEY]: SetChimneyParams
}

export function registerChimneyCommands(
  registry: CommandRegistrar<Project, ChimneyCommands>,
): void {
  registry.register(ADD_CHIMNEY, addChimneyHandler)
  registry.register(REMOVE_CHIMNEY, removeChimneyHandler)
  registry.register(SET_CHIMNEY, setChimneyHandler)
}
