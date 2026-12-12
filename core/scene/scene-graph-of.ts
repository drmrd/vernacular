import type { ElementSceneNode } from '../elements/element-scene-node'
import type { SceneGraph } from './scene-graph'

export type SceneGraphParts = Omit<SceneGraph, 'elements'> & {
  elements?: Readonly<Record<string, readonly ElementSceneNode[]>>
}

/**
 * Builds a scene graph from its named arrays and fills `elements` with each
 * non-empty array under its kind id. The entries are the same array objects as
 * the named fields, so a reader by kind and a reader by field see one array.
 * A named array wins over an `elements` entry of the same id: a registered
 * kind whose id is a named field (`wall`, `room`, `underlay`, `opening`,
 * `dimension`, `stair`, `furniture`) has its derived nodes silently replaced.
 */
export function sceneGraphOf(parts: SceneGraphParts): SceneGraph {
  const byKind: Record<string, readonly ElementSceneNode[]> = {
    ...parts.elements,
    wall: parts.walls,
    room: parts.rooms,
    underlay: parts.underlays,
    opening: parts.openings,
    dimension: parts.dimensions,
    stair: parts.stairs,
    furniture: parts.furniture,
  }
  const elements = Object.fromEntries(
    Object.entries(byKind).filter(([, nodes]) => nodes.length > 0),
  )
  return { ...parts, elements }
}
