import { createFloor, type NewFloorOptions } from '../../model/factories'
import {
  requireCeilingHeight,
  requireFloorElevation,
  requireStoriesStillFit,
} from '../../model/floor-rules'
import { requireName } from '../../model/name-rules'
import type { Floor, PeriodId, Project, ProjectMeta, StyleTag, UnitSystem } from '../../model/types'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { withoutEntranceMark } from '../entrance-rule'
import {
  RENAME_PROJECT,
  SET_UNITS,
  ADD_FLOOR,
  REMOVE_FLOOR,
  RENAME_FLOOR,
  REORDER_FLOOR,
  SET_FLOOR_CEILING_HEIGHT,
  SET_FLOOR_ELEVATION,
  SET_FLOOR_PERIOD,
  SET_FLOOR_STYLE,
  SET_PROJECT_PERIOD,
  SET_PROJECT_STYLE,
  type FloorAndProjectCommands,
  type RenameProjectParams,
  type SetUnitsParams,
  type AddFloorParams,
  type RemoveFloorParams,
  type RenameFloorParams,
  type ReorderFloorParams,
  type SetFloorCeilingHeightParams,
  type SetFloorElevationParams,
  type SetFloorPeriodParams,
  type SetFloorStyleParams,
  type SetProjectPeriodParams,
  type SetProjectStyleParams,
} from './floor-and-project-command-types'

export * from './floor-and-project-command-types'

export function renameProject(
  name: string,
): CommandOf<FloorAndProjectCommands, typeof RENAME_PROJECT> {
  return {
    type: RENAME_PROJECT,
    params: { name },
    description: `Rename project to "${name}"`,
  }
}

export function setUnits(units: UnitSystem): CommandOf<FloorAndProjectCommands, typeof SET_UNITS> {
  return {
    type: SET_UNITS,
    params: { units },
    description: `Switch units to ${units}`,
  }
}

export function addFloor(
  name: string,
  options: NewFloorOptions = {},
): CommandOf<FloorAndProjectCommands, typeof ADD_FLOOR> {
  // The floor is built here and not in the handler, so that the command gives the same document, ids
  // included, on every copy of a document it is applied to.
  // Options seed placement such as a basement's negative elevation.
  return {
    type: ADD_FLOOR,
    params: { floor: createFloor(name, options) },
    description: `Add floor "${name}"`,
  }
}

export function removeFloor(
  floorId: string,
): CommandOf<FloorAndProjectCommands, typeof REMOVE_FLOOR> {
  return {
    type: REMOVE_FLOOR,
    params: { floorId },
    description: 'Remove floor',
  }
}

export function renameFloor(
  floorId: string,
  name: string,
): CommandOf<FloorAndProjectCommands, typeof RENAME_FLOOR> {
  return {
    type: RENAME_FLOOR,
    params: { floorId, name },
    description: `Rename floor to "${name}"`,
  }
}

export function reorderFloor(
  floorId: string,
  toIndex: number,
): CommandOf<FloorAndProjectCommands, typeof REORDER_FLOOR> {
  return {
    type: REORDER_FLOOR,
    params: { floorId, toIndex },
    description: 'Reorder floor',
  }
}

export function setFloorCeilingHeight(
  floorId: string,
  height: number,
): CommandOf<FloorAndProjectCommands, typeof SET_FLOOR_CEILING_HEIGHT> {
  return {
    type: SET_FLOOR_CEILING_HEIGHT,
    params: { floorId, height },
    description: 'Adjust ceiling height',
  }
}

export function setFloorElevation(
  floorId: string,
  elevation: number,
): CommandOf<FloorAndProjectCommands, typeof SET_FLOOR_ELEVATION> {
  return {
    type: SET_FLOOR_ELEVATION,
    params: { floorId, elevation },
    description: 'Set floor elevation',
  }
}

export function setFloorPeriod(
  floorId: string,
  period: PeriodId | undefined,
): CommandOf<FloorAndProjectCommands, typeof SET_FLOOR_PERIOD> {
  return {
    type: SET_FLOOR_PERIOD,
    params: { floorId, period },
    description: 'Set floor period',
  }
}

export function setFloorStyle(
  floorId: string,
  style: StyleTag | undefined,
): CommandOf<FloorAndProjectCommands, typeof SET_FLOOR_STYLE> {
  return {
    type: SET_FLOOR_STYLE,
    params: { floorId, style },
    description: 'Set floor style',
  }
}

export function setProjectPeriod(
  period: PeriodId,
): CommandOf<FloorAndProjectCommands, typeof SET_PROJECT_PERIOD> {
  return {
    type: SET_PROJECT_PERIOD,
    params: { period },
    description: 'Set project period',
  }
}

export function setProjectStyle(
  style: StyleTag | undefined,
): CommandOf<FloorAndProjectCommands, typeof SET_PROJECT_STYLE> {
  return {
    type: SET_PROJECT_STYLE,
    params: { style },
    description: 'Set project style',
  }
}

// Each handler reassigns a whole top-level slice of the root because the
// inverse-capture proxy records only the root's top-level properties; mutating a
// nested object in place would leave the change invisible to undo.
const renameProjectHandler: CommandHandler<Project, RenameProjectParams> = {
  apply(state, params) {
    requireName(params.name)
    state.meta = { ...state.meta, name: params.name }
  },
}

const setUnitsHandler: CommandHandler<Project, SetUnitsParams> = {
  apply(state, params) {
    state.meta = { ...state.meta, units: params.units }
  },
}

