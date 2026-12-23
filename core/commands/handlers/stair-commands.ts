import { floorAboveOf } from '../../model/floor-above'
import { requireRule } from '../../model/require-rule'
import type { Point, Project, Stair, StairRunType } from '../../model/types'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'

export const ADD_STAIR = 'project/add-stair'
export const REMOVE_STAIR = 'project/remove-stair'
export const MOVE_STAIR = 'project/move-stair'
export const ROTATE_STAIR = 'project/rotate-stair'
export const SET_STAIR_RUN_TYPE = 'project/set-stair-run-type'

export interface AddStairParams {
  stair: Stair
}

export function addStair(stair: Stair): CommandOf<StairCommands, typeof ADD_STAIR> {
  return {
    type: ADD_STAIR,
    params: { stair },
    description: 'Add stair',
  }
}

export interface RemoveStairParams {
  stairId: string
}

export function removeStair(stairId: string): CommandOf<StairCommands, typeof REMOVE_STAIR> {
  return {
    type: REMOVE_STAIR,
    params: { stairId },
    description: 'Remove stair',
  }
}

export interface MoveStairParams {
  stairId: string
  position: Point
}

export function moveStair(
  stairId: string,
  position: Point,
): CommandOf<StairCommands, typeof MOVE_STAIR> {
  return {
    type: MOVE_STAIR,
    params: { stairId, position },
    description: 'Move stair',
  }
}

export interface RotateStairParams {
  stairId: string
  /** The absolute angle in radians, about the stair position, not a delta. */
  rotation: number
}

export function rotateStair(
  stairId: string,
  rotation: number,
): CommandOf<StairCommands, typeof ROTATE_STAIR> {
  return {
    type: ROTATE_STAIR,
    params: { stairId, rotation },
    description: 'Rotate stair',
  }
}

export interface SetStairRunTypeParams {
  stairId: string
  runType: StairRunType
}

export function setStairRunType(
  stairId: string,
  runType: StairRunType,
): CommandOf<StairCommands, typeof SET_STAIR_RUN_TYPE> {
  return {
    type: SET_STAIR_RUN_TYPE,
    params: { stairId, runType },
    description: 'Set stair run type',
  }
}

// Reassigns the whole `stairs` slice so the inverse-capture proxy records the
// change; mutating the array in place would leave the change invisible to undo.
const addStairHandler: CommandHandler<Project, AddStairParams> = {
  apply(state, params) {
    const { fromFloorId } = params.stair.connection
    const startFloor = state.floors.find((floor) => floor.id === fromFloorId)
    requireRule(
      startFloor === undefined || floorAboveOf(state.floors, startFloor) !== undefined,
      'stair/floor-above',
      'A stair must start on a floor that has a floor above it',
    )
    state.stairs = [...state.stairs, params.stair]
  },
}

const removeStairHandler: CommandHandler<Project, RemoveStairParams> = {
  apply(state, params) {
    state.stairs = state.stairs.filter((stair) => stair.id !== params.stairId)
  },
}

// Applies `patch` to the stair whose id matches `stairId`, leaving every other
// stair reference-equal. Reassigns the slice for the same undo reason as above,
// mirroring `mapTargetFloor`.
function mapTargetStair(state: Project, stairId: string, patch: Partial<Stair>): void {
  state.stairs = state.stairs.map((stair) =>
    stair.id === stairId ? { ...stair, ...patch } : stair,
  )
}

const moveStairHandler: CommandHandler<Project, MoveStairParams> = {
  apply(state, params) {
    mapTargetStair(state, params.stairId, { position: params.position })
  },
}

const rotateStairHandler: CommandHandler<Project, RotateStairParams> = {
  apply(state, params) {
    mapTargetStair(state, params.stairId, { rotation: params.rotation })
  },
}

const setStairRunTypeHandler: CommandHandler<Project, SetStairRunTypeParams> = {
  apply(state, params) {
    mapTargetStair(state, params.stairId, { runType: params.runType })
  },
}

export interface StairCommands {
  [ADD_STAIR]: AddStairParams
  [REMOVE_STAIR]: RemoveStairParams
  [MOVE_STAIR]: MoveStairParams
  [ROTATE_STAIR]: RotateStairParams
  [SET_STAIR_RUN_TYPE]: SetStairRunTypeParams
}

export function registerStairCommands(registry: CommandRegistrar<Project, StairCommands>): void {
  registry.register(ADD_STAIR, addStairHandler)
  registry.register(REMOVE_STAIR, removeStairHandler)
  registry.register(MOVE_STAIR, moveStairHandler)
  registry.register(ROTATE_STAIR, rotateStairHandler)
  registry.register(SET_STAIR_RUN_TYPE, setStairRunTypeHandler)
}
