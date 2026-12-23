// editor/elements/element-inspector-story-support.tsx
import type { Decorator } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import {
  EditorSessionProvider,
  SurfaceSelectionProvider,
  createSurfaceSelectionStore,
  type EditorSession,
} from '../../bridge'
import { BUILTIN_ELEMENT_KINDS, type ElementRef } from '../../core'
import { singleSelectedElement } from './selected-element'

/** The providers that an element inspector or a part of one needs, over the session. */
export function withSession(session: EditorSession): Decorator {
  return (story) => (
    <EditorSessionProvider session={session}>
      <SurfaceSelectionProvider store={createSurfaceSelectionStore()}>
        {story()}
      </SurfaceSelectionProvider>
    </EditorSessionProvider>
  )
}

/** The decorators and args that render an element inspector over a live session. */
export function inspectorStoryScene(
  session: EditorSession,
  element: ElementRef,
  activeFloorId: string | null,
) {
  const graph = session.getSceneGraph()
  const selected = singleSelectedElement([element], graph, BUILTIN_ELEMENT_KINDS)
  return {
    decorators: [withSession(session)],
    args: {
      element,
      nodes: selected?.nodes ?? [],
      project: session.getProject(),
      graph,
      activeFloorId,
      dispatch: fn(),
    },
  }
}
