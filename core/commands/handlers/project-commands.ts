import { createFloor, type NewFloorOptions } from '../../model/factories'
import type { PeriodId, StyleTag, UnitSystem } from '../../model/types'
import type { CommandOf } from '../command'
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
} from './floor-and-project-command-types'

export * from './floor-and-project-command-types'
export { registerProjectCommands } from './project-command-handlers'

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

export function setStoryHeight(
  floorId: string,
  height: number,
): CommandOf<FloorAndProjectCommands, typeof SET_STORY_HEIGHT> {
  return {
    type: SET_STORY_HEIGHT,
    params: { floorId, height },
    description: 'Set story height',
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
