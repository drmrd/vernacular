import { WALL_KIND_ID, distance, formatAdaptiveLength, pathEnd, pathStart } from '../../../core'
import type { WallSceneNode } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { WallInspector } from './wall-inspector'

export const wallEditor: ElementEditor = {
  kind: WALL_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: WallInspector,
  measure: (node, preferences) => {
    const { path } = node as WallSceneNode
    return `, ${formatAdaptiveLength(distance(pathStart(path), pathEnd(path)), preferences)}`
  },
}
