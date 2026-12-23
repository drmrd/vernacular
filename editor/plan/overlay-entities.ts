import {
  elementKey,
  midpoint,
  ownElementNodes,
  type ElementKind,
  type ElementRef,
  type ElementSceneNode,
  type Point,
  type UnitPreferences,
} from '../../core'
import type { ElementEditorRegistry } from '../elements/element-editor'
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

/**
 * Projects every drawn element node into an overlay entity, in registry order and then node order.
 * The parts of an element of another kind get none.
 */
export function overlayEntities(source: OverlaySource): OverlayEntity[] {
  const { kinds, editors, labels, selectedKeys, preferences } = source
  return kinds.kinds.flatMap((kind) => {
    const editor = editors.editor(kind.id)
    return ownElementNodes(drawnNodes(source, kind), kind.id).map((node) => {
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

/**
 * The center of the node's bounds, where a proxy sits when the entry of its kind gives no
 * anchor.
 */
function boundsCenter(node: ElementSceneNode, kind: ElementKind): Point {
  const { min, max } = kind.bounds(node)
  return midpoint(min, max)
}
