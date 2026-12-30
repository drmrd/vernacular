import type { RoomSceneNode } from '../../core'
import { sceneGraph } from '../../core/scene/scene-node-test-support'
import type { PaintTargetScene } from './entity-surface'

/** A scene with these rooms, no walls, no plan geometry, and nothing painted. */
export function sceneOfRooms(rooms: readonly RoomSceneNode[] = []): PaintTargetScene {
  return { graph: sceneGraph({ rooms: [...rooms] }), paint: undefined }
}
