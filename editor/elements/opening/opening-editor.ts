import { OPENING_KIND_ID, formatAdaptiveLength } from '../../../core'
import type { OpeningSceneNode } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { OpeningInspector } from './opening-inspector'

export const openingEditor: ElementEditor<OpeningSceneNode> = {
  kind: OPENING_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: OpeningInspector,
  measure: (opening, preferences) => `, ${formatAdaptiveLength(opening.width, preferences)} wide`,
  anchor: (opening) => opening.center,
  tool: {
    id: 'place-opening',
    label: 'Opening',
    cursor: 'crosshair',
    chip: { section: 'draw', order: 1 },
  },
}
