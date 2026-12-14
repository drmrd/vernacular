import {
  WALL_KIND_ID,
  distance,
  formatAdaptiveLength,
  midpoint,
  pathEnd,
  pathStart,
} from '../../../core'
import type { WallSceneNode } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { WallInspector } from './wall-inspector'

export const wallEditor: ElementEditor<WallSceneNode> = {
  kind: WALL_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: WallInspector,
  measure: ({ path }, preferences) =>
    `, ${formatAdaptiveLength(distance(pathStart(path), pathEnd(path)), preferences)}`,
  anchor: ({ path }) => midpoint(pathStart(path), pathEnd(path)),
  moveGhost: ({ path }) => [{ start: pathStart(path), end: pathEnd(path) }],
}