const addFloorHandler: CommandHandler<Project, AddFloorParams> = {
  apply(state, params) {
    const { floor } = params
    requireCeilingHeight(floor.defaultCeilingHeight, state.meta.units)
    requireFloorElevation(floor.elevation)
    const floors = [
      ...state.floors,
      { ...floor, openings: floor.openings.map(withoutEntranceMark) },
    ]
    requireStoriesStillFit(state.floors, floors)
    state.floors = floors
  },
}

const removeFloorHandler: CommandHandler<Project, RemoveFloorParams> = {
  apply(state, params) {
    if (state.chimneys?.some((chimney) => chimney.baseFloorId === params.floorId)) {
      throw new Error(
        'Cannot remove this floor: a chimney stack stands on it. Move the stack to another floor or remove the stack first.',
      )
    }
    state.floors = state.floors.filter((floor) => floor.id !== params.floorId)
  },
}

const renameFloorHandler: CommandHandler<Project, RenameFloorParams> = {
  apply(state, params) {
    requireName(params.name)
    state.floors = state.floors.map((floor) =>
      floor.id === params.floorId ? { ...floor, name: params.name } : floor,
    )
  },
}

const reorderFloorHandler: CommandHandler<Project, ReorderFloorParams> = {
  apply(state, params) {
    const moved = state.floors.find((floor) => floor.id === params.floorId)
    if (moved === undefined) {
      return
    }
    const next = state.floors.filter((floor) => floor.id !== params.floorId)
    const clamped = Math.max(0, Math.min(params.toIndex, next.length))
    next.splice(clamped, 0, moved)
    state.floors = next
  },
}

const setFloorCeilingHeightHandler: CommandHandler<Project, SetFloorCeilingHeightParams> = {
  apply(state, params) {
    requireCeilingHeight(params.height, state.meta.units)
    const floors = state.floors.map((floor) =>
      floor.id === params.floorId ? { ...floor, defaultCeilingHeight: params.height } : floor,
    )
    requireStoriesStillFit(state.floors, floors)
    state.floors = floors
  },
}

const setFloorElevationHandler: CommandHandler<Project, SetFloorElevationParams> = {
  apply(state, params) {
    requireFloorElevation(params.elevation)
    const floors = state.floors.map((floor) =>
      floor.id === params.floorId ? { ...floor, elevation: params.elevation } : floor,
    )
    requireStoriesStillFit(state.floors, floors)
    state.floors = floors
  },
}

interface FloorOverrides {
  periodOverride: PeriodId | undefined
  styleOverride: StyleTag | undefined
}

// Rebuilds a floor with new period and style overrides, omitting either when it
// resolves to undefined. The overrides are optional under exactOptionalPropertyTypes,
// so an absent value must be left off the object rather than written as undefined.
function rebuildFloor(floor: Floor, { periodOverride, styleOverride }: FloorOverrides): Floor {
  const next: Floor = { ...floor }
  if (periodOverride !== undefined) {
    next.periodOverride = periodOverride
  } else {
    delete next.periodOverride
  }
  if (styleOverride !== undefined) {
    next.styleOverride = styleOverride
  } else {
    delete next.styleOverride
  }
  return next
}

const setFloorPeriodHandler: CommandHandler<Project, SetFloorPeriodParams> = {
  apply(state, params) {
    state.floors = state.floors.map((floor) =>
      floor.id === params.floorId
        ? rebuildFloor(floor, { periodOverride: params.period, styleOverride: floor.styleOverride })
        : floor,
    )
  },
}

const setFloorStyleHandler: CommandHandler<Project, SetFloorStyleParams> = {
  apply(state, params) {
    state.floors = state.floors.map((floor) =>
      floor.id === params.floorId
        ? rebuildFloor(floor, { periodOverride: floor.periodOverride, styleOverride: params.style })
        : floor,
    )
  },
}

// Rebuilds the project meta with a new style, omitting the field when the style
// resolves to undefined. ProjectMeta.style is optional under
// exactOptionalPropertyTypes, so an absent value must be left off the object
// rather than written as undefined; a cleared style therefore drops the key.
function rebuildMetaStyle(meta: ProjectMeta, style: StyleTag | undefined): ProjectMeta {
  const next: ProjectMeta = { ...meta }
  if (style !== undefined) {
    next.style = style
  } else {
    delete next.style
  }
  return next
}

const setProjectPeriodHandler: CommandHandler<Project, SetProjectPeriodParams> = {
  apply(state, params) {
    state.meta = { ...state.meta, period: params.period }
  },
}

const setProjectStyleHandler: CommandHandler<Project, SetProjectStyleParams> = {
  apply(state, params) {
    state.meta = rebuildMetaStyle(state.meta, params.style)
  },
}

export function registerProjectCommands(
  registry: CommandRegistrar<Project, FloorAndProjectCommands>,
): void {
  registry.register(RENAME_PROJECT, renameProjectHandler)
  registry.register(SET_UNITS, setUnitsHandler)
  registry.register(ADD_FLOOR, addFloorHandler)
  registry.register(REMOVE_FLOOR, removeFloorHandler)
  registry.register(RENAME_FLOOR, renameFloorHandler)
  registry.register(REORDER_FLOOR, reorderFloorHandler)
  registry.register(SET_FLOOR_CEILING_HEIGHT, setFloorCeilingHeightHandler)
  registry.register(SET_FLOOR_ELEVATION, setFloorElevationHandler)
  registry.register(SET_FLOOR_PERIOD, setFloorPeriodHandler)
  registry.register(SET_FLOOR_STYLE, setFloorStyleHandler)
  registry.register(SET_PROJECT_PERIOD, setProjectPeriodHandler)
  registry.register(SET_PROJECT_STYLE, setProjectStyleHandler)
}
