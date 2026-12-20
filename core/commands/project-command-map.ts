import type { CommandOf } from './command'
import type { OpeningCommands } from './handlers/opening-commands'
import type { OpeningLightCommands } from './handlers/opening-light-commands'
import type { ProjectCommands } from './handlers/project-command-types'
import type { RoomCommands } from './handlers/room-commands'
import type { WallCommands } from './handlers/wall-commands'

/** The parameters of every project command, by command type. */
export interface ProjectCommandMap
  extends WallCommands, OpeningCommands, OpeningLightCommands, RoomCommands, ProjectCommands {}

export type ProjectCommandType = keyof ProjectCommandMap

export type ProjectCommand<Type extends ProjectCommandType = ProjectCommandType> = CommandOf<
  ProjectCommandMap,
  Type
>
