import { FURNITURE_KIND_ID } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { FurnitureInspector } from './furniture-inspector'

export const furnitureEditor: ElementEditor = {
  kind: FURNITURE_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: FurnitureInspector,
  tool: {
    id: 'place-furniture',
    label: 'Furniture',
    cursor: 'default',
  },
}
