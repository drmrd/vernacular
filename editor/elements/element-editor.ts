// editor/elements/element-editor.ts
import type { ComponentType } from 'react'
import type {
  Command,
  ElementRef,
  ElementSceneNode,
  Point,
  Project,
  SceneGraph,
  UnitPreferences,
} from '../../core'
import type { PreviewSegment } from '../plan/draw-plan'
import type { ToolEntry } from '../tools/tool-entry'

export interface ElementInspectorProps {
  readonly element: ElementRef
  /** Every node of the element in the building graph. */
  readonly nodes: readonly ElementSceneNode[]
  readonly project: Readonly<Project>
  readonly graph: SceneGraph
  readonly activeFloorId: string | null
  readonly dispatch: (command: Command) => void
}

export interface ElementEditor<Node extends ElementSceneNode = ElementSceneNode> {
  readonly kind: string
  // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
  readonly Inspector: ComponentType<ElementInspectorProps>
  /** What a screen reader hears after the label, for example ", 3.2 m". */
  measure?(node: Node, preferences: UnitPreferences): string
  /** Where the proxy of the node sits. Without it, the center of the node's bounds. */
  anchor?(node: Node): Point
  /** What a drag draws for the node. Without it, the box of the bounds of a node that can move. */
  moveGhost?(node: Node): readonly PreviewSegment[]
  /** The tool that places or draws this kind. Absent when the kind has none. */
  readonly tool?: ToolEntry
}

export interface ElementEditorRegistry {
  readonly editors: readonly ElementEditor[]
  editor(kindId: string): ElementEditor | undefined
}

export function createElementEditorRegistry(
  editors: readonly ElementEditor[],
): ElementEditorRegistry {
  const editorsByKind = new Map<string, ElementEditor>()
  for (const editor of editors) {
    if (editorsByKind.has(editor.kind)) {
      throw new Error(`Element editor "${editor.kind}" is registered twice`)
    }
    editorsByKind.set(editor.kind, editor)
  }
  return {
    editors: [...editors],
    editor: (kindId) => editorsByKind.get(kindId),
  }
}
