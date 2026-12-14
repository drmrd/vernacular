import { OPENING_KIND_ID, formatAdaptiveLength } from '../../../core'
import type { OpeningSceneNode } from '../../../core'
import type { ElementEditor } from '../element-editor'
import { OpeningInspector } from './opening-inspector'

export const openingEditor: ElementEditor<OpeningSceneNode> = {
  kind: OPENING_KIND_ID,
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  Inspector: OpeningInspector,
  measure: (node, preferences) => `, ${formatAdaptiveLength(node.width, preferences)} wide`,
  anchor: (node) => node.center,
}
