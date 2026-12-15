import type { Project, StyleTag } from '../model/types'
import { roomOverrideOf } from './room-override-of'

/**
 * The effective style tag of a floor or room:
 * room.styleOverride ?? floor.styleOverride ?? project.style. Returns undefined
 * when no level carries a style (style, unlike period, has no required default).
 * The room id is a record room id (read from its record).
 */
export function resolveStyle(
  project: Project,
  floorId: string,
  roomId?: string,
): StyleTag | undefined {
  const roomStyle =
    roomId === undefined ? undefined : roomOverrideOf(project, roomId)?.styleOverride
  const floorStyle = project.floors.find((floor) => floor.id === floorId)?.styleOverride
  return roomStyle ?? floorStyle ?? project.meta.style
}
