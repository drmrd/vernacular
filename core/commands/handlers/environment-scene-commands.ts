import type { EnvironmentScene } from '../../model/environment-scene'
import { requireName } from '../../model/name-rules'
import type { Project } from '../../model/types'
import type { CommandHandler, CommandOf } from '../command'
import type { CommandRegistrar } from '../command-registry'

export const ADD_ENVIRONMENT_SCENE = 'environment-scene/add'

export interface AddEnvironmentSceneParams {
  scene: EnvironmentScene
}

export function addEnvironmentScene(
  scene: EnvironmentScene,
): CommandOf<EnvironmentSceneCommands, typeof ADD_ENVIRONMENT_SCENE> {
  return { type: ADD_ENVIRONMENT_SCENE, params: { scene }, description: 'Add environment scene' }
}

const addEnvironmentSceneHandler: CommandHandler<Project, AddEnvironmentSceneParams> = {
  apply(state, params) {
    requireName(params.scene.name)
    // Reassign the whole array so the inverse-capture proxy records the root-level
    // change and undo restores the prior array reference.
    state.environmentScenes = [...(state.environmentScenes ?? []), params.scene]
  },
}

export const REMOVE_ENVIRONMENT_SCENE = 'environment-scene/remove'

export interface RemoveEnvironmentSceneParams {
  id: string
}

export function removeEnvironmentScene(
  id: string,
): CommandOf<EnvironmentSceneCommands, typeof REMOVE_ENVIRONMENT_SCENE> {
  return { type: REMOVE_ENVIRONMENT_SCENE, params: { id }, description: 'Remove environment scene' }
}

const removeEnvironmentSceneHandler: CommandHandler<Project, RemoveEnvironmentSceneParams> = {
  apply(state, params) {
    // A collection stays an array: an emptied list is `[]`, never undefined.
    state.environmentScenes = (state.environmentScenes ?? []).filter(
      (scene) => scene.id !== params.id,
    )
  },
}

export const RENAME_ENVIRONMENT_SCENE = 'environment-scene/rename'

export interface RenameEnvironmentSceneParams {
  id: string
  name: string
}

export function renameEnvironmentScene(
  id: string,
  name: string,
): CommandOf<EnvironmentSceneCommands, typeof RENAME_ENVIRONMENT_SCENE> {
  return {
    type: RENAME_ENVIRONMENT_SCENE,
    params: { id, name },
    description: 'Rename environment scene',
  }
}

const renameEnvironmentSceneHandler: CommandHandler<Project, RenameEnvironmentSceneParams> = {
  apply(state, params) {
    requireName(params.name)
    state.environmentScenes = (state.environmentScenes ?? []).map((scene) =>
      scene.id === params.id ? { ...scene, name: params.name } : scene,
    )
  },
}

export interface EnvironmentSceneCommands {
  [ADD_ENVIRONMENT_SCENE]: AddEnvironmentSceneParams
  [REMOVE_ENVIRONMENT_SCENE]: RemoveEnvironmentSceneParams
  [RENAME_ENVIRONMENT_SCENE]: RenameEnvironmentSceneParams
}

export function registerEnvironmentSceneCommands(
  registry: CommandRegistrar<Project, EnvironmentSceneCommands>,
): void {
  registry.register(ADD_ENVIRONMENT_SCENE, addEnvironmentSceneHandler)
  registry.register(REMOVE_ENVIRONMENT_SCENE, removeEnvironmentSceneHandler)
  registry.register(RENAME_ENVIRONMENT_SCENE, renameEnvironmentSceneHandler)
}
