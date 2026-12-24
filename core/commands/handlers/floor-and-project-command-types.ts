import type { Floor, PeriodId, StyleTag, UnitSystem } from '../../model/types'

export const RENAME_PROJECT = 'project/rename'
export const SET_UNITS = 'project/set-units'
export const ADD_FLOOR = 'project/add-floor'
export const REMOVE_FLOOR = 'project/remove-floor'
export const RENAME_FLOOR = 'project/rename-floor'
export const REORDER_FLOOR = 'project/reorder-floor'
export const SET_FLOOR_CEILING_HEIGHT = 'project/set-floor-ceiling-height'
export const SET_FLOOR_ELEVATION = 'project/set-floor-elevation'
export const SET_STORY_HEIGHT = 'project/set-story-height'
export const SET_FLOOR_PERIOD = 'project/set-floor-period'
export const SET_FLOOR_STYLE = 'project/set-floor-style'
export const SET_PROJECT_PERIOD = 'project/set-period'
export const SET_PROJECT_STYLE = 'project/set-style'

export interface RenameProjectParams {
  name: string
}

export interface SetUnitsParams {
  units: UnitSystem
}

export interface AddFloorParams {
  floor: Floor
}

export interface RemoveFloorParams {
  floorId: string
}

export interface RenameFloorParams {
  floorId: string
  name: string
}

export interface ReorderFloorParams {
  floorId: string
  toIndex: number
}

export interface SetFloorCeilingHeightParams {
  floorId: string
  height: number
}

export interface SetFloorElevationParams {
  floorId: string
  elevation: number
}

export interface SetStoryHeightParams {
  floorId: string
  // From this floor up to the next higher one. No floor stores it.
  height: number
}

export interface SetFloorPeriodParams {
  floorId: string
  // A floor override is clearable: `undefined` removes the override so the floor
  // falls back to the inherited project period. (Contrast setProjectPeriod, which
  // always carries a default and so has no clear path.)
  period: PeriodId | undefined
}

export interface SetFloorStyleParams {
  floorId: string
  // Clearable like the floor period: `undefined` removes the override so the
  // floor inherits the project style rather than pinning its own.
  style: StyleTag | undefined
}

export interface SetProjectPeriodParams {
  // Non-clearable: a project always has a default period, so there is no
  // "inherit" state to fall back to. (Contrast setFloorPeriod, whose override
  // is clearable to undefined.)
  period: PeriodId
}

export interface SetProjectStyleParams {
  // Clearable: the project style is optional, so `undefined` removes it and
  // leaves the project with no default style. (Contrast setProjectPeriod, whose
  // period is always present.)
  style: StyleTag | undefined
}

export interface FloorAndProjectCommands {
  [RENAME_PROJECT]: RenameProjectParams
  [SET_UNITS]: SetUnitsParams
  [ADD_FLOOR]: AddFloorParams
  [REMOVE_FLOOR]: RemoveFloorParams
  [RENAME_FLOOR]: RenameFloorParams
  [REORDER_FLOOR]: ReorderFloorParams
  [SET_FLOOR_CEILING_HEIGHT]: SetFloorCeilingHeightParams
  [SET_FLOOR_ELEVATION]: SetFloorElevationParams
  [SET_STORY_HEIGHT]: SetStoryHeightParams
  [SET_FLOOR_PERIOD]: SetFloorPeriodParams
  [SET_FLOOR_STYLE]: SetFloorStyleParams
  [SET_PROJECT_PERIOD]: SetProjectPeriodParams
  [SET_PROJECT_STYLE]: SetProjectStyleParams
}
