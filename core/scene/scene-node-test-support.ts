import { parseElementKey, type ElementRef } from '../elements/element-ref'

/**
 * A scene node built from literal fields, with `element` filled in. The element defaults to the
 * node id split at its first colon, which is the rule of every kind except the chimney segment;
 * pass the stack reference for that one. An id without a colon names the kind of the node.
 */
export function sceneNode<Node extends { id: string; kind: string }>(
  fields: Omit<Node, 'element'>,
  element?: ElementRef,
): Node {
  const { id, kind } = fields as unknown as { id: string; kind: string }
  const named = element ?? parseElementKey(id) ?? { kind, id }
  return { ...fields, element: named } as unknown as Node
}
