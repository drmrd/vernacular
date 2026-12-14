import {
  elementKey,
  onePerElement,
  type ElementRef,
  type Point,
  type UnitPreferences,
} from '../../core'
import type { ElementEditorRegistry } from '../elements/element-editor'
import { boundsCenter } from './overlay-anchor'
import { drawnNodes, type PlanSelectables } from './plan-hit-test'

export interface OverlayEntity {
  element: ElementRef
  /** The element key. */
  id: string
  kind: string
  label: string
  anchor: Point
  selected: boolean
}

export interface OverlaySource extends PlanSelectables {
  readonly editors: ElementEditorRegistry
  readonly labels: ReadonlyMap<string, string>
  readonly selectedKeys: ReadonlySet<string>
  readonly preferences: UnitPreferences
}

/** Projects every drawn element node into an overlay entity, in registry order and then node order. */
export function overlayEntities(source: OverlaySource): OverlayEntity[] {
  const { kinds, editors, labels, selectedKeys, preferences } = source
  return kinds.kinds.flatMap((kind) => {
    const editor = editors.editor(kind.id)
    return onePerElement(drawnNodes(source, kind)).map((node) => {
      const key = elementKey(node.element)
      const measureClause = editor?.measure?.(node, preferences) ?? ''
      return {
        element: node.element,
        id: key,
        kind: node.kind,
        label: `${labels.get(key) ?? key}${measureClause}`,
        anchor: editor?.anchor?.(node) ?? boundsCenter(node, kind),
        selected: selectedKeys.has(key),
      }
    })
  })
}
