import type { CommandOf } from './command'
import type { WallCommands } from './handlers/wall-commands'

/** The parameters of every project command, by command type. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- parts join the map one handler file at a time; with two parts this stops being empty and the directive goes
export interface ProjectCommandMap extends WallCommands {}

export type ProjectCommandType = keyof ProjectCommandMap

export type ProjectCommand<Type extends ProjectCommandType = ProjectCommandType> = CommandOf<
  ProjectCommandMap,
  Type
>
