// editor/elements/element-editor-test-support.tsx
import { render } from '@testing-library/react'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
  type EditorSession,
} from '../../bridge'
import type { ElementRef, ElementSceneNode, Project } from '../../core'
import { createEditorSession } from '../../session/testing'
import type { PreviewSegment } from '../plan/draw-plan'
import { BUILTIN_ELEMENT_EDITORS } from './builtin-editors'
import type { ElementEditor } from './element-editor'
import { ElementInspectorScene } from './element-inspector-scene-test-support'

/**
 * An element editor with an inspector that renders nothing. A test names the fields it cares
 * about; every field the editor entry gains lands here once.
 */
export function testElementEditor(overrides: Partial<ElementEditor> = {}): ElementEditor {
  return {
    kind: 'test',
    // eslint-disable-next-line @typescript-eslint/naming-convention -- the entry field is a component, so its name is PascalCase.
    Inspector: () => null,
    ...overrides,
  }
}

/** The segments the built-in entries give for the nodes, in the order given. */
export function builtinMoveGhostOf(...nodes: ElementSceneNode[]): readonly PreviewSegment[] {
  return nodes.flatMap((node) => BUILTIN_ELEMENT_EDITORS.editor(node.kind)?.moveGhost?.(node) ?? [])
}

/**
 * Renders the entry's section on a session of the project, and renders again on a change. `select`
 * shows the same section for another element, as a new selection does. `surfaceSelection` holds
 * the active paint surface, so selecting on it stands for a click on a surface in 3D.
 */
export function renderElementInspector(
  editor: ElementEditor,
  scene: {
    project: Project
    element: ElementRef
    activeFloorId?: string | null
    dispatch?: EditorSession['dispatch']
  },
): {
  session: EditorSession
  select: (element: ElementRef) => void
  surfaceSelection: ReturnType<typeof createSurfaceSelectionStore>
} {
  const session = createEditorSession(scene.project)
  const surfaceSelection = createSurfaceSelectionStore()
  const activeFloorId =
    scene.activeFloorId === undefined ? (scene.project.floors[0]?.id ?? null) : scene.activeFloorId
  const sectionFor = (element: ElementRef) => (
    <EditorSessionProvider session={session}>
      <SurfaceSelectionProvider store={surfaceSelection}>
        <ElementInspectorScene
          editor={editor}
          session={session}
          element={element}
          activeFloorId={activeFloorId}
          {...(scene.dispatch !== undefined && { dispatch: scene.dispatch })}
        />
      </SurfaceSelectionProvider>
    </EditorSessionProvider>
  )
  const { rerender } = render(sectionFor(scene.element))
  return { session, select: (element) => rerender(sectionFor(element)), surfaceSelection }
}
