import { LENGTH_TOLERANCE_MM } from '../../geometry/tolerance'
import {
  requireCeilingHeight,
  requireFloorElevation,
  requireStoriesStillFit,
  requireStoryHeight,
  requireStoryHeightOf,
} from '../../model/floor-rules'
import { requireName } from '../../model/name-rules'
import { floorsWithStoryShifted } from '../../model/story-height'
import type { Floor, PeriodId, Project, ProjectMeta, StyleTag } from '../../model/types'
import { isFloorPaintKey } from '../../paint/floor-paint-keys'
import { withCladdingOfNeighbor } from '../../paint/story-paint'
import type { CommandHandler } from '../command'
import type { CommandRegistrar } from '../command-registry'
import { withoutEntranceMark } from '../entrance-rule'
import { removeFinishRegions } from './finish-region-commands'
import {
  RENAME_PROJECT,
  SET_UNITS,
  ADD_FLOOR,
  REMOVE_FLOOR,
  RENAME_FLOOR,
  REORDER_FLOOR,
  SET_FLOOR_CEILING_HEIGHT,
  SET_FLOOR_ELEVATION,
  SET_STORY_HEIGHT,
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
  type SetStoryHeightParams,
  type SetFloorPeriodParams,
  type SetFloorStyleParams,
  type SetProjectPeriodParams,
  type SetProjectStyleParams,
} from './floor-and-project-command-types'
import { removePaintKeys } from './remove-paint-keys'
import { replacePaint } from './replace-paint'
import { requireFloor } from './require-floor'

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
    replacePaint(state, withCladdingOfNeighbor(state.paint, floors, floor))
  },
}

/** The regions of a story: those of its outside, and those of the rooms whose records name it. */
function removeFinishRegionsOfFloor(state: Project, floorId: string): void {
  const roomRecordIds = new Set(
    state.roomRecords?.filter((record) => record.floorId === floorId).map(({ id }) => id),
  )
  removeFinishRegions(state, ({ scope }) =>
    scope.kind === 'room' ? roomRecordIds.has(scope.roomRecordId) : scope.floorId === floorId,
  )
}

const removeFloorHandler: CommandHandler<Project, RemoveFloorParams> = {
  apply(state, params) {
    if (state.chimneys?.some((chimney) => chimney.baseFloorId === params.floorId)) {
      throw new Error(
        'Cannot remove this floor: a chimney stack stands on it. Move the stack to another floor or remove the stack first.',
      )
    }
    state.floors = state.floors.filter((floor) => floor.id !== params.floorId)
    removePaintKeys(state, (key) => isFloorPaintKey(key, params.floorId))
    removeFinishRegionsOfFloor(state, params.floorId)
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

const setStoryHeightHandler: CommandHandler<Project, SetStoryHeightParams> = {
  apply(state, params) {
    const floor = requireFloor(state, params.floorId)
    const heightBefore = requireStoryHeightOf(state.floors, floor)
    requireStoryHeight(params.height, state.meta.units)
    const shift = params.height - heightBefore
    // A height typed back in can miss by rounding, which would leave an empty undo step.
    if (Math.abs(shift) <= LENGTH_TOLERANCE_MM) return
    const floors = floorsWithStoryShifted(state.floors, floor, shift)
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
  registry.register(SET_STORY_HEIGHT, setStoryHeightHandler)
  registry.register(SET_FLOOR_PERIOD, setFloorPeriodHandler)
  registry.register(SET_FLOOR_STYLE, setFloorStyleHandler)
  registry.register(SET_PROJECT_PERIOD, setProjectPeriodHandler)
  registry.register(SET_PROJECT_STYLE, setProjectStyleHandler)
}
