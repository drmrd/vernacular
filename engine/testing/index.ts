export {
  readPositions,
  readNormals,
  readIndex,
  materialGroups,
  findByEntityId,
  collectEntityIds,
} from './geometry-assertions'
export type { MaterialGroup } from './geometry-assertions'
export { expectSameMeshes, expectSameScene } from './scene-compare'
export { importsStaticValueOf } from './import-guards'
export { topOfColor } from './drawn-color'
export { Mesh, PerspectiveCamera, Raycaster, Texture } from 'three'
export { isCacheHeld } from '../scene/dispose-object'
export type { Object3D } from 'three'
export { sceneOnce } from './scene-once'
export type { SceneOnce } from './scene-once'
