import { WALL_KIND_ID } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { WallInspector } from './wall-inspector'

export const wallEditor: ElementEditor = {
  kind: WALL_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: WallInspector,
}
