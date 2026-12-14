// editor/elements/element-inspector-scene-test-support.tsx
import { useSyncExternalStore } from 'react'
import type { EditorSession } from '../../bridge'
import { BUILTIN_ELEMENT_KINDS, type ElementRef } from '../../core'
import type { ElementEditor } from './element-editor'
import { singleSelectedElement } from './selected-element'

interface ElementInspectorSceneProps {
  editor: ElementEditor
  session: EditorSession
  element: ElementRef
  activeFloorId: string | null
}

/** The entry's section over a live session: it reads the nodes again after each change. */
export function ElementInspectorScene({
  editor,
  session,
  element,
  activeFloorId,
}: ElementInspectorSceneProps) {
  const graph = useSyncExternalStore(session.subscribe, session.getSceneGraph)
  const selected = singleSelectedElement([element], graph, BUILTIN_ELEMENT_KINDS)
  const EditorInspector = editor.Inspector
  return (
    <EditorInspector
      element={element}
      nodes={selected?.nodes ?? []}
      project={session.getProject()}
      graph={graph}
      activeFloorId={activeFloorId}
      dispatch={session.dispatch}
    />
  )
}
