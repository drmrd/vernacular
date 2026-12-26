import { render, type RenderResult } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { EditorSessionProvider, type EditorSession } from '../../bridge'
import { createEmptyProject, createFloor, type Underlay } from '../../core'
import { createEditorSession } from '../../session/testing'

/** A session on an invented project whose one floor holds the underlays. */
export function sessionWithUnderlays(floorId: string, underlays: Underlay[]): EditorSession {
  const project = createEmptyProject({
    name: 'Cottage',
    units: 'metric',
    period: 'modern',
    appVersion: '0.0.0',
  })
  project.floors = [{ ...createFloor('Ground', { id: floorId }), underlays }]
  return createEditorSession(project)
}

/** Renders below the editor session that an underlay row needs. */
export function renderWithSession(
  ui: ReactElement,
  session: EditorSession = sessionWithUnderlays('ground', []),
): RenderResult {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <EditorSessionProvider session={session}>{children}</EditorSessionProvider>
  )
  return render(ui, { wrapper })
}
